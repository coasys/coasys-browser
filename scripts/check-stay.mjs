/**
 * Who is connected stays connected: after a reload, in a new tab beside one that is, and when the node is away for a
 * moment. Who logs out is forgotten, in every tab. The page of coasys.id is answered by this script, as in `check-door.mjs`;
 * the executor, the session and its end are the real ones.
 *
 *   AD4M_TOOLS=… AD4M_SITE=… AD4M_WORLD=/empty/folder PORT=4395 AD4M_PORT=14395 node scripts/check-stay.mjs [folder for pictures]
 */
import { spawn } from 'node:child_process';
import { existsSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll } from './lib.mjs';
import { identityWorld } from './identity-world.mjs';
const { ok, end } = counter();
const id = await identityWorld();
const { world } = id;
const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
let asked = 0;
await context.exposeBinding('sign', (_, m, origin) => (asked++, id.answer(m, origin)));
await context.route('https://dev.coasys.id/**', (route) => route.fulfill({ contentType: 'text/html', body: `<script>
  addEventListener('message', async (e) => opener.postMessage(await sign(e.data, e.origin), e.origin)); opener.postMessage({ type: 'ready' }, '*');
</script>` }));

// ---- the node, away and back: the same program with the same folder ----
const file = `${process.env.AD4M_WORLD}/world.json`;
const pid = () => JSON.parse(readFileSync(file, 'utf8')).pid;
const [bin, ...args] = readFileSync(`/proc/${pid()}/cmdline`, 'utf8').split('\0').filter(Boolean);
const dir = process.env.AD4M_WORLD;
const env = { ...id.env, HOME: dir, AD4M_UNIVERSE: 'local', XDG_DATA_HOME: `${dir}/xdg`, AD4M_ADMIN_CREDENTIAL: world.admin };
const gone = (p) => !existsSync(`/proc/${p}`) || / Z /.test(readFileSync(`/proc/${p}/stat`, 'utf8'));
const away = async () => { const p = pid(); process.kill(p, 'SIGTERM'); if (!(await poll(() => gone(p), 8000))) process.kill(p, 'SIGKILL'), await poll(() => gone(p)); };
const back = async () => {
  const log = openSync(`${process.env.AD4M_WORLD}/again.log`, 'a', 0o600);
  const child = spawn(bin, args, { env, stdio: ['ignore', log, log], detached: true });
  child.unref();
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), pid: child.pid }), { mode: 0o600 });
  await poll(() => fetch(world.url).then(() => true, () => false), 60000);
  const client = new Ad4mClient(world.url, world.admin);
  await client.agent.unlock('throwaway');
  client.close();
};

context.setDefaultTimeout(6000);
const said = [];
const listen = (page) => (page.on('console', (m) => said.push(m.text())), page.on('framenavigated', (f) => said.push(f.url())));
const isIn = (p, ms = 8000) => p.until(() => window.node?.caller && window.browser.world.node.endsWith('/node|'), null, ms);
const isOut = (p) => p.until(() => window.browser && !window.node && document.querySelector('.ad4m .open')?.textContent === 'Connect AD4M');
const token = (p) => p.page.evaluate(() => window.node?.rpc.token);
const holds = (p, t) => p.page.evaluate((x) => [JSON.stringify({ ...sessionStorage }).includes(x), JSON.stringify({ ...localStorage }).includes(x) || document.cookie.includes(x)], t);
const dead = (t) => new Promise((r) => { const ws = new WebSocket(`${world.url.replace('http', 'ws')}/api/v1/ws?token=${t}`); ws.onclose = ws.onerror = () => r(true); ws.onopen = () => ws.send(JSON.stringify({ id: '1', type: 'perspective.all', params: {} })); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === '1') r(Boolean(d.error)); }; setTimeout(() => r(false), 3000); });
const dialog = (p) => p.page.evaluate(() => document.querySelector('.ad4m dialog').open || document.querySelector('.ad4m .open').click());
const connect = async (p) => { await dialog(p); await p.page.locator('.ad4m button[name=write]').click(); return isIn(p); };
const leave = async (p) => { await dialog(p); await p.page.locator('.ad4m button[name=leave]').click(); };

const a = await person(context, { url: world.url, shots: process.argv[2] });
listen(a.page);
ok('connected with the sign-in', await connect(a), await a.page.locator('.ad4m output').textContent());
const first = await token(a);

// ---- a reload ----
await a.page.reload();
ok('after a reload it is connected, and nobody was asked again', (await isIn(a)) && asked === 1 && (await token(a)) === first, [asked, await a.page.locator('.ad4m .open').textContent()]);
await a.shot('stay-reload');
ok('the token is kept for this tab only: not in what all tabs share, not in a cookie', JSON.stringify(await holds(a, first)) === '[true,false]', await holds(a, first));
// A token counts in whole seconds: renewed within the one it was made in, it is the same token.
await a.page.waitForTimeout(1100);
ok('it can still be renewed', await a.page.evaluate(() => window.door?.renewNow().then(() => true, (e) => String(e))) === true);
const second = await token(a);
ok('and after another reload the new token is the one in use', second !== first && (await a.page.reload(), await isIn(a)) && (await token(a)) === second);

// ---- a new tab ----
const b = await person(context, { url: world.url });
listen(b.page);
ok('a new tab beside it is connected too', (await isIn(b)) && (await token(b)) === second && asked === 2, asked);
await b.page.evaluate(() => window.door?.renewNow());
ok('what one tab renews the other has', await poll(async () => (await token(a)) !== second && (await token(a)) === (await token(b))));

// ---- the node is away for a moment ----
await away();
await a.page.reload();
ok('with the node away it says that it waits', await a.until(() => /Waiting for your node/.test(document.querySelector('.ad4m .open')?.textContent), null, 10000), await a.page.locator('.ad4m .open').textContent());
await dialog(a);
ok('which node, and that one can leave', await a.until((h) => document.querySelector('.ad4m output').textContent.includes(h) && !document.querySelector('.ad4m button[name=leave]').hidden, new URL(world.url).host, 10000), await a.page.locator('.ad4m output').textContent());
await a.shot('stay-away');
await back();
ok('and connects when it is back, without a sign-in', (await isIn(a, 60000)) && asked === 3, [asked, await a.page.locator('.ad4m output').textContent()]);

// ---- log out ----
const last = await token(a);
await isIn(b, 40000);
await leave(a);
ok('who logs out is out', await isOut(a));
ok('in the other tab as well', await isOut(b));
ok('no tab holds the token', JSON.stringify([await holds(a, last), await holds(b, last)]) === '[[false,false],[false,false]]');
ok('the node takes it no more', await poll(() => dead(last)));
await Promise.all([a.page.reload(), b.page.reload()]);
await a.page.waitForTimeout(2500);
ok('and a reload does not bring it back', (await isOut(a)) && (await isOut(b)));

// ---- log out while the node is away, and a session that ended at the node ----
ok('connected once more', await connect(a));
const third = await token(a);
await a.page.evaluate(() => void window.node.rpc.call('user.logout', {}).catch(() => {}));
await poll(() => dead(third));
await a.page.reload();
ok('a session the node ended is forgotten at the next load, and it is said', (await isOut(a)) && !(await holds(a, third))[0] && (await a.until(() => /Your session ended/.test(document.querySelector('.ad4m output').textContent))), await a.page.locator('.ad4m output').textContent());
ok('connected again', await connect(a));
const fourth = await token(a);
await away();
await a.page.reload();
await a.until(() => /Waiting for your node/.test(document.querySelector('.ad4m .open')?.textContent), null, 10000);
await leave(a);
ok('one can log out while the node is away', (await isOut(a)) && !(await holds(a, fourth))[0]);
ok('and is told that the node does not know yet', await a.until(() => /did not answer/.test(document.querySelector('.ad4m output').textContent), null, 10000), await a.page.locator('.ad4m output').textContent());
await a.page.reload();
await back();
await a.page.waitForTimeout(2500);
ok('when the node is back the page stays out', await isOut(a));

ok('no token in an address of the page or a line of the console', ![first, second, last, third, fourth].some((t) => said.some((s) => s.includes(t) && !/WebSocket connection to/.test(s))), said.filter((s) => /token|eyJ/.test(s)).map((s) => s.slice(0, 80)));
ok('no errors in the page', a.errors.length + b.errors.length === 0, [a.errors, b.errors]);
await browser.close();
await id.stop();
end();
