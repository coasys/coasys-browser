/**
 * The first morning of two people, from the first start to the next one: two programs, two homes, two nodes, in the universe
 * `development`, with Chromium's test camera and a spoken file as the microphone. All is done by mouse and keys, as they do it.
 *
 *   APP=/path/to/….AppImage TEST_HOME=/var/tmp/an/empty/folder VOICES=<folder with mira.wav, yuki.wav> node desktop/scripts/check-two.mjs [pictures]
 *
 * It publishes one space for each new pair of homes. KEEP=1 FROM=<step> goes on in homes that have one already, and publishes nothing.
 * UNIVERSE=local: publishes nothing, for steps 1 to 4 of this script itself. SIZE=1280x720: the window, or `own`. MODELS=<folder>: models downloaded before are taken from there; without it some 1.9 GB are downloaded for each home. AI=no: none, and no transcript.
 */
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { answers, HOME, HOME_READY, launch, left, make, rpc } from './lib.mjs';

const { VOICES, KEEP, MODELS, AI, NAME = 'Rehearsal' } = process.env;
const FROM = Number(process.env.FROM ?? 1);
/** What the two write. In homes where it stands already another word goes behind it. */
const [PLANTS, GATE] = ['Order the hedge plants', 'Paint the garden gate'].map((w) => (process.env.TAG ? `${w} ${process.env.TAG}` : w));
const TO = Number(process.env.TO ?? 99);
const shots = process.argv[2] ?? path.join(HOME, 'pictures');
mkdirSync(shots, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 20_000) => { for (const end = Date.now() + ms; ; await wait(120)) { const v = await Promise.resolve().then(f).catch(() => undefined); if (v || Date.now() > end) return v; } };
let bad = 0;
const ok = (what, is, more) => { if (!is) bad++; console.log(`${is ? 'ok  ' : 'FAIL'} ${what}${is || more === undefined ? '' : `\n     ${JSON.stringify(more)?.slice(0, 900)}`}`); return is; };

// ---- the two ----
const two = [];
const close = () => Promise.all(two.map((p) => Promise.race([answers(p.app, { button: 0 }).then(() => p.app.close()).catch(() => {}), wait(10_000)])));
async function start(p) {
  const env = { HOME: p.home, COASYS_BROWSER_UNIVERSE: process.env.UNIVERSE ?? 'development', COASYS_BROWSER_STORE: '' };
  Object.assign(p, await launch(env, ['--use-fake-device-for-media-stream', ...(VOICES ? [`--use-file-for-fake-audio-capture=${VOICES}/${p.voice}.wav`] : [])]));
  p.page.setDefaultTimeout(20_000);
  const [width, height] = (process.env.SIZE ?? '1440x900').split('x').map(Number);
  // SIZE=own: as the program opens its window by itself.
  if (width) await p.page.setViewportSize({ width, height });
  else console.log(`     the window of ${p.name}: ${await p.page.evaluate(() => `${innerWidth}x${innerHeight}`)}`);
}
for (const [name, voice] of [['Nico', 'mira'], ['Josh', 'yuki']]) {
  const home = path.join(HOME, name);
  if (!KEEP && existsSync(path.join(home, '.coasys-browser-dev'))) throw new Error('TEST_HOME has to be empty, or KEEP=1');
  mkdirSync(home, { recursive: true });
  two.push({ name, voice, home });
}
const [nico, josh] = two;
const other = (p) => (p === nico ? josh : nico);

// ---- the steps ----
const times = [];
let number = 0;
/** One step of the way: how long it takes, and what both see after it. */
async function step(what, work) {
  number++;
  if (number < FROM || number > TO) return;
  console.log(`\n${number}. ${what}`);
  const t = Date.now();
  let how = '';
  try { how = (await work()) ?? ''; } catch (e) { ok(`${what}: it could be done`, false, e.message.split('\n').slice(0, 4).join(' ')); }
  const s = (Date.now() - t) / 1000;
  times.push({ number, what, s: Number(s.toFixed(1)), how });
  console.log(`     ${s.toFixed(1)} s ${how}`);
  await wait(900);
  await look('');
}
const look = async (more) => { for (const p of two) await p.page?.screenshot({ path: `${shots}/${String(number).padStart(2, '0')}${more && `-${more}`}-${p.name}.png` }).catch(() => {}); };
process.on('unhandledRejection', async (e) => { console.error(e); await look('error'); await close(); process.exit(1); });

const text = (p, q = 'body') => p.page.locator(q).first().innerText({ timeout: 3000 }).catch(() => '');
const running = (p) => until(() => p.page.evaluate(() => window.coasysHost.state().then((s) => s.phase === 'running')), 180_000);
const spaces = (p) => rpc(p.page, 'perspective.all');
const mine = async (p) => (await spaces(p)).find((s) => s.sharedUrl);
/** The middle of the circle or card with these words, seen as a person sees it. */
const spot = (p, words) => p.page.evaluate((w) => {
  const f = [...document.querySelectorAll('.frame')].filter((x) => { const d = x.querySelector(':scope > .disc'); return d && x.innerText.includes(w) && !x.classList.contains('current') && !x.querySelector('.frame.current'); }).at(-1);
  const r = f?.querySelector(':scope > .disc').getBoundingClientRect();
  return r && r.width > 4 ? { x: r.x + r.width / 2, y: r.y + r.height / 2, left: r.x, top: r.y, right: r.right, bottom: r.bottom } : null;
}, words);
const bar = (p, starts, ms = 30_000) => until(() => p.page.evaluate((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), starts), ms);
const home = async (p) => { await p.page.locator('.bar we-button[title="Home"]').click(); await wait(1200); };
const enter = async (p) => {
  const [name] = [(await mine(p)).name];
  const at = await until(async () => (await spot(p, NAME)) ?? (await spot(p, name)), 30_000);
  if (!at) throw new Error(`${p.name} does not see ${NAME} on the first level: ${(await text(p, '.stage')).slice(0, 300)}`);
  await p.page.mouse.dblclick(at.x, at.y);
  await wait(1500);
};
const card = (p, words, ms = 30_000) => until(() => spot(p, words), ms);
/** Pressed as it stands, also when a check would say that something lies over it: then it says so. */
const press = (p, q) => p.page.locator(q).first().click();
const kinds = (p) => p.page.evaluate(() => [...document.querySelectorAll('.tray [data-kind]')].map((b) => b.dataset.kind));

if (FROM > 1) {
  await Promise.all(two.map(start));
  await Promise.all(two.map(running));
  await Promise.all(two.map((p) => p.page.waitForSelector(HOME_READY, { timeout: 90_000 })));
  if (FROM > 6) await Promise.all(two.map(enter));
}

await step('Start the app the first time', async () => {
  const each = await Promise.all(two.map(async (p) => { const t = Date.now(); await start(p); await p.page.waitForSelector('.guide [data-guide="next"], .gate [data-gate]', { timeout: 180_000 }); await running(p); return ((Date.now() - t) / 1000).toFixed(1); }));
  await wait(1200);
  if (await nico.page.locator('.gate [data-gate="Got it"]').isVisible()) await look('keyring');
  for (const p of two) { const b = p.page.locator('.gate [data-gate="Got it"]'); if (await b.isVisible()) await b.click(); }
  ok('both nodes run, and it asks who one is', (await text(nico, '.guide')).includes('Who are you') && (await text(josh, '.guide')).includes('Who are you'), await text(nico, '.guide'));
  return `(${each.join(' and ')} s)`;
});
await step('“Begin without one”, then a name', async () => {
  for (const p of two) {
    await p.page.locator('.guide [data-guide="next"]', { hasText: 'Begin without one' }).click();
    await p.page.locator('.guide .row', { hasText: 'Name' }).first().locator('button').click();
    await p.page.keyboard.type(p.name);
    await p.page.keyboard.press('Enter');
    ok(`${p.name} has a name`, await until(async () => JSON.stringify((await rpc(p.page, 'agent.get')).perspective ?? '').includes(p.name)));
  }
});
await step('A small AI: the 0.8 GB model and the one for speech', async () => {
  for (const p of two) {
    await p.page.locator('.guide [data-guide="next"]').click();
    await until(async () => /0\.8b/.test(await text(p, '.guide')), 60_000);
  }
  await look('offered');
  if (AI === 'no') { for (const p of two) await press(p, '.guide [data-guide="next"]'); return 'left out'; }
  for (const p of two) {
    const { storageDir } = await rpc(p.page, 'ai.localStatus');
    if (MODELS && existsSync(MODELS)) cpSync(MODELS, storageDir, { recursive: true });
    await press(p, '.guide [data-act="Choose a model"]');
    await p.page.locator('.guide .edit .picks button', { hasText: '0.8b' }).click();
    if (await p.page.locator('.guide .edit .picks button', { hasText: 'speech' }).count()) await p.page.locator('.guide .edit .picks button', { hasText: 'speech' }).click();
    if (p === nico) await look('chosen');
    await press(p, '.guide .edit .go');
    if (p === nico) { const said = await text(p, '.guide .edit'); ok('it says the size of all that comes', /0\.8b: 812 MB/.test(said) && /program that runs models.*\d (MB|GB)/.test(said), said); await look('question'); }
    await p.page.locator('.guide .edit button', { hasText: 'Choose a model' }).last().click();
  }
  const began = Date.now();
  for (const p of two) p.models = until(async () => { const s = await rpc(p.page, 'ai.localStatus'); return !s.installing && s.models.length >= 3 && s.runtimes.every((r) => r.phase === 'running') && (Date.now() - began) / 1000; }, 1_200_000);
  await wait(1500);
  ok('the download is under way, and one can go on meanwhile', await until(async () => /downloaded|starting|It runs/i.test(await text(nico, '.guide'))), await text(nico, '.guide'));
  await look('download');
  for (const p of two) await press(p, '.guide [data-guide="next"]');
  await Promise.all(two.map((p) => p.page.waitForSelector(HOME_READY, { timeout: 60_000 })));
});
await step(`Nico makes the shared place “${NAME}” from the Coasys kit`, async () => {
  await make(nico.page, 'new coasys', NAME);
  await wait(500);
  await look('at-once');
  const made = await until(async () => (await spaces(nico)).find((s) => s.name === NAME && s.sharedUrl), 180_000);
  ok('it is there, and shared', made, await spaces(nico));
  await card(nico, NAME);
});
await step('Nico copies the link, Josh joins with it', async () => {
  const at = await card(nico, NAME);
  await nico.page.mouse.click(at.x, at.y);
  await wait(700);
  await look('card');
  await nico.page.locator('button', { hasText: 'Copy the link' }).first().click();
  const link = `https://app.coasys.app/#${new URLSearchParams({ to: (await mine(nico)).sharedUrl })}`;
  const copied = await nico.app.evaluate(({ clipboard }) => clipboard.readText()).catch(() => '');
  ok('the link is copied', copied === link, [copied, link]);
  // The two share one screen here and so one clipboard: Josh gets it typed.
  const b = josh.page.locator('.land-words [data-make]', { hasText: /join/i }).first();
  await b.click();
  await wait(300);
  await look('join');
  await josh.page.keyboard.insertText(link);
  await josh.page.keyboard.press('Enter');
  await wait(600);
  await look('joining');
  ok('Josh has it', await until(() => mine(josh), 180_000), await text(josh, '.stage'));
  const t = Date.now();
  ok('and it is called by its name', await card(josh, NAME, 120_000), (await text(josh, '.stage')).slice(0, 300));
  return `(its name after ${((Date.now() - t) / 1000).toFixed(1)} s more)`;
});
await step('Both go in', async () => {
  await enter(nico);
  await enter(josh);
  const t = Date.now();
  ok('both can make things in it', (await until(async () => (await kinds(nico)).length > 3)) && (await until(async () => (await kinds(josh)).length > 3, 120_000)), [await kinds(nico), await kinds(josh), await text(josh)]);
  console.log(`     ${JSON.stringify(await kinds(josh))}`);
  return `(what can be made is there for Josh after ${((Date.now() - t) / 1000).toFixed(1)} s)`;
});
const kind = async (p, like) => { const all = await kinds(p); return all.find((k) => like.test(k)) ?? all[0]; };
await step('Both write', async () => {
  const each = [];
  for (const [p, words] of [[nico, PLANTS], [josh, GATE]]) {
    await make(p.page, await kind(p, /task/i), words);
    ok(`${p.name} sees the own card`, await card(p, words));
    const t = Date.now();
    ok(`${other(p).name} sees what ${p.name} wrote`, await card(other(p), words, 60_000), (await text(other(p), '.stage')).slice(0, 400));
    each.push(((Date.now() - t) / 1000).toFixed(1));
    await wait(500);
  }
  return `(at the other one after ${each.join(' and ')} s)`;
});
await step('Nico moves a card', async () => {
  const from = await card(nico, PLANTS);
  const was = await card(josh, PLANTS);
  await nico.page.mouse.move(from.x, from.y);
  await nico.page.mouse.down();
  await nico.page.mouse.move(from.x - 60, from.y - 30, { steps: 5 });
  await nico.page.mouse.move(from.x - 260, from.y - 160, { steps: 14 });
  await wait(200);
  await look('held');
  await nico.page.mouse.up();
  await wait(900);
  const to = await card(nico, PLANTS);
  ok('it is where he let it go', Math.abs(to.x - Math.max(from.x - 260, 212)) < 60 && Math.abs(to.y - (from.y - 160)) < 60, [from, to]);
  const t = Date.now();
  const moved = await until(async () => { const n = await spot(josh, PLANTS); return n && Math.hypot(n.x - was.x, n.y - was.y) > 40; }, 25_000);
  ok('and it moved at Josh too', moved, [was, await spot(josh, PLANTS)]);
  return moved ? `(at Josh after ${((Date.now() - t) / 1000).toFixed(1)} s)` : '';
});
await step('They see each other', async () => {
  await josh.page.mouse.move(700, 420);
  await josh.page.mouse.move(760, 460, { steps: 8 });
  // The row of who is here now, and not the round signs of who has the place.
  const t = Date.now();
  const alone = async (p) => /Only you are here/.test(await text(p));
  const both = await until(async () => !(await alone(nico)) && !(await alone(josh)), 60_000);
  ok('each sees that the other one is here now', both, [await alone(nico), await alone(josh)]);
  console.log(`     after ${((Date.now() - t) / 1000).toFixed(1)} s`);
  const at = await card(josh, GATE);
  await josh.page.mouse.move(at.x - 30, at.y);
  await josh.page.mouse.move(at.x, at.y, { steps: 6 });
  await wait(700);
});
await step('Nico draws a connection', async () => {
  const [a, b] = [await card(nico, PLANTS), await card(nico, GATE)];
  await nico.page.mouse.move(a.x, a.y);
  await wait(200);
  await nico.page.mouse.move(a.x, a.bottom - 1, { steps: 4 });
  await look('dot');
  await nico.page.mouse.down();
  await nico.page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 8 });
  await nico.page.mouse.move(b.x, b.y, { steps: 8 });
  await nico.page.mouse.up();
  await wait(500);
  await look('asks');
  await nico.page.locator('.tie-ask input').fill('comes before');
  await nico.page.keyboard.press('Enter');
  const drawn = (p) => until(async () => /comes before/.test(await text(p, '.tie-words')), 30_000);
  ok('the line with its words is there', await drawn(nico), await text(nico, '.tie-ask'));
  const t = Date.now();
  ok('and at Josh', await drawn(josh));
  return `(at Josh after ${((Date.now() - t) / 1000).toFixed(1)} s)`;
});
const sees = (p) => until(() => p.page.evaluate(() => { const f = document.querySelector('.call figure:not([data-own])'); return Boolean(f && 'seen' in f.dataset && f.querySelector('video').videoWidth); }), 45_000);
await step('Nico calls, Josh joins the call', async () => {
  for (const p of [nico, josh]) {
    ok(`${p.name} is offered ${p === nico ? 'a call' : 'to join'}`, await bar(p, p === nico ? 'Call' : 'Join', 45_000), await text(p, '.bar'));
    await press(p, '.bar [data-call]');
    await p.page.waitForSelector('.lobby[open]');
    await until(() => p.page.evaluate(() => document.querySelector('.lobby video').videoWidth > 0), 15_000);
    await wait(500);
    await look(`before-${p.name}`);
    await press(p, '.lobby [data-lobby=yes]');
  }
  const t = Date.now();
  ok('both see each other', (await sees(nico)) && (await sees(josh)), await text(nico, '.call'));
  return `(picture after ${((Date.now() - t) / 1000).toFixed(1)} s)`;
});
const lines = (p) => p.page.evaluate(() => [...document.querySelectorAll('.call [data-line]')].map((e) => e.textContent.trim()));
await step('The transcript', async () => {
  if (AI === 'no') return 'left out';
  const t0 = Date.now();
  ok('the models are there', await until(async () => { for (const p of two) { const s = await rpc(p.page, 'ai.localStatus'); if (s.installing || s.models.length < 3 || !s.runtimes.every((r) => r.phase === 'running')) return false; } return true; }, 900_000), await rpc(nico.page, 'ai.localStatus'));
  const ready = ((Date.now() - t0) / 1000).toFixed(1);
  if (nico.models) console.log(`     the models were there ${(await Promise.all(two.map((p) => p.models))).map((n) => Math.round(n)).join(' and ')} s after the press`);
  if (process.env.SAVE) cpSync((await rpc(nico.page, 'ai.localStatus')).storageDir, process.env.SAVE, { recursive: true });
  await press(nico, '.call [data-do=write]');
  const t = Date.now();
  ok('what each says is written down, and both read it', await until(async () => { for (const p of two) { const all = await lines(p); if (![/^Nico|^You/, /^Josh|^You/].every((w) => all.some((l) => w.test(l))) || new Set(all.map((l) => l.split(':')[0])).size < 2) return false; } return true; }, 120_000), [await lines(nico), await lines(josh), await text(nico, '.call')]);
  // LISTEN=<seconds>: so long all that is written down is told, for another language.
  const heard = new Set();
  for (const end = Date.now() + Number(process.env.LISTEN ?? 0) * 1000; Date.now() < end; await wait(1000)) for (const l of await lines(nico)) heard.add(l);
  if (heard.size) console.log([...heard].map((l) => `     ${l}`).join('\n'));
  console.log(`     ${JSON.stringify((await lines(josh)).slice(-4))}`);
  return `(waited ${ready} s for the models; both voices after ${((Date.now() - t) / 1000).toFixed(1)} s)`;
});
/** Where the Keep buttons are that a person sees and can press: nothing lies over them. */
const keeps = (p) => p.page.evaluate(() => [...document.querySelectorAll('[data-judge=keep]')].map((b) => [b, b.getBoundingClientRect()]).filter(([b, q]) => q.width > 4 && document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2) === b).map(([, q]) => [q.x + q.width / 2, q.y + q.height / 2]));
const judged = async (p) => (await keeps(p)).length;
/** How many new ones the strip of the call speaks of: not all have room on the canvas. */
const news = async (p) => Number(/(\d+) new/.exec(await text(p, '.call'))?.[1] ?? 0);
await step('Nico switches the interpretation on', async () => {
  if (AI === 'no') return 'left out';
  await press(nico, '.call [data-do=find]');
  await wait(2500);
  await look('begins');
  // Those of a call before are there at once and do not count.
  await wait(2000);
  const old = KEEP ? await news(nico) : 0;
  if (old) console.log(`     ${old} from a call before`);
  const t = Date.now();
  const some = await until(async () => (await news(nico)) > old, 480_000);
  await look('comes');
  ok('a suggestion comes', some, [await text(nico, '.call'), (await text(nico, '.stage')).slice(0, 400)]);
  return some ? `(the first suggestion after ${((Date.now() - t) / 1000).toFixed(0)} s)` : '';
});
/** What was kept: a card like any other at the place, large enough to be read, at both. */
let kept = '';
const stands = (p, words) => p.page.evaluate((w) => {
  const all = [...document.querySelectorAll('.frame')].filter((x) => x.querySelector(':scope > .disc') && !x.classList.contains('current') && !x.querySelector('.frame.current') && x.innerText.split('\n').some((l) => l.trim() === w));
  const own = all.map((x) => ({ x, r: x.querySelector(':scope > .disc').getBoundingClientRect() })).filter(({ r }) => r.width > 90 && r.y > 40 && r.bottom < innerHeight);
  return own.length ? { many: own.length, judged: own.some(({ x }) => x.querySelector('[data-judge]')) } : null;
}, words);
const atPlace = async (when) => {
  for (const p of two) {
    const is = await until(() => stands(p, kept), 15_000);
    ok(`what was kept stands at the place, at ${p.name}, ${when}`, is && !is.judged && is.many === 1, [kept, is, (await text(p, '.stage')).slice(0, 400)]);
  }
};
await step('Nico keeps a suggestion', async () => {
  if (AI === 'no') return 'left out';
  await wait(1500);
  const all = await keeps(nico);
  const before = all.length;
  if (!before) throw new Error('there is none to keep that can be seen and pressed');
  kept = await nico.page.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('.frame').innerText.split('\n').map((l) => l.trim()).filter(Boolean)[1], all[0]);
  console.log(`     it is “${kept}”`);
  await nico.page.mouse.click(...all[0]);
  await wait(600);
  await look('said');
  ok('it is one less to be judged', await until(async () => (await judged(nico)) !== before, 20_000), [before, await judged(nico)]);
});
await step('Both leave the call', async () => {
  for (const p of two) await press(p, '.call [data-leave]');
  await wait(1500);
  ok('the call is over for both', await until(async () => !(await nico.page.locator('.call').isVisible()) && !(await josh.page.locator('.call').isVisible())), await text(nico, '.call'));
  for (const p of two) await home(p);
  for (const p of two) await enter(p);
  if (kept) await atPlace('after the call');
});
await step('Both quit', async () => {
  await close();
  ok('nothing of it runs on', await until(() => !left().length, 20_000), left());
});
await step('Both start again', async () => {
  await Promise.all(two.map(start));
  await Promise.all(two.map(running));
  ok('no question is asked again', (await until(async () => (await nico.page.locator(HOME_READY).isVisible()) && (await josh.page.locator(HOME_READY).isVisible()), 90_000)) && !(await nico.page.locator('.guide').isVisible()), await text(nico));
  ok('the place is there by its name', (await card(nico, NAME)) && (await card(josh, NAME)), [(await text(josh, '.stage')).slice(0, 300)]);
  await look('home');
  for (const p of two) await enter(p);
  ok('and what they wrote', (await card(nico, GATE)) && (await card(josh, PLANTS)), [(await text(nico, '.stage')).slice(0, 400), (await text(josh, '.stage')).slice(0, 400)]);
  if (kept) await atPlace('after the new start');
});
const errors = two.map((p) => (p.errors ?? []).filter((e) => !/WebSocket|ERR_CONNECTION/.test(e)).map((e) => e.slice(0, 250)));
ok('no mistakes on the pages of the last start', !errors.flat().length, errors);
await close();
ok('and nothing is left of the two', await until(() => !left().length, 20_000), left());
console.log(`\n| | Step | Seconds |\n|---|---|---|\n${times.map((t) => `| ${t.number} | ${t.what} | ${t.s} ${t.how} |`).join('\n')}`);
writeFileSync(path.join(shots, 'times.json'), JSON.stringify(times, null, 1));
console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
