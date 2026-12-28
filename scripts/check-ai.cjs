const { chromium } = require('../web/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://127.0.0.1:4188/');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'docs/screenshots/ai-setup/before.png' });
    for (const reference of [false, true]) {
      await page.goto('http://127.0.0.1:4188/test/ai-setup.html');
      await page.evaluate(async (reference) => {
        const { connectAi } = await import('/test/ai-page.ts');
        const mount = reference
          ? (await import('/test/ai-reference.jsx')).mountWeReference.bind(null, document.querySelector('#ai'))
          : connectAi;
        document.querySelector('#ai').replaceChildren();
const client = { ai: new Proxy({}, { get: (_, name) => async () => {
if (name === 'getDefaultModel') return null;
if (name === 'localHardware') return { os: 'macos', arch: 'aarch64', cpu: { brand: 'Test CPU' }, ramBytes: 8589934592, gpus: [], backends: [], memoryBudgetBytes: 4294967296, notes: [], hardwareClass: 'test' };
if (name === 'localStatus') return { installed: false, installing: false, autostart: false, runtimes: [], models: [] };
if (name === 'localPlan') return { hardwareClass: 'test', runtimes: [], models: [], unavailable: [], reasons: [], fits: true, downloadBytes: 0, totalBytes: 0, memoryBytes: 0, memoryBudgetBytes: 4294967296 };
return [];
}}), on: () => () => {} };
mount(client, { serverUrl: 'http://127.0.0.1:12000', administersNode: true, operator: false, capabilities: null });
      }, reference);
      await page.waitForTimeout(2000);
      await page.evaluate(() => document.fonts.ready);
      const visual = await page.evaluate(() => ({
        font: getComputedStyle(document.body).fontFamily,
        background: getComputedStyle(document.body).backgroundColor,
        theme: document.documentElement.dataset.look,
      }));
      if (visual.font.includes('Times') || visual.background === 'rgba(0, 0, 0, 0)' || visual.theme !== 'glow-dark') throw new Error(JSON.stringify(visual));
      await page.screenshot({ path: `docs/screenshots/ai-setup/${reference ? 'we-reference' : 'after'}.png`, fullPage: true });
      console.log(reference ? 'WE reference:' : 'Browser:', visual);
    }
    if (errors.length) throw new Error(errors.join(' | '));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
