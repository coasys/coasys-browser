/**
 * Logging out of the program, as a person does it, in a home of its own:
 *
 *   TEST_HOME=/tmp/an/empty/folder node desktop/scripts/check-logout.mjs [pictures]
 *
 * With COASYS_BROWSER_STORE (an identity store on this machine, as for `check.mjs`) the start asks for an ID as it does for a person.
 * It needs a display, and Linux. The pictures of the question and of the start after it are taken of the whole screen, with `import`
 * (ImageMagick): the first is a window of the system, and the second is of a program that started by itself.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { FOLDER, HOME, launch, left, rpc } from './lib.mjs';
import { spacesIn } from '../electron/node.js';
import { toApp, toMe } from '../../scripts/lib.mjs';

const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
let [good, bad] = [0, 0];
const ok = (what, is, more) => { is ? good++ : bad++; console.log(`${is ? 'ok  ' : 'FAIL'} ${what}${is || more === undefined ? '' : `\n     ${JSON.stringify(more).slice(0, 900)}`}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 30_000) => { for (const end = Date.now() + ms; ; await wait(100)) { const v = await Promise.resolve().then(f).catch(() => undefined); if (v || Date.now() > end) return v; } };
const screen = (name) => shots && spawnSync('import', ['-window', 'root', `${shots}/${name}.png`]);
const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const aside = () => readdirSync(HOME).filter((n) => n.startsWith(`${path.basename(FOLDER)}-set-aside-`)).sort();
const read = (...p) => readFileSync(path.join(...p), 'utf8');
/**
 * The main process of the program that runs here: what started the node. It is not found by its environment, which
 * Chromium writes over, so it is asked of the node, which is.
 */
const main = () => Number(/^PPid:\s*(\d+)/m.exec(read('/proc', left().find((l) => /ad4m-executor run/.test(l)).split(' ')[0], 'status'))[1]);
const alive = (pid) => existsSync(`/proc/${pid}`) && !/^State:\s*Z/m.test(read('/proc', String(pid), 'status'));
const running = (page) => until(() => page.evaluate(() => window.coasysHost.state().then((s) => s.phase === 'running')), 600_000);
/** Past what a first start asks, without an answer. */
async function past(page) {
  await page.waitForFunction(() => { const g = document.querySelector('.guide'); return g && !g.hidden; }, null, { timeout: 120_000 });
  for (let i = 0; i < 8; i++) {
    const gate = page.locator('.gate [data-gate="Got it"]');
    if (await gate.isVisible()) await gate.click();
    else if (await page.locator('.guide [data-guide="next"]').isVisible()) await page.locator('.guide [data-guide="next"]').click();
    await page.waitForTimeout(600);
  }
}

if (existsSync(FOLDER) || aside().length) throw new Error('TEST_HOME has to be empty');

// ---- the first start, and a space of this agent ----
let { app, page, errors } = await launch();
ok('the first start makes an agent', await running(page));
const first = (await rpc(page, 'agent.status')).did;
const space = (await rpc(page, 'perspective.create', { name: 'kept by the first' })).uuid;
await past(page);

await toMe(page);
await page.waitForTimeout(900);
const inMe = page.locator('.me-out button, .me-out we-button', { hasText: 'Log out' });
ok('“Log out” stands at the end of Me, and no other way out', (await inMe.count()) === 1 && (await page.locator('.me-out').innerText()).trim() === 'Log out', await page.locator('.me-out').allInnerTexts());
await inMe.scrollIntoViewIfNeeded();
await shot(page, '01-me');
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
await toApp(page);
await page.waitForTimeout(900);
const button = page.locator('.layer[open] [data-card="leave"] we-button', { hasText: 'Log out' });
await button.scrollIntoViewIfNeeded();
ok('and in This app', await button.isVisible());
await shot(page, '02-this-app');

// ---- the question: “Stay” ----
const key = read(FOLDER, 'key.json');
await app.evaluate(({ dialog }) => { globalThis.asked = []; globalThis.real = dialog.showMessageBox; dialog.showMessageBox = async (...a) => (globalThis.asked.push(a.at(-1)), { response: 1 }); });
const asked = async (n) => { await button.click(); return until(async () => { const all = await app.evaluate(() => globalThis.asked); return all.length >= n && all.at(-1); }); };
let q = await asked(1);
ok('one question, “Stay” being what Enter does', q.message === 'Log out?' && q.buttons.join() === 'Log out,Stay' && q.defaultId === 1 && q.cancelId === 1, q);
ok('it names the folder, and says that nothing is deleted', q.detail.includes(`${FOLDER}-set-aside-`) && /not deleted/.test(q.detail) && !/call|Hosting/.test(q.detail), q.detail);
await rpc(page, 'user.setMultiUserEnabled', { enabled: true });
await page.evaluate(() => window.coasysHost.holding('You are in a call. The others stay in it.'));
q = await asked(2);
ok('in a call and with hosting on it says that both end', /You leave the call\./.test(q.detail) && /Hosting ends/.test(q.detail), q.detail);
ok('“Stay” leaves all as it was', aside().length === 0 && read(FOLDER, 'key.json') === key && !existsSync(path.join(FOLDER, 'log-out.json')) && (await rpc(page, 'agent.status')).did === first);
// The question itself, for the picture: it goes away by itself, which is “Stay”.
await app.evaluate(({ dialog }) => { dialog.showMessageBox = (win, box) => { const end = new AbortController(); setTimeout(() => end.abort(), 6000); return globalThis.real(win, { ...box, signal: end.signal }); }; });
await button.click();
await wait(3000);
screen('03-question');
await wait(4500);
await page.evaluate(() => window.coasysHost.holding(''));
await rpc(page, 'user.setMultiUserEnabled', { enabled: false });

// ---- “Log out” ----
await app.evaluate(({ dialog }) => { dialog.showMessageBox = async () => ({ response: 0 }); });
const before = new Set([app.process().pid, ...left().map((l) => Number(l.split(' ')[0]))]);
const gone = app.waitForEvent('close', { timeout: 120_000 });
if (!(await button.isVisible())) await toApp(page), await page.waitForTimeout(900);
await button.click();
await gone;
ok('the program ends', true);
ok('the folder is set aside, under its date', await until(() => aside().length === 1 && /-set-aside-\d{4}-\d\d-\d\d-\d{4}$/.test(aside()[0]), 60_000), readdirSync(HOME));
const old = path.join(HOME, aside()[0]);
ok('it starts again by itself, with a new folder and a running node', await until(() => existsSync(path.join(FOLDER, 'port')) && left().some((l) => /ad4m-executor run/.test(l)), 600_000), left());
ok('nothing of the program that ended is left running', ![...before].some(alive), [...before].filter(alive));
await wait(8000);
screen('04-first-start-after');
ok('the old folder is complete: its key, its agent, its space', read(old, 'key.json') === key && existsSync(path.join(old, 'node', 'mainnet_seed.seed')) && spacesIn(path.join(old, 'node', 'ad4m_db.sqlite'))?.includes(space) && !existsSync(path.join(old, 'log-out.json')), readdirSync(old));
ok('the new one has another key, and none of its spaces', read(FOLDER, 'key.json') !== key && !spacesIn(path.join(FOLDER, 'node', 'ad4m_db.sqlite'))?.includes(space));
// The one that started by itself is ours: its node runs in this home. It is ended by its number.
const relaunched = main();
process.kill(relaunched, 'SIGTERM');
ok('it quits, and nothing runs on', await until(() => !alive(relaunched) && left().length === 0, 60_000), left());

// ---- the start after it, looked into ----
({ app, page, errors } = await launch());
ok('the next start runs', await running(page));
const second = (await rpc(page, 'agent.status')).did;
ok('as somebody else, with no space of the first', second !== first && !(await rpc(page, 'perspective.all')).some((p) => p.uuid === space), [first, second]);
await page.waitForFunction(() => { const g = document.querySelector('.guide'); return g && !g.hidden && g.querySelector('.step')?.dataset.step === 'who'; }, null, { timeout: 60_000 });
// Without a keyring the page about that comes first, as at every first start.
const gate = page.locator('.gate [data-gate="Got it"]');
if (await gate.isVisible()) await gate.click(), await page.waitForTimeout(800);
ok('and is asked who one is, as at a first start', true);
await shot(page, '05-asks-who');
await app.close();
ok('nothing but the two folders of this app', readdirSync(HOME).filter((n) => n.startsWith('.coasys')).length === 2, readdirSync(HOME));

// ---- a program that died between the yes and the rename ----
writeFileSync(path.join(FOLDER, 'log-out.json'), JSON.stringify({ at: new Date().toISOString(), by: spawnSync('true').pid }));
({ app, page, errors } = await launch());
ok('a wish that was left is done at the next start, beside the first and not over it', (await running(page)) && aside().length === 2 && read(old, 'key.json') === key && (await rpc(page, 'agent.status')).did !== second, aside());
ok('the page reported no error', errors.filter((e) => !/identity/i.test(e)).length === 0, errors);
await app.close();
ok('nothing runs on', await until(() => left().length === 0, 60_000), left());
console.log(`\n${good} good, ${bad} not`);
process.exit(bad ? 1 : 0);
