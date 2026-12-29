/**
 * How a perspective is shared, and how that goes: the sign in the top bar and the page behind it, with two people at two nodes over a
 * link server that is stopped and comes back; and at home who is in it, on the ground below its circle.
 *
 *   PORT=… AD4M_WORLD=… AD4M_LINKS=… node scripts/check-shared.mjs [folder for pictures]      (the world of `people-world.mjs`)
 */
import { spawn } from 'node:child_process';
import { openSync, readFileSync, writeFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';

const shots = process.argv[2];
const { ok, end } = counter();
const dir = process.env.AD4M_WORLD;
const world = JSON.parse(readFileSync(`${dir}/world.json`, 'utf8'));
const [mc, yc] = [world.mira, world.yuki].map((w) => new Ad4mClient(w.url, w.admin));
const garden = async (c) => (await c.perspective.all()).find((p) => p.sharedUrl === world.garden.url || p.name === 'Riverside garden');
const [hers, theirs] = [await garden(mc), await garden(yc)];
const write = (c, p, text) => c.perspective.addLinks(p.uuid, [{ source: 'ad4m://self', predicate: 'work://marker', target: `literal:string:${text}` }]);
const has = async (c, p, text) => (await c.perspective.queryLinks(p.uuid, { predicate: 'work://marker' })).some((l) => l.data.target.endsWith(text));

// ---- the link server of this world, by its own pid ----
const linkPort = new URL(world.linkUrl).port;
const cmd = (pid) => { try { return readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0'); } catch { return []; } };
const startOf = (pid) => readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' ')[19];
const linkPid = () => world.pids.map(([pid]) => pid).find((pid) => cmd(pid).includes(linkPort) && cmd(pid).includes(`${dir}/links`));
const answers = () => fetch(`${world.linkUrl}/health`).then((r) => r.ok, () => false);
const stopLinks = async () => { process.kill(linkPid(), 'SIGTERM'); await poll(async () => !(await answers()), 10_000); };
const startLinks = async () => {
  const child = spawn(process.execPath, [process.env.AD4M_LINKS, '--port', linkPort, '--data', `${dir}/links`], { detached: true, cwd: dir, env: { ...process.env, AUTO_ADMIT: 'true' }, stdio: ['ignore', openSync(`${dir}/links.log`, 'a'), openSync(`${dir}/links-errors.log`, 'a')] });
  child.unref();
  world.pids.push([child.pid, startOf(child.pid)]);
  writeFileSync(`${dir}/world.json`, JSON.stringify(world), { mode: 0o600 });
  return poll(answers, 20_000);
};
if (!(await answers())) await startLinks();

const browser = await launch();
const [D, M] = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
const open = async (name, w, token, view = D, colorScheme = 'dark') => {
  const context = await browser.newContext({ viewport: view, colorScheme });
  await context.addInitScript((l) => localStorage.getItem('look') || localStorage.setItem('look', l), `glow-${colorScheme}`);
  return person(context, { url: w.url, token, shots, name: `${name}-`, shut: true, one: true, strip: true });
};
const y = await open('yuki', world.yuki, world.yuki.admin);
const { page } = y;
const at = `${sourceOf(world.yuki, theirs.uuid)}|`;
const sign = page.locator('.bar [data-how]');
const mood = async () => (await sign.count()) ? sign.getAttribute('data-how') : 'none there';
const words = (sel = '.how') => page.locator(sel).innerText().catch(() => '');
const say = () => words('.how .how-say');
const is = (want, ms = 30_000) => poll(async () => (await mood()) === want, ms);

// ---- the sign ----
ok('at home there is no sign in the bar', !(await sign.count()));
await y.go(at);
ok('in a shared perspective there is one: a server, and it is quiet', (await is('ok')) && (await page.locator('.bar [data-how-mark]').getAttribute('data-way')) === 'server', await mood());
// At the right of the bar: the faces, the sign, Invite, the chat. The sign stands there and nowhere else.
const rightOf = () => page.evaluate(() => ({ signs: document.querySelectorAll('.bar [data-how]').length, at: ['[data-faces]', '[data-how]', '[data-invite]', '[data-talk]'].map((s) => document.querySelector(`.bar ${s}`)?.getBoundingClientRect()).map((r) => r && [Math.round(r.left), Math.round(r.right)]) }));
ok('at the right: the people, the sign, Invite, the chat', await poll(async () => { const r = await rightOf(); return r.signs === 1 && r.at.every((x, i) => x && (!i || x[0] >= r.at[i - 1][1] - 0.5)); }, 20000), await rightOf());
// In narrower windows nothing runs over the edge: the faces give way, whole ones, and Invite stays.
const size = page.viewportSize();
for (const width of [960, 720]) {
  await page.setViewportSize({ width, height: size.height });
  const fits = () => page.evaluate(() => ({
    over: [...document.querySelectorAll('.bar button, .bar we-button')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5 && !e.closest('[data-faces]')).length,
    squeezed: [...document.querySelectorAll('.bar [data-faces] button')].filter((e) => e.getBoundingClientRect().width < 27).length,
    invite: Boolean(document.querySelector('.bar [data-invite]')?.getBoundingClientRect().width),
  }));
  ok(`at ${width} nothing runs over, no face is squeezed, and Invite is there`, await poll(async () => { const f = await fits(); return !f.over && !f.squeezed && f.invite; }, 10000), await fits());
}
await page.setViewportSize(size);
ok('and it says so to who can not see it', /over a server/i.test(await sign.evaluate((e) => `${e.title} ${e.getAttribute('label') ?? ''} ${e.label ?? ''}`)), await sign.evaluate((e) => e.outerHTML.slice(0, 300)));
await y.shot('1-bar');

// ---- the page ----
const camera = () => page.evaluate(() => JSON.stringify(window.browser.plane.eye() ?? null));
const eye = await camera();
await sign.click();
await page.waitForTimeout(500);
ok('a press slides the page up, and the camera stays', (await page.locator('dialog.how-page[open]').count()) === 1 && (await camera()) === eye);
ok('it says that all is in step', await poll(async () => /^In step/.test(await say()), 10_000), await say());
ok('over what: a server, its address, and whose computer it is on', /A server in the middle/.test(await words('[data-part=over]')) && (await words('[data-part=over]')).includes(new URL(world.linkUrl).host) && /server-link-language/.test(await words('[data-part=over]')), await words('[data-part=over]'));
ok('what is sealed and what the server sees', /sealed before it leaves/.test(await words('[data-part=open]')) && /who is here and when/.test(await words('[data-part=open]')));
ok('who is reached now: Mira by name', await poll(async () => { const t = await words('[data-part=people]'); return /Mira/.test(t) && /here now/.test(t); }, 20_000), await words('[data-part=people]'));
await y.shot('2-page');

// ---- for developers ----
await page.locator('.how-dev > summary').click();
await poll(async () => (await page.locator('.how-dev .how-log .l').count()) > 0, 12_000);
const log = () => page.locator('.how-dev > .how-log').innerText();
ok('the log of the language is there, and it is live', (await page.locator('.how-dev .how-log .l').count()) > 0, await log());
const secrets = await yc.perspective.languageLog(theirs.uuid);
ok('no room, no key and no signed token is in it', !/uid=(?!•)/.test(await log()) && !/eyJ[\w-]+\.[\w-]+\./.test(await log()) && !(await log()).match(/neighbourhood:\/\/(?!•)/), secrets.lines.length);
await page.locator('.how-tools input').fill('init complete');
const some = await page.locator('.how-dev .how-log .l').count();
ok('the filter leaves only the lines with that', (await page.locator('.how-dev .how-log .l').allInnerTexts()).every((t) => /init complete/.test(t)), some);
await page.locator('.how-tools input').fill('');
const [file] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }), page.locator('.how-tools button', { hasText: 'Save' }).click()]);
const saved = readFileSync(await file.path(), 'utf8');
ok('it can be saved, and what is saved hides the same', saved.length > 40 && !/uid=(?!•)/.test(saved), saved.slice(0, 200));
ok('it warns that names and addresses can be in it', /names and addresses of people/.test(await words('.how-warn')));
await page.locator('.how-dev').scrollIntoViewIfNeeded();
await y.shot('3-developers');
await page.locator('.how-dev > summary').click();

// ---- the server is stopped ----
await stopLinks();
const t0 = Date.now();
ok('the server is stopped: the page says that it does not answer', await poll(async () => /The server (has not answered since \d\d:\d\d|does not answer)/.test(await say()), 60_000), await say());
console.log(`     seen after ${((Date.now() - t0) / 1000).toFixed(1)} s: ${await say()}`);
ok('and the sign in the bar has its other look', await is('off', 5000), await mood());
await write(yc, theirs, 'written-while-away');
ok('what I write meanwhile waits, and it says so', await poll(async () => /1 change of yours waits to go out/.test(await words('[data-part=state]')), 20_000), await words('[data-part=state]'));
await page.evaluate(() => document.querySelector('dialog.how-page').scrollTo(0, 0));
await y.shot('4-away');
await page.keyboard.press('Escape');
await page.waitForTimeout(450);
ok('Esc closes it, and I am where I was', !(await page.locator('dialog.how-page[open]').count()) && (await page.evaluate(() => window.browser.plane.current)) === at);
await y.shot('5-bar-away');

// ---- and is back ----
await startLinks();
const t1 = Date.now();
ok('the server is back: the sign is quiet again by itself', await is('ok', 90_000), await mood());
console.log(`     seen after ${((Date.now() - t1) / 1000).toFixed(1)} s`);
ok('and what waited has arrived', await poll(() => has(mc, hers, 'written-while-away'), 40_000));

// ---- little is asked while nothing happens ----
const asked = () => page.evaluate(() => 0).then(() => y.wire.filter((w) => w.type === 'perspective.status').length);
await page.waitForTimeout(3000);
const n0 = await asked();
await page.waitForTimeout(8000);
// The page asks every five seconds already whether a key is missing (`watchKey`). The sign takes that answer and adds none.
ok('in step the state is not asked for more often than before', (await asked()) - n0 <= 2, (await asked()) - n0);

// ---- at home: who is in it, on the ground below it ----
await y.go();
ok('at home again the sign is gone from the bar', !(await sign.count()));
const ring = page.locator('.frame.onland > .ring').first();
const lights = () => page.evaluate(() => ({ on: Boolean(document.querySelector('.onland > .ring[data-moving]')), n: document.querySelectorAll('.onland > .ring > .beat').length, state: document.querySelector('.onland > .ring')?.dataset.state, word: document.querySelector('.onland:has(> .ring) .state')?.textContent ?? '' }));
ok('below its circle stands the other one, here now, and the sign of the server', await poll(async () => (await ring.getAttribute('data-way').catch(() => '')) === 'server' && (await ring.locator('.dot[data-on]').count()) === 1, 60_000), await page.evaluate(() => document.querySelector('.onland > .ring')?.outerHTML.slice(0, 600)));
await y.settle(1500);
ok('nothing moves while nothing comes or goes, though the host looks for news every few seconds', await (async () => { for (let i = 0; i < 28; i++) { const l = await lights(); if (l.on || l.n) return false; await page.waitForTimeout(150); } return true; })(), await lights());
const n1 = await asked();
let t2 = Date.now();
await write(mc, hers, 'a-light-comes-in');
ok('Mira writes: lights run', await poll(async () => { const l = await lights(); return l.on && l.n > 0; }, 15_000), await lights());
console.log(`     seen ${((Date.now() - t2) / 1000).toFixed(1)} s after it was written at the other node`);
await y.shot('8-home-light');
t2 = Date.now();
ok('and stop again by themselves', await poll(async () => { const l = await lights(); return !l.on && !l.n; }, 8000), await lights());
ok('they are shown so long that one sees them', Date.now() - t2 > 400, Date.now() - t2);
ok('for that nobody was asked for the state', (await asked()) === n1, (await asked()) - n1);
await stopLinks();
ok('the server is stopped: at home it says so, and nothing moves', await poll(async () => { const l = await lights(); return l.state === 'away' && !l.on && /No answer/.test(l.word); }, 30_000), await lights());
await page.waitForTimeout(500);
ok('and nobody is said to be here now, as nobody can know', !(await ring.locator('.dot[data-on]').count()));
await y.shot('9-home-away');
await startLinks();
ok('it is back: in step again', await poll(async () => (await lights()).state === '', 60_000), await lights());

// ---- a phone, light, and somebody who may only read ----
const may = (domain, can) => ({ with: { domain, pointers: ['*'] }, can });
const auth = { appName: 'check', appDesc: 'check', appDomain: 'check.localhost', appUrl: 'http://check.localhost', capabilities: [may('agent', ['READ']), may('expression', ['READ']), may('perspective', ['READ', 'SUBSCRIBE'])] };
const requestId = await mc.agent.requestCapability(auth);
const readsOnly = await mc.agent.generateJwt(requestId, await mc.agent.permitCapability(JSON.stringify({ requestId, auth })));
const m = await open('mira', world.mira, readsOnly, M, 'light');
await m.go(`${sourceOf(world.mira, hers.uuid)}|`);
const mSign = m.page.locator('.bar [data-how]');
ok('on a phone the sign is in the bar too, in the window', await poll(async () => (await mSign.count()) && (await mSign.evaluate((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.width >= 30; })), 15_000));
await m.shot('6-phone-bar');
await mSign.click();
await m.page.waitForTimeout(600);
ok('who may only read gets the state, and of the language only what the host says to them', /In step/.test(await m.page.locator('.how .how-say').innerText()) && /does not say|server/i.test(await m.page.locator('.how [data-part=over]').innerText()), await m.page.locator('.how').innerText());
ok('and of what it may not ask it says that, and not that nobody is there', /may not ask who is in it/.test(await m.page.locator('.how [data-part=people]').innerText()) && !/Nobody else/.test(await m.page.locator('.how').innerText()));
ok('nothing of the page is wider than the phone', await m.page.evaluate(() => { const d = document.querySelector('dialog.how-page'); return d.scrollWidth <= d.clientWidth + 1; }));
await m.shot('7-phone-page');
for (const [n, w] of [['yuki', y], ['mira', m]]) ok(`${n}: no error on the page`, !w.errors.length, w.errors.slice(0, 3));
await browser.close();
end();
