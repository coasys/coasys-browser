/** What can be wrong with the folder before the node is started on it: no room, or data of a newer version. Each says so in a sentence. */
import { copyFileSync, existsSync, mkdirSync, readFileSync, statfsSync } from 'node:fs';
import path from 'node:path';

import { keep } from './folder.js';

const MB = 1024 * 1024;
/** Below the first the node is not started: a database that can not write to its end is lost. Below the second it is said. */
export const [LEAST, LITTLE] = [300 * MB, 2048 * MB];
export const freeAt = (dir) => { try { const s = statfsSync(dir); return s.bavail * s.bsize; } catch { return Infinity; } };
export const size = (bytes) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.round(bytes / 1e6)} MB`);

export function room(dir, free = freeAt(dir)) {
  if (free < LEAST) throw new Error(`The disk is full: ${size(free)} are free, and the node needs ${size(LEAST)} to start safely. Nothing was changed. Make room and try again.`);
}

/** `-1`, `0` or `1`, for `0.13.1-staging.31` and the like. */
export function compare(a, b) {
  const parts = (v) => { const [core, pre] = String(v).trim().split(/-(.*)/s); return [core.split('.').map(Number), pre ? pre.split('.').map((x) => (/^\d+$/.test(x) ? Number(x) : x)) : undefined]; };
  const [[x, p], [y, q]] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0) ? -1 : 1;
  if (!p || !q) return p ? -1 : q ? 1 : 0;
  for (let i = 0; i < Math.max(p.length, q.length); i++) {
    if (p[i] === q[i]) continue;
    if (p[i] === undefined || q[i] === undefined) return p[i] === undefined ? -1 : 1;
    if (typeof p[i] !== typeof q[i]) return typeof p[i] === 'number' ? -1 : 1;
    return p[i] < q[i] ? -1 : 1;
  }
  return 0;
}

/**
 * The executor empties a folder that a newer version wrote when it is set up again, so a newer one is refused here, before
 * it is asked. An older one is opened: what can not be made again is copied aside first. Says what it did.
 */
export function opened(folder, version) {
  const file = path.join(folder.data, 'last-seen-version');
  const before = folder.made.opened ?? (existsSync(file) ? readFileSync(file, 'utf8').trim() : '');
  if (before && compare(before, version) > 0) throw new Error(`Your data was opened with a newer version of this app before (AD4M ${before}). This one brings ${version} and can not read it. Your data was not changed. Start the newer app again.`);
  let said = '';
  if (before && compare(before, version) < 0) {
    const aside = path.join(folder.root, `before-${version}`);
    mkdirSync(aside, { recursive: true, mode: 0o700 });
    for (const f of [path.join(folder.data, 'ad4m', 'agent.json'), folder.key, folder.config]) if (existsSync(f)) copyFileSync(f, path.join(aside, path.basename(f)));
    said = `data of AD4M ${before} opened with ${version}`;
  }
  if (before !== version) keep(folder.mark, (folder.made = { ...folder.made, opened: version }));
  return said;
}
