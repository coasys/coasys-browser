/**
 * The two ways to one's own node that work on dev.coasys.id, where the program can not make an ID itself (its email check
 * has no captcha): the ID is made on the site, in a browser on this computer, with the switch `?coasys-any-device=1`.
 *
 *   A  the node is opened for others, and its own person joins it from the page like a guest
 *   B  the ID is brought into the program with its 12 words, and the page signs in to the same agent
 *
 * Takes what `check-connect.mjs` takes: TEST_HOME, AD4M_TOOLS, SITE_REPO.
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import readline from 'node:readline';

import { ceremony, FOLDER, HOME, launch, left, rpc } from './lib.mjs';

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
const pages = await import(path.join(site, 'e2e/pages.ts'));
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

// ---- the program, without an ID ----
const flags = ['--ozone-platform=headless', '--password-store=basic'];
const desk = await launch({ COASYS_BROWSER_STORE: `${storeUrl} ${storeKey}` }, flags);
ends.push(() => desk.app.close());
desk.app.on('window', (w) => void w.setViewportSize({ width: 520, height: 900 }).catch(() => {}));
const d = desk.page;
await d.setViewportSize({ width: 1440, height: 900 });
const now = await until(() => d.evaluate(() => window.coasysHost.state().then((s) => s.phase === 'running' && s)), 90_000);
const node = now.access.url;
await d.locator('.gate button', { hasText: 'Got it' }).click({ timeout: 3000 }).catch(() => {});
await rpc(d, 'perspective.create', { name: 'Only at home' });

const browser = await chromium.launch({ executablePath: '/usr/bin/chromium' });
ends.push(() => browser.close());
const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const see = async (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
let words;
{
  const p = await c.newPage();
  await p.goto(`${SITE}/create?coasys-any-device=1`);
  words = (await pages.createIdentity(p)).map((w) => w.trim());
  ok('an ID is made on the site, on this computer', words.length === 12, words.length);
  await p.close();
}
/** From the page through the window of Connect to the node, saying yes to every step. Answers how it ended and what was asked. */
async function signIn(shot) {
  const page = await c.newPage();
  await page.goto(`${base}/#node=${node}`);
  await page.locator('.ad4m dialog[open]').waitFor();
  await page.waitForTimeout(400);
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.locator('.ad4m button[name=write]').click()]);
  const steps = [];
  let how = '';
  await until(async () => {
    if (/spaces/.test(await page.locator('.ad4m .open').textContent())) return (how = 'in');
    if (popup.isClosed()) return false;
    const title = (await popup.locator('h1').first().innerText({ timeout: 500 })).trim();
    if (steps.at(-1) !== title) steps.push(title), await see(popup, `${shot}-${steps.length}`);
    if (/Could not|Can.t join/.test(title)) return (how = await popup.locator('main').innerText());
    const soon = { timeout: 700 };
    const box = popup.getByRole('checkbox');
    const radio = popup.locator(`input[type=radio][value="${node}"]`);
    if (await box.count()) await box.check(soon), await popup.getByRole('button', { name: /^(Continue|Add this host)$/ }).click(soon);
    else if (await radio.count()) await radio.check(soon), await popup.getByRole('button', { name: 'Sign in', exact: true }).click(soon);
    return false;
  }, 60_000);
  await page.waitForTimeout(1500);
  const text = await page.locator('.stage').innerText();
  await see(page, `${shot}-page`);
  await popup.close().catch(() => {});
  return { page, how, steps, text };
}

// ---- A: as a guest of one's own node ----
let r = await signIn('a0');
ok('A: while the node is closed it says no', /not take|other people|taking new/i.test(r.how), [r.how, r.steps]);
await r.page.close();
await rpc(d, 'user.setMultiUserEnabled', { enabled: true });
await rpc(d, 'host.setPolicy', { signup: 'anyone' });
r = await signIn('a1');
ok(`A: opened for everybody, the page joins and is in: ${r.steps.join(' > ')}`, r.how === 'in', [r.how, r.steps]);
ok('A: that is an agent of its own: the spaces of the program are not there', !/Only at home/.test(r.text), r.text);
ok('A: the node has one guest', (await rpc(d, 'host.tenants')).length === 1);
await r.page.close();

// ---- B: the same ID in the program ----
await d.locator('[data-act="Restore your ID"]').first().waitFor();
const back = await ceremony(desk.app, d, 'Restore your ID', { words, shot: (box, i) => shots && box.screenshot({ path: `${shots}/b-id-${i}.png` }).catch(() => {}) });
const status = await until(async () => { const s = await rpc(d, 'identity.status'); return s.did && s; });
ok(`B: the 12 words bring the ID into the program: ${back.seen.join(' > ')}`, Boolean(status), await rpc(d, 'identity.status'));
r = await signIn('b1');
console.log(`     B, before the words are typed on the site again: ${r.how === 'in' ? 'in' : r.how.replace(/\s+/g, ' ').slice(0, 200)} (${r.steps.join(' > ')})`);
await r.page.close();
if (r.how !== 'in' || !/Only at home/.test(r.text)) {
  const p = await c.newPage();
  await p.goto(`${SITE}/restore?coasys-any-device=1`);
  await p.waitForTimeout(1500);
  await see(p, 'b2-restore');
  const field = p.getByLabel('12 words');
  if (!(await field.count())) console.log(`     the site: ${(await p.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 400)}`);
  else {
    await field.fill(words.join(' '));
    await p.getByRole('button', { name: 'Restore my ID', exact: true }).click();
    await p.getByRole('button', { name: /still have it/ }).click({ timeout: 20_000 });
    await p.waitForTimeout(3000);
    await see(p, 'b3-restored');
  }
  await p.close();
  r = await signIn('b4');
}
ok(`B: the page is in: ${r.steps.join(' > ')}`, r.how === 'in', [r.how, r.steps]);
ok('B: and shows what is in the program', /Only at home/.test(r.text), r.text);
await close();
await until(() => left().length === 0, 8000);
console.log(`${good} good, ${bad} bad`);
process.exit(bad ? 1 : 0);
