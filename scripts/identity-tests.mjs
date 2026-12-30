#!/usr/bin/env node
/**
 * We's own tests of the identity window: its screens, the window, the theme and the devices.
 * They run on the copy in `desktop/identity/portal`.
 *
 *   node scripts/identity-tests.mjs
 *
 * Vitest, `@we/themes` and `@we/tokens` are dev dependencies of `desktop` (`cd desktop && pnpm install`).
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const vitest = path.join(root, 'desktop/node_modules/.bin/vitest');
if (!existsSync(vitest)) {
  console.error('identity-tests: vitest is not installed. Run `cd desktop && pnpm install`.');
  process.exit(1);
}
const run = spawnSync(vitest, ['run'], { cwd: path.join(root, 'desktop/identity/portal'), stdio: 'inherit' });
process.exit(run.status ?? 1);
