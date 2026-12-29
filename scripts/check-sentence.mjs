/**
 * A kind from a sentence: a real executor runs a real session, with a model that answers from a script (`fake-model.mjs`). Without a
 * model nothing of it is shown. What the model wrote is a form, and only the person adds it.
 *
 *   PORT=… AD4M_WORLD=… [MODEL_PORT=…] node scripts/check-sentence.mjs [folder for pictures]      (a new world of `ad4m-world.mjs`)
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const shots = process.argv[2];
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const MODEL = Number(process.env.MODEL_PORT ?? Number(new URL(world.url).port) + 90);
const { ok, end } = counter();
const shape = (name) => `\`\`\`shape\nSHAPE\n  NAME ${name}\n  LABEL "roof work"\n  ICON hammer\n  COLOUR 45\n  WHAT_FOR "Something that has to be bought or done for the roof"\n  PROPERTY ( NAME material, TYPE string, REQUIRED, WHAT_FOR "what is needed" )\n  PROPERTY ( NAME cost, TYPE number, WHAT_FOR "what it costs" )\n  PROPERTY ( NAME gets, TYPE string, WHAT_FOR "who gets it" )\n\`\`\``;
const file = `${process.env.AD4M_WORLD}/sentence.json`;
writeFileSync(file, JSON.stringify([
  { when: 'That can not be read', say: `Now it is right.\n\n${shape('RoofWork')}` },
  { when: 'for the roof work', say: `A kind for the roof.\n\n${shape('roof_work')}`, slow: 1200 },
  { when: 'take your time', say: 'Late.', slow: 8000 },
]));
const model = spawn(process.execPath, [new URL('./fake-model.mjs', import.meta.url).pathname, String(MODEL), file], { stdio: 'inherit' });
process.on('exit', () => model.kill());
const rpc = await new Promise((ready, no) => {
  const ws = new WebSocket(`${world.url.replace('http', 'ws')}/api/v1/ws?token=${encodeURIComponent(world.admin)}`);
  const wait = new Map();
  let n = 0;
  ws.onerror = () => no(new Error('no line'));
  ws.onmessage = (m) => { const f = JSON.parse(m.data); wait.get(f.id)?.(f); };
  ws.onopen = () => ready((type, params = {}) => new Promise((yes, bad) => { const id = `c${++n}`; wait.set(id, (f) => (f.error ? bad(new Error(`${type}: ${f.error.message}`)) : yes(f.result))); ws.send(JSON.stringify({ id, type, params })); }));
});
const client = new Ad4mClient(world.url, world.admin);
const s = sourceOf(world, (await client.perspective.add('Roof group')).uuid);
const browser = await launch();
const looks = async (name, width, height) => person(await browser.newContext({ viewport: { width, height } }), { url: world.url, token: world.admin, shots, name, shut: true, one: true, strip: true });
const w = await looks('sentence-', 1440, 900);
const { page } = w;
const dna = async (p = w) => { await p.go(`${s}|`); await p.go(`${s}|`, `${s}|/?`); };
const text = (q) => page.evaluate((x) => [...document.querySelectorAll(x)].map((e) => e.innerText ?? '').join('\n'), q);

await dna();
await page.waitForSelector('.dna-offer');
await page.waitForTimeout(600);
ok('without a model on the node nothing of it is shown', (await page.locator('.dna-sentence').count()) === 0);
const at = await rpc('ai.addEndpoint', { name: 'scripted', kind: 'OPEN_AI_COMPATIBLE', baseUrl: `http://127.0.0.1:${MODEL}`, capabilities: ['chat'] });
const one = await rpc('ai.addModel', { model: { name: 'scripted', modelType: 'LLM', endpointId: at.id ?? at, remoteModel: 'scripted', nativeTools: true } });
await rpc('ai.setDefaultModel', { modelType: 'LLM', id: one.id ?? one });
await dna();
ok('with one the page asks for a sentence', await poll(() => page.locator('.dna-sentence textarea').isVisible(), 8000));
const say = async (t) => { await page.fill('.dna-sentence textarea', t); await page.locator('.dna-sentence button[type=submit]').click(); };
await say('We need something for the roof work: material, cost, who gets it');
ok('while the model writes that is said, and one can stop it', await poll(async () => /The model is writing/.test(await text('.dna-sentence')) && /Stop/.test(await text('.dna-sentence')), 3000), await text('.dna-sentence'));
await page.waitForSelector('dialog.kind', { timeout: 25000 });
const form = () => page.evaluate(() => ({ kind: document.querySelector('dialog.kind [name=kind]').value, why: document.querySelector('dialog.kind [name=whatFor]').value, icon: document.querySelector('dialog.kind [name=icon]').value, fields: [...document.querySelectorAll('dialog.kind .fields .one')].map((r) => [r.querySelector('[name=field]').value, r.querySelector('select').value]) }));
const got = await form();
ok('what it wrote is a form, also when the first answer could not be read', got.kind === 'roof work' && got.icon === 'hammer' && JSON.stringify(got.fields) === '[["material","string"],["cost","number"],["gets","string"]]', got);
await w.shot('1-form');
const kinds = async () => (await (await client.perspective.all()).find((p) => s.endsWith(p.uuid)).shapes()).map((x) => x.name);
ok('nothing of it is in the place', !(await kinds()).includes('RoofWork') && !(await page.locator('dialog.trust').count()), await kinds());
ok('the model was given the words of the person', await (async () => { const seen = await (await fetch(`http://127.0.0.1:${MODEL}/seen`)).json(); return /material, cost, who gets it/.test(seen[0].said); })());
await page.locator('dialog.kind .fields [name=field]').nth(2).fill('who brings it');
await page.locator('dialog.kind button[type=submit]').click();
await page.waitForSelector('dialog.trust');
ok('the person adds it, and is asked like for any other kind', /adds a new kind of thing/.test(await text('dialog.trust')) && /whoBringsIt/.test(await text('dialog.trust')), await text('dialog.trust'));
await page.locator('dialog.trust button[name=do]').click();
await poll(async () => (await page.locator('.dna-module[data-kinds~=RoofWork]').count()) === 1, 10000);
await page.evaluate((x) => window.browser.flip.open(x, { word: 'RoofWork' }), s);
ok('then it is there, with what the person changed', await poll(async () => /material/i.test(await text('.dna-side')) && /cost/i.test(await text('.dna-side')) && /who brings it/i.test(await text('.dna-side')), 10000), await text('.dna-side'));
ok('the session is gone again', await poll(async () => !(await rpc('ai.sessionList')).length, 5000), await rpc('ai.sessionList'));
ok('the form closes when the node has it', await poll(async () => !(await page.locator('dialog.kind').count()), 5000));
await w.go(`${s}|`, `${s}|/?@+`);
await say('Please take your time');
ok('the next sentence goes to the model', await poll(async () => /Please take your time/.test((await (await fetch(`http://127.0.0.1:${MODEL}/seen`)).json()).at(-1).said), 5000));
await page.locator('.dna-sentence button', { hasText: 'Stop' }).click();
ok('stopped, it can be asked again, and no form comes', await poll(async () => /Propose a kind/.test(await text('.dna-sentence')), 3000) && !(await page.locator('dialog.kind').count()), await text('.dna-sentence'));
await page.locator('.dna-sentence').scrollIntoViewIfNeeded();
await w.shot('2-page');
const phone = await looks('sentence-phone-', 390, 844);
await phone.go(`${s}|`, `${s}|/?@+`);
await phone.page.waitForSelector('.dna-sentence');
await phone.page.locator('.dna-sentence').scrollIntoViewIfNeeded();
await phone.shot('2-page');
ok('on a phone it has room', await phone.page.locator('.dna-sentence').evaluate((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1; }));
if (shots) for (const p of [w, phone]) {
  await p.page.evaluate(() => window.browser.look.choose('glow-light'));
  await p.page.locator('.dna-sentence textarea').fill('We need something for the roof work: material, cost, who gets it');
  await p.page.locator('.dna-sentence').scrollIntoViewIfNeeded();
  await p.shot('3-light');
  await p.page.locator('.dna-sentence button[type=submit]').click();
  await p.page.waitForSelector('dialog.kind', { timeout: 25000 });
  await p.shot('4-light-form');
}
for (const p of [w, phone]) ok('nothing went wrong on the page', p.errors.length === 0, p.errors);
await browser.close();
end();
