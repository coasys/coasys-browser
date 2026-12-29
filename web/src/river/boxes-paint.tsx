/** Draws the diagram of `boxes.ts`, and lets one come nearer in its own frame: by its buttons, two fingers, or by pulling it with a mouse. The wheel is the page's. */
import { createEffect, createSignal, For, onCleanup, onMount } from 'solid-js';
import { type Chart, HEAD, ROW } from './boxes';

const cut = (s: string, most: number): string => (s.length <= most ? s : `${s.slice(0, most - 1).trimEnd()}…`);
export function Boxes(p: { chart: Chart; label: string; lit?: string; press: (word: string) => void }) {
  let frame!: HTMLDivElement;
  let svg!: SVGSVGElement;
  const [size, setSize] = createSignal({ w: 1, h: 1 });
  /** What is seen: the middle of it, and how many pixels one unit has. */
  const [see, setSee] = createSignal({ x: 0, y: 0, k: 1 });
  const fits = () => Math.min(1.15, size().w / p.chart.w, size().h / p.chart.h);
  const fit = () => setSee({ x: p.chart.w / 2, y: p.chart.h / 2, k: fits() });
  const zoom = (by: number, at?: { x: number; y: number }) => setSee((s) => { const k = Math.max(Math.min(0.3, fits()), Math.min(2.5, s.k * by)); const [dx, dy] = at ? [at.x - size().w / 2, at.y - size().h / 2] : [0, 0]; return { k, x: s.x + dx / s.k - dx / k, y: s.y + dy / s.k - dy / k }; });
  onMount(() => {
    const look = new ResizeObserver(() => setSize({ w: frame.clientWidth, h: frame.clientHeight }));
    look.observe(frame);
    onCleanup(() => look.disconnect());
    // Two fingers on a touch pad come as a wheel with Control held: that is meant for the diagram, any other wheel for the page.
    const pinch = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); e.stopPropagation(); const r = frame.getBoundingClientRect(); zoom(Math.exp(-e.deltaY / 160), { x: e.clientX - r.x, y: e.clientY - r.y }); };
    frame.addEventListener('wheel', pinch, { passive: false });
    const down = new Map<number, { x: number; y: number }>();
    const start = (e: PointerEvent) => { if (e.target instanceof Element && e.target.closest('button')) return; down.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
    const move = (e: PointerEvent) => {
      const was = down.get(e.pointerId);
      if (!was) return;
      const [dx, dy] = [e.clientX - was.x, e.clientY - was.y];
      if (down.size === 2) {
        const other = [...down].find(([id]) => id !== e.pointerId)![1];
        const r = frame.getBoundingClientRect();
        zoom(Math.hypot(e.clientX - other.x, e.clientY - other.y) / Math.max(1, Math.hypot(was.x - other.x, was.y - other.y)), { x: (e.clientX + other.x) / 2 - r.x, y: (e.clientY + other.y) / 2 - r.y });
        setSee((s) => ({ ...s, x: s.x - dx / 2 / s.k, y: s.y - dy / 2 / s.k }));
      // One finger scrolls the page.
      } else if (e.pointerType === 'mouse') setSee((s) => ({ ...s, x: s.x - dx / s.k, y: s.y - dy / s.k }));
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const up = (e: PointerEvent) => void down.delete(e.pointerId);
    frame.addEventListener('pointerdown', start);
    addEventListener('pointermove', move);
    for (const w of ['pointerup', 'pointercancel']) addEventListener(w, up as EventListener);
    onCleanup(() => { removeEventListener('pointermove', move); for (const w of ['pointerup', 'pointercancel']) removeEventListener(w, up as EventListener); });
  });
  createEffect(() => { size(); p.chart.w; p.chart.h; fit(); });
  /** As a file, with the colours it has here. */
  const save = () => {
    const copy = svg.cloneNode(true) as SVGSVGElement;
    const [of, to] = [[svg, ...svg.querySelectorAll('*')], [copy, ...copy.querySelectorAll('*')]];
    of.forEach((e, i) => { const s = getComputedStyle(e); (to[i] as SVGElement).setAttribute('style', ['fill', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'font-size', 'font-weight', 'font-family', 'text-anchor'].map((k) => `${k}:${s.getPropertyValue(k)}`).join(';')); });
    copy.setAttribute('viewBox', `0 0 ${p.chart.w} ${p.chart.h}`);
    copy.setAttribute('width', String(p.chart.w));
    copy.setAttribute('height', String(p.chart.h));
    copy.style.background = getComputedStyle(frame).getPropertyValue('--we-role-surface-sunken');
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `${p.label.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase() || 'models'}.svg` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const view = () => { const s = see(); return `${s.x - size().w / 2 / s.k} ${s.y - size().h / 2 / s.k} ${size().w / s.k} ${size().h / s.k}`; };
  const keys = (e: KeyboardEvent, word: string) => { if (e.key === 'Enter' || e.key === ' ') e.preventDefault(), e.stopPropagation(), p.press(word); };
  const hue = (h: number) => `oklch(var(--rv-disc) var(--rv-disc-c) ${h.toFixed(0)})`;
  return (
    <div class="bx" ref={frame} style={{ height: `${Math.min(640, Math.max(260, p.chart.h * Math.min(1, size().w / p.chart.w) + 20))}px` }}>
      <svg ref={svg} class="river" role="group" aria-label={p.label} viewBox={view()}>
        <For each={p.chart.lines}>{(l) => {
          const [e, s] = [l.end, l.start];
          const x = (n: number) => e.x + e.dir * n;
          return <g class="bx-line rv-press" data-relation={`${l.from}>${l.name}`} role="button" tabindex="0" aria-label={`${l.label}: ${l.many ? 'many' : 'one'}`} onClick={() => p.press(l.from)} onKeyDown={(ev) => keys(ev, l.from)}>
            <path class="bx-hit" d={l.d} /><path d={l.d} />
            {/* Crow’s foot: three toes for many, one stroke across for one. */}
            <path d={l.many ? `M${x(13)},${e.y}L${e.x},${e.y - 7}M${x(13)},${e.y}L${e.x},${e.y + 7}` : `M${x(9)},${e.y - 6}L${x(9)},${e.y + 6}`} />
            <circle cx={s.x} cy={s.y} r="3" />
            <text x={l.x} y={l.y} text-anchor={l.from === l.to ? 'start' : 'middle'}>{cut(l.label, 26)}</text>
          </g>;
        }}</For>
        <For each={p.chart.boxes}>{(b) => <g class="bx-box rv-press" data-box={b.name} data-lit={p.lit === b.name ? '' : undefined} role="button" tabindex="0" onClick={() => p.press(b.name)} onKeyDown={(e) => keys(e, b.name)}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="12" style={{ stroke: hue(b.hue) }} />
          <circle cx={b.x + 19} cy={b.y + HEAD / 2 + 1} r="6" style={{ fill: hue(b.hue) }} />
          <text class="bx-head" x={b.x + 34} y={b.y + HEAD / 2 + 6}>{cut(b.label, 26)}</text>
          <path class="bx-rule" d={`M${b.x},${b.y + HEAD - 2}H${b.x + b.w}`} />
          <For each={b.rows}>{(r, i) => <><text class="bx-row" x={b.x + 14} y={b.y + HEAD + i() * ROW + 17}>{cut(r.label, 22)}</text><text class="bx-holds" text-anchor="end" x={b.x + b.w - 14} y={b.y + HEAD + i() * ROW + 17}>{cut(r.holds, 14)}</text></>}</For>
          {b.more ? <text class="bx-holds" x={b.x + 14} y={b.y + HEAD + b.rows.length * ROW + 17}>{b.more} more</text> : undefined}
        </g>}</For>
      </svg>
      <div class="bx-acts"><button type="button" title="Nearer" aria-label="Nearer" onClick={() => zoom(1.3)}><we-icon name="plus" size="xs" /></button><button type="button" title="Farther" aria-label="Farther" onClick={() => zoom(1 / 1.3)}><we-icon name="minus" size="xs" /></button><button type="button" title="All of it" aria-label="All of it" onClick={fit}><we-icon name="corners-out" size="xs" /></button><button type="button" title="Save as a picture" aria-label="Save as a picture" onClick={save}><we-icon name="download-simple" size="xs" /></button></div>
    </div>
  );
}
