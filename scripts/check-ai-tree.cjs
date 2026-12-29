/**
 * Tree-engine AI settings proof over a mocked port. No JSON renderer or credentials. It reads the page's sources, so it needs the
 * dev server and not the built page:
 *
 *   (cd web && VITE_CHECKS=1 PORT=… node node_modules/vite/bin/vite.js) &   PORT=… node scripts/check-ai-tree.cjs [folder for pictures]
 */
const { readFileSync } = require('node:fs');
const { chromium } = require('../web/node_modules/playwright');
const { existsSync, mkdirSync } = require('node:fs');
(async () => {
  const port = Number(process.env.PORT);
  if (!port) throw new Error('PORT is not set: the port of the dev server');
  const shots = process.argv[2];
  if (shots) mkdirSync(shots, { recursive: true });
  const shot = async (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
  const chrome = [process.env.CHROME, '/usr/bin/chromium', '/opt/google/chrome/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && existsSync(p));
  const browser = await chromium.launch({ headless: true, executablePath: chrome });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1100 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${port}/`); await page.waitForFunction(() => window.browser);
    const settings = {
      canManageAi: true, canConfigureAi: true, canManageAiEndpoints: true, canUseLocalAi: true, canConfigureLocalAi: true,
      pending: [], error: '', aiSetupOptions: ['local', 'server', 'skip'], aiModels: [], aiEndpoints: [], aiTasks: [], aiDetectedEndpoints: [], aiInstallLinks: [],
      localAi: { loaded: true, installed: false, installing: false, incomplete: false, device: 'Test CPU · 8.6 GB memory',
        gpus: [], compute: 'Runs models on the CPU: no usable GPU was found', budget: 'The models may use up to 4.3 GB of memory',
        notes: [], items: [], unavailable: [], reasons: [], planNotes: [], fits: true, summary: 'Everything is downloaded · fits this device',
        installLabel: 'Install', anyRunning: false, canStart: false, runtimes: [], progress: null, canInstall: true },
    };
    let source = readFileSync('trees/data/node.tree', 'utf8');
    source = source.replace('  GROUP\n', '    SHAPE\n      NAME AiSetup\n      LABEL "AI snapshot"\n      ONE\n      PROPERTY ( NAME settings, TYPE json, FIXED )\n  GROUP\n');
    source += '\n  GROUP\n    OF AiSetup\n    RECORD ai-settings\n      settings ' + JSON.stringify(JSON.stringify(settings)) + '\n';
    const provideSource = async raw => {
      const { MemorySpace } = await import('/src/memory.ts');
      const { addPort, pokeAll, engine } = await import('/src/engine.ts');
      const memory = new MemorySpace(JSON.parse(engine.tree(raw)), () => pokeAll('node'));
      addPort('node', {
        open(address, ask) {
          const tree = memory.open(address, ask);
          if (tree && address === '' && ask?.[0] === 'DESCRIBE') tree[3] = tree[3].filter(child => !(child[0] === 'INSIDE' && child[3].some(part => part[0] === 'NAME' && part[1] === 'AiSetup')));
          return tree;
        },
        act: action => memory.act(action), changes: since => memory.changes(since),
      });
      pokeAll('node');
    };
    await page.evaluate(provideSource, source);
    await page.locator('[data-my=me]').click();
    await page.locator('dialog.mine [data-way="all settings"]').click();
    await page.locator('.frame.current .sheet nav button[data-go$="|ai"]').click();
    const host = page.locator('.frame.current .we-ai-setup');
    await host.getByText('Local AI', { exact: true }).waitFor();
    await shot(page, 'tree-local-mock');
    await host.getByText('External endpoint', { exact: true }).click();
    await host.getByText('Model servers', { exact: true }).waitFor();
    await host.getByText('Add a server', { exact: true }).waitFor();
    await shot(page, 'tree-external-mock');
    await host.getByText('Skip', { exact: true }).click();
    await host.getByText('No AI for now. Apps asking for a model will have nothing to use until one is set up.', { exact: true }).waitFor();
    const oldSnapshot = JSON.stringify(JSON.stringify(settings));
    settings.aiModels = [{ id: 'm', name: 'Mock model', kind: 'llm', kindLabel: 'Chat', endpointId: 'e', endpointName: 'Mock server', remoteModel: 'test-model', isDefault: true, ready: true, status: { state: 'ready' }, statusText: 'Ready' }];
    settings.aiEndpoints = [{ id: 'e', name: 'Mock server', kind: 'openai-compatible', kindLabel: 'OpenAI-compatible', baseUrl: 'http://127.0.0.1:9/v1', managed: false, editable: true, healthy: true, healthText: 'Answering · 1 model', modelCount: 1 }];
    source = source.replace(oldSnapshot, JSON.stringify(JSON.stringify(settings)));
    await page.evaluate(provideSource, source);
    await host.getByText('Mock model', { exact: true }).first().waitFor();
    await host.getByText('Mock server', { exact: true }).first().waitFor();
    await host.getByText('External endpoint', { exact: true }).click();
    await host.getByRole('button', { name: 'Edit this server' }).waitFor();
    await host.getByText('· 1 model uses it', { exact: true }).waitFor();
    await shot(page, 'tree-models-mock');
    await page.evaluate(async () => {
      const { Hands } = await import('/src/hands.ts');
      const hands = new Hands({ listeners: { path: new Set(), states: new Set() } }, {});
      const id = 'Endpoint/e/!settingsEdit';
      const params = [{ name: 'baseUrl', type: 'string', label: 'Address', options: [] }];
      hands.keep(id, { baseUrl: '/refused' }, params);
      const box = document.createElement('div');
      hands.askIn({ id, params, fresh: true, now: { baseUrl: '/saved' } }, box, () => {});
      if (box.querySelector('[name=baseUrl]')?.value !== '/saved') throw new Error('Refused address survived reopening');
    });
    if (errors.length) throw new Error(errors.join(' | '));
    console.log('Tree engine: Local AI, external endpoint, skip and source bindings pass; mock port only.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });