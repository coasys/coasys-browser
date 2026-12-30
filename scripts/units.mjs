/**
 * The tests of the page's own code that need no page: `node scripts/units.mjs`. Built first, then run by Node. A test file of which
 * not all tests gave a result is named, and that is a failure: else a run can be green with a part of it lost.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const web = new URL('../web/', import.meta.url).pathname;
const { build } = await import(createRequire(`${web}package.json`).resolve('vite'));
// Inside the project, so that packages are found from there.
const out = mkdtempSync(`${web}node_modules/.units-`);
const input = readdirSync(`${web}test`).filter((f) => f.endsWith('.test.ts')).map((f) => path.join(web, 'test', f));
let status = 1;
try {
  // The browser mount pulls the engine and We's function catalog. Unit tests paint without it.
  const external = (id) => id.replaceAll('\\', '/').includes('/node/hostMount');
  await build({ configFile: false, root: web, resolve: { alias: { '@we-src/dsInterop': path.join(web, '../.we/packages/app-shell/src/frameworks/solid/dsInterop.ts'), '@we-src/vad': path.join(web, '../.we/packages/module-system/transcribe/src/vad.ts'), '@we-src/strip': path.join(web, '../.we/packages/module-system/call/src/strip.ts'), '@we-src/worklet': path.join(web, '../.we/packages/module-system/transcribe/src/workletSource.ts') } }, logLevel: 'warn', build: { ssr: true, outDir: out, target: 'esnext', minify: false, rolldownOptions: { input, external } } });
  const built = readdirSync(out).filter((f) => /\.test\.m?js$/.test(f)).map((f) => path.join(out, f));
  // A file may leave something running. Node's `--test-force-exit` ends it then, and loses results that are still on their way: so
  // each file ends itself, a moment after its last test.
  for (const f of built) appendFileSync(f, "\nimport { after as done_ } from 'node:test';\ndone_(() => { setTimeout(() => process.exit(process.exitCode), 2000).unref(); });\n");
  // Which results came, by file.
  const [counter, counted] = [path.join(out, 'count.mjs'), path.join(out, 'counted.json')];
  writeFileSync(counter, "export default async function* (events) { const n = {}; for await (const e of events) if ((e.type === 'test:pass' || e.type === 'test:fail') && !e.data.nesting && e.data.file) n[e.data.file] = (n[e.data.file] ?? 0) + 1; yield JSON.stringify(n); }");
  ({ status } = spawnSync(process.execPath, ['--test', '--test-reporter=spec', '--test-reporter-destination=stdout', `--test-reporter=${counter}`, `--test-reporter-destination=${counted}`, ...built], { stdio: 'inherit' }));
  const got = JSON.parse(readFileSync(counted, 'utf8') || '{}');
  for (const source of input) {
    // What a file says it has: one in a loop is one there and several in the results.
    const declared = readFileSync(source, 'utf8').match(/^\s*test\(/gm)?.length ?? 0;
    const name = path.basename(source, '.ts');
    const n = Object.entries(got).find(([f]) => path.basename(f).replace(/\.m?js$/, '') === name)?.[1] ?? 0;
    if (n >= declared) continue;
    console.error(`✖ ${path.basename(source)}: ${n ? `only ${n} of ${declared} tests gave a result` : 'no result'}`);
    status ||= 1;
  }
} finally {
  rmSync(out, { recursive: true });
}
process.exit(status ?? 1);
