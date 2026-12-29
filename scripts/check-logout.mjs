/**
 * Logging out, by two made-up people one after the other in the same browser, each with an ID and a host of their own: from
 * Me, in a call, with a second tab; nothing of the first is left, also after a reload and by Back; another ID afterwards; on a
 * phone. The page of coasys.id is answered by this script, as in `check-door.mjs`; hosts, sessions and their ends are real.
 *
 *   AD4M_TOOLS=… AD4M_SITE=… AD4M_WORLD=/empty/folder AD4M_PORT=… AD4M_PORT_2=… PORT=… node scripts/check-logout.mjs [folder for pictures]
 *
 * AD4M_PORT and AD4M_PORT_2 each take the port after it too.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { base, counter, launch, person, poll, toApp, toMe } from './lib.mjs';
import { identityWorld } from './identity-world.mjs';

const { Perspective, SHACLShape } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
process.env.WAYS = 'one';
const { ok, end } = counter();
const dir = process.env.AD4M_WORLD;
const ports = [process.env.AD4M_PORT ?? '14390', process.env.AD4M_PORT_2 ?? '14392'];
const worlds = [];
for (const [i, port] of ports.entries()) {
  Object.assign(process.env, { AD4M_WORLD: `${dir}/${i}`, AD4M_PORT: port });
  worlds.push(await identityWorld());
}
const [ada, bo] = worlds;
const made = async (who, first, last, place) => {
  await who.client.agent.mutatePublicPerspective({ additions: [['first_name', first], ['last_name', last]].map(([k, v]) => ({ source: 'we://profile', predicate: `we://${k}`, target: `literal:string:${v}` })), removals: [] });
  return who.client.perspective.add(place);
};
const drawer = await made(ada, 'Ada', 'Quince', 'Quince seed drawer');
await made(bo, 'Bo', 'Marlowe', 'Marlowe kiln notes');
// With the kinds of the Coasys app, so that a call is one press.
await drawer.registerShapes(JSON.parse(readFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), 'utf8')).shapes.map((x) => SHACLShape.fromJSON(x)));
// Shared, over a link language of its own on this host alone: a call is for a shared perspective.
const templates = await ada.client.runtime.knownLinkLanguageTemplates();
const language = await ada.client.languages.applyTemplateAndPublish(templates[0].address, JSON.stringify({ uid: `quince-${Date.now()}`, name: 'quince' }));
await ada.client.neighbourhood.publishFromPerspective(drawer.uuid, language.address, new Perspective([]));
const hostOf = (who) => new URL(who.world.url).host;

const browser = await launch();
let who = ada;
const browserOf = async (view) => {
  const context = await browser.newContext({ permissions: ['camera', 'microphone'], ...view });
  context.setDefaultTimeout(6000);
  await context.exposeBinding('sign', (_, m, origin) => who.answer(m, origin));
  await context.route('https://dev.coasys.id/**', (route) => route.fulfill({ contentType: 'text/html', body: `<script>
    addEventListener('message', async (e) => opener.postMessage(await sign(e.data, e.origin), e.origin)); opener.postMessage({ type: 'ready' }, '*');
  </script>` }));
  await context.addInitScript(() => {
    window.tracks = [];
    const real = navigator.mediaDevices?.getUserMedia.bind(navigator.mediaDevices);
    if (real) navigator.mediaDevices.getUserMedia = async (what) => { const s = await real(what); window.tracks.push(...s.getTracks()); return s; };
  });
  return context;
};
const context = await browserOf({ viewport: { width: 1440, height: 900 } });

const isIn = (p) => p.until(() => window.node?.caller && window.browser.world.node.endsWith('/node|'), null, 20000);
const isOut = (p) => p.until(() => window.browser && !window.node && document.querySelector('.ad4m .open')?.textContent === 'Connect AD4M', null, 20000);
const dialog = (p) => p.page.evaluate(() => document.querySelector('.ad4m dialog').open || document.querySelector('.ad4m .open').click());
const connect = async (p) => { await dialog(p); await p.page.locator('.ad4m button:is([name=write], [name=again]):visible').click(); return isIn(p); };
const token = (p) => p.page.evaluate(() => window.node?.rpc.token);
const dead = (world, t) => new Promise((r) => { const ws = new WebSocket(`${world.url.replace('http', 'ws')}/api/v1/ws?token=${t}`); ws.onclose = ws.onerror = () => r(true); ws.onopen = () => ws.send(JSON.stringify({ id: '1', type: 'perspective.all', params: {} })); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === '1') r(Boolean(d.error)); }; setTimeout(() => r(false), 3000); });
/** A step that may not be there: its check fails then, and the others go on. */
const tried = (f) => f().then((x) => x ?? true, (e) => (console.log(`     ${String(e.message).split('\n')[0]}`), false));
const toSelf = async (p) => {
  await p.page.keyboard.press('Escape');
  await p.go();
  await toMe(p.page);
  await p.page.waitForSelector('.me-page[open]');
  await p.page.waitForTimeout(500);
};
/** What of a person can still be found in this page: in what it shows, holds hidden, or keeps. */
const traces = (p, person) => p.page.evaluate(async ([words]) => {
  const fields = [...document.querySelectorAll('input, textarea')].map((e) => e.value).join(' ');
  const all = { page: document.documentElement.outerHTML + fields, title: document.title, local: JSON.stringify({ ...localStorage }), session: JSON.stringify({ ...sessionStorage }), cookie: document.cookie, history: JSON.stringify(history.state), address: location.href };
  const found = Object.entries(all).flatMap(([where, text]) => words.filter((w) => text.includes(w)).map((w) => `${w} in ${where}`));
  const dbs = (await indexedDB.databases()).map((d) => d.name);
  return [...found, ...dbs.map((d) => `database ${d}`), ...(await caches.keys()).map((c) => `cache ${c}`)];
}, [person === ada ? ['Quince', ada.did.split(':').pop(), hostOf(ada)] : ['Marlowe', bo.did.split(':').pop(), hostOf(bo)]]);
const kept = (p) => p.page.evaluate(() => ({ local: Object.keys(localStorage).sort(), session: Object.keys(sessionStorage).sort() }));
/** The question, read and answered. */
const asked = async (p, answer = 'go') => {
  await p.page.waitForSelector('dialog.logout[open]');
  const text = await p.page.locator('dialog.logout').innerText();
  await p.page.locator(`dialog.logout button[name=${answer}]`).click();
  return text;
};

// ---- the first person ----
const a = await person(context, { url: ada.world.url, shots: process.argv[2], shut: true, one: true });
ok('Ada is signed in', await connect(a), await a.page.locator('.ad4m output').textContent());
ok('and sees her own', await a.until(() => document.body.innerText.includes('Quince seed drawer'), null, 15000), await a.page.locator('body').innerText());
const first = await token(a);
await a.page.evaluate(() => { window.browser.look.choose('glow-dark'); localStorage.setItem('own-video', 'the-good-camera'); localStorage.setItem('own-ice-servers', '[{"urls":"turn:127.0.0.1:1","username":"Quince","credential":"x"}]'); });
ok('Me has both ways out at the end of the left column', await tried(async () => {
  await toSelf(a);
  await a.shot('me');
  const at = await a.page.evaluate(() => {
    const [side, main, out] = ['.me-side', 'main', '.me-out'].map((q) => document.querySelector(`.me-page ${q}`)?.getBoundingClientRect());
    return { words: [...document.querySelectorAll('.me-out button')].map((b) => b.textContent), under: out.top >= side.bottom, column: Math.abs(out.x + out.width / 2 - side.x - side.width / 2) < 3, left: out.right < main.x };
  });
  if (at.words.join() !== 'Log out,Use another Coasys ID' || !at.under || !at.column || !at.left) throw new Error(JSON.stringify(at));
}));
ok('the list behind “This app” has “Log out”', await tried(async () => {
  await a.page.keyboard.press('Escape');
  await a.go();
  await toApp(a.page);
  await a.page.locator('dialog.mine[open] [data-way="log out"]').waitFor();
  await a.shot('this-app');
  await a.page.locator('dialog.mine[open] .shut').click();
}));

// ---- a second tab, and a call ----
const b = await person(context, { url: ada.world.url, shut: true, one: true });
ok('a second tab is signed in too', await isIn(b));
const room = `${hostOf(ada)}/${drawer.uuid}|`;
ok('Ada is in a call', await tried(async () => {
  await a.go(room);
  await a.until(() => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith('Call'), null, 40000);
  await a.page.locator('.bar [data-call]').click().catch(async (e) => { await a.shot('debug-call'); throw new Error(JSON.stringify(await a.page.evaluate(() => [window.browser.plane.current, window.browser.calls.why, document.querySelector('.bar')?.innerText, document.querySelector('.bar [data-call]')?.getBoundingClientRect().toJSON(), [...document.querySelectorAll('dialog[open]')].map((d) => d.className)]))); });
  if (!(await a.until(() => window.browser.calls.joined && window.tracks.some((t) => t.readyState === 'live'), null, 60000))) throw new Error(`no call: ${await a.page.evaluate(() => window.browser.calls.why)}`);
}));
await a.page.evaluate((r) => sessionStorage.setItem('a draft', `Quince says hello in ${r}`), room);
let question = '';
ok('the question says that the call is left, and what stays where; “Stay” changes nothing', await tried(async () => {
  await a.page.evaluate(() => window.browser.me.open());
  await a.page.locator('.me-out button', { hasText: 'Log out' }).click();
  await a.page.waitForSelector('dialog.logout[open]');
  await a.shot('question');
  question = await asked(a, 'stay');
  if (!question.includes('You leave the call.') || !question.includes(`Your perspectives stay on ${hostOf(ada)}. What this browser keeps of them is removed.`)) throw new Error(question);
  if ((await token(a)) !== first || !(await a.page.evaluate(() => window.browser.calls.joined))) throw new Error('something changed');
}), question);
const writes = a.writes();
ok('Log out', await tried(async () => {
  await a.page.evaluate(() => window.browser.me.open());
  await a.page.locator('.me-out button', { hasText: 'Log out' }).click();
  await asked(a);
}));
ok('the page stands there with nobody', await isOut(a));
ok('the call was left, with a word to the host, and microphone and camera are off', a.writes() > writes && (await a.page.evaluate(() => !window.browser.calls.joined && window.tracks.every((t) => t.readyState !== 'live'))), a.writes() - writes);
ok('home says “Connect your host”', await a.until(() => [...document.querySelectorAll('button')].some((x) => x.checkVisibility() && x.textContent.trim() === 'Connect your host'), null, 10000), await a.page.locator('body').innerText());
await a.shot('out');
ok('the other tab is out as well', await isOut(b));
await a.page.waitForTimeout(1500);
ok('nothing of Ada is in this tab', !(await traces(a, ada)).length, await traces(a, ada));
ok('nor in the other one', !(await traces(b, ada)).length, await traces(b, ada));
const stays = await kept(a);
ok('how the browser looks and which camera it takes are kept', (await a.page.evaluate(() => localStorage.getItem('look') === 'glow-dark' && localStorage.getItem('own-video') === 'the-good-camera')) && !stays.local.includes('own-ice-servers'), stays);
ok('the host takes her token no more', await poll(() => dead(ada.world, first)));
await Promise.all([a.page.reload(), b.page.reload()]);
await a.page.waitForTimeout(2500);
ok('a reload brings nothing back, in neither tab', (await isOut(a)) && (await isOut(b)) && !(await traces(a, ada)).length && !(await traces(b, ada)).length, [await traces(a, ada), await traces(b, ada)]);
let back = [];
// What a step out to an empty page throws there is not of this page.
const before = a.errors.length;
for (let i = 0; i < 3; i++) {
  await a.page.goBack({ timeout: 3000 }).catch(() => {});
  await a.page.waitForTimeout(1200);
  if (a.page.url().startsWith(base)) back.push(...(await traces(a, ada)), ...((await a.page.evaluate(() => Boolean(window.node))) ? ['signed in'] : []));
}
ok('nor does Back', !back.length, back);
a.errors.splice(before);
if (!a.page.url().startsWith(base)) await a.page.goto(`${base}/`);
await b.page.close();

// ---- the second person, in the same tab ----
who = bo;
await a.until(() => window.browser);
ok('Bo signs in where Ada was', await connect(a), await a.page.locator('.ad4m output').textContent());
ok('and sees their own', await a.until(() => document.body.innerText.includes('Marlowe kiln notes'), null, 15000));
ok('and nothing of Ada', !(await traces(a, ada)).length, await traces(a, ada));
const second = await token(a);

// ---- another ID ----
ok('“Use another Coasys ID” logs out and offers the sign-in at the same host, with what to do there', await tried(async () => {
  await toSelf(a);
  await a.page.locator('.me-out button', { hasText: 'Use another Coasys ID' }).click();
  const text = await asked(a);
  if (text.includes('call')) throw new Error(text);
  await a.page.waitForSelector('.ad4m dialog[open] .another', { timeout: 20000 });
  await a.shot('another');
  const shown = await a.page.locator('.ad4m dialog').innerText();
  const link = await a.page.locator('.another a').getAttribute('href');
  if (!shown.includes(`Sign in at ${hostOf(bo)}`) || !shown.includes('first remove it from this browser') || link !== 'https://dev.coasys.id/me') throw new Error(`${shown} ${link}`);
}));
ok('Bo is out meanwhile', (await isOut(a)) && !(await traces(a, bo)).filter((t) => !t.startsWith(`${hostOf(bo)} in page`)).length && (await poll(() => dead(bo.world, second))), await traces(a, bo));
who = ada;
ok('one press there signs the other ID in', await tried(async () => {
  await a.page.locator('.ad4m button[name=signother]').click();
  if (!(await isIn(a))) throw new Error(await a.page.locator('.ad4m output').textContent());
}));

// ---- the other ways out ----
ok('the connection’s own button asks too, and logs out', await tried(async () => {
  await dialog(a);
  await a.page.locator('.ad4m button[name=leave]').click();
  await asked(a);
  if (!(await isOut(a))) throw new Error('still in');
}));
ok('no errors in the page', !a.errors.length && !b.errors.length, [a.errors, b.errors]);

// ---- a phone ----
const phone = await person(await browserOf({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), { url: ada.world.url, shut: true, one: true, shots: process.argv[2], name: 'phone-' });
ok('signed in on a phone', await connect(phone));
ok('on a phone the two ways stand at the end, whole and large enough to press', await tried(async () => {
  await phone.page.evaluate(() => window.browser.me.open());
  await phone.page.waitForTimeout(1500);
  const at = await phone.page.evaluate(() => {
    const d = document.querySelector('.me-page');
    d.scrollTop = d.scrollHeight;
    const out = d.querySelector('.me-out').getBoundingClientRect();
    return { after: out.top >= d.querySelector('main').getBoundingClientRect().bottom, seen: out.bottom <= innerHeight, each: [...d.querySelectorAll('.me-out button')].every((x) => { const r = x.getBoundingClientRect(); return r.height >= 44 && r.left >= 0 && r.right <= innerWidth; }) };
  });
  await phone.shot('me');
  if (!at.after || !at.seen || !at.each) throw new Error(JSON.stringify(at));
}));

await browser.close();
for (const w of worlds) await w.stop();
end();
