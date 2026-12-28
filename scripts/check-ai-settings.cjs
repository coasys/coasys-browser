/** Integrated Settings proof, explicitly mock-backed, with no credentials. */
const { chromium } = require('../web/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1100 } });
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error('PAGE ERROR:', e.message); });
    await page.goto('http://127.0.0.1:4188/');
    await page.waitForFunction(() => window.browser);
    await page.evaluate(async () => {
      const { NodeSource } = await import('/src/node/source.ts');
      const { mockAi } = await import('/test/ai-fixture.ts');
      NodeSource.connected.set('node', { aiClient: mockAi(), rpc: { url: 'http://127.0.0.1:12000' }, caller: { role: 'operator', operatorSource: 'credential', local: true } });
    });
    await page.locator('.bar [data-node]').click();
    const nav = page.locator('.frame.current .sheet nav');
    await nav.locator('button[data-go$="|ai"]').click();
    const ai = page.locator('.frame.current .sheet .we-ai-setup');
    await ai.waitFor();
    await page.waitForTimeout(1500);
    console.log('Settings:', (await ai.innerText()).slice(0,900));
    await ai.getByText('Local AI', { exact: true }).waitFor();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'docs/screenshots/ai-setup/settings-local-mock.png' });
    await page.screenshot({ path: 'docs/screenshots/ai-setup/after.png' });
    await ai.getByText('External endpoint', { exact: true }).click();
    await page.getByText('Add a server', { exact: true }).click();
    await page.getByText('API key', { exact: true }).waitFor();
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/screenshots/ai-setup/settings-external-mock.png' });
    const active = await page.evaluate(async () => (await import('/test/ai-fixture.ts')).stats.listeners);
    if (!active) throw new Error('WE did not register its AI event listeners');
    await page.locator('we-modal').getByText('Cancel', { exact: true }).click();
    await nav.locator('button[data-go$="|appearance"]').click();
    const remaining = await page.evaluate(async () => (await import('/test/ai-fixture.ts')).stats.listeners);
    if (remaining !== 0) throw new Error('AI listeners survived area navigation: ' + remaining);
    await page.evaluate(() => localStorage.clear());
    await page.goto('http://127.0.0.1:4188/test/ai-setup.html');
    await page.evaluate(async () => {
      await import('/test/ai-page.ts');
      const { mockAi } = await import('/test/ai-fixture.ts');
      const { mountWeReference } = await import('/test/ai-reference.jsx');
      const host = document.querySelector('#ai');
      host.replaceChildren();
      mountWeReference(host, mockAi(), { serverUrl: 'http://127.0.0.1:12000', administersNode: true, operator: true, capabilities: null });
    });
    console.log('Reference:', (await page.locator('#ai').innerText()).slice(0,900));
    await page.getByText('Local AI', { exact: true }).waitFor();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'docs/screenshots/ai-setup/we-reference.png' });
    await page.getByText('External endpoint', { exact: true }).click();
    await page.getByText('Add a server', { exact: true }).click();
    await page.getByText('API key', { exact: true }).waitFor();
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/screenshots/ai-setup/we-external-mock.png' });
    if (errors.length) throw new Error(errors.join(' | '));
    console.log('Settings AI mount, external form, Local AI block and navigation disposal: pass; mock only.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
