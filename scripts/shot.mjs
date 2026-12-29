/** node scripts/shot.mjs <query> <out.png> [js run on the page before the picture] */
import { port } from './lib.mjs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(new URL('../web/package.json', import.meta.url))('playwright');
const [query, file, js] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('console', (m) => /error|warn|info/.test(m.type()) && console.log(m.type(), m.text().slice(0, 300)));
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 600)));
await page.goto(`http://127.0.0.1:${port()}/?${query}`);
await page.waitForFunction(() => window.browser?.plane.settled(), null, { timeout: 60000 });
await page.waitForTimeout(800);
if (js) {
  console.log(await page.evaluate(js));
  await page.waitForFunction(() => window.browser.plane.settled());
  await page.waitForTimeout(1200);
}
await page.screenshot({ path: file });
await browser.close();
