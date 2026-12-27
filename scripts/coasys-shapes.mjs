/**
 * The shapes a space of the Coasys app has today, as We's own code makes them: read from the checkout in `.we`, written to
 * `web/src/ad4m/coasys.json`. Only those somebody makes something of; We adds the rest itself when it opens the space.
 *
 *   node scripts/coasys-shapes.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const KINDS = ['Topic', 'CollectionBlock', 'TextBlock', 'TaskBlock', 'EventBlock', 'LinkBlock', 'Relationship', 'Placement', 'WeNode'];
const we = path.resolve(import.meta.dirname, '../.we');
const pnpm = path.join(we, 'node_modules/.pnpm');
const esbuild = path.join(pnpm, readdirSync(pnpm).filter((d) => d.startsWith('esbuild@')).at(-1), 'node_modules/esbuild/bin/esbuild');
const dir = mkdtempSync(path.join(tmpdir(), 'coasys-shapes-'));
try {
  writeFileSync(`${dir}/in.ts`, `import { SPACE_MODELS } from ${JSON.stringify(`${we}/packages/backend-system/ad4m/src/sdnaEntities.ts`)};
const kinds = ${JSON.stringify(KINDS)};
process.stdout.write(JSON.stringify(SPACE_MODELS.map((m: any) => m.generateSHACL()).filter((s: any) => kinds.includes(s.name)).map((s: any) => s.shape.toJSON())));`);
  // We's classes are written for the older kind of decorators.
  writeFileSync(`${dir}/tsconfig.json`, JSON.stringify({ compilerOptions: { experimentalDecorators: true, useDefineForClassFields: false } }));
  execFileSync(esbuild, [`${dir}/in.ts`, '--bundle', '--platform=node', '--format=cjs', `--tsconfig=${dir}/tsconfig.json`, `--outfile=${dir}/out.cjs`, '--log-level=error'], { env: { ...process.env, NODE_PATH: `${we}/packages/backend-system/ad4m/node_modules` }, stdio: ['ignore', 'inherit', 'inherit'] });
  const shapes = JSON.parse(execFileSync(process.execPath, [`${dir}/out.cjs`], { encoding: 'utf8', maxBuffer: 1 << 26 }));
  const commit = execFileSync('git', ['-C', we, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  if (shapes.length !== KINDS.length) throw new Error(`We has ${shapes.length} of the ${KINDS.length}`);
  writeFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), `${JSON.stringify({ from: `coasys/we@${commit}`, shapes })}\n`);
  console.log(`${shapes.length} shapes of We ${commit.slice(0, 9)}`);
} finally {
  rmSync(dir, { recursive: true });
}
