/**
 * WE's own source, for the few scripts that compare with it or take something from it by hand: `coasys-shapes.mjs`,
 * `check-newplace.mjs`, `check-placelook.mjs` and `port-themes.mts`. Nothing else needs it: not the build, the tests, CI or a release.
 *
 *   git clone https://github.com/coasys/we /path/to/we && cd /path/to/we && git checkout 0e712f95e
 *   HUSKY=0 pnpm install --frozen-lockfile && pnpm --filter '@we/template-cartridges...' --filter '@we/backend-ad4m...' build
 *   WE_DIR=/path/to/we node scripts/coasys-shapes.mjs
 *
 * `port-themes.mts` reads one commit out of the clone and needs nothing installed there.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';

export function weCheckout() {
  const dir = process.env.WE_DIR && path.resolve(process.env.WE_DIR);
  if (dir && existsSync(path.join(dir, 'packages/templates/cartridges'))) return dir;
  console.error(`WE_DIR ${dir ? `is ${dir}, and that is no checkout of coasys/we` : 'names no checkout of coasys/we'}: scripts/we-checkout.mjs says how to get one`);
  process.exit(1);
}
