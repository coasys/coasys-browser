/**
 * The page in a web browser signs in to the node of the program on the same computer, and then somebody else does:
 * the program (Electron) with its own node, the built site of coasys.id, a real identity store, a phone and two
 * computers' browsers of their own. All of it on 127.0.0.1, with identities made here and thrown away.
 *
 *   TEST_HOME=/tmp/an/empty/folder AD4M_TOOLS=… SITE_REPO=/path/to/identity-services node desktop/scripts/check-connect.mjs [pictures]
 *
 *   AD4M_TOOLS   folder of the built `identity-store` and `examples/holder`
 *   SITE_REPO    a checkout of identity-services with its packages installed. Its ports 4400 and 4412 have to be free.
 *   APP          the packed program, otherwise the one in this folder is started
 *
 * What it does not show: the question of Chrome whether an https page may reach this computer. Everything here is http.
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import readline from 'node:readline';

import { FOLDER, HOME, launch, left, rpc } from './lib.mjs';

const { AD4M_TOOLS: tools, SITE_REPO: repo } = process.env;
if (!tools || !repo) throw new Error('AD4M_TOOLS and SITE_REPO are needed, see the head of this file');
if (existsSync(FOLDER)) throw new Error('TEST_HOME has to be empty');
const root = path.resolve(import.meta.dirname, '../..');
const site = path.join(repo, 'apps/identity-site');
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const { chromium } = createRequire(path.join(root, 'web/package.json'))('playwright');
const decodeQR = (await import(createRequire(path.join(site, 'package.json')).resolve('qr/decode.js'))).default;
const { listen, PORTS, SITE, siteWithVouch, startCaptcha } = await import(path.join(site, 'e2e/servers.ts'));
const PAGE = Number(process.env.PORT ?? 4391);
const base = `http://127.0.0.1:${PAGE}`;

let [good, bad] = [0, 0];
const ok = (what, is, more) => { is ? good++ : bad++; console.log(`${is ? 'ok  ' : 'FAIL'} ${what}${is || more === undefined ? '' : `\n     ${JSON.stringify(more).slice(0, 900)}`}`); };
const until = async (f, ms = 20_000) => { for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 100))) { const v = await Promise.resolve().then(f).catch(() => undefined); if (v || Date.now() > end) return v; } };
const ends = [];
const close = async () => { for (const f of ends.reverse()) await Promise.resolve().then(f).catch(() => {}); };
process.on('uncaughtException', async (e) => { console.error(e); await close(); process.exit(1); });
process.on('unhandledRejection', async (e) => { console.error(e); await close(); process.exit(1); });

// ---- the store, the site and the page ----
mkdirSync(`${HOME}/store`, { recursive: true });
const storePort = PAGE + 1;
const store = spawn(`${tools}/identity-store`, ['serve'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, IDENTITY_STORE_DB: `${HOME}/store/s.sqlite`, IDENTITY_STORE_KEY: `${HOME}/store/key`, IDENTITY_STORE_LISTEN: `127.0.0.1:${storePort}`, POW_BITS: '8', IDENTITY_BURST: '1000', CORS_ORIGINS: SITE } });
ends.push(() => store.kill());
const [, storeUrl, storeKey] = await new Promise((done) => readline.createInterface({ input: store.stdout }).on('line', (l) => { const m = /listening on (\S+) store-key (\S+)/.exec(l); if (m) done(m); }));
const dist = `${HOME}/site`;
// The list of apps stays empty: the page has to come in as one that nobody listed, as on dev.coasys.id.
execFileSync('npx', ['vite', 'build', '--outDir', dist, '--emptyOutDir'], { cwd: site, stdio: 'pipe', env: { ...process.env, NODE_ENV: '', COASYS_ENV: 'e2e', COASYS_E2E_ENDPOINTS: JSON.stringify({ store: storeUrl, storeKey: `did:key:${storeKey}`, identityServices: SITE, unlistedApps: true, apps: {} }) } });
const vite = path.join(root, 'web/node_modules/vite/bin/vite.js');
execFileSync(process.execPath, [vite, 'build', '--outDir', `${HOME}/page`, '--emptyOutDir', '--logLevel', 'error'], { cwd: path.join(root, 'web'), stdio: 'inherit', env: { ...process.env, VITE_CONNECT: SITE } });
const served = spawn(process.execPath, [vite, 'preview', '--outDir', `${HOME}/page`, '--logLevel', 'error'], { cwd: path.join(root, 'web'), stdio: 'inherit', env: { ...process.env, PORT: String(PAGE) } });
ends.push(() => served.kill());
for (const s of [await startCaptcha(), await listen(PORTS.site, siteWithVouch(dist))]) ends.push(() => (s.closeAllConnections(), s.close()));
await until(() => fetch(base).then((r) => r.ok));

// ---- the program: once to make its folder, then with the store of this check ----
const flags = ['--ozone-platform=headless', '--password-store=basic'];
const running = (page) => until(() => page.evaluate(() => window.coasysHost.state().then((s) => s.phase === 'running' && s)), 90_000);
let desk = await launch({}, flags);
await running(desk.page);
await desk.app.close();
const file = path.join(FOLDER, 'node-settings.json');
writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), identity: { storeUrl, storeKeys: [storeKey] } }));
desk = await launch({}, flags);
ends.push(() => desk.app.close());
const now = await running(desk.page);
const node = now?.access?.url;
ok(`the program runs its node at ${node}`, Boolean(node), now);
await rpc(desk.page, 'perspective.create', { name: 'Only at home' });

// ---- the owner has an ID, and the node is one of their devices ----
// The window of the program does this with the phone. Here AD4M's test holder does it: the same calls to the node.
const holder = spawn(`${tools}/examples/holder`, [], { stdio: ['pipe', 'pipe', 'inherit'] });
ends.push(() => holder.kill());
const answers = readline.createInterface({ input: holder.stdout })[Symbol.asyncIterator]();
const ask = async (m) => { holder.stdin.write(`${JSON.stringify(m)}\n`); const a = JSON.parse((await answers.next()).value); if (a?.error) throw new Error(a.error); return a; };
await ask({ cmd: 'connect', url: node, token: now.access.token });
const { did, words } = await ask({ cmd: 'create', name: 'My computer' });
ok('the node is a device of the ID', Boolean(did && words));

// ---- a phone with that ID, and a browser on the computer that is linked from it ----
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium' });
ends.push(() => browser.close());
const said = [];
const context = async (o) => { const c = await browser.newContext(o); c.on('console', (m) => ['error', 'warning'].includes(m.type()) && said.push(m.text().slice(0, 300))); return c; };
const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' };
const phone = await context(mobile);
const wide = { viewport: { width: 1280, height: 800 } };
const computer = await context(wide);
const see = async (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const press = (page, name, exact = true) => page.getByRole('button', { name, exact }).click();
{
  const p = await phone.newPage();
  await p.goto(`${SITE}/restore`);
  await p.getByLabel('12 words').fill(Array.isArray(words) ? words.join(' ') : words);
  await press(p, 'Restore my ID');
  await p.getByRole('button', { name: /still have it/ }).click({ timeout: 20_000 }).catch(async (e) => { console.log(await p.locator('main').innerText()); throw e; });
  await p.waitForTimeout(3000);
  await see(p, '01-phone-has-the-id');
  await p.close();
}
async function pixels(page) {
  const png = (await page.locator('img.qr').screenshot()).toString('base64');
  const canvas = await page.context().newPage();
  const { size, data } = await canvas.evaluate(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const e = document.createElement('canvas'); e.width = e.height = 720; const c = e.getContext('2d'); c.fillStyle = '#ccc'; c.fillRect(0, 0, 720, 720); c.drawImage(i, 60, 60, 600, 600); return { size: 720, data: [...c.getImageData(0, 0, 720, 720).data] }; }, png);
  await canvas.close();
  return decodeQR({ width: size, height: size, data: Uint8ClampedArray.from(data) });
}
/** The phone's side of the window of Connect in a browser without a key. */
async function link(popup) {
  await popup.locator('img.qr').waitFor({ timeout: 30_000 });
  const p = await phone.newPage();
  await p.goto(await pixels(popup));
  await p.getByRole('button', { name: /in front of me/ }).click();
  await popup.getByRole('button', { name: 'Yes, it is mine' }).click();
  await p.getByLabel('Code on the computer').fill(await popup.locator('.match').textContent());
  await press(p, 'Add this browser');
  await p.getByText('Browser added').waitFor({ timeout: 20_000 });
  await p.close();
}
/** Presses Connect on the page, and says yes to an app nobody listed. */
async function door(c, address = '') {
  const page = await c.newPage();
  await page.goto(`${base}/${address}`);
  if (!address) await page.locator('.ad4m .open').click();
  await page.locator('.ad4m dialog[open]').waitFor();
  await page.waitForTimeout(400);
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.locator('.ad4m button[name=write]').click()]);
  return { page, popup };
}
const known = async (popup) => { await popup.getByRole('checkbox').check(); await press(popup, 'Continue'); };

{
  // ---- the page, sent by the program with its address ----
  const { page, popup } = await door(computer, `#node=${node}`);
  ok('the page says which node it is about', (await page.locator('.ad4m .near').innerText()).includes(node));
  await see(page, '02-page-knows-the-node');
  await popup.getByText('Coasys does not know this app').waitFor({ timeout: 20_000 });
  await see(popup, '03-not-a-listed-app');
  await known(popup);
  await link(popup);
  ok('a browser with no key gets one from the phone in the same window', true);
  await popup.locator(`input[value="${node}"]`).waitFor({ timeout: 30_000 }).catch(() => {});
  await see(popup, '04-choose-the-node');
  const picked = popup.locator(`input[value="${node}"]`);
  ok('the node is offered, and not picked for anybody', (await picked.count()) === 1 && !(await picked.isChecked()), await popup.locator('main').innerText());
  await picked.check();
  await press(popup, 'Sign in');
  await popup.getByText('This host is not in your list').waitFor({ timeout: 10_000 });
  await see(popup, '05-not-in-your-list');
  await known(popup);
  const inside = await until(async () => /spaces/.test(await page.locator('.ad4m .open').textContent()), 30_000);
  ok('signed in at the node of the program', inside, [await page.locator('.ad4m output').textContent(), popup.isClosed() ? '' : await popup.locator('main').innerText(), said.slice(-5)]);
  await page.waitForTimeout(1500);
  await see(page, '06-signed-in');
  const text = await page.locator('.stage').innerText();
  ok('and there is what is in the program', text.includes('Only at home'), text.slice(0, 500));
  const apps = await rpc(desk.page, 'agent.getApps');
  console.log(`     apps at the node: ${JSON.stringify(apps).slice(0, 500)}`);
  // Something written in the page is in the program.
  await page.locator('.tray [data-kind="new notes"]').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('From the web');
  await page.keyboard.press('Enter');
  ok('a space made in the page is there in the program', await until(async () => (await rpc(desk.page, 'perspective.all')).some((p) => p.name === 'From the web')), await page.locator('.stage').innerText().catch(() => ''));
  await page.waitForTimeout(1200);
  await see(page, '07-a-space-from-the-web');
  await page.close();
}
console.log(`     what the pages said: ${JSON.stringify([...new Set(said)].slice(0, 8))}`);
await close();
await until(() => left().length === 0, 8000);
ok('nothing is left running', left().length === 0, left());
console.log(`${good} good, ${bad} bad`);
process.exit(bad ? 1 : 0);
