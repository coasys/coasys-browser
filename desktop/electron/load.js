/**
 * What the process of the node takes, as this system counts it: memory, processor, its folder, what is left on the disk. The
 * node itself says nothing of it. On Linux from `/proc`; elsewhere only the disk.
 */
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';

import { freeAt } from './care.js';

/** Clock ticks in a second: Linux tells programs 100, whatever the kernel runs at. */
const TICKS = 100;
/** The folder is counted again when it was counted longer ago than this: it is read whole. */
const AGAIN = 60_000;

export function meter() {
  let last;
  let folder = { at: 0, bytes: undefined };
  const process_ = (pid) => {
    try {
      // The name in brackets may hold spaces: the numbers begin after it.
      const stat = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ').at(-1).split(' ');
      const memory = Number(/^VmRSS:\s+(\d+)/m.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1]) * 1024;
      return { used: (Number(stat[11]) + Number(stat[12])) / TICKS, memory: memory || undefined };
    } catch {
      return undefined;
    }
  };
  return (pid, dir, since) => {
    const at = Date.now();
    if (at - folder.at > AGAIN) {
      folder.at = at;
      execFile('du', ['-sk', dir], (_e, out) => { const kb = Number(/^\d+/.exec(out ?? '')?.[0]); if (kb) folder.bytes = kb * 1024; });
    }
    const now = pid && process_(pid);
    const before = last?.pid === pid ? last : undefined;
    if (now) last = { pid, at, used: now.used };
    const free = freeAt(dir);
    return {
      memory: now?.memory, since, data: folder.bytes, free: Number.isFinite(free) ? free : undefined,
      processor: now && before && at > before.at ? Math.max(0, Math.round((100 * (now.used - before.used)) / ((at - before.at) / 1000))) : undefined,
    };
  };
}
