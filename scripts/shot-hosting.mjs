/**
 * Pictures of host mode, drawn by the engine from the host trees. No executor and no wallet send.
 * A fake Rpc is injected before the page boots. Vite serves the real page.
 *
 *   node scripts/shot-hosting.mjs
 *
 * Pictures go to HOST_SHOTS, or to browser-qa/hosting-mode/shots2 beside this repo.
 * CHROME_PATH names the browser when Playwright's own is not the one to use.
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(new URL('../web/package.json', import.meta.url))('playwright');

const out = process.env.HOST_SHOTS || fileURLToPath(new URL('../../browser-qa/hosting-mode/shots2', import.meta.url));
const port = 4188;
const url = `http://127.0.0.1:${port}/`;
const hour = 3600_000;

const users = [
  { did: 'did:ada', email: 'ada@example.com', seenAgoMs: 60_000, perspectiveCount: 2, remainingCredits: '0', freeAccess: false },
  { did: 'did:cy', email: 'cy@example.com', seenAgoMs: 30_000, perspectiveCount: 1, remainingCredits: '0.004', freeAccess: false },
  { did: 'did:bob', email: null, seenAgoMs: 27 * hour, perspectiveCount: 1, remainingCredits: '4', freeAccess: true },
];
const rates = [
  { description: 'llm', label: 'LLM', priceInHOT: 0.05, per: 'per token', saved: true },
  { description: 'embed', label: 'Embedding', priceInHOT: 0.01, per: 'per call', saved: false },
];
const history = [{ id: 'a', tx_type: 'Accept', amount: { '0': 1000 }, counterparty: 'ada@example.com', timestamp: Date.parse('2026-12-14T18:05:00Z') * 1000, history: [{ id: 'p', tx_type: 'Proposal', amount: { '0': 1000 } }] }];
const balance = { balance: { '0': 1020 } };
const address = { values: { public_origins: ['https://host.example:12001'] } };
const noAddress = { values: {} };

function fx(over) {
  const joined = over.joined === true;
  return {
    free: over.free === true,
    session: {
      role: 'operator',
      did: 'did:op',
      email: over.email ?? '',
      modeConfirmed: over.modeConfirmed,
      setupDone: over.setupDone,
      verified: over.verified,
      ratesUnsaved: over.ratesUnsaved,
      pricesConfirmed: over.pricesConfirmed,
    },
    users: over.users ?? users,
    rates: over.rates ?? rates,
    status: { joined, agentKey: over.receive ?? 'uhCAk-host-example', ledger: { currency: 'HoloFuel', unit: 'HF' } },
    balance: over.balance === null ? null : balance,
    history: over.history ?? history,
    config: over.address === false ? noAddress : address,
    joinRefusal: over.joinRefusal ?? null,
  };
}

const ready = { joined: true, modeConfirmed: true, setupDone: true, verified: true, ratesUnsaved: true, pricesConfirmed: false };
const shots = [
  { n: '01', name: 'dashboard-paid', page: 'dashboard', fx: fx(ready) },
  { n: '02', name: 'dashboard-free', page: 'dashboard', fx: fx({ free: true, joined: false, modeConfirmed: true, setupDone: true, verified: true, ratesUnsaved: false, pricesConfirmed: true }) },
  { n: '03', name: 'users', page: 'users', fx: fx(ready) },
  { n: '04', name: 'prices', page: 'prices', fx: fx(ready) },
  { n: '05', name: 'wallet', page: 'wallet', fx: fx(ready) },
  { n: '06', name: 'node-mode', page: 'node', fx: fx({ joined: false, modeConfirmed: false, setupDone: false, verified: false, ratesUnsaved: false, pricesConfirmed: false }) },
  { n: '07', name: 'node-join', page: 'node', fx: fx({ joined: false, modeConfirmed: true, setupDone: false, verified: false, ratesUnsaved: false, pricesConfirmed: false, address: false }) },
  // The executor's sentence for an email the Coasys ID was not vouched with (rust-executor/src/unyt_join.rs).
  { n: '08', name: 'node-join-refused', page: 'node', join: 'bob@example.com', fx: fx({ joined: false, modeConfirmed: true, setupDone: false, verified: false, ratesUnsaved: false, pricesConfirmed: false, joinRefusal: { code: 403, message: 'that email is not the one this Coasys ID was vouched with: join with the email address you vouched with', data: { code: 'email-not-vouched', correlationId: 'c-1' } } }) },
  { n: '09', name: 'node-join-no-id', page: 'node', join: 'ada@example.com', fx: fx({ joined: false, modeConfirmed: true, setupDone: false, verified: false, ratesUnsaved: false, pricesConfirmed: false, joinRefusal: { code: 403, message: 'this executor must join a Coasys ID first (`ad4m-executor claim` or `ad4m-executor link-code`): its main agent has no identity whose membrane identity services accept' } }) },
  { n: '09b', name: 'node-join-replace', page: 'node', join: 'ada@example.com', fx: fx({ joined: false, modeConfirmed: true, setupDone: false, verified: false, ratesUnsaved: false, pricesConfirmed: false, joinRefusal: { code: 409, message: 'an alliance cell for DNA uhC0k-old is installed and this provision is for uhC0k-new: joining removes it and its local source chain. Pass replace: true to do that', data: { code: 'replace-needed' } } }) },
  { n: '10', name: 'node-prices', page: 'node', fx: fx({ joined: true, modeConfirmed: true, setupDone: false, verified: false, ratesUnsaved: true, pricesConfirmed: false }) },
  { n: '11', name: 'node-reach', page: 'node', fx: fx({ joined: true, modeConfirmed: true, setupDone: false, verified: false, ratesUnsaved: false, pricesConfirmed: true, address: false, rates: [{ description: 'llm', label: 'LLM', priceInHOT: 0.05, per: 'per token', saved: true }] }) },
  { n: '12', name: 'node-ready', page: 'node', fx: fx({ ...ready, ratesUnsaved: false, pricesConfirmed: true, rates: [{ description: 'llm', label: 'LLM', priceInHOT: 0.05, per: 'per token', saved: true }] }) },
  { n: '13', name: 'stop', page: 'stop', fx: fx(ready) },
  { n: '14', name: 'rail-paid-open', page: 'dashboard', open: true, fx: fx(ready) },
  { n: '15', name: 'rail-free-open', page: 'dashboard', open: true, fx: fx({ free: true, joined: false, modeConfirmed: true, setupDone: true, verified: true, ratesUnsaved: false, pricesConfirmed: true }) },
  { n: '16', name: 'wallet-no-payout', page: 'wallet', fx: fx({ ...ready, balance: null, history: [] }) },
];

const chrome = process.env.CHROME_PATH || chromium.executablePath();
if (!chrome || !existsSync(chrome)) {
  console.error('no Chrome binary (set CHROME_PATH)');
  process.exit(1);
}
mkdirSync(out, { recursive: true });

const vite = spawn('pnpm', ['exec', 'vite', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], {
  cwd: new URL('../web/', import.meta.url).pathname,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: process.env,
});
let viteLog = '';
vite.stdout.on('data', (b) => { viteLog += b; });
vite.stderr.on('data', (b) => { viteLog += b; });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function up() {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch { /* booting */ }
    if (vite.exitCode != null) throw new Error(`vite exited ${vite.exitCode}\n${viteLog.slice(-800)}`);
    await wait(500);
  }
  throw new Error(`vite did not answer\n${viteLog.slice(-800)}`);
}

const sizes = [[1280, 720], [390, 844]];
let failed = 0;
const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
try {
  await up();
  for (const shot of shots) {
    for (const [w, h] of sizes) {
      const png = `${out}/${shot.n}-${shot.name}-${w}x${h}.png`;
      const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      await context.addInitScript((data) => {
        window.__coasysRpc = {
          async call(type) {
            if (type === 'runtime.unytJoin' && data.joinRefusal) throw data.joinRefusal;
            const table = {
              'user.currentSession': data.session,
              'user.multiUserEnabled': true,
              'runtime.freeHostingEnabled': data.free,
              'user.list': (data.users ?? []).map((u) => ({ ...u, lastSeen: new Date(Date.now() - (u.seenAgoMs ?? 0)).toISOString() })),
              'runtime.hostRates': data.rates,
              'runtime.unytStatus': data.status,
              'runtime.unytWalletBalance': data.balance,
              'runtime.unytWalletHistory': data.history,
              'runtime.config': data.config,
              'host.policy': { signup: 'anyone' },
            };
            return Object.prototype.hasOwnProperty.call(table, type) ? table[type] : null;
          },
        };
      }, shot.fx);
      const page = await context.newPage();
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
        await page.waitForSelector('[data-host-layer]', { timeout: 60_000 });
        await page.waitForSelector(w < 640 ? '[aria-label="Menu"]' : '[aria-label="Dashboard"]', { timeout: 60_000 });
        // Narrow: the menu toggles the links. Wide: hovering the rail opens it, so the pointer
        // moves into the page afterwards and the picture shows the collapsed rail.
        if (w < 640 && (shot.page !== 'dashboard' || shot.open)) {
          await page.click('[aria-label="Menu"]');
          await page.waitForSelector('[data-go="dashboard"]', { timeout: 5_000 });
        }
        if (shot.page !== 'dashboard') {
          await page.click(`[data-go="${shot.page}"]`);
          await page.waitForSelector(`[data-host-page="${shot.page}"]`, { timeout: 15_000 });
          // A choice on a phone closes the menu. Wide: the pointer leaves the rail so it collapses.
          if (w >= 640 && !shot.open) {
            await page.mouse.move(Math.min(w - 40, 900), 240);
            await page.waitForTimeout(200);
          } else await page.waitForTimeout(200);
        } else if (shot.open && w >= 640) {
          await page.hover('[data-host-rail]');
          await page.waitForTimeout(400);
        }
        if (shot.join) {
          await page.locator('[data-host-join] input').fill(shot.join);
          await page.click('[data-join]');
          await page.waitForSelector('[data-join-error]', { timeout: 15_000 });
        }
        await page.waitForTimeout(200);
        await page.screenshot({ path: png });
        console.log(png);
      } catch (e) {
        failed += 1;
        console.error(`FAIL ${png} ${e.message}`);
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
  vite.kill('SIGTERM');
}
if (failed) {
  console.error(`${failed} screenshots failed`);
  process.exit(1);
}
console.log(`${shots.length * sizes.length} screenshots in ${out}`);
