/**
 * The sign-in as people have it, on this machine only: the real page of coasys.id (`coasys/identity-services`, `apps/identity-site`),
 * built for AD4M's own identity store and a node that takes guests, and a person with a phone that holds the key and a computer
 * that was linked from it. Nothing of coasys.id is asked, and there is no captcha on this way: the identity is made here
 * and brought to the phone by its 12 words.
 *
 *   IDENTITY_SERVICES   a checkout of coasys/identity-services with its packages installed. Its page is built into AD4M_WORLD
 *   AD4M_TOOLS          folder of the built `identity-store` and `ad4m-executor`
 *   AD4M_WORLD          an empty folder
 *   AD4M_PORT           the first of three ports: the node's address, the sign-in page, the node itself
 *   AD4M_STORE_PORT     where the identity store listens
 *
 * What goes to the node goes through this script, which can hold it back (`line.slow`, in ms, each answer) or be away (`line.away`).
 */
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';
import { Ad4mClient, poll } from './lib.mjs';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

/** `apps`: the addresses the sign-in page knows, with their names. */
export async function signInWorld(apps) {
  const { IDENTITY_SERVICES: from, AD4M_TOOLS: tools, AD4M_WORLD: dir } = process.env;
  if (!from || !tools || !dir) throw new Error('IDENTITY_SERVICES, AD4M_TOOLS and AD4M_WORLD are needed, see the head of this file');
  const port = Number(process.env.AD4M_PORT ?? 14390);
  const [url, site, own] = [`http://127.0.0.1:${port}`, `http://127.0.0.1:${port + 1}`, `http://127.0.0.1:${port + 2}`];
  const app = path.join(path.resolve(from), 'apps/identity-site');
  const need = createRequire(path.join(app, 'package.json'));
  mkdirSync(path.join(dir, 'store'), { recursive: true });

  // ---- the store ----
  const store = spawn(`${tools}/identity-store`, ['serve'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, IDENTITY_STORE_DB: `${dir}/store/s.sqlite`, IDENTITY_STORE_KEY: `${dir}/store/key`, IDENTITY_STORE_LISTEN: `127.0.0.1:${process.env.AD4M_STORE_PORT ?? port + 3}`, POW_BITS: '8', IDENTITY_BURST: '1000', CORS_ORIGINS: site } });
  const [, storeUrl, key] = await new Promise((ok, no) => { readline.createInterface({ input: store.stdout }).on('line', (l) => { const m = /listening on (\S+) store-key (\S+)/.exec(l); if (m) ok(m); }); store.once('exit', (c) => no(new Error(`the identity store ended with ${c}`))); });

  // ---- the page people sign in on: built as it is, for this store ----
  const dist = path.join(dir, 'site');
  execFileSync(process.execPath, [path.join(path.dirname(need.resolve('vite/package.json')), 'bin/vite.js'), 'build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'error'], { cwd: app, stdio: 'inherit', env: { ...process.env, COASYS_ENV: 'e2e', COASYS_E2E_ENDPOINTS: JSON.stringify({ authDomain: site, identityServices: site, store: storeUrl, storeKey: `did:key:${key}`, apps }) } });
  // Its headers belong to it: `_headers`, a path and under it, two spaces in, what holds there.
  const rules = readFileSync(path.join(dist, '_headers'), 'utf8').split('\n').reduce((all, l) => { const head = /^\s+([\w-]+):\s*(.*)$/.exec(l); if (head) all.at(-1)?.headers.push([head[1], head[2]]); else if (/^\//.test(l)) all.push({ at: l.trim(), headers: [] }); return all; }, []);
  const server = http.createServer((req, res) => {
    const at = new URL(req.url, site).pathname;
    const headers = Object.fromEntries(rules.filter((r) => (r.at.endsWith('/*') ? at.startsWith(r.at.slice(0, -1)) : r.at === at)).flatMap((r) => r.headers));
    if (!at.endsWith('/') && existsSync(path.join(dist, at, 'index.html'))) return void res.writeHead(308, { ...headers, location: `${at}/${new URL(req.url, site).search}` }).end();
    const file = path.join(dist, path.normalize(at), at.endsWith('/') ? 'index.html' : '');
    if (!file.startsWith(dist) || !existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { ...headers, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  });
  await new Promise((ok) => server.listen(port + 1, '127.0.0.1', ok));

  // ---- the node, and the way to it ----
  const line = { slow: 0, away: false, opened: 0 };
  const ways = new Set();
  const way = net.createServer((near) => {
    if (line.away) return void near.destroy();
    line.opened++;
    const far = net.connect(port + 2, '127.0.0.1');
    ways.add(near);
    let last = 0;
    const pass = (to, late) => (chunk) => {
      // What is held back keeps its order.
      last = late() ? Math.max(last, Date.now() + late()) : last;
      const wait = to === near ? last - Date.now() : 0;
      if (wait > 0) setTimeout(() => to.destroyed || to.write(chunk), wait);
      else to.write(chunk);
    };
    near.on('data', pass(far, () => 0));
    far.on('data', pass(near, () => line.slow));
    const over = (a, b) => { a.on('error', () => {}); a.on('close', () => { ways.delete(near); setTimeout(() => b.destroy(), a === far ? Math.max(0, last - Date.now()) + 50 : 0); }); };
    over(near, far);
    over(far, near);
  });
  await new Promise((ok) => way.listen(port, '127.0.0.1', ok));
  const data = path.join(dir, 'data');
  const admin = randomBytes(24).toString('hex');
  const env = { ...process.env, HOME: dir, XDG_DATA_HOME: path.join(dir, 'xdg'), AD4M_UNIVERSE: 'local', RUST_LOG: 'info', AD4M_ADMIN_CREDENTIAL: admin, AD4M_IDENTITY_STORE_URL: storeUrl, AD4M_IDENTITY_STORE_KEYS: key };
  for (const k of ['AD4M_PORT', 'AD4M_WORLD', 'AD4M_TOOLS', 'AD4M_STORE_PORT']) delete env[k];
  const bin = `${tools}/ad4m-executor`;
  execFileSync(bin, ['init', '--data-path', data, '--universe', 'local'], { env, stdio: 'ignore' });
  const log = openSync(path.join(dir, 'executor.log'), 'a', 0o600);
  let child;
  let client;
  const start = async () => {
    child = spawn(bin, ['run', '--app-data-path', data, '--port', String(port + 2), '--public-origin', url, '--enable-multi-user', 'true', '--run-dapp-server', 'false', '--run-holochain', 'false', '--enable-mcp', 'false', '--sfu-bind-addr', '127.0.0.1', '--log-dir', path.join(dir, 'log')], { env, stdio: ['ignore', log, log] });
    if (!(await poll(() => child.exitCode !== null || fetch(own).then(() => true, () => false), 120_000)) || child.exitCode !== null) throw new Error(`the node did not start, see ${dir}/executor.log`);
    client = new Ad4mClient(own, admin);
    const { isInitialized, isUnlocked } = await client.agent.status();
    if (!isInitialized) await client.agent.generate('throwaway');
    else if (!isUnlocked) await client.agent.unlock('throwaway');
  };
  const end = async () => { client?.close(); if (!child || child.exitCode !== null) return; const gone = new Promise((ok) => child.once('exit', ok)); child.kill('SIGTERM'); const hard = setTimeout(() => child.kill('SIGKILL'), 8000); await gone; clearTimeout(hard); };
  await start();
  // The published client has no such call yet.
  await new Promise((ok, no) => {
    const ws = new WebSocket(`${own.replace('http', 'ws')}/api/v1/ws?token=${admin}`);
    ws.onopen = () => ws.send(JSON.stringify({ id: '1', type: 'host.setPolicy', params: { signup: 'anyone', displayName: 'Test Host' } }));
    ws.onmessage = (m) => { const { id, error } = JSON.parse(m.data); if (id !== '1') return; ws.close(); error ? no(new Error(`the node takes no guests: ${error.message}`)) : ok(); };
    ws.onerror = () => no(new Error('no line to the node'));
  });

  // ---- a person ----
  const wasm = await import(pathToFileURL(need.resolve('@coasys/identity-wasm')).href);
  wasm.initSync({ module: readFileSync(need.resolve('@coasys/identity-wasm/identity_bg.wasm')) });
  const entropy = new Uint8Array(randomBytes(16));
  const made = wasm.createLog(entropy);
  const put = await fetch(`${storeUrl}/v1/logs/${made.scid}/events`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ events: made.events }) });
  if (!put.ok) throw new Error(`the store did not take the identity: ${put.status}`);
  const { default: decode } = await import(pathToFileURL(need.resolve('qr/decode.js')).href);

  /** The phone that holds the key: a browser of its own, with the identity brought back on the real page. */
  const phone = async (browser) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: PHONE, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    await page.goto(`${site}/restore`);
    await page.getByLabel('12 words').fill(wasm.masterWords(entropy).join(' '));
    await page.getByRole('button', { name: 'Restore my ID' }).click();
    await page.getByRole('button', { name: 'I still have it: keep both' }).click();
    await page.getByText('Welcome back').waitFor();
    await page.close();
    return context;
  };
  /** A computer the phone lets in: its page shows a code, the phone reads it. The phone then opens its list of devices, which shares the hosts. */
  const computer = async (browser, handset) => {
    const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    const page = await context.newPage();
    await page.goto(`${site}/link`);
    const png = (await page.locator('img.qr').screenshot()).toString('base64');
    const paper = await handset.newPage();
    const seen = await paper.evaluate(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 720; const x = c.getContext('2d'); x.fillStyle = '#ccc'; x.fillRect(0, 0, 720, 720); x.drawImage(i, 60, 60, 600, 600); return [...x.getImageData(0, 0, 720, 720).data]; }, png);
    await paper.goto(decode({ width: 720, height: 720, data: Uint8ClampedArray.from(seen) }));
    await paper.getByRole('button', { name: 'Yes, it’s in front of me' }).click();
    await page.getByRole('button', { name: 'Yes, it is mine' }).click();
    await paper.getByLabel('Code on the computer').fill(await page.locator('.match').textContent());
    await paper.getByRole('button', { name: 'Add this browser' }).click();
    await paper.getByText('Browser added').waitFor();
    await page.getByText('This browser is linked').waitFor();
    await paper.goto(`${site}/me`);
    await paper.getByRole('button', { name: /(Chrome|Chromium) on / }).first().waitFor();
    await paper.waitForLoadState('networkidle');
    await Promise.all([paper.close(), page.close()]);
    return context;
  };
  return {
    url, site, line, phone, computer, scid: made.scid,
    /** All lines to it break. */
    cut: () => ways.forEach((w) => w.destroy()),
    restart: async () => { await end(); await start(); },
    stop: async () => { way.close(); ways.forEach((w) => w.destroy()); server.closeAllConnections(); server.close(); await end(); store.kill(); },
  };
}
