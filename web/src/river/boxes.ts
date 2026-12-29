/**
 * An entity relationship diagram out of the models of a perspective: a box for each, a line for each relation, placed so that few lines cross. In
 * layers: what others lead to stands at the right of them. Only numbers come out; `boxes-paint.tsx` draws them. Nothing here knows a model by name.
 */
export interface Entity { name: string; label: string; hue: number; rows: { name: string; label: string; holds: string }[]; more: number }
export interface Leads { from: string; name: string; label: string; to: string; many: boolean }
export interface Box extends Entity { x: number; y: number; w: number; h: number }
export interface Line extends Leads { d: string; /** Where its name stands. */ x: number; y: number; /** The end at the model it leads to, and which way it comes in. */ end: { x: number; y: number; dir: 1 | -1 } ; start: { x: number; y: number; dir: 1 | -1 } }
export interface Chart { w: number; h: number; boxes: Box[]; lines: Line[]; /** How many times two lines cross. */ crossings: number }

export const HEAD = 40;
export const ROW = 24;
const [GAP, BETWEEN] = [44, 128];
const wide = (text: string, size: number): number => text.length * size * 0.56;
const size = (e: Entity): { w: number; h: number } => ({ w: Math.min(280, Math.max(150, wide(e.label, 16) + 58, ...e.rows.map((r) => wide(r.label, 14) + wide(r.holds, 13) + 44))), h: HEAD + (e.rows.length + (e.more ? 1 : 0)) * ROW + 10 });
/** How many pairs of lines between two neighbouring layers cross. */
export const crossings = (l: [number, number][]): number => l.reduce((n, [a, b], i) => n + l.slice(i + 1).filter(([c, d]) => (a - c) * (b - d) < 0).length, 0);

export function chartOf(entities: Entity[], relations: Leads[]): Chart {
  const names = new Map(entities.map((e, i) => [e.name, i]));
  const lines = relations.filter((r) => names.has(r.from) && names.has(r.to));
  const out = entities.map((_, i) => [...new Set(lines.filter((l) => names.get(l.from) === i && l.to !== l.from).map((l) => names.get(l.to)!))]);
  // A way that closes a circle is turned round for the placing, and drawn as it is.
  const turned = new Set<string>();
  const state = entities.map(() => 0);
  const visit = (i: number): void => { state[i] = 1; for (const j of out[i]!) if (state[j] === 1) turned.add(`${i} ${j}`); else if (!state[j]) visit(j); state[i] = 2; };
  entities.forEach((_, i) => state[i] || visit(i));
  const down: [number, number][] = out.flatMap((l, i) => l.map((j): [number, number] => (turned.has(`${i} ${j}`) ? [j, i] : [i, j])));
  const layer = entities.map(() => 0);
  for (let n = 0; n < entities.length; n++) for (const [a, b] of down) layer[b] = Math.max(layer[b]!, layer[a]! + 1);
  // One nothing leads to stands right before what it leads to, not far away at the left.
  for (let i = 0; i < entities.length; i++) { const to = down.filter(([a]) => a === i).map(([, b]) => layer[b]!); if (to.length && !down.some(([, b]) => b === i)) layer[i] = Math.min(...to) - 1; }
  const tied = new Set(down.flat());
  // A line that passes a layer has a place of its own in it, as a box has, so that it runs between them and not behind one. `via`: these places, by the line.
  const N = entities.length;
  const cols: number[][] = [];
  entities.forEach((_, i) => { if (tied.has(i)) (cols[layer[i]!] ??= []).push(i); });
  const via = new Map<string, number[]>();
  const steps: [number, number][] = [];
  let next = N;
  for (const [a, b] of new Map(down.map((d) => [d.join(' '), d] as const)).values()) {
    const l: number[] = [];
    for (let k = layer[a]! + 1; k < layer[b]!; k++) (cols[k] ??= []).push(next), l.push(next++);
    via.set(`${a} ${b}`, l);
    [a, ...l].forEach((x, k) => steps.push([x, [...l, b][k]!]));
  }
  const dense = cols.filter((c) => c?.length);
  // Loose ones, with no line to another, stand under each other at the end, in as many columns as keep it a page.
  const loose = entities.map((_, i) => i).filter((i) => !tied.has(i));
  // The order in each layer: by the middle of the neighbours, over and back, and the best that was seen is kept.
  const at = new Map<number, number>();
  dense.forEach((c, l) => c.forEach((i) => at.set(i, l)));
  const place = (cs: number[][]) => { const p = new Map<number, number>(); for (const c of cs) c.forEach((i, k) => p.set(i, (k + 0.5) / c.length)); return p; };
  const cross = (cs: number[][]) => { const p = place(cs); let n = 0; for (let l = 0; l + 1 < cs.length; l++) n += crossings(steps.filter(([a]) => at.get(a) === l).map(([a, b]) => [p.get(a)!, p.get(b)!])); return n; };
  let best = dense.map((c) => [...c]);
  let least = cross(best);
  let now = best.map((c) => [...c]);
  for (let turn = 0; turn < 12 && least; turn++) {
    for (const c of turn % 2 ? [...now].reverse() : now) {
      const p = place(now);
      const mid = (i: number) => { const near = steps.flatMap(([a, b]) => (b === i ? [p.get(a)!] : a === i ? [p.get(b)!] : [])); return near.length ? near.reduce((x, y) => x + y, 0) / near.length : p.get(i)!; };
      const key = new Map(c.map((i) => [i, mid(i)]));
      c.sort((a, b) => key.get(a)! - key.get(b)!);
    }
    // Two beside each other change places where that takes a crossing away.
    if (steps.length < 400) for (const c of now) for (let i = 0; i + 1 < c.length; i++) { const was = cross(now); [c[i], c[i + 1]] = [c[i + 1]!, c[i]!]; if (cross(now) >= was) [c[i], c[i + 1]] = [c[i + 1]!, c[i]!]; }
    const n = cross(now);
    if (n < least) (least = n), (best = now.map((c) => [...c]));
  }
  now = best;
  const sizes = entities.map(size);
  const high1 = (i: number) => sizes[i]?.h ?? 8;
  const high = (c: number[]) => c.reduce((s, i) => s + high1(i) + GAP, -GAP);
  const tallest = Math.max(320, ...now.map(high));
  for (const i of loose) { const last = now.at(-1); if (last && last.every((x) => loose.includes(x)) && high(last) + GAP + sizes[i]!.h <= tallest) last.push(i); else now.push([i]); }
  const H = Math.max(0, ...now.map(high));
  const pass = new Map<number, { x: number; y: number; w: number }>();
  const boxes: Box[] = [];
  let x = 24;
  for (const c of now) {
    let y = 24 + (H - high(c)) / 2;
    const real = c.filter((i) => i < N);
    const w = Math.max(20, ...real.map((i) => sizes[i]!.w));
    for (const i of c) { if (i < N) boxes[i] = { ...entities[i]!, ...sizes[i]!, w, x, y }; else pass.set(i, { x, y: y + 4, w }); y += high1(i) + GAP; }
    // A line to itself has its name beside it, and that needs its room.
    const selves = lines.filter((l) => l.from === l.to && real.includes(names.get(l.from)!));
    x += w + Math.max(c.some((i) => tied.has(i)) ? BETWEEN : 40, ...selves.map((l, n) => 66 + n * 14 + wide(l.label, 14)));
  }
  const W = Math.max(0, ...boxes.map((b) => b.x + b.w)) + 24;
  // Each line leaves at its own row, so that one sees which property it is, and comes in at the head of the other.
  const rowY = (b: Box, l: Leads) => { const k = b.rows.findIndex((r) => r.name === l.name); return b.y + HEAD + (k < 0 ? b.rows.length : k) * ROW + ROW / 2; };
  const into = new Map<string, number>();
  let widest = W;
  const drawn = lines.map((l): Line => {
    const [a, b] = [boxes[names.get(l.from)!]!, boxes[names.get(l.to)!]!];
    const y1 = rowY(a, l);
    if (a === b) {
      const n = into.get(`self ${b.name}`) ?? 0;
      into.set(`self ${b.name}`, n + 1);
      const [r, y2] = [a.x + a.w, a.y + 14 + n * 9];
      const far = r + 46 + n * 14;
      widest = Math.max(widest, far + wide(l.label, 14) + 24);
      return { ...l, d: `M${r},${y1}C${far},${y1} ${far},${y2} ${r},${y2}`, x: far - 4, y: (y1 + y2) / 2 + 5, start: { x: r, y: y1, dir: 1 }, end: { x: r, y: y2, dir: 1 } };
    }
    const [ia, ib] = [names.get(l.from)!, names.get(l.to)!];
    const through = (via.get(`${ia} ${ib}`) ?? [...(via.get(`${ib} ${ia}`) ?? [])].reverse()).map((i) => pass.get(i)!);
    const right = b.x > a.x + a.w - 1;
    const same = !right && b.x + b.w > a.x;
    const side = `${b.name} ${right ? 'l' : 'r'}`;
    const n = into.get(side) ?? 0;
    into.set(side, n + 1);
    const y2 = b.y + 14 + (n % 3) * 13;
    const [x1, x2] = right ? [a.x + a.w, b.x] : same ? [a.x + a.w, b.x + b.w] : [a.x, b.x + b.w];
    if (through.length) {
      // From place to place, straight through each layer, and curved between them. Its name stands in the first gap.
      const f = right ? 1 : -1;
      let d = `M${x1},${y1}`;
      let [px, py] = [x1, y1];
      const go = (tx: number, ty: number) => { const c = Math.max(24, Math.abs(tx - px) / 2) * f; d += `C${px + c},${py} ${tx - c},${ty} ${tx},${ty}`; [px, py] = [tx, ty]; };
      for (const v of through) { go(right ? v.x : v.x + v.w, v.y); px = right ? v.x + v.w : v.x; d += `L${px},${py}`; }
      const first = through[0]!;
      const [lx, ly] = [(x1 + (right ? first.x : first.x + first.w)) / 2, (y1 + first.y) / 2 - 7];
      go(x2, y2);
      return { ...l, d, x: lx, y: ly, start: { x: x1, y: y1, dir: right ? 1 : -1 }, end: { x: x2, y: y2, dir: right ? -1 : 1 } };
    }
    const c = right ? Math.max(46, (x2 - x1) / 2) : same ? 60 : -Math.max(46, (x1 - x2) / 2);
    const [cx1, cx2] = [x1 + c, same ? x2 + c : x2 - c];
    const mid = (p: number, q: number, s: number, t: number) => (p + 3 * q + 3 * s + t) / 8;
    return { ...l, d: `M${x1},${y1}C${cx1},${y1} ${cx2},${y2} ${x2},${y2}`, x: mid(x1, cx1, cx2, x2), y: mid(y1, y1, y2, y2) - 7, start: { x: x1, y: y1, dir: right || same ? 1 : -1 }, end: { x: x2, y: y2, dir: right ? -1 : 1 } };
  });
  // No name of a line on another, nor on a box.
  const words: { x: number; y: number; w: number }[] = [];
  for (const l of drawn) {
    const w = wide(l.label, 14) + 8;
    const self = l.from === l.to;
    const hits = (y: number) => words.some((o) => Math.abs(o.y - y) < 17 && Math.abs(o.x - (self ? l.x + w / 2 : l.x)) < (o.w + w) / 2) || boxes.some((b) => y > b.y - 2 && y - 13 < b.y + b.h + 2 && (self ? l.x + w : l.x + w / 2) > b.x && (self ? l.x : l.x - w / 2) < b.x + b.w);
    for (const by of [0, 18, -18, 36, -36, 54, -54, 72, -72]) if (!hits(l.y + by)) { l.y += by; break; }
    words.push({ x: self ? l.x + w / 2 : l.x, y: l.y, w });
  }
  return { w: widest, h: Math.max(H + 48, ...drawn.map((l) => l.y + 12)), boxes, lines: drawn, crossings: least };
}
