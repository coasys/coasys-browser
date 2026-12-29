/** The tests of the page's own code that need no page: `node scripts/units.mjs`. Built first, then run by Node. */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const web = new URL('../web/', import.meta.url).pathname;
const { build } = await import(createRequire(`${web}package.json`).resolve('vite'));
// Inside the project, so that packages are found from there.
const out = mkdtempSync(`${web}node_modules/.units-`);
const input = readdirSync(`${web}test`).filter((f) => f.endsWith('.test.ts')).map((f) => path.join(web, 'test', f));
let status = 1;
try {
  const we = path.join(web, '../.we/packages');
  // The browser mount pulls the engine and We's function catalog. Unit tests paint without it.
  const external = (id) => id.replaceAll('\\', '/').includes('/node/hostMount');
  await build({ configFile: false, root: web, resolve: { alias: { '@we-src/vad': path.join(we, 'module-system/transcribe/src/vad.ts'), '@we-src/strip': path.join(we, 'module-system/call/src/strip.ts'), '@we-src/worklet': path.join(we, 'module-system/transcribe/src/workletSource.ts') } }, logLevel: 'warn', build: { ssr: true, outDir: out, target: 'esnext', minify: false, rolldownOptions: { input, external } } });
  ({ status } = spawnSync(process.execPath, ['--test', '--test-force-exit', ...readdirSync(out).filter((f) => /\.test\.m?js$/.test(f)).map((f) => path.join(out, f))], { stdio: 'inherit' }));
} finally {
  rmSync(out, { recursive: true });
}
process.exit(status ?? 1);
