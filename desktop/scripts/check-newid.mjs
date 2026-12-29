/**
 * A new identity from the program, where the store wants an email check: the program, its window of the identity, the page
 * `/email` in a browser, the email service of Coasys, and a store that takes no identity without its word. All of it on
 * 127.0.0.1. Two things are not real: the captcha is a page that says yes (the service runs with `CAPTCHA=off`, which it
 * allows only in development and when no mail leaves), and the code is read from the service's log and not from a mail.
 *
 *   TEST_HOME=/tmp/an/empty/folder AD4M_TOOLS=… SITE_REPO=/path/to/identity-services node desktop/scripts/check-newid.mjs [pictures]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import readline from 'node:readline';

import { FOLDER, HOME, launch, left, rpc } from './lib.mjs';
import { toSettings } from '../../scripts/lib.mjs';

const { AD4M_TOOLS: tools, SITE_REPO: repo } = process.env;
if (!tools || !repo) throw new Error('AD4M_TOOLS and SITE_REPO are needed, see the head of this file');
if (existsSync(FOLDER)) throw new Error('TEST_HOME has to be empty');
const root = path.resolve(import.meta.dirname, '../..');
const site = path.join(repo, 'apps/identity-site');
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const { chromium } = createRequire(path.join(root, 'web/package.json'))('playwright');
const { listen, PORTS, SITE, siteListener, startCaptcha } = await import(path.join(site, 'e2e/servers.ts'));
const API = 4394;

let [good, bad] = [0, 0];
const ok = (what, is, more) => { is ? good++ : bad++; console.log(`${is ? 'ok  ' : 'FAIL'} ${what}${is || more === undefined ? '' : `\n     ${JSON.stringify(more).slice(0, 900)}`}`); };
const until = async (f, ms = 20_000) => { for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 100))) { const v = await Promise.resolve().then(f).catch(() => undefined); if (v || Date.now() > end) return v; } };
const ends = [];
const close = async () => { for (const f of ends.reverse()) await Promise.resolve().then(f).catch(() => {}); };
for (const e of ['uncaughtException', 'unhandledRejection']) process.on(e, async (x) => { console.error(x); await close(); process.exit(1); });

// ---- the services of Coasys ----
mkdirSync(`${HOME}/store`, { recursive: true });
const quiet = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', NODE_ENV: '' };
execFileSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', `${HOME}/d1`], { cwd: repo, stdio: 'pipe', env: quiet });
let mail = '';
const worker = spawn('npx', ['wrangler', 'dev', '--port', String(API), '--ip', '127.0.0.1', '--persist-to', `${HOME}/d1`, '--var', 'CAPTCHA:off', '--var', 'VOUCH_START_DELAY_MS:100'], { cwd: repo, env: quiet, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
ends.push(() => process.kill(-worker.pid, 'SIGTERM'));
for (const s of [worker.stdout, worker.stderr]) s.on('data', (d) => (mail += d));
ok('the email service runs', await until(() => fetch(`http://127.0.0.1:${API}/api/vouch/key`).then((r) => r.ok), 60_000), mail.slice(-600));
/** The site and its service are one host, as on dev.coasys.id. The store asks there too. */
let pages = () => {};
const front = await listen(PORTS.site, async (req, res) => {
  if (!req.url.startsWith('/api/')) return pages(req, res);
  const body = []; for await (const c of req) body.push(c);
  const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !['host', 'connection', 'content-length'].includes(k)));
  const r = await fetch(`http://127.0.0.1:${API}${req.url}`, { method: req.method, headers, body: body.length ? Buffer.concat(body) : undefined });
  res.writeHead(r.status, { 'content-type': r.headers.get('content-type') ?? 'application/json' }).end(Buffer.from(await r.arrayBuffer()));
});
ends.push(() => (front.closeAllConnections(), front.close()));
const captcha = await startCaptcha();
ends.push(() => (captcha.closeAllConnections(), captcha.close()));
const store = spawn(`${tools}/identity-store`, ['serve'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, IDENTITY_STORE_DB: `${HOME}/store/s.sqlite`, IDENTITY_STORE_KEY: `${HOME}/store/key`, IDENTITY_STORE_LISTEN: '127.0.0.1:4395', POW_BITS: '8', IDENTITY_BURST: '1000', CORS_ORIGINS: SITE, IDENTITY_SERVICES: SITE, VOUCH_CREDENTIAL: 'dev-store-credential', VOUCH_REQUIRED: 'true' } });
ends.push(() => store.kill());
const [, storeUrl, storeKey] = await new Promise((done) => readline.createInterface({ input: store.stdout }).on('line', (l) => { const m = /listening on (\S+) store-key (\S+)/.exec(l); if (m) done(m); }));
const dist = `${HOME}/site`;
execFileSync('npx', ['vite', 'build', '--outDir', dist, '--emptyOutDir'], { cwd: site, stdio: 'pipe', env: { ...quiet, COASYS_ENV: 'e2e', COASYS_E2E_ENDPOINTS: JSON.stringify({ store: storeUrl, storeKey: `did:key:${storeKey}`, identityServices: SITE }) } });
pages = siteListener(dist);

// ---- the program: its folder is made, then its universe is told where the services are, as the one of development is ----
const flags = ['--ozone-platform=headless', '--password-store=basic'];
const env = { COASYS_BROWSER_STORE: `${storeUrl} ${storeKey}` };
const up = (d) => until(() => d.page.evaluate(() => window.coasysHost.state().then((s) => s.phase === 'running' && s)), 120_000);
let desk = await launch(env, flags);
await up(desk);
await desk.app.close();
const seed = path.join(FOLDER, 'node/mainnet_seed.seed');
writeFileSync(seed, JSON.stringify({ ...JSON.parse(readFileSync(seed, 'utf8')), identityServices: SITE }));
desk = await launch(env, flags);
ends.push(() => desk.app.close());
await up(desk);
const { app, page } = desk;
await page.setViewportSize({ width: 1440, height: 900 });
ok('the node knows the services', (await rpc(page, 'runtime.info')).universe?.identityServices?.startsWith(SITE), (await rpc(page, 'runtime.info')).universe);
await page.locator('.gate button', { hasText: 'Got it' }).click({ timeout: 3000 }).catch(() => {});
await app.evaluate(({ shell }) => { globalThis.opened = []; shell.openExternal = async (u) => void globalThis.opened.push(u); });
const opened = () => app.evaluate(() => globalThis.opened);
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium' });
ends.push(() => browser.close());
const person = await browser.newContext({ viewport: { width: 1100, height: 800 } });
const see = (p, name) => shots && p.screenshot({ path: `${shots}/${name}.png` }).catch(() => {});

/** From the press to the words written and confirmed: the window of the identity then waits for the browser. */
async function begin() {
  const [box] = await Promise.all([app.waitForEvent('window', { timeout: 15_000 }), page.locator('[data-act="Make a new identity"]').first().click()]);
  await box.setViewportSize({ width: 520, height: 900 });
  let words;
  await until(async () => {
    if (await box.getByText('Go on in your browser').count()) return true;
    const shown = await box.locator('div.word').allInnerTexts();
    if (shown.length === 12) { words = shown.map((w) => w.replace(/^\s*\d+\s*/, '').trim()); await box.locator('input[type=checkbox]').check(); await box.locator('button', { hasText: 'Continue' }).click(); await box.waitForTimeout(300); }
    else if ((await box.locator('input[type=text]').count()) === 2) { const l = (await box.locator('label').allInnerTexts()).map((t) => Number(/\d+/.exec(t)[0])); for (const i of [0, 1]) await box.locator('input[type=text]').nth(i).fill(words[l[i] - 1]); await box.locator('button', { hasText: 'Confirm' }).click(); await box.waitForTimeout(300); }
    return false;
  }, 40_000);
  return { box, words };
}
const status = () => rpc(page, 'identity.status');

// ---- before there is one: what somebody makes without ----
const first = page.locator('.guide [data-step="who"]');
const asked = await first.innerText();
ok('the first question says what goes without an identity, and where one is made later', /Without an identity you can begin at once/.test(asked) && /behind your picture/.test(asked) && /checks your email/.test(asked), asked);
await see(page, '0-the-first-question');
const agent = (await rpc(page, 'agent.get')).did;
const space = await rpc(page, 'perspective.create', { name: 'Before' });

// ---- she stops on the page ----
let { box } = await begin();
ok('after the words the window says to go on in the browser', await box.getByText('Go on in your browser').isVisible(), await box.locator('body').innerText());
ok('and the words are gone from the window', (await box.locator('input, .word').count()) === 0 && (await box.locator('h1').count()) === 1, await box.locator('body').innerText());
await see(box, '1-go-on-in-your-browser');
let [url] = (await until(async () => { const l = await opened(); return l.length && l; })) ?? [];
ok('and the page of Coasys ID was opened by the program, once', url?.startsWith(`${SITE}/email?did=`) && (await opened()).length === 1, await opened());
ok('its address is nowhere in the log', !readFileSync(path.join(FOLDER, 'logs/ad4m.log'), 'utf8').includes(new URL(url).searchParams.get('state')));
let tab = await person.newPage();
await tab.goto(url);
await see(tab, '2-the-page');
await tab.getByRole('button', { name: 'Stop' }).click();
ok('“Stop” there ends it here, and says so', await until(() => box.getByText('was cancelled').count(), 8000), box.isClosed() ? 'closed' : await box.locator('body').innerText());
await box.close().catch(() => {});
ok('no identity was made', !(await status()).did);
await tab.close();

// ---- she begins without one, and makes it later from where the first question said ----
await page.locator('.guide [data-guide="next"]').click();
await page.evaluate(() => localStorage.setItem('guide', 'over'));
await page.reload();
await toSettings(page);
await page.locator('.frame.current .sheet nav button', { hasText: 'Your identity' }).click();
await page.waitForTimeout(800);
ok('in the settings, under “Your identity”, one can be made', (await page.locator('.frame.current .sheet main [data-act="Make a new identity"]').count()) === 1, await page.locator('.frame.current .sheet main').innerText());
await see(page, '1-later');

// ---- the whole way ----
await app.evaluate(() => { globalThis.opened = []; });
await page.waitForTimeout(800);
const second = await begin();
box = second.box;
await box.getByRole('button', { name: 'Open the page again' }).click();
const twice = await until(async () => { const l = await opened(); return l.length === 2 && l; });
ok('“Open the page again” opens the same one', twice && twice[0] === twice[1], await opened());
tab = await person.newPage();
await tab.goto(twice[1]);
await tab.getByRole('button', { name: 'Continue' }).click();
await tab.getByLabel('Email address').fill('ada@example.org');
await tab.getByText('Check complete.').waitFor({ timeout: 15_000 }).catch(() => {});
await see(tab, '3-email-and-captcha');
mail = '';
await tab.keyboard.press('Enter');
await tab.getByLabel('Code').waitFor({ timeout: 15_000 });
const code = await until(() => /\b(\d{6})\b/.exec(mail.replace(/\u001b\[[\d;]*m/g, ''))?.[1]);
ok('a code is sent to the address', Boolean(code), mail.slice(-600));
await tab.getByLabel('Code').fill('000000' === code ? '111111' : '000000');
await tab.getByRole('button', { name: 'Continue' }).click();
ok('a wrong code gets nobody in', await until(async () => /not right|wrong|try/i.test(await tab.locator('main').innerText()), 8000) && !(await status()).did, await tab.locator('main').innerText());
await tab.getByLabel('Code').fill(code);
await tab.getByRole('button', { name: 'Continue' }).click();
ok('the browser says that it is done', await until(async () => /close this window/i.test(await tab.locator('body').innerText()), 10_000), [tab.url().split('?')[0], await tab.locator('body').innerText()]);
await see(tab, '4-done-in-the-browser');
await until(() => box.locator('input[type=password]').count());
ok('and the window went on by itself, to the passphrase', (await box.locator('input[type=password]').count()) > 0, await box.locator('body').innerText());
await see(box, '5-passphrase');
await until(async () => {
  if (box.isClosed()) return true;
  const secret = box.locator('input[type=password]');
  for (let i = 0; i < (await secret.count()); i++) await secret.nth(i).fill('a long passphrase of mine');
  await see(box, '6-end');
  await box.locator('button.primary').first().click({ timeout: 1500 });
  return false;
}, 40_000);
const me = await until(async () => { const s = await status(); return s.did && s; });
ok('the identity is made, and this computer is its device', /^did:scid:/.test(me?.did ?? '') && Boolean(me.keyId), await status());
const log = await (await fetch(`${storeUrl}/v1/logs/${me?.did.split(':').pop()}`)).json();
ok('the store has it, which takes none without the email check', log.events?.length >= 1, log);
await page.waitForTimeout(1200);
await see(page, '7-the-guide-after');
ok('who made the things from before is the same one still', (await rpc(page, 'agent.get')).did === agent && (await rpc(page, 'perspective.all')).some((p) => p.uuid === (space.uuid ?? space)), [agent, (await rpc(page, 'agent.get')).did]);

// ---- the same address once more is told so on the page, not in the program ----
await close();
await until(() => left().length === 0, 8000);
ok('nothing is left running', left().length === 0, left());
console.log(`${good} good, ${bad} bad`);
process.exit(bad ? 1 : 0);
