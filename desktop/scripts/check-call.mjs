/**
 * A call between two programs, each with a home and a node of its own, in the universe `development`, with Chromium's test
 * camera and a spoken file as the microphone. Nobody has an identity: that is not needed for it.
 *
 *   APP=/path/to/….AppImage TEST_HOME=/var/tmp/an/empty/folder VOICES=<folder with mira.wav, yuki.wav> [SPEECH=http://127.0.0.1:…] node desktop/scripts/check-call.mjs [pictures]
 *
 * SPEECH: a server with a speech model in OpenAI's form; without it nothing is written down. BLOCK=1: the direct way between
 * the two is not there, and what the page says then is looked at.
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { HOME, launch, left, rpc } from './lib.mjs';

const { VOICES, SPEECH, BLOCK } = process.env;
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
  ok(`${name}: at the first level`, (await page.locator('.tray [data-kind]').first().waitFor({ timeout: 60_000 }).then(() => true, () => false)) && !(await page.locator('.guide').isVisible()), await page.locator('body').innerText().then((t) => t.slice(0, 400)));
  if (SPEECH) {
    const e = await rpc(page, 'ai.addEndpoint', { name: 'speech', kind: 'OPEN_AI_AUDIO', baseUrl: SPEECH });
    const id = await rpc(page, 'ai.addModel', { model: { name: 'whisper', modelType: 'TRANSCRIPTION', endpointId: e.id, remoteModel: 'Systran/faster-whisper-small.en' } });
    await rpc(page, 'ai.setDefaultModel', { modelType: 'TRANSCRIPTION', id });
  }
  return { ...one, name, shot: (n) => shots && page.screenshot({ path: `${shots}/${name}-${n}.png` }) };
}
const [mira, yuki] = [await start('Mira', 'mira'), await start('Yuki', 'yuki')];
const kinds = (p) => p.page.evaluate(() => [...document.querySelectorAll('.tray [data-kind]')].map((b) => b.dataset.kind));
console.log(`     ${JSON.stringify(await kinds(mira))}`);

/** Make one from the tray: its first question answered. */
const make = async (p, kind, text) => { await p.page.click(`.tray [data-kind="${kind}"]`); await p.page.keyboard.press('ControlOrMeta+A'); await p.page.keyboard.insertText(text); await p.page.keyboard.press('Enter'); };
const spaces = (p) => rpc(p.page, 'perspective.all');
await make(mira, 'new coasys', 'Team');
const made = await until(async () => (await spaces(mira)).find((s) => s.name === 'Team' && s.sharedUrl), 90_000);
ok('Mira makes a shared space', made, await spaces(mira));
const join = (await kinds(yuki)).find((k) => /join/i.test(k));
await make(yuki, join, made.sharedUrl);
const t0 = Date.now();
const joined = await until(async () => (await spaces(yuki)).find((s) => s.sharedUrl === made.sharedUrl), 90_000);
ok('Yuki joins it with the link', joined, await spaces(yuki));
/** Into the space with a double click, as a person does. */
const enter = async (p, uuid) => {
  const at = () => p.page.evaluate((u) => { const f = [...document.querySelectorAll('.frame')].find((e) => e.dataset.path.split('/').length === 3 && e.dataset.path.includes(`${u}|`)); const r = f?.querySelector('.disc')?.getBoundingClientRect(); return r && r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, uuid);
  const box = await until(at, 30_000);
  await p.page.waitForTimeout(800);
  const place = p.page.locator('.frame button.place').first();
  if (await place.isVisible().catch(() => false)) await place.click(), await p.page.waitForTimeout(900);
  await p.page.mouse.dblclick(...(await at() ?? box));
  await p.page.waitForTimeout(1800);
};
await enter(mira, made.uuid);
await enter(yuki, joined.uuid);
const button = (p, what, ms = 30_000) => until(() => p.page.evaluate((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what), ms);
ok('Mira is offered a call', await button(mira, 'Call', 40_000), await mira.page.locator('.bar').innerText());
ok('and Yuki too: the kinds have come', await button(yuki, 'Call', 60_000), [await yuki.page.locator('.bar').innerText(), (await yuki.page.locator('body').innerText()).slice(0, 500)]);
console.log(`     ${Math.round((Date.now() - t0) / 1000)} s after joining`);

const go = async (p) => { await p.page.locator('.bar [data-call]').click(); await p.page.waitForSelector('.lobby[open]'); return until(() => p.page.evaluate(() => document.querySelector('.lobby video').videoWidth > 0 && document.querySelectorAll('.lobby select option').length >= 2), 15_000); };
ok('the camera and the microphone open for the page', await go(mira), await mira.page.locator('.lobby').innerText());
await mira.shot('1-before');
await mira.page.locator('.lobby [data-lobby=yes]').click();
ok('Yuki is offered to join', await button(yuki, 'Join', 30_000), await yuki.page.locator('.bar').innerText());
await go(yuki);
await yuki.page.locator('.lobby [data-lobby=yes]').click();
const asked = await Promise.all([mira, yuki].map((p) => p.app.evaluate(() => globalThis.asked)));
ok('no other question was asked for it', asked.flat().length === 0, asked);
const sees = (p) => until(() => p.page.evaluate(() => { const f = [...document.querySelectorAll('.call figure:not([data-own])')][0]; return Boolean(f && 'seen' in f.dataset && f.querySelector('video').videoWidth); }), 30_000);
const comes = (p) => p.page.evaluate(async () => { const now = async () => { let [a, v] = [0, 0]; const way = []; for (const pc of window.pcs) if (pc.connectionState !== 'closed') { const s = [...(await pc.getStats()).values()]; for (const r of s) { if (r.type === 'inbound-rtp') r.kind === 'audio' ? (a += r.packetsReceived) : (v += r.framesReceived); if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') way.push(s.find((x) => x.id === r.localCandidateId)?.candidateType); } } return { a, v, way }; }; const x = await now(); await new Promise((r) => setTimeout(r, 3000)); const y = await now(); return { sound: y.a - x.a, picture: y.v - x.v, way: y.way }; });
if (BLOCK) {
  console.log(`     ICE servers of the node: ${JSON.stringify(await rpc(mira.page, 'sfu.getConfig', { neighbourhoodUrl: made.sharedUrl }).then((c) => c.iceServers ?? null, (e) => e.message))}`);
  console.log(`     the page asks: ${JSON.stringify(await mira.page.evaluate(() => window.pcs.map((p) => p.getConfiguration().iceServers)))}`);
  const said = () => Promise.all([mira, yuki].map((p) => p.page.locator('.call').innerText()));
  ok('no direct way: each is told so in a sentence', await until(async () => (await said()).every((t) => /No way to (Mira|Yuki) was found/.test(t)), 90_000), await said());
  ok('and their face is there, no black picture', await mira.page.evaluate(() => { const f = document.querySelector('.call figure:not([data-own])'); return !('seen' in f.dataset) && f.querySelector('.face').getBoundingClientRect().width > 20; }));
  await mira.shot('5-no-way');
  console.log(`     ${JSON.stringify((await said())[0])}`);
} else {
  const t1 = Date.now();
  ok('both see each other', (await sees(mira)) && (await sees(yuki)), await mira.page.locator('.call').innerText());
  console.log(`     after ${Date.now() - t1} ms`);
  const [a, b] = await Promise.all([comes(mira), comes(yuki)]);
  ok('sound and picture arrive, both ways', [a, b].every((x) => x.sound > 50 && x.picture > 5), [a, b]);
  console.log(`     ${JSON.stringify([a, b])}`);
  await mira.shot('2-call');
  await yuki.shot('2-call');
  if (SPEECH) {
    await mira.page.locator('.call [data-do=write]').click();
    const lines = (p) => p.page.evaluate(() => [...document.querySelectorAll('.call [data-line]')].map((e) => e.innerText));
    ok('what each says is written down, and both read it', await until(async () => { for (const p of [mira, yuki]) { const t = (await lines(p)).join('\n'); if (!/hedge plants/i.test(t) || !/nursery tomorrow morning/i.test(t)) return false; } return true; }, 90_000), [await lines(mira), await lines(yuki), await mira.page.locator('.call').innerText()]);
    console.log(`     ${JSON.stringify(await lines(yuki))}`);
    await yuki.shot('3-transcript');
  }
}
for (const p of [mira, yuki]) await p.page.locator('.call [data-leave]').click();
await mira.page.waitForTimeout(1500);
ok('no mistakes on the pages', !mira.errors.length && !yuki.errors.length, [mira.errors.slice(0, 5), yuki.errors.slice(0, 5)]);
await close();
ok('and nothing is left of the two', await until(() => !left().length, 15_000), left());
console.log(bad ? `\n${bad} FAILED, ${good} passed` : `\nall ${good} passed`);
process.exit(bad ? 1 : 0);
