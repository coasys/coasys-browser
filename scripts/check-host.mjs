/**
 * My host, in its three cases: a guest on somebody's host, one's own host over the web, and the program with the host on this computer. What
 * can be done stands first; what can not is there too, in grey, with the true reason. Each reason is held against the executor itself: the
 * same call, with the same sign-in, is refused there, and what is offered is answered. Over `people-world.mjs`, and `ad4m-world.mjs` in SINGLE.
 *
 *   PORT=… AD4M_WORLD=… SINGLE=… node scripts/check-host.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, choose, counter, launch, person, poll } from './lib.mjs';
const [world, single] = [process.env.AD4M_WORLD, process.env.SINGLE].map((d) => JSON.parse(readFileSync(`${d}/world.json`, 'utf8')));
const { ok, end } = counter();
const browser = await launch();
const [mira, yuki] = ['mira', 'yuki'].map((n) => new Ad4mClient(world[n].url, world[n].admin));
const may = (domain, can) => ({ with: { domain, pointers: ['*'] }, can });
/** What the page asks for at the door (`web/src/ad4m/asks.ts`), and what it asked for before the AI and one's name were among it. */
const NOW = [may('agent', ['READ', 'UPDATE']), may('expression', ['READ', 'CREATE']), may('perspective', ['READ', 'SUBSCRIBE', 'CREATE', 'UPDATE', 'DELETE']), may('neighbourhood', ['READ', 'CREATE', 'UPDATE']), may('language', ['READ', 'CREATE']), may('runtime.known_link_languages', ['READ']), may('runtime.hosting', ['READ']), may('artificial intelligence', ['READ', 'CREATE', 'PROMPT', 'TRANSCRIBE'])];
const LOOK = [may('agent', ['READ']), may('expression', ['READ']), may('perspective', ['READ', 'SUBSCRIBE'])];
const app = (capabilities) => ({ appName: 'check', appDesc: 'check', appDomain: 'check.localhost', capabilities });
const grant = async (client, capabilities) => { const auth = app(capabilities); const requestId = await client.agent.requestCapability(auth); return client.agent.generateJwt(requestId, await client.agent.permitCapability(JSON.stringify({ requestId, auth }))); };
const login = async (capabilities) => {
  const c = await mira.agent.sessionChallenge();
  const proof = await yuki.agent.signSessionStatement({ v: 1, purpose: 'login', executor: c.executor, audience: world.mira.url, challenge: c.challenge, client: { kind: 'native' }, issuedAt: Math.floor(Date.now() / 1000) });
  return (await mira.agent.loginWithKey(proof, app(capabilities))).token;
};
/** How the executor answers this sign-in: `yes`, or the number of its refusal.  */
/** A well-formed call that does nothing: the host looks at the form of a call before the right to it. No such server, and no such folder. */
const HARMLESS = { 'ai.addModel': { model: { name: 'none', modelType: 'LLM', endpointId: 'no-such-server', remoteModel: 'none' } }, 'runtime.exportData': { type: 'all', filePath: '/no/such/folder/a.json' }, 'runtime.importData': { type: 'all', filePath: '/no/such/folder/a.json' }, 'runtime.setHostRates': { rates: [] }, 'runtime.logTail': { lines: 1 } };
const answer = async (url, token, type) => new Promise((done) => {
  const ws = new WebSocket(`${url.replace('http', 'ws')}/api/v1/ws?token=${token}`);
  ws.onopen = () => ws.send(JSON.stringify({ id: '1', type, params: HARMLESS[type] ?? {} }));
  ws.onmessage = (m) => { const a = JSON.parse(m.data); if (a.id !== '1') return; ws.close(); done(a.error ? a.error.code : 'yes'); };
  ws.onerror = () => done('no line');
});
/** The call each of the grey ones takes. */
const CALL = {
  'Add and change AI models': 'ai.addModel', 'A relay for calls': 'runtime.config', 'Your data as a file': 'runtime.exportData', 'Read a data file back in': 'runtime.importData', 'Hosting, and the people on it': 'host.policy',
  'What it costs, and what you have left': 'hosting.info', Prices: 'runtime.setHostRates', Wallet: 'runtime.unytStatus', Network: 'runtime.networkMetrics', 'How it starts': 'runtime.config', Log: 'runtime.logTail', 'Start it again': 'runtime.restart',
};
const open = async (name, at, { machine = false, size } = {}) => {
  const p = await person(await browser.newContext({ viewport: size ?? { width: 1440, height: 900 }, colorScheme: 'dark' }), { ...at, one: true, shut: true, strip: true, shots: process.argv[2], name: `${name}-`, query: machine ? 'machine=1' : '' });
  await choose(p.page, 'host');
  await p.until(() => document.querySelectorAll('.layer[open] .way').length > 1, null, 9000);
  await p.page.waitForTimeout(700);
  return p;
};
const read = (p) => p.page.evaluate(() => {
  const main = document.querySelector('.layer[open] .sheet main');
  const groups = [...main.querySelectorAll('[data-card^="lacks "]')].map((c) => ({ title: c.querySelector('h3').textContent, lead: c.querySelector('.csub')?.textContent ?? '', button: c.querySelector('we-button')?.textContent ?? '', rows: [...c.querySelectorAll('li')].map((l) => ({ name: l.querySelector('.sname').textContent, why: l.querySelector('.ssub').textContent, heard: l.textContent, press: l.querySelectorAll('button, a, we-button').length })) }));
  const all = [...main.children];
  return { ways: [...main.querySelectorAll('.way .sname')].map((e) => e.textContent), who: main.querySelector('[data-card=connection]').innerText.replace(/\s+/g, ' '), groups, first: Math.max(...all.filter((e) => e.matches('.ways')).map((e) => all.indexOf(e))) < Math.min(99, ...all.filter((e) => e.matches('[data-card^="lacks "]')).map((e) => all.indexOf(e))), text: main.innerText };
});
const rows = (s, title) => s.groups.find((g) => g.title === title)?.rows ?? [];
/** Every reason is the executor's own: what is grey is refused to this very sign-in. */
const trueReasons = async (who, s, at) => {
  const wrong = [];
  for (const { name } of s.groups.flatMap((g) => g.rows)) if (CALL[name]) { const a = await answer(at.url, at.token, CALL[name]); if (a !== 403) wrong.push([name, CALL[name], a]); }
  ok(`${who}: all that is grey is refused to this sign-in by the host itself`, !wrong.length && s.groups.length > 0, wrong);
  ok(`${who}: nothing in grey can be pressed, and a screen reader hears that it is not available, and why`, s.groups.every((g) => g.rows.every((r) => !r.press && /Not available now\./.test(r.heard) && r.why.length > 20 && r.why.length < 110)), s.groups);
  ok(`${who}: first what can be done, then the rest`, s.first);
  ok(`${who}: “host” and “device”, never node or executor`, !/\b(node|executor)\b/i.test(s.text), s.text.match(/.*\b(node|executor)\b.*/i)?.[0]);
};

// ---- a guest on somebody's host ----
const guest = { url: world.mira.url, token: await login(NOW) };
const g = await open('guest', guest);
const a = await read(g);
ok('a guest: the address, that it is somebody else’s, and the connection', a.who.includes(world.mira.url) && /you are a guest here/.test(a.who) && /Connection/.test(a.who), a.who);
ok('a guest: AI models one may use, and the apps that may act for one', a.ways.includes('AI models') && a.ways.includes('Apps that may use it') && !a.ways.some((w) => /Hosting|How it starts/.test(w)), a.ways);
ok('a guest: what one used and what is left can be read', a.ways.includes('Credits') && (await answer(guest.url, guest.token, 'hosting.info')) === 'yes', a.ways);
ok('a guest: with a host of one’s own one would add models oneself', rows(a, 'With a host of your own').some((r) => r.name === 'Add and change AI models' && /Only who runs this host/.test(r.why)), a.groups);
ok('a guest: the log is in the desktop app, in one sentence', rows(a, 'In the desktop app').some((r) => r.name === 'Log' && r.why === 'Only who runs this host sees its log. In the desktop app you have your own.'), a.groups);
ok('a guest: so are backup, hosting, and to start and stop it', ['Read a data file back in', 'Hosting, and the people on it', 'Start and stop, folder and live log'].every((n) => rows(a, 'In the desktop app').some((r) => r.name === n)) && rows(a, 'With a host of your own').some((r) => r.name === 'Your data as a file'), a.groups);
await trueReasons('a guest', a, guest);
await g.shot('host');
await g.page.locator('.layer[open] [data-card="lacks In the desktop app"]').scrollIntoViewIfNeeded();
await g.shot('host-grey');

// ---- a guest who came to look only ----
const looks = { url: world.mira.url, token: await login(LOOK) };
const l = await open('looks', looks);
const b = await read(l);
ok('who came to look only: some would be there with another sign-in, or nothing is said to be', b.groups.every((x) => x.title !== 'With a new sign-in' || x.button === 'Sign in again to use this'), b.groups);
await trueReasons('who came to look only', b, looks);

// ---- one's own host, over the web ----
const own = { url: world.mira.url, token: await grant(mira, NOW) };
const o = await open('own', own);
const c = await read(o);
ok('one’s own host: it says so', /it is your own host/.test(c.who), c.who);
ok('one’s own host: models are set up from here, so that is not grey', c.ways.includes('AI models') && !c.groups.some((x) => x.rows.some((r) => r.name === 'Add and change AI models')) && (await answer(own.url, own.token, 'ai.addModel')) !== 403, c.groups);
ok('one’s own host: a file with one’s data can be written from here, so that is not grey', c.ways.includes('Backup') && !c.groups.some((x) => x.rows.some((r) => r.name === 'Your data as a file')) && (await answer(own.url, own.token, 'runtime.exportData')) !== 403, [c.ways, c.groups]);
ok('one’s own host: the log is not for a sign-in in a browser, and the desktop app has it', rows(c, 'In the desktop app').some((r) => r.name === 'Log' && /sign-in in a browser/.test(r.why)) && !rows(c, 'With a host of your own').length, c.groups);
await trueReasons('one’s own host', c, own);
await o.shot('host');
await o.page.locator('.layer[open] [data-card="lacks In the desktop app"]').scrollIntoViewIfNeeded();
await o.shot('host-grey');

// ---- one's own host, with a sign-in from before ----
const before = { url: world.mira.url, token: await grant(mira, LOOK) };
const e = await open('before', before);
const d = await read(e);
ok('with an older sign-in the reason is that, with the way to a new one', rows(d, 'With a new sign-in').some((r) => r.name === 'Add and change AI models') && d.groups.find((x) => x.title === 'With a new sign-in')?.button === 'Sign in again to use this', d.groups);
await trueReasons('an older sign-in', d, before);
await e.page.locator('.layer[open] we-button', { hasText: 'Sign in again to use this' }).click();
ok('and it leads there', await e.until(() => document.querySelector('.ad4m dialog').open && !document.querySelector('.layer[open]')));

// ---- the program, with the host on this computer ----
const program = { url: single.url, token: single.admin };
const m = await open('program', program, { machine: true });
const f = await read(m);
ok('the program: it runs the host itself', /this app runs it, on this computer/.test(f.who), f.who);
ok('the program: all of it is there, also start and stop, hosting, the log', ['AI models', 'Backup', 'Hosting, and the people on it', 'Credits', 'How it starts', 'Version and log', 'The program on this computer'].every((w) => f.ways.includes(w)), f.ways);
ok('the program: and nothing in grey', !f.groups.length, f.groups);
ok('the program: first what can be done', f.first);
await m.shot('host');

// ---- on a phone ----
const h = await open('phone', guest, { size: { width: 390, height: 844 } });
ok('on a phone nothing runs off the side', (await h.page.evaluate(() => { const x = document.querySelector('.layer[open]'); return x.scrollWidth - x.clientWidth; })) <= 1);
await h.page.locator('.layer[open] [data-card="lacks In the desktop app"]').scrollIntoViewIfNeeded();
await h.shot('host-grey');
const pale = await h.page.evaluate(() => { const lum = (s) => { const v = s.match(/[\d.]+/g).slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }; const paint = (c) => { const e = document.createElement('canvas').getContext('2d'); e.fillStyle = c; e.fillRect(0, 0, 1, 1); return `rgb(${[...e.getImageData(0, 0, 1, 1).data].slice(0, 3)})`; }; const t = document.querySelector('.greyed .ssub'); const [x, y] = [lum(paint(getComputedStyle(t).color)), lum(paint(getComputedStyle(t.closest('.card')).backgroundColor))]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); });
ok('the grey can be read: 4.5 to 1 at least', pale >= 4.5, pale);
ok('no mistakes on the pages', ![g, l, o, e, m, h].some((p) => p.errors.length), [g, l, o, e, m, h].map((p) => p.errors));
await poll(() => true);
await browser.close();
end();
