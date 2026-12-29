/**
 * Play with a real model: the two sentences of the brief, so many times, each in a new space, through a throwaway executor and a
 * model server that is there already. Counts what came of it; judges nothing by itself but what the browser can check.
 *   AD4M_WORLD=… MODEL_URL=http://host:11434 MODEL=name node scripts/play-agent.mjs <runs> <folder> [video]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { launch, person, poll, sourceOf } from './lib.mjs';
const [runs, out, film] = [Number(process.argv[2] ?? 3), process.argv[3], process.argv[4] === 'video'];
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { MODEL, MODEL_URL, KIND = 'OLLAMA', CTX = '32768' } = process.env;
mkdirSync(out, { recursive: true });
const rpc = await new Promise((ready) => {
  const ws = new WebSocket(`${world.url.replace('http', 'ws')}/api/v1/ws?token=${encodeURIComponent(world.admin)}`);
  const wait = new Map();
  let n = 0;
  ws.onmessage = (m) => { const f = JSON.parse(m.data); wait.get(f.id)?.(f); };
  ws.onopen = () => ready((type, params = {}) => new Promise((yes, bad) => { const id = `c${++n}`; wait.set(id, (f) => (f.error ? bad(new Error(`${type}: ${f.error.message}`)) : yes(f.result))); ws.send(JSON.stringify({ id, type, params })); }));
});
const had = (await rpc('ai.models')).find((m) => m.remoteModel === MODEL);
if (!had) {
  const at = await rpc('ai.addEndpoint', { name: 'local', kind: KIND, baseUrl: MODEL_URL, capabilities: ['chat'], ...(KIND === 'OLLAMA' ? { maxNumCtx: Number(CTX) } : {}), requestTimeoutSecs: 900 });
  const m = await rpc('ai.addModel', { model: { name: MODEL.split('/').pop().slice(0, 40), modelType: 'LLM', endpointId: at.id ?? at, remoteModel: MODEL, nativeTools: true } });
  await rpc('ai.setDefaultModel', { modelType: 'LLM', id: m.id ?? m });
}
const ASKS = ['Add plants with a photo, a place and when to water. Show them as cards, thirsty ones first.', 'Make the cards smaller and add a button Watered.'];
const browser = await launch();
const results = [];
for (let run = 1; run <= runs; run++) {
  const { uuid } = await rpc('perspective.create', { name: `Window sill ${run}` });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...(film && run === 1 ? { recordVideo: { dir: out, size: { width: 1440, height: 900 } } } : {}) });
  const w = await person(context, { url: world.url, token: world.admin, shots: out, name: `run${run}-`, shut: true });
  const { page } = w;
  const s = sourceOf(world, uuid);
  await poll(() => page.evaluate((x) => window.browser.world.has(`${x}|`), s), 10000);
  await w.go(`${s}|`);
  await page.evaluate(() => window.browser.open('agent'));
  await poll(async () => Boolean((await page.evaluate(() => window.browser.agent.says)).model), 15000);
  for (const [i, ask] of ASKS.entries()) {
    const it = { run, ask: i + 1, valid: false, put: false, rounds: 0, seconds: 0, steps: 0, errors: [] };
    results.push(it);
    const says = () => page.evaluate(() => window.browser.agent.says);
    const before = (await says()).turns.length;
    const t0 = Date.now();
    await page.fill('.askline textarea', ask);
    await page.waitForTimeout(film ? 700 : 0);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    // Quiet for a moment: a correction begins right after an answer.
    let still = 0;
    await poll(async () => (still = (await says()).busy ? 0 : still + 1) > 12, 20 * 60_000);
    const x = await says();
    const turns = x.turns.slice(before);
    Object.assign(it, { seconds: Math.round((Date.now() - t0) / 1000), rounds: x.rounds, steps: turns.filter((t) => t.who === 'tool').length, wrong: x.wrong });
    it.errors = turns.filter((t) => t.who === 'person' && t.text.startsWith('--- from the browser')).map((t) => t.text.split('\n').filter((l) => l.startsWith('- ')).join(' | ')).concat(turns.filter((t) => t.state === 'failed').map((t) => `failed: ${t.why}`));
    writeFileSync(`${out}/run${run}-${i + 1}.txt`, turns.map((t) => `## ${t.who} ${t.state}\n${t.text}`).join('\n\n'));
    await w.shot(`${i + 1}a-proposal`);
    const put = page.locator('.agent .proposal button', { hasText: 'Put it in' });
    it.valid = (await put.count()) > 0 && turns.some((t) => t.who === 'agent' && /^\s*VIEW/m.test(t.text));
    if (!(await put.count())) { console.log(JSON.stringify(it)); continue; }
    await page.waitForTimeout(film ? 2500 : 0);
    await put.last().click();
    for (let q = 0; q < 3; q++) {
      if (!(await poll(async () => (await page.locator('dialog.trust').count()) || !/Working on it/.test(await page.locator('.agent .proposal').last().innerText()), 20000)) || !(await page.locator('dialog.trust').count())) break;
      await page.waitForTimeout(film ? 2500 : 0);
      await page.click('dialog.trust button[name=do]');
      await page.waitForTimeout(400);
    }
    it.put = await poll(async () => /It is in\./.test(await page.locator('.agent .proposal').last().innerText()), 15000);
    // Some plants, as a person adds them, when the model made none: by the fields it chose.
    const kind = await page.evaluate((x) => window.browser.world.about(x, '')?.inside[0]?.name, s);
    if (!kind) { console.log(JSON.stringify(it)); continue; }
    it.fields = await page.evaluate(([x, k]) => window.browser.world.about(x, k).each.fields.map((f) => `${f.name} ${f.type}`), [s, kind]);
    if (!i && !/RECORD/.test(await w.tree(s, kind))) {
      const names = [['Fern', 'Bathroom', 3], ['Basil', 'Kitchen', -1], ['Cactus', 'Desk', 12]];
      // After a new kind the space is read again, and takes nothing for a moment.
      for (let t = 0; t < 20 && !/RECORD/.test(await w.tree(s, kind)); t++) { await page.evaluate(([x, k, list, fields]) => { if (/RECORD/.test(window.browser.engine.open(x, k) ?? '')) return; for (const [name, place, d] of list) { const v = {}; for (const f of fields) { const [n, t] = f.split(' '); if (t === 'time') v[n] = new Date(Date.now() + d * 864e5).toISOString().slice(0, 10); else if (t === 'string' && /name|title/i.test(n)) v[n] = name; else if (t === 'string' && /place|where|spot|location/i.test(n)) v[n] = place; else if (t === 'number') v[n] = Math.abs(d); } window.browser.send(x, k, 'create', v); } }, [s, kind, names, it.fields]);
      await page.waitForTimeout(1500); }
    }
    await w.go(`${s}|`, `${s}|${kind}`);
    await page.waitForTimeout(1200);
    const drawn = await page.evaluate(() => document.querySelector('.frame[data-shape=content] .rect')?.innerText ?? '');
    it.shows = drawn.replace(/\s+/g, ' ').slice(0, 300);
    it.order = [...new Set(drawn.match(/Fern|Basil|Cactus/g) ?? [])].join(' ');
    await w.shot(`${i + 1}b-in`);
    if (i) {
      // Press it, and see what it does.
      const b = page.locator('.frame[data-shape=content] we-button, .frame[data-shape=content] button', { hasText: /water/i }).first();
      it.button = (await b.count()) > 0;
      if (it.button) {
        const was = await w.tree(s, kind);
        await b.click();
        const asked = await poll(async () => (await page.locator('dialog.trust').count()) > 0, 4000);
        it.asks = asked ? (await page.locator('dialog.trust .sentence').innerText()).replace(/\s+/g, ' ') : 'nothing';
        await w.shot('3-watered');
        await page.waitForTimeout(film ? 2500 : 0);
        if (asked) await page.click('dialog.trust button[name=do]');
        it.pressed = await poll(async () => (await w.tree(s, kind)) !== was, 6000);
        await page.waitForTimeout(film ? 2500 : 300);
      }
    }
    console.log(JSON.stringify(it));
  }
  if (w.errors.length) console.log('errors on the page', w.errors.slice(0, 3));
  await context.close();
}
writeFileSync(`${out}/results.json`, JSON.stringify(results, null, 1));
await browser.close();
process.exit(0);
