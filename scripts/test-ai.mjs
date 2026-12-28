/** Runs the AI contracts without the browser's WASM prerequisite. */
import { build } from '../web/node_modules/vite/dist/node/index.js';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
const out = mkdtempSync(new URL('../web/node_modules/.ai-tests-', import.meta.url).pathname);
try {
  await build({ configFile: false, ssr: { noExternal: [/@coasys\/ad4m/] }, root: new URL('../web', import.meta.url).pathname, build: { ssr: true, outDir: out, target: 'esnext', rolldownOptions: { input: new URL('../web/test/ai.test.ts', import.meta.url).pathname } } });
  const result = spawnSync(process.execPath, ['--test', `${out}/ai.test.js`], { stdio: 'inherit' });
  process.exitCode = result.status ?? 1;
} finally { rmSync(out, { recursive: true }); }
