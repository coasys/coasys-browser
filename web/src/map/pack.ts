/** Places for circles inside a circle. Where a child is belongs to the link, so this makes links. */
import type { Link } from '../workspace/plane';

/** Circles side by side: up to three rows that fit a wide screen. */
export function ring(ids: string[]): Link[] {
  const n = ids.length;
  if (n === 1) return [{ child: ids[0], x: 0, y: 0.04, d: 0.6 }];
  const rows = n <= 3 ? 1 : n <= 8 ? 2 : 3;
  const per = Math.ceil(n / rows);
  const d = Math.min(0.86 / per, 0.74 / rows, 0.38) * 0.98;
  return ids.map((child, i) => {
    const row = Math.floor(i / per);
    const inRow = Math.min(per, n - row * per);
    return { child, x: ((i % per) - (inRow - 1) / 2) * d * 1.05, y: (row - (rows - 1) / 2) * d * 1.05 + 0.045, d };
  });
}

/** As many as there are, packed like honey from the middle, under the caption. */
export function hex(ids: string[]): Link[] {
  const n = ids.length;
  if (!n) return [];
  if (n <= 3) return ring(ids);
  const spots: { x: number; y: number; r: number }[] = [];
  for (let q = -8; q <= 8; q++) for (let r = -8; r <= 8; r++) {
    const x = q + r / 2;
    const y = (r * Math.sqrt(3)) / 2;
    spots.push({ x, y, r: Math.hypot(x, y) });
  }
  spots.sort((a, b) => a.r - b.r || a.y - b.y || a.x - b.x);
  const used = spots.slice(0, n);
  const reach = Math.max(...used.map((s) => s.r)) + 0.5;
  // Many reach further up: they move down and get smaller, clear of the caption.
  const step = (n > 7 ? 0.365 : 0.4) / reach;
  // Reading order: rows from the top, each from the left.
  used.sort((a, b) => a.y - b.y || a.x - b.x);
  return used.map((s, i) => ({ child: ids[i], x: s.x * step, y: s.y * step + (n > 7 ? 0.085 : 0.06), d: step * 0.94 }));
}
