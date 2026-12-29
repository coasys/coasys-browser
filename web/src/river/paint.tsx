/** Draws what `river.ts` worked out. It decides nothing about where things are; the colours come from the theme (`river.css`). */
import './river.css';
import { createMemo, createUniqueId, For, Show } from 'solid-js';
import type { Drawing, Edge, Sign, Water, Word } from './river';
import { wide } from './river';

const r = (n: number) => Math.round(n * 10) / 10;
const water = ({ hue, far }: Pick<Water, 'hue' | 'far'>) => `oklch(calc(var(--rv-l) + var(--rv-by) * ${far.toFixed(2)}) calc(var(--rv-c) * ${(0.55 + 0.45 * far).toFixed(2)}) ${r(hue)})`;
const bright = (hue: number) => `oklch(var(--rv-disc) var(--rv-disc-c) ${r(hue)})`;
const dim = (hue: number) => `oklch(var(--rv-dim) 0.08 ${r(hue)})`;
/** What does not fit ends with three dots. */
const cut = (w: Word) => (wide(w.text, w.size) <= w.most * 1.08 ? w.text : `${w.text.slice(0, Math.max(3, Math.floor(w.most / (w.size * 0.52)) - 1)).trimEnd()}…`);

/** `press`: a kind, or a flow as `Kind>Flow`. `lit`: the one that is read about. */
export function River(p: { d: Drawing; label: string; flowOf: (flow: string) => string; lit?: string; press: (word: string) => void; /** To a thing of the space. */ lead?: (id: string) => void }) {
  const id = createUniqueId();
  const stops = createMemo(() => {
    const all: { a: Edge; b: Edge }[] = [];
    const at = new Map<string, number>();
    const fills = p.d.ribs.map(({ from: a, to: b }) => {
      if (a.is.o === 1 && b.is.o === 1 && a.is.hue === b.is.hue && a.is.far === b.is.far) return water(a.is);
      const key = JSON.stringify([a.is, b.is, r(a.x), r(b.x)]);
      if (!at.has(key)) at.set(key, all.length), all.push({ a, b });
      return `url(#${id}g${at.get(key)})`;
    });
    return { all, fills };
  });
  const marks = createMemo(() => [...new Map(p.d.arms.filter((a) => a.arrow).map((a) => [`${r(a.hue)}-${a.wide}`, a] as const))]);
  const body = (i: number) => {
    const { from: a, to: b } = p.d.ribs[i]!;
    // A little over the edge: else a hair of the ground is seen between two.
    const [ax, bx, m] = [r(a.x) - (a.is.o === 1 ? 0.4 : 0), r(b.x) + (b.is.o === 1 ? 0.4 : 0), r((a.x + b.x) / 2)];
    const [at, ab, bt, bb] = [r(a.y - a.w / 2), r(a.y + a.w / 2), r(b.y - b.w / 2), r(b.y + b.w / 2)];
    const o = (x: number, y: number) => (p.d.down ? `${y},${x}` : `${x},${y}`);
    const top = `M${o(ax, at)}C${o(m, at)} ${o(m, bt)} ${o(bx, bt)}`;
    return { all: `${top}L${o(bx, bb)}C${o(m, bb)} ${o(m, ab)} ${o(ax, ab)}z`, edge: `${top}M${o(ax, ab)}C${o(m, ab)} ${o(m, bb)} ${o(bx, bb)}` };
  };
  /** All of one kind that is drawn, as one thing to press; and the name of each flow. */
  const keys = (e: KeyboardEvent, word: string) => { if (e.key === 'Enter' || e.key === ' ') e.preventDefault(), e.stopPropagation(), p.press(word); };
  const word = (o: { kind?: string; flow?: string }): string | undefined => o.kind ?? (o.flow && `${p.flowOf(o.flow)}>${o.flow}`);
  const Say = (q: { w: Word }) => {
    const to = word(q.w);
    const text = () => <text x={r(q.w.x)} y={r(q.w.y)} font-size={String(q.w.size)} text-anchor={q.w.at} class={`rv-${q.w.look}`}>{cut(q.w)}<Show when={cut(q.w) !== q.w.text}><title>{q.w.text}</title></Show></text>;
    return <Show when={to} fallback={text()}><g class="rv-press" role="button" tabindex="0" data-word={to} data-lit={p.lit === to ? '' : undefined} onClick={() => p.press(to!)} onKeyDown={(e) => keys(e, to!)}>{text()}</g></Show>;
  };
  return (
    <svg class="river" role="group" aria-label={p.label} viewBox={`0 0 ${r(p.d.w)} ${r(p.d.h)}`}>
      <defs>
        <For each={stops().all}>{({ a, b }, i) => <linearGradient id={`${id}g${i()}`} gradientUnits="userSpaceOnUse" x1={p.d.down ? 0 : r(a.x)} x2={p.d.down ? 0 : r(b.x)} y1={p.d.down ? r(a.x) : 0} y2={p.d.down ? r(b.x) : 0}><stop offset="0" style={{ 'stop-color': water(a.is), 'stop-opacity': a.is.o }} /><stop offset="1" style={{ 'stop-color': water(b.is), 'stop-opacity': b.is.o }} /></linearGradient>}</For>
        <For each={marks()}>{([key, a]) => { const broad = a.wide > 15; return <marker id={`${id}m${key}`} viewBox="0 0 10 10" preserveAspectRatio="none" refX={broad ? 0 : 6} refY="5" markerUnits="userSpaceOnUse" markerWidth={broad ? a.wide * 0.7 : Math.max(12, a.wide * 1.7)} markerHeight={broad ? a.wide : Math.max(12, a.wide * 1.7)} orient="auto"><path d="M0,0L10,5L0,10z" style={{ fill: broad ? water({ hue: a.hue, far: 0.8 }) : dim(a.hue) }} /></marker>; }}</For>
      </defs>
      <For each={p.d.ribs}>{(rib, i) => <><path class="rv-water" d={body(i()).all} style={{ fill: stops().fills[i()] }} /><Show when={rib.guess && rib.from.is.o && rib.to.is.o}><path class="rv-guess" d={body(i()).edge} style={{ stroke: dim(rib.to.is.hue) }} /></Show></>}</For>
      <For each={p.d.arms}>{(a) => <path d={a.d} fill="none" style={{ stroke: a.wide > 15 ? water({ hue: a.hue, far: 0.8 }) : dim(a.hue) }} stroke-width={a.wide} marker-end={a.arrow ? `url(#${id}m${r(a.hue)}-${a.wide})` : undefined} />}</For>
      <For each={p.d.lines}>{(l) => <path class={`rv-${l.look}`} d={`M${r(l.x1)},${r(l.y1)}L${r(l.x2)},${r(l.y2)}`} />}</For>
      <For each={p.d.dots}>{(o) => <circle class={`rv-dot rv-${o.look}${o.kind ? ' rv-press' : ''}`} cx={r(o.x)} cy={r(o.y)} r={r(o.r)} data-lit={o.kind && p.lit === o.kind ? '' : undefined} style={o.look === 'dim' ? { fill: water({ hue: o.hue, far: 0.9 }), stroke: bright(o.hue) } : o.look === 'full' || o.look === 'mini' ? { fill: bright(o.hue) } : {}} onClick={() => o.kind && p.press(o.kind)} />}</For>
      <For each={p.d.words}>{(w) => <Say w={w} />}</For>
      <For each={p.d.things}>{(t) => <Show when={t.id} fallback={<text class="rv-faint rv-more" x={r(t.x)} y={r(t.y)} font-size="14">{t.text}</text>}>
        <g class="rv-press rv-thing" role="button" tabindex="0" data-thing={t.id} onClick={() => p.lead?.(t.id!)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') e.preventDefault(), e.stopPropagation(), p.lead?.(t.id!); }}>
          <title>{t.text}</title><circle cx={r(t.x + 5)} cy={r(t.y - 5)} r="5" style={{ fill: t.css }} /><text x={r(t.x + 17)} y={r(t.y)} font-size="14">{cut({ text: t.text, size: 14, most: t.most } as Word)}</text>
        </g></Show>}</For>
    </svg>
  );
}

/** The sign of a module: how many there are at each stop of its way. */
export function SignOf(p: { sign: Sign }) {
  const [W, H] = [132, 60];
  const s = p.sign;
  if (s.how === 'still') {
    const x = (i: number) => W / 2 + (i - (s.hues.length - 1) / 2) * 38;
    return <svg class="river sign" aria-hidden="true" viewBox={`0 0 ${W} ${H}`}><For each={s.ties}>{([a, b]) => <path class="rv-link" d={b - a > 1 ? `M${x(a)},${H / 2}Q${(x(a) + x(b)) / 2},${H + 4} ${x(b)},${H / 2}` : `M${x(a)},${H / 2}L${x(b)},${H / 2}`} />}</For><For each={s.hues}>{(h, i) => <circle class="rv-dot rv-dim" cx={x(i())} cy={H / 2} r="11" style={{ fill: water({ hue: h, far: 0.9 }), stroke: bright(h) }} />}</For></svg>;
  }
  if (s.how === 'ring') {
    const on = (i: number) => { const a = (i / s.cols.length) * 2 * Math.PI - Math.PI / 2; return [W / 2 + 21 * Math.cos(a), H / 2 + 21 * Math.sin(a)] as const; };
    return <svg class="river sign" aria-hidden="true" viewBox={`0 0 ${W} ${H}`}><circle class="rv-line" cx={W / 2} cy={H / 2} r="21" /><For each={s.cols}>{(_, i) => <circle class="rv-dot" cx={on(i())[0]} cy={on(i())[1]} r={i() ? 6 : 8} style={{ fill: bright(s.hues[i()]!) }} />}</For></svg>;
  }
  const x = (i: number) => 14 + (i * (W - 28)) / Math.max(1, s.cols.length - 1);
  const y = (n: number, j: number) => H / 2 + (j - (n - 1) / 2) * 20;
  const lines = s.cols.slice(1).flatMap((n, i) => Array.from({ length: Math.max(n, s.cols[i]!) }, (_, j) => { const [a, b] = [y(s.cols[i]!, Math.min(j, s.cols[i]! - 1)), y(n, Math.min(j, n - 1))]; const [x1, x2] = [x(i), x(i + 1)]; return `M${r(x1)},${a}C${r((x1 + x2) / 2)},${a} ${r((x1 + x2) / 2)},${b} ${r(x2)},${b}`; }));
  const last = s.cols.length - 1;
  return (
    <svg class="river sign" aria-hidden="true" viewBox={`0 0 ${W} ${H}`}>
      <For each={lines}>{(d) => <path class="rv-line" d={d} />}</For>
      <For each={s.cols}>{(n, i) => <For each={Array.from({ length: n })}>{(_, j) => <circle class="rv-dot" cx={r(x(i()))} cy={y(n, j())} r={n > 1 ? 7 : i() === 0 || i() === last ? 11 : 7} style={{ fill: i() === last ? bright(s.hues[i()]!) : water({ hue: s.hues[i()]!, far: 1.25 }) }} />}</For>}</For>
    </svg>
  );
}
