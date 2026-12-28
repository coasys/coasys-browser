/**
 * Pictures of host mode, from a fake picture. No executor, no wallet, no network.
 *
 *   PATH=/home/marvin/.nvm/versions/node/v24.24.0/bin:$PATH node scripts/shot-hosting.mjs
 *
 * Writes PNG files under /mnt/hdd/work/browser-qa/hosting-mode/shots/.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { register } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

await register('./ts-ext.mjs', { parentURL: import.meta.url });
const { picture } = await import('../web/src/hostRead.ts');
const { renderHostDocument } = await import('../web/src/hostSurface.ts');

const out = '/mnt/hdd/work/browser-qa/hosting-mode/shots';
mkdirSync(out, { recursive: true });

const users = [
  { id: 'did:ada', name: 'ada@example.com', online: true, lastSeen: '28 Dec 2026, 11:59', standing: 'Metered · 0 credits', perspectives: '2 perspectives', paid: '1.00 HF', freeAccess: false, credits: '0' },
  { id: 'did:bob', name: 'did:key:zQm…9f3a', online: false, lastSeen: '27 Dec 2026, 12:00', standing: 'Free access', perspectives: '1 perspective', paid: '', freeAccess: true, credits: '4' },
];
const rates = [
  { key: 'link', label: 'Link write', summary: '0 HF per link', saved: true },
  { key: 'llm', label: 'LLM', summary: '0.05 HF per token', saved: true },
  { key: 'embed', label: 'Embedding', summary: 'No rate saved', saved: false },
];
const paid = picture({
  hosting: true,
  role: 'operator',
  free: false,
  usersRead: true,
  users,
  earned: '12.50 HF',
  earnedScope: 'Loaded wallet page only.',
  balance: '2.10 HF',
  balanceAmount: '2.10',
  network: 'HoloFuel',
  unit: 'HF',
  rates,
  attention: [
    { text: 'ada@example.com is out of credits.', page: 'users' },
    { text: 'No rate saved for Embedding.', page: 'prices' },
  ],
  recent: [{ amount: '1.00 HF', from: 'ada@example.com', date: '1 Dec 2026' }],
  address: 'https://host.example:12001',
  verified: true,
  wizard: 'dashboard',
  joined: true,
  policy: 'Everybody who has the address may join',
  receive: 'uhCAk-host-example',
  historyRead: true,
  history: [{ label: 'Received · 1.00 HF', hint: 'from ada@example.com · 1 Dec 2026' }],
  incoming: '1.00 HF (1)',
  outgoing: '0.00 HF (0)',
});
const free = picture({ ...paid, free: true, earned: '', earnedScope: '', balance: '', balanceAmount: '', attention: [], wizard: 'dashboard', joined: false });

/** @type {{ n: string, name: string, page: string, picture: typeof paid }[]} */
const shots = [
  { n: '01', name: 'dashboard-paid', page: 'dashboard', picture: paid },
  { n: '02', name: 'dashboard-free', page: 'dashboard', picture: free },
  { n: '03', name: 'users', page: 'users', picture: paid },
  { n: '04', name: 'prices', page: 'prices', picture: paid },
  { n: '05', name: 'wallet', page: 'wallet', picture: paid },
  { n: '06', name: 'node-mode', page: 'node', picture: picture({ ...paid, wizard: 'mode', joined: false }) },
  { n: '07', name: 'node-account', page: 'node', picture: picture({ ...paid, wizard: 'account', joined: false, email: '' }) },
  { n: '08', name: 'node-verify', page: 'node', picture: picture({ ...paid, wizard: 'verify', joined: false, stage: 'verify', email: 'ada@host.example' }) },
  { n: '09', name: 'node-join', page: 'node', picture: picture({ ...paid, wizard: 'join', joined: false, stage: 'ready', email: 'ada@host.example' }) },
  { n: '10', name: 'node-prices', page: 'node', picture: picture({ ...paid, wizard: 'prices', joined: true }) },
  { n: '11', name: 'node-reach', page: 'node', picture: picture({ ...paid, wizard: 'reachability', address: '', verified: false }) },
  { n: '12', name: 'node-ready', page: 'node', picture: picture({ ...paid, wizard: 'dashboard' }) },
  { n: '13', name: 'stop', page: 'stop', picture: paid },
];

// The snap at /usr/bin/chromium-browser exits 0 and does not write under /mnt. Use a deb Chrome.
const chrome = [process.env.CHROME, '/opt/google/chrome/google-chrome', '/home/marvin/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome'].find((p) => p && existsSync(p));
if (!chrome) {
  console.error('no Chrome binary that can write the screenshots');
  process.exit(1);
}

const dir = mkdtempSync(join(tmpdir(), 'host-shot-'));
const sizes = [[1440, 900], [1280, 720]];
let failed = 0;
try {
  for (const shot of shots) {
    const html = renderHostDocument(shot.picture, { page: shot.page, editing: null, historyOpen: shot.page === 'wallet', creditsFor: '' });
    const file = join(dir, `${shot.name}.html`);
    writeFileSync(file, html);
    for (const [w, h] of sizes) {
      const png = join(out, `${shot.n}-${shot.name}-${w}x${h}.png`);
      const run = spawnSync('xvfb-run', ['-a', chrome, '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${w},${h}`, `--screenshot=${png}`, file], { encoding: 'utf8' });
      const size = existsSync(png) ? statSync(png).size : 0;
      if (run.status !== 0 || size < 1000) {
        failed += 1;
        console.error(`FAIL ${png} status=${run.status} bytes=${size}\n${run.stderr || run.stdout}`);
      } else console.log(`${png} ${size}`);
    }
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
if (failed) {
  console.error(`${failed} screenshots failed`);
  process.exit(1);
}
console.log(`${shots.length * sizes.length} screenshots in ${out}`);
