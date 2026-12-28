const { chromium } = require('../web/node_modules/playwright');
(async()=>{ const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}); const page=await browser.newPage(); page.on('pageerror', e=>console.log('PAGE ERROR',e.message)); page.on('console', m=> {if(m.type()==='error') console.log('CONSOLE',m.text())}); await page.setViewportSize({ width: 1440, height: 1100 }); await page.goto('http://127.0.0.1:4188/'); await page.waitForTimeout(1500); await page.screenshot({path:'docs/screenshots/ai-setup/before.png'}); await page.goto('http://127.0.0.1:4188/ai-setup.html'); await page.waitForTimeout(1000); await page.evaluate(async () => {
const { connectAi } = await import('/src/ai/page.ts');
const client = { ai: new Proxy({}, { get: (_, name) => async () => {
if (name === 'getDefaultModel') return null;
if (name === 'localHardware') return { os: 'macos', arch: 'aarch64', cpu: { brand: 'Test CPU' }, ramBytes: 8589934592, gpus: [], backends: [], memoryBudgetBytes: 4294967296, notes: [], hardwareClass: 'test' };
if (name === 'localStatus') return { installed: false, installing: false, autostart: false, runtimes: [], models: [] };
if (name === 'localPlan') return { hardwareClass: 'test', runtimes: [], models: [], unavailable: [], reasons: [], fits: true, downloadBytes: 0, totalBytes: 0, memoryBytes: 0, memoryBudgetBytes: 4294967296 };
return [];
}}), on: () => () => {} };
connectAi(client, { serverUrl: 'http://127.0.0.1:12000', administersNode: true, operator: false, capabilities: null });
}); await page.waitForTimeout(2000); console.log((await page.locator('body').innerText()).slice(0,2000)); await page.screenshot({path:'docs/screenshots/ai-setup/after.png', fullPage:true}); await browser.close(); })();
