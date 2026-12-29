/**
 * A call between two programs, each with a home and a node of its own, in the universe `development`, with Chromium's test
 * camera and a spoken file as the microphone. Nobody has an identity: that is not needed for it.
 *
 *   APP=/path/to/….AppImage TEST_HOME=/var/tmp/an/empty/folder VOICES=<folder with mira.wav, yuki.wav> [SPEECH=http://127.0.0.1:…] node desktop/scripts/check-call.mjs [pictures]
 *
 * Two spaces, from the beginnings Coasys and Working group: made, the link taken from “Invite”, joined with it, called. In the first
 * one the call is there before the other has joined (AFTER=1: in the second).
 *
 * SPEECH: a server with a speech model in OpenAI's form; without it nothing is written down. LLM: one with a language model
 * (qwen3-4b); without it nothing is suggested. BLOCK=1: the direct way between
 * the two is not there, and what the page says then is looked at.
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { HOME, HOME_READY, launch, left, make as begin, rpc } from './lib.mjs';

const { VOICES, SPEECH, LLM, BLOCK } = process.env;
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
let [good, bad] = [0, 0];
const ok = (what, is, more) => { is ? good++ : bad++; console.log(`${is ? 'ok  ' : 'FAIL'} ${what}${is || more === undefined ? '' : `\n     ${JSON.stringify(more).slice(0, 900)}`}`); return is; };
const until = async (f, ms = 20_000) => { for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 150))) { const v = await Promise.resolve().then(f).catch(() => undefined); if (v || Date.now() > end) return v; } };
const all = [];
const close = async () => { for (const a of all) await Promise.race([a.app.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000))]); };
for (const e of ['uncaughtException', 'unhandledRejection']) process.on(e, async (x) => { console.error(x); await close(); process.exit(1); });

async function start(name, voice) {
  const home = path.join(HOME, name);
  mkdirSync(home, { recursive: true });
  const one = await launch({ HOME: home, COASYS_BROWSER_UNIVERSE: 'development' }, ['--ozone-platform=headless', '--password-store=basic', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${VOICES}/${voice}.wav`]);
  all.push(one);
  const { app, page } = one;
  await page.setViewportSize({ width: 1440, height: 900 });
  // Every question the program would ask a person, and every line of a call.
  await app.evaluate(({ dialog }) => { globalThis.asked = []; for (const k of ['showMessageBox', 'showMessageBoxSync']) { const was = dialog[k]; dialog[k] = (...a) => (globalThis.asked.push(a.at(-1)?.message ?? k), was.apply(dialog, a)); } });
  const hook = (block) => {
    const pcs = (window.pcs = []);
    const Real = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Real { constructor(c = {}, ...a) { super(block ? { ...c, iceTransportPolicy: 'relay' } : c, ...a); pcs.push(this); } };
  };
  await page.addInitScript(hook, Boolean(BLOCK));
  ok(`${name}: its node runs`, await until(() => page.evaluate(() => window.coasysHost.state().then((s) => s.phase === 'running')), 120_000));
  await page.reload();
  await until(() => page.evaluate(() => window.coasysHost.state().then((s) => s.phase === 'running')), 30_000);
  await page.locator('.gate button', { hasText: 'Got it' }).click({ timeout: 4000 }).catch(() => {});
  // The questions at the start: gone through without an answer, but for the name.
  await page.locator('.guide [data-guide="next"]').first().waitFor({ timeout: 60_000 });
  for (let i = 0; i < 9 && (await page.locator('.guide').isVisible()); i++) {
    if ((await page.locator('.guide .step').getAttribute('data-step').catch(() => '')) === 'name') {
      await page.locator('.guide .row', { hasText: 'Name' }).first().locator('button').click();
      await page.keyboard.type(name);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(1200);
    }
    await page.locator('.guide [data-guide="next"]').first().click({ timeout: 10_000 }).catch(() => {});
    await page.waitForTimeout(900);
  }
  ok(`${name}: at the first level`, (await page.locator(HOME_READY).first().waitFor({ timeout: 60_000 }).then(() => true, () => false)) && !(await page.locator('.guide').isVisible()), await page.locator('body').innerText().then((t) => t.slice(0, 400)));
  if (SPEECH) {
    const e = await rpc(page, 'ai.addEndpoint', { name: 'speech', kind: 'OPEN_AI_AUDIO', baseUrl: SPEECH });
    const id = await rpc(page, 'ai.addModel', { model: { name: 'whisper', modelType: 'TRANSCRIPTION', endpointId: e.id, remoteModel: 'Systran/faster-whisper-small.en' } });
    await rpc(page, 'ai.setDefaultModel', { modelType: 'TRANSCRIPTION', id });
  }
  if (LLM) {
    const e = await rpc(page, 'ai.addEndpoint', { name: 'llm', kind: 'LLAMA_SERVER', baseUrl: LLM, requestTimeoutSecs: 900 });
    const id = await rpc(page, 'ai.addModel', { model: { name: 'llm', modelType: 'LLM', endpointId: e.id, remoteModel: 'qwen3-4b' } });
    await rpc(page, 'ai.setDefaultModel', { modelType: 'LLM', id });
  }
  return { ...one, name, shot: (n) => shots && page.screenshot({ path: `${shots}/${name}-${n}.png` }) };
}
const [mira, yuki] = [await start('Mira', 'mira'), await start('Yuki', 'yuki')];
/** A place is made, and joined, on the land of the first level. */
const make = async (p, kind, text) => {
  if (kind.startsWith('new ')) return begin(p.page, kind, text);
  await p.page.locator('.land-words [data-make]', { hasText: /join/i }).first().click();
  await p.page.waitForTimeout(300);
  await p.page.keyboard.insertText(text);
  await p.page.keyboard.press('Enter');
};
const spaces = (p) => rpc(p.page, 'perspective.all');
/** Into the space with a double click, as a person does. */
const enter = async (p, uuid) => {
  const at = () => p.page.evaluate((u) => { const f = [...document.querySelectorAll('.frame')].find((e) => e.dataset.path.split('/').length === 3 && e.dataset.path.includes(`${u}|`)); const r = (f?.querySelector(':scope > .orb') ?? f?.querySelector('.disc'))?.getBoundingClientRect(); return r && r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, uuid);
  const box = await until(at, 30_000);
  await p.page.waitForTimeout(800);
  await p.page.mouse.dblclick(...(await at() ?? box));
  await p.page.waitForTimeout(1800);
};
const home = async (p) => { await p.page.locator('.bar').getByText('Home', { exact: true }).click(); await p.page.waitForTimeout(1500); };
const button = (p, what, ms = 30_000) => until(() => p.page.evaluate((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what), ms);
const go = async (p) => { await p.page.locator('.bar [data-call]').click(); await p.page.waitForSelector('.lobby[open]'); const is = await until(() => p.page.evaluate(() => document.querySelector('.lobby video').videoWidth > 0 && document.querySelectorAll('.lobby select option').length >= 2), 15_000); return is; };
const enterCall = (p) => p.page.locator('.lobby [data-lobby=yes]').click();
const sees = (p) => until(() => p.page.evaluate(() => { const f = [...document.querySelectorAll('.call figure:not([data-own])')][0]; return Boolean(f && 'seen' in f.dataset && f.querySelector('video').videoWidth); }), 40_000);
const comes = (p) => p.page.evaluate(async () => { const now = async () => { let [a, v] = [0, 0]; const way = []; for (const pc of window.pcs) if (pc.connectionState !== 'closed') { const s = [...(await pc.getStats()).values()]; for (const r of s) { if (r.type === 'inbound-rtp') r.kind === 'audio' ? (a += r.packetsReceived) : (v += r.framesReceived); if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') way.push(s.find((x) => x.id === r.localCandidateId)?.candidateType); } } return { a, v, way }; }; const x = await now(); await new Promise((r) => setTimeout(r, 3000)); const y = await now(); return { sound: y.a - x.a, picture: y.v - x.v, way: y.way }; });
const call = (p) => p.page.locator('.call').innerText().catch(() => 'no call');
/** What stands on the level one is at: name, whether it is a suggestion. */
const cards = (p) => p.page.evaluate(() => { const top = Math.max(...[...document.querySelectorAll('.frame.current')].map((f) => f.dataset.path.split('/').length)); const here = [...document.querySelectorAll('.frame.current')].find((f) => f.dataset.path.split('/').length === top).dataset.path; return [...document.querySelectorAll('.frame')].filter((f) => f.dataset.path.startsWith(`${here}/`) && !f.dataset.path.slice(here.length + 1).includes('|/') && f.dataset.form === 'card').map((f) => ({ name: f.querySelector('.cap .t')?.textContent, suggested: 'suggested' in f.dataset })); });

/**
 * One makes a space from a beginning and presses Call, the other joins with the link. `before`: the call is there before
 * the other one has joined the space.
 */
async function way(kind, name, before) {
  /** In the row of a call the canvas and “Keep all” are behind one button. */
  const more = async (p) => { if (await p.page.evaluate(() => { const c = document.querySelector('.call'); return c.dataset.size === 'small' && !c.hasAttribute('data-more'); })) await p.page.locator('.call [data-do=more]').click(); };
  console.log(`\n     ---- ${name}${before ? ', called before the other one has joined' : ''}`);
  await make(mira, kind, name);
  const made = await until(async () => (await spaces(mira)).find((s) => s.name === name && s.sharedUrl), 90_000);
  if (!ok('Mira makes the space, and it is shared', made, await spaces(mira))) return;
  await enter(mira, made.uuid);
  ok('there is a Call button', await button(mira, 'Call', 40_000), await mira.page.locator('.bar').innerText());
  await mira.shot(`${name}-0-space`);
  await mira.page.locator('.bar [data-invite]').click();
  const link = await until(() => mira.page.locator('.bar-ask input').first().inputValue());
  ok('“Invite” has a link of the app', /^https:\/\/app\.coasys\.app\/#to=neighbourhood/.test(link ?? ''), link);
  await mira.page.locator('.bar-ask button', { hasText: 'Close' }).click().catch(() => {});
  const start = async () => {
    ok('the camera and the microphone open for the page', await go(mira), await mira.page.locator('.lobby').innerText());
    await enterCall(mira);
    if (!ok('Mira is in the call', await until(() => mira.page.locator('.call [data-leave]').isVisible(), 20_000), await mira.page.locator('body').innerText().then((t) => t.slice(0, 300)))) return;
    if (SPEECH && LLM) await mira.page.locator('.call [data-do=find]').click();
    else if (SPEECH) await mira.page.locator('.call [data-do=write]').click();
  };
  if (before) await start(), await mira.page.waitForTimeout(4000);
  const t0 = Date.now();
  await make(yuki, join, link);
  const joined = await until(async () => (await spaces(yuki)).find((s) => s.sharedUrl === made.sharedUrl), 90_000);
  ok('Yuki joins with the link', joined, await spaces(yuki));
  await enter(yuki, joined.uuid);
  if (!before) ok('and has a Call button too', await button(yuki, 'Call', 60_000), [await yuki.page.locator('.bar').innerText(), (await yuki.page.locator('body').innerText()).slice(0, 500)]), await start();
  ok('Yuki is offered to join the call', await button(yuki, 'Join', 60_000), [await yuki.page.locator('.bar').innerText(), await call(mira)]);
  console.log(`     ${Math.round((Date.now() - t0) / 1000)} s after the link was pasted`);
  await go(yuki);
  await enterCall(yuki);
  if (BLOCK) {
    console.log(`     ICE servers of the node: ${JSON.stringify(await rpc(mira.page, 'sfu.getConfig', { neighbourhoodUrl: made.sharedUrl }).then((c) => c.iceServers ?? null, (e) => e.message))}`);
    const said = () => Promise.all([mira, yuki].map(call));
    ok('no direct way: each is told so in a sentence', await until(async () => (await said()).every((t) => /No way to (Mira|Yuki) was found/.test(t)), 90_000), await said());
    ok('and their face is there, no black picture', await mira.page.evaluate(() => { const f = document.querySelector('.call figure:not([data-own])'); return !('seen' in f.dataset) && f.querySelector('.face').getBoundingClientRect().width > 20; }));
    await mira.shot('5-no-way');
  } else {
    const t1 = Date.now();
    ok('both see each other', (await sees(mira)) && (await sees(yuki)), [await call(mira), await call(yuki)]);
    console.log(`     after ${Date.now() - t1} ms`);
    const [a, b] = await Promise.all([comes(mira), comes(yuki)]);
    ok('sound and picture arrive, both ways', [a, b].every((x) => x.sound > 50 && x.picture > 5), [a, b]);
    console.log(`     ${JSON.stringify([a, b])}`);
    await mira.shot(`${name}-2-call`);
    if (SPEECH) {
      const lines = (p) => p.page.evaluate(() => [...document.querySelectorAll('.call [data-line]')].map((e) => e.innerText));
      ok('what each says is written down, and both read it', await until(async () => { for (const p of [mira, yuki]) { const t = (await lines(p)).join('\n'); if (!/hedge plants|call the nursery tomorrow\?/i.test(t) || !/nursery tomorrow morning/i.test(t)) return false; } return true; }, 90_000), [await lines(mira), await lines(yuki), await call(mira)]);
      console.log(`     ${JSON.stringify(await lines(yuki))}`);
    }
    if (SPEECH && LLM) {
      await more(yuki);
      await yuki.page.locator('.call [data-do=canvas]').click();
      const some = await until(async () => { const [x, y] = [await cards(mira), await cards(yuki)]; return x.some((c) => c.suggested) && x.length === y.length; }, 300_000);
      ok('suggestions come onto the canvas of the call, at both', some, [await cards(mira), await cards(yuki), await call(mira)]);
      console.log(`     ${JSON.stringify(await cards(mira))}`);
      ok('and no speaker is taken for a thing', await until(async () => !(await cards(mira)).some((c) => /^did:/.test(c.name)), 15_000), await cards(mira));
      await mira.page.waitForTimeout(1500);
      ok('each with Keep and Skip to press, and how much was said about one', await until(() => mira.page.evaluate(() => { const top = [...document.querySelectorAll('.frame[data-suggested]')].filter((f) => f.querySelector(':scope > .disc').getBoundingClientRect().width > 100 && getComputedStyle(f.querySelector(':scope > .disc')).opacity > 0.5); return top.length > 0 && top.every((f) => { const b = f.querySelector('[data-judge=keep]')?.getBoundingClientRect(); return b && b.height > 15 && document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.dataset.judge === 'keep'; }) && /said in \d/.test(top.map((f) => f.innerText).join()); }), 10_000), await mira.page.evaluate(() => [...document.querySelectorAll('.frame[data-suggested]')].map((f) => f.innerText)));
      await mira.shot(`${name}-4-found`);
      await yuki.shot(`${name}-4-found`);
      const had = (await cards(mira)).filter((c) => c.suggested).length;
      await more(yuki);
      await yuki.page.locator('.call [data-do=keepAll]').click();
      ok('kept by one, kept for both', await until(async () => (await cards(mira)).filter((c) => c.suggested).length < had && (await cards(yuki)).filter((c) => c.suggested).length < had, 20_000), [await cards(mira), await cards(yuki)]);
      await mira.page.locator('.call [data-do=find]').click();
    }
  }
  const asked = await Promise.all([mira, yuki].map((p) => p.app.evaluate(() => globalThis.asked)));
  ok('the program asked nothing else', asked.flat().length === 0, asked);
  for (const p of [mira, yuki]) await p.page.locator('.call [data-leave]').click();
  await mira.page.waitForTimeout(1500);
  for (const p of [mira, yuki]) await home(p);
}
const join = 'join';
await way('new coasys', 'Team', !process.env.AFTER);
if (!BLOCK) await way('new hall', 'Garden', Boolean(process.env.AFTER));
await mira.page.waitForTimeout(1500);
ok('no mistakes on the pages', !mira.errors.length && !yuki.errors.length, [mira.errors.slice(0, 5), yuki.errors.slice(0, 5)]);
await close();
ok('and nothing is left of the two', await until(() => !left().length, 15_000), left());
console.log(bad ? `\n${bad} FAILED, ${good} passed` : `\nall ${good} passed`);
process.exit(bad ? 1 : 0);
