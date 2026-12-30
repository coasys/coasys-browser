/** How a view looks, very small: out of the tree it is made of. A row stands beside each other, a column under each other, and a list is there three times. */
import { For } from 'solid-js';
import type { Tree } from '../engine/tree';

export interface Bit { x: number; y: number; w: number; h: number; as: 'line' | 'head' | 'picture' | 'button' | 'card' }
const [W, H] = [120, 76];
/** What an element is, by its own word: `we:Row`, `we:img`, `we:button` … */
const wordOf = (t: Tree): string => t[0].replace(/^.*:/, '').toLowerCase();
const drawn = (t: Tree): Tree[] => t[3].filter((c) => /^(FOR|IF|THEN|ELSE|EACH|DO)$/.test(c[0]) || /^[a-z]+:/.test(c[0]));
export function likeness(view: Tree): Bit[] {
  const out: Bit[] = [];
  const put = (t: Tree, x: number, y: number, w: number, h: number, deep: number): void => {
    if (w < 5 || h < 3 || out.length > 60 || deep > 14) return;
    const word = wordOf(t);
    const kids = drawn(t);
    if (/^(img|image|avatar|picture)/.test(word)) return void out.push({ x, y, w: Math.min(w, h * 1.4), h, as: 'picture' });
    if (/^button/.test(word)) return void out.push({ x, y, w: Math.min(w, 26), h: Math.min(h, 8), as: 'button' });
    if (!kids.length) return void (/^(text|p|span|label|badge|heading|h\d|input|textarea|timestamp)/.test(word) && out.push({ x, y, w: w * (out.length % 3 === 1 ? 0.62 : 0.86), h: Math.min(h, /^h/.test(word) ? 7 : 4), as: /^h/.test(word) || !out.length ? 'head' : 'line' }));
    const list = /^(for|each)$/.test(word) ? [kids, kids, kids].flat().slice(0, 3 * kids.length) : kids;
    if (/card|surface|panel/.test(word)) out.push({ x, y, w, h, as: 'card' }), (x += 3), (y += 3), (w -= 6), (h -= 6);
    const across = /^(row|grid|wrap)/.test(word);
    const n = Math.min(list.length, 6);
    list.slice(0, n).forEach((c, i) => (across ? put(c, x + (i * w) / n, y, w / n - (n > 1 ? 3 : 0), h, deep + 1) : put(c, x, y + (i * h) / n, w, h / n - (n > 1 ? 2 : 0), deep + 1)));
  };
  const body = view[3].find((c) => c[0] === 'BODY');
  const kids = body ? drawn(body) : [];
  kids.forEach((c, i) => put(c, 8, 8 + (i * (H - 16)) / kids.length, W - 16, (H - 16) / kids.length, 0));
  return out;
}
const MAP = [[60, 40, 11], [26, 24, 7], [92, 20, 8], [98, 56, 6], [30, 58, 8]] as const;
export function Likeness(p: { how: 'map' | 'list' | 'view'; tree?: Tree }) {
  const bits = (): Bit[] => (p.how === 'list' ? [14, 28, 42, 56].flatMap((y): Bit[] => [{ x: 12, y, w: 6, h: 6, as: 'button' }, { x: 24, y: y + 1, w: 54, h: 4, as: 'line' }, { x: 90, y: y + 1, w: 18, h: 4, as: 'line' }]) : p.tree ? likeness(p.tree) : []);
  return (
    <svg class="vw-look" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {p.how === 'map' ? <><For each={MAP.slice(1)}>{([x, y]) => <path d={`M60,40L${x},${y}`} />}</For><For each={MAP}>{([x, y, r]) => <circle cx={x} cy={y} r={r} />}</For></> : undefined}
      <For each={bits()}>{(b) => <rect class={`vw-${b.as}`} x={b.x} y={b.y} width={Math.max(1, b.w)} height={Math.max(1, b.h)} rx={b.as === 'button' ? b.h / 2 : b.as === 'card' ? 5 : 2} />}</For>
    </svg>
  );
}
