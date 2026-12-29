/**
 * The page as people get it, not the build of the checks: nothing of it can be reached from outside, and a link that
 * names a node connects to nothing without a question. Builds and serves it itself, on PORT + 1.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-build.mjs
 */
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { counter, launch, poll, port } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const web = new URL('../web/', import.meta.url).pathname;
const env = { ...process.env, PORT: String(port() + 1) };
delete env.VITE_CHECKS;
// What answers there already is not what this check builds, and it would be asked about that.
if (await fetch(`http://127.0.0.1:${env.PORT}/`).then(() => true, () => false)) throw new Error(`port ${env.PORT} is taken by another server: this check serves its own build on PORT + 1`);
execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'error'], { cwd: web, env, stdio: 'inherit' });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--bypass-lock'], { cwd: web, env, stdio: ['pipe', 'ignore', 'ignore'] });
const base = `http://127.0.0.1:${env.PORT}`;
await poll(() => fetch(base).then(() => true, () => false));
process.on('exit', () => server.kill());
const { ok, end } = counter();
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
const errors = [];
const lines = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => /Content Security Policy/.test(m.text()) && errors.push(m.text()));
page.on('websocket', (ws) => lines.push(ws.url()));
const link = async () => { await page.goto('about:blank'); await page.goto(`${base}/#ad4m=${world.url}&token=${world.token}`); await page.waitForSelector('.frame .cap b', { state: 'attached' }); };
const says = () => page.locator('.ad4m .open').textContent();
const kept = () => page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }]));

const sent = (await fetch(base)).headers.get('content-security-policy') ?? '';
const written = /Content-Security-Policy" content="([^"]*)"/.exec(readFileSync(`${web}index.html`, 'utf8'))[1];
ok('the content policy comes with the page as a header too, with nobody around it', sent === `${written}; frame-ancestors 'none'`, sent);
// Another page that holds this one in a frame, to have "Connect to it" pressed through something else.
const other = createServer((_, r) => r.writeHead(200, { 'content-type': 'text/html' }).end(`<iframe src="${base}/#ad4m=${world.url}&token=x" width="900" height="600"></iframe>`)).listen(0, '127.0.0.1');
await poll(() => other.listening);
await page.goto(`http://127.0.0.1:${other.address().port}/`);
await page.waitForTimeout(1500);
const held = page.frames()[1];
ok('no other page can hold it in a frame', !held || (await held.evaluate(() => document.querySelectorAll('.ad4m').length).catch(() => 0)) === 0, held?.url());
other.close();
errors.length = 0;
await link();
await page.waitForSelector('.ad4m .link:visible', { timeout: 4000 }).catch(() => {});
ok('a link that names a node is asked about, by the machine it names', (await page.locator('.ad4m .link').isVisible()) && (await page.locator('.ad4m .link b').textContent()) === new URL(world.url).host);
await page.waitForTimeout(500);
ok('and nothing went there', lines.length === 0, lines);
ok('the token is out of the address bar', !(await page.evaluate(() => location.href)).includes('token'));
ok('nothing of the page is on the window', (await page.evaluate(() => ['browser', 'node', 'door'].filter((k) => k in window && window[k]).join())) === '');
await page.locator('.ad4m button[name=no]').click();
await page.waitForTimeout(300);
ok('"no" leaves it so', lines.length === 0 && (await says()) === 'Continue with Coasys ID', [lines, await says()]);
await link();
await page.locator('.ad4m button[name=yes]').click();
ok('"yes" connects', await poll(async () => /spaces/.test(await says()), 10000), await says());
ok('the token is kept nowhere, nor on the window', !(await kept()).includes(world.token) && (await page.evaluate(() => ['browser', 'node', 'door'].every((k) => !window[k]))), await kept());
await page.reload();
await page.waitForSelector('.frame .cap b', { state: 'attached' });
await page.waitForTimeout(500);
ok('after a reload one connects again', (await says()) === 'Continue with Coasys ID');
await page.goto('about:blank');
await page.goto(`${base}/#ad4m=http://192.168.1.5:12000&token=x`);
await page.waitForSelector('.ad4m .link:visible');
ok('an open line to another machine is not even offered', !(await page.locator('.ad4m button[name=yes]').isVisible()) && /https/.test(await page.locator('.ad4m output').textContent()));
ok('no errors in the page', errors.length === 0, errors);
await browser.close();
server.kill();
end();
