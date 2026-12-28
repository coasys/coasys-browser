/**
 * The page in a web browser signs in to the node of the program on the same computer, and then somebody else does:
 * the program (Electron) with its own node, the built site of coasys.id, a real identity store, a phone and two
 * computers' browsers of their own. All of it on 127.0.0.1, with identities made here and thrown away.
 *
 *   TEST_HOME=/tmp/an/empty/folder AD4M_TOOLS=… SITE_REPO=/path/to/identity-services node desktop/scripts/check-connect.mjs [pictures]
 *
 *   AD4M_TOOLS   folder of the built `identity-store`
 *   SITE_REPO    a checkout of identity-services with its packages installed. Its ports 4400 and 4412 have to be free.
 *   APP          the packed program, otherwise the one in this folder is started
 *
 * What it does not show: the question of Chrome whether an https page may reach this computer. Everything here is http.
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import readline from 'node:readline';

import { ceremony, FOLDER, HOME, HOME_READY, launch, left, rpc } from './lib.mjs';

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

// ---- the program, with the store of this check, and the owner's ID made in its own window ----
// The certificate of this check is signed by nobody.
const flags = ['--ozone-platform=headless', '--password-store=basic', '--ignore-certificate-errors'];
const desk = await launch({ COASYS_BROWSER_STORE: `${storeUrl} ${storeKey}` }, flags);
ends.push(() => desk.app.close());
const now = await until(() => desk.page.evaluate(() => window.coasysHost.state().then((s) => s.phase === 'running' && s)), 90_000);
const node = now?.access?.url;
ok(`the program runs its node at ${node}`, Boolean(node), now);
await desk.page.locator('[data-act="Make a new identity"]').first().waitFor({ timeout: 20_000 });
// Without a keyring it says so, on top of the buttons.
await desk.page.setViewportSize({ width: 1440, height: 900 });
await desk.page.locator('.gate button', { hasText: 'Got it' }).click({ timeout: 3000 }).catch(() => {});
// Without a screen a second window has no size of its own.
desk.app.on('window', (w) => void w.setViewportSize({ width: 520, height: 900 }).catch(() => {}));
const { words, seen } = await ceremony(desk.app, desk.page, 'Make a new identity', { shot: (box, i) => shots && box.screenshot({ path: `${shots}/00-id-${i}.png` }).catch(() => {}) });
const person = await until(() => desk.page.evaluate(() => window.coasysHost.state().then((s) => s.person?.did && s.person)));
ok('the owner has an ID, and the node is one of its devices', words?.length === 12 && Boolean(person?.did), [person, seen]);
if (!person?.did) { console.log((await desk.page.evaluate(() => window.coasysHost.lines(400))).filter((l) => /this app|identity|custody/i.test(l)).slice(-15).join('\n')); await close(); process.exit(1); }
await rpc(desk.page, 'perspective.create', { name: 'Only at home' });
await desk.page.evaluate(() => localStorage.setItem('guide', 'over'));
await desk.page.reload();
await desk.page.locator('.bar we-button[data-node]').waitFor();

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
  await p.getByLabel('12 words').fill(words.join(' '));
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
async function linked(popup) {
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

// ---- the pages of the node in the program ----
const d = desk.page;
const shot = async (name) => see(d, name);
const go = async (name) => {
  if (!(await d.locator('.frame.current .sheet').count())) await d.locator('.bar we-button[data-node]').click(), await d.waitForSelector('.frame.current .sheet nav');
  const at = d.locator(`.frame.current .sheet nav button[data-go$="|${name}"]`);
  if (!(await at.count())) await d.locator('.frame.current .sheet nav button[data-go$="|Host"]').click();
  await at.first().click();
  await d.waitForTimeout(900);
};
/** Presses what can be done, fills what it asks for, one after the other, and says yes. */
const act = async (label, ...values) => {
  await d.locator(`.frame.current .sheet main [data-act="${label}"]`).first().click();
  const edit = d.locator('.frame.current .sheet .edit');
  for (const v of values) {
    const pick = edit.locator('.picks button', { hasText: v });
    if (await pick.count()) await pick.first().click();
    else await d.keyboard.press('Control+A'), v ? await d.keyboard.type(v) : await d.keyboard.press('Delete'), await d.keyboard.press('Enter');
    await d.waitForTimeout(150);
  }
  if (await edit.locator('.ask').count()) await edit.locator('button', { hasText: label }).first().click();
  await d.waitForTimeout(900);
};
const main = () => d.locator('.frame.current .sheet main').innerText();
const number = async (key) => { await go('Host'); return d.locator(`.frame.current .sheet [data-number="${key}"]`).innerText(); };

{
  // ---- the page, sent by the program with its address ----
  // The program hands the page the address of its node.
  await go('Host');
  await act('Use it from a web browser');
  const way = await until(() => desk.page.locator('[data-copy]').getAttribute('data-copy'));
  ok('the program gives a link to the page, with the address of the node and no key', way === `${base}/#node=${node}` && !/as a guest/.test(await desk.page.locator('.frame.current .sheet .result').innerText()) && !way.includes(now.access.token), way);
  await see(desk.page, '02-link-from-the-program');
  const { page, popup } = await door(computer, way.slice(base.length + 1));
  ok('the page says which node it is about', (await page.locator('.ad4m .near').innerText()).includes(node));
  await see(page, '02-page-knows-the-node');
  await popup.getByText('Coasys does not know this app').waitFor({ timeout: 20_000 });
  await see(popup, '03-not-a-listed-app');
  await known(popup);
  await linked(popup);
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
  await page.locator(HOME_READY).click();
  await page.locator('.land-ask [data-kit="notes"]').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('From the web');
  await page.keyboard.press('Enter');
  ok('a space made in the page is there in the program', await until(async () => (await rpc(desk.page, 'perspective.all')).some((p) => p.name === 'From the web')), await page.locator('.stage').innerText().catch(() => ''));
  await page.waitForTimeout(1200);
  await see(page, '07-a-space-from-the-web');
  await page.close();
}
// ---- the page of the host ----
await go('');
await shot('10-this-node');
await go('Host');
await until(async () => /Closed for others/.test(await main()));
ok('the page of the host says that it is closed, and what is left to do', /Closed for others/.test(await main()) && (await until(async () => (await d.locator('[data-step="open"]').count()) === 5)), await main());
await shot('11-closed');
await act('Open it for others');
ok('opened from its page', (await until(() => rpc(d, 'user.multiUserEnabled'))) === true && (await until(async () => /Open for others/.test(await main()))), await main());
await go('Policy');
ok('the choices of who may join are there', /who may join/i.test(await main()), await main());
await rpc(d, 'host.setPolicy', { signup: 'by_invite', displayName: 'The boat house', maxTenants: 5 });
await until(async () => /The boat house/.test(await main()));
await shot('12-who-may-join');
await go('Reach');
await shot('13-address');
await d.locator('.frame.current .sheet main .row', { hasText: 'address for others' }).locator('button').first().click();
await d.keyboard.type('http://example.org');
await d.keyboard.press('Enter');
await d.waitForTimeout(800);
ok('an address without https is refused, and why', /https/.test(await main()), await main());
await go('Invite');
await act('New invitation', 'Mira', '3');
const link = await until(() => d.locator('[data-copy]').getAttribute('data-copy'));
ok('an invitation is a link to the page of Coasys ID, with the secret where no server sees it', link?.startsWith(`${SITE}/invite#host=`) && link.includes(encodeURIComponent(node)), [link, await main()]);
await shot('14-invitation');

// ---- somebody else, with an ID of her own: this computer's browser holds it, as the switch of dev.coasys.id allows ----
const mira = await context(wide);
{
  const p = await mira.newPage();
  await p.goto(`${SITE}/create?coasys-any-device=1`);
  await pages.createIdentity(p);
  await p.close();
}
const hers = () => mira.newPage();
{
  // Without the link she does not get in.
  const { page, popup } = await door(mira);
  await known(popup);
  await popup.getByLabel('Host address').fill(node);
  await press(popup, 'Sign in');
  await known(popup).catch(() => {});
  const said = await until(async () => { const t = await popup.locator('main').innerText(); return /Could not|invit/i.test(t) && t; }, 30_000);
  ok('without an invitation she does not get in, and reads why', /invit/i.test(said ?? ''), said || (popup.isClosed() ? 'closed' : await popup.locator('main').innerText()));
  await see(popup, '15-no-invitation');
  await page.close();
  await popup.close().catch(() => {});
}
if (existsSync(`${dist}/invite/index.html`)) {
  const p = await hers();
  await p.goto(link);
  await p.getByRole('checkbox').check({ timeout: 20_000 }).catch(async () => console.log(await p.locator('main').innerText()));
  await see(p, '16-the-invitation');
  await press(p, 'Add this host');
  ok('with the link she joins', await p.getByText('Host added').waitFor({ timeout: 60_000 }).then(() => true, () => false), await p.locator('main').innerText());
  await see(p, '17-joined');
  await p.close();
} else {
  console.log('     this site has no page for invitations: the node lets everybody join now');
  await rpc(d, 'host.setPolicy', { signup: 'anyone' });
}
{
  const { page, popup } = await door(mira);
  await known(popup);
  const field = popup.getByLabel('Host address');
  await field.or(popup.getByRole('radio').first()).first().waitFor({ timeout: 20_000 });
  if (await field.count()) await field.fill(node);
  await press(popup, 'Sign in');
  if (!popup.isClosed()) await popup.getByRole('checkbox').waitFor({ timeout: 2500 }).then(async () => { await popup.getByRole('checkbox').check(); await popup.getByRole('button', { name: /Add this host|Continue/ }).click(); }, () => {});
  ok('she signs in at the page', await until(async () => /spaces/.test(await page.locator('.ad4m .open').textContent()), 60_000), popup.isClosed() ? await page.locator('.ad4m output').textContent() : await popup.locator('main').innerText());
  await page.waitForTimeout(1500);
  ok('and sees nothing of the owner', !/Only at home|From the web/.test(await page.locator('.stage').innerText()), await page.locator('.stage').innerText());
  await page.locator(HOME_READY).click();
  await page.locator('.land-ask [data-kit="notes"]').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Only Mira');
  await page.keyboard.press('Enter');
  ok('she makes a space of her own', await until(async () => /Only Mira/.test(await page.locator('.stage').innerText())), await page.locator('.stage').innerText());
  await page.waitForTimeout(1500);
  await see(page, '18-mira-inside');
  await page.locator('.bar we-button[data-node]').click();
  await page.waitForTimeout(1200);
  const nav = await page.locator('.frame.current .sheet nav').innerText();
  ok('of the node she sees no page of the host, no settings and no log', !/Your host|Settings|Log/.test(nav), nav);
  await see(page, '19-the-node-for-mira');
}
const own = await rpc(d, 'perspective.all');
console.log(`     what the node tells its operator: ${own.map((p) => p.name).join(', ')}`);
await d.locator('.bar we-button[title="Home"]').click();
await d.waitForTimeout(1200);
ok('and the owner does not see hers among his: not on the first level', !/Only Mira/.test(await d.locator('.stage').innerText()));
ok('one person is counted', await until(async () => /^PEOPLE\s+1\b/i.test(await number('people')), 15_000), await number('people'));
await d.waitForTimeout(6500);
const [memory, load, disk] = [await number('memory'), await number('load'), await number('disk')];
ok('memory, processor and disk of the node are measured', /\d+ MB|GB/.test(memory) && /\d+ %/.test(load) && /free/.test(disk), [memory, load, disk]);
await shot('20-dashboard');
await go('');
ok('and not in the list of the node', !/Only Mira/.test(await main()), await main());
for (const [i, name] of ['Tenant', 'Account', 'Hosting', 'Wallet', 'Used'].entries()) await go(name), await shot(`2${i + 1}-${name}`);
await go('Host');

// ---- an address with TLS, checked for real: a certificate made here, for `localhost` only ----
{
  const [cert, key] = [`${HOME}/cert.pem`, `${HOME}/key.pem`];
  execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-256', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  statSync(cert);
  const sealed = PAGE + 5;
  const conf = (await rpc(d, 'runtime.config')).values;
  await rpc(d, 'runtime.setConfig', { set: { multi_user_config: { ...(conf.multi_user_config ?? { enabled: false }), tls_config: { enabled: true, cert_file_path: cert, key_file_path: key, tls_port: sealed } } } });
  await go('Host');
  ok('sealed and with no address: it says that nobody could sign in', await until(async () => /Nobody can sign in this way/.test(await main()), 15_000), await main());
  await go('Reach');
  await d.locator('.frame.current .sheet main .row', { hasText: 'address for others' }).locator('button').first().click();
  await d.keyboard.type(`https://localhost:${sealed}`);
  await d.keyboard.press('Enter');
  const kept = await until(async () => { const o = (await rpc(d, 'runtime.config')).values.public_origins; return o?.length && o; });
  ok('the address is kept, and this computer with it', kept?.includes(`https://localhost:${sealed}`) && kept.includes(node), kept);
  await d.waitForTimeout(700);
  await act('Check it now');
  ok('before the new start nothing answers there, and it says so', await until(async () => /Nothing answers|No answer/.test(await main()), 15_000), await main());
  await shot('30-check-failed');
  await act('Start the node again');
  await until(() => d.evaluate(() => window.coasysHost.state().then((s) => s.phase !== 'running')), 8000);
  await until(() => d.evaluate(() => window.coasysHost.state().then((s) => s.phase === 'running')), 60_000);
  await d.waitForTimeout(1500);
  await go('Reach');
  await act('Check it now');
  ok('after it the check goes the way a guest goes, and is answered', await until(async () => /It answers in this network/.test(await main()), 15_000), await main());
  await shot('31-check-good');
  const { page, popup } = await door(computer, `#node=${node}`);
  await known(popup);
  await popup.locator(`input[value="${node}"]`).check({ timeout: 20_000 });
  await press(popup, 'Sign in');
  await known(popup);
  ok('and the owner still gets in from a page on this computer', await until(async () => /spaces/.test(await page.locator('.ad4m .open').textContent()), 30_000), popup.isClosed() ? await page.locator('.ad4m output').textContent() : await popup.locator('main').innerText());
  await page.close();
}
await go('Host');
await act('Close it for others');
ok('closed again', (await rpc(d, 'user.multiUserEnabled')) === false);
ok('the page of the program had no error of its own', !desk.errors.some((e) => !/WebSocket|ERR_|net::|favicon/.test(e)), desk.errors);
console.log(`     what the pages said: ${JSON.stringify([...new Set(said)].slice(0, 8))}`);
await close();
await until(() => left().length === 0, 8000);
ok('nothing is left running', left().length === 0, left());
console.log(`${good} good, ${bad} bad`);
process.exit(bad ? 1 : 0);
