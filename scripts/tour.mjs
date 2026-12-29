/** Pictures of the prototype: node scripts/tour.mjs <out dir> [what …] */
import { port } from './lib.mjs';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(new URL('../web/package.json', import.meta.url))('playwright');
const [dir, ...only] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('console', (m) => /error|warn|info/.test(m.type()) && console.log(m.type(), m.text().slice(0, 300)));
page.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack ?? e).slice(0, 700)));
await page.goto(`http://127.0.0.1:${port()}/`);
const settle = async (ms = 500) => { await page.waitForFunction(() => window.browser?.plane.settled(), null, { timeout: 60000 }); await page.waitForTimeout(ms); };
const shot = async (name) => { if (!only.length || only.includes(name)) { await settle(900); await page.screenshot({ path: `${dir}/${name}.png` }); } };
const enter = async (id) => { await page.evaluate((i) => window.browser.plane.enter(i), id); await settle(); };
const home = async () => { await page.evaluate(() => window.browser.plane.go(['home'])); await settle(); };
const press = async (label) => { await page.locator('.bar we-button', { hasText: label }).click(); await settle(); };
await settle();
await shot('level-0');
await enter('coasys|');
await shot('coasys-template');
const inFrame = page.locator('.frame.current .rect');
for (const [name, label] of [['coasys-canvas', 'Space canvas'], ['coasys-calls', 'Calls'], ['coasys-dna', 'All']]) {
  await inFrame.getByText(label, { exact: true }).first().click({ timeout: 5000 }).catch((e) => console.log('no', label, String(e).slice(0, 200)));
  await shot(name);
}
await inFrame.getByText('members', { exact: false }).first().click({ timeout: 5000 }).catch(() => console.log('no members'));
await shot('coasys-people');
await press('Data');
await shot('coasys-data');
await enter('coasys|DiscussionTopic');
await shot('data-group');
await enter('coasys|topic-0');
await shot('data-record');
await home();
await enter('coasys|#canvas');
await shot('tree-canvas');
await press('Raw');
await shot('raw');
await home();
for (const id of ['tool-library|', 'field-guide|', 'circle|Poll', 'circle|Habit']) { await enter(id); await shot(id.replace(/\W/g, '-')); await home(); }
console.log('missing functions:', await page.evaluate(() => window.browser.missingFunctions()));
await browser.close();
