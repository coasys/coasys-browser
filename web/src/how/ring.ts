/**
 * Who is in a shared perspective, on the ground below its circle: small faces on a flat ring, and in front the sign of what connects
 * them. At rest the circle hangs low over it and hides the back of the ring, with who stands there. Looked at (`open`), it rises, the ring opens and more
 * come. Over a server each has a line to the sign. Over Holochain there is no middle, so the lines go from one to the next.
 *
 * All is measured in parts of the circle's width, from its middle, so it goes with it when it is moved nearer or farther.
 */
import { botSign, botWords } from '../kinds/botof';
import { GROUND, rings } from '../home/land';
import { tintOf } from '../appearance/look';
import type { Move } from './flow';
import { kindOf, type Over, signOf, wordsOf } from './signs';

export interface Face { did: string; name: string; hue: number; picture?: string; /** Here now. */ on?: boolean; /** Whose bot, when the host said so. */ ofName?: string }
export interface Standing { over: Over; /** The others: not I. */ faces: Face[]; /** How it stands with them: a word of `SYNC`, or `away`. */ state: string; /** So far away only the shape of it is drawn. */ small: boolean; /** There is room for a letter. */ letters: boolean; /** On a phone fewer stand there until it is pressed. */ phone?: boolean }

/** So many faces stand there at rest, and so many when it is looked at. The rest is a number. */
export const MOST = { rest: 7, phone: 3, open: 12 };
const { rx: RX, face: FACE, rise: RISE } = GROUND;
/** The middle of the ring below the rim of the circle, how deep it is, and where the sign is. */
const LAID = { rest: { at: 0.08, ry: 0.22, sign: 0.17 }, open: { at: 0.04, ry: 0.26, sign: 0.05 } };
/** So much of the ring is free at each side of its front: there the sign stands. */
const GAP = 0.3;

const round = (ry: number): { a: number; far: number }[] => {
  const out = [{ a: Math.PI / 2, far: 0 }];
  for (let i = 1; i <= 360; i++) {
    const [a, b] = [Math.PI / 2 + ((i - 1) / 180) * Math.PI, Math.PI / 2 + (i / 180) * Math.PI];
    out.push({ a: b, far: out[i - 1]!.far + Math.hypot((Math.cos(b) - Math.cos(a)) * RX, (Math.sin(b) - Math.sin(a)) * ry) });
  }
  return out;
};
const ROUND = { rest: round(LAID.rest.ry), open: round(LAID.open.ry) };
export interface Spot { x: number; y: number; k: number }
/**
 * Where each of so many stands, from the middle of the circle, and how big: further back is smaller. As far apart along the ring as they can be: with
 * equal angles they would lie on each other at the sides. The first two stand in front, the last at the back.
 */
export function spots(n: number, how: 'rest' | 'open'): Spot[] {
  const [way, { at, ry }] = [ROUND[how], LAID[how]];
  const all = way[360]!.far;
  const on = Array.from({ length: n }, (_, i) => {
    const far = n === 1 ? GAP : GAP + (i / (n - 1)) * (all - 2 * GAP);
    const { a } = way.find((r) => r.far >= far)!;
    return { x: Math.cos(a) * RX, y: 0.5 + at + Math.sin(a) * ry, k: 0.91 + 0.09 * Math.sin(a) };
  });
  return on.map((_, i) => on[i % 2 ? n - 1 - (i >> 1) : i >> 1]!);
}
/** Those who are here now first: they stand in front, where they are seen. */
export function shown(faces: Face[], most: number): { faces: Face[]; more: number } {
  const all = [...faces].sort((a, b) => Number(Boolean(b.on)) - Number(Boolean(a.on)) || Number(Boolean(b.picture || b.name)) - Number(Boolean(a.picture || a.name)) || (a.did < b.did ? -1 : 1));
  return { faces: all.slice(0, most), more: Math.max(0, all.length - most) };
}

const put = (x: number, y: number): string => `calc(var(--d) * ${x.toFixed(4)}) calc(var(--d) * ${y.toFixed(4)})`;
const foot = (s: Spot): string => put(s.x, s.y - FACE * s.k * 0.42);
/** With reduced motion nothing rises: it stands open, and the land leaves room for that. */
const low = (): number => (rings.still ? RISE : 0);
const down = (s: Spot): Spot => ({ ...s, y: s.y + low() });

const given = new WeakMap<HTMLElement, Standing>();
function lines(kind: string, how: 'rest' | 'open', at: Spot[], on: boolean[]): string {
  const { at: mid, ry, sign } = LAID[how];
  const y = (v: number): string => ((v - low()) * 100 - 50).toFixed(2);
  const p = (s: Spot): string => `${(s.x * 100).toFixed(2)} ${y(s.y)}`;
  const [middle, top] = [`0 ${(sign * 100).toFixed(2)}`, how === 'open' ? -RISE * 100 : 0];
  // Along the ring, from the left of the front round the back to its right.
  const order = at.map((_, i) => i).sort((a, b) => a % 2 - b % 2 || (a % 2 ? b - a : a - b));
  const ways = kind === 'holochain' ? order.slice(0, at.length > 2 ? undefined : -1).map((i, n) => { const next = order[(n + 1) % order.length]!; return { d: `M${p(at[i]!)}L${p(at[next]!)}`, lit: Boolean(on[i] && on[next]) }; }) : at.map((s, i) => ({ d: `M${p(s)}L${middle}`, lit: Boolean(on[i]) }));
  const of = (lit: boolean): string => ways.filter((w) => w.lit === lit).map((w) => w.d).join('');
  return `<svg class="flat" data-how="${how}" viewBox="-100 0 200 60" aria-hidden="true"><ellipse cx="0" cy="${mid * 100}" rx="${RX * 100}" ry="${ry * 100}"/>${how === 'open' ? `<path class="stem" d="M0 ${top}L${middle}"/>` : ''}<path d="${of(false)}"/><path class="lit" d="${of(true)}"/></svg>`;
}

/** Draws it into `box`, which stands in the middle of the circle. */
export function stand(box: HTMLElement, s: Standing): void {
  given.set(box, s);
  const open = rings.still || box.hasAttribute('data-open');
  const kind = kindOf(s.over.way);
  Object.assign(box.dataset, { way: kind, state: s.state });
  box.toggleAttribute('data-small', s.small);
  box.toggleAttribute('data-still', rings.still);
  if (rings.still) box.toggleAttribute('data-open', true);
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', `Shared ${wordsOf(s.over)}`);
  // Who stands there only when it is open is made when it is opened: most are never looked at.
  const most = s.phone ? MOST.phone : MOST.rest;
  const { faces, more } = shown(s.faces, open ? MOST.open : most);
  const few = Math.min(faces.length, most);
  const [rest, wide] = [spots(few, 'rest'), spots(faces.length + (more && open ? 1 : 0), 'open').map(down)];
  const on = faces.map((f) => Boolean(f.on));
  const keep = [...box.querySelectorAll(':scope > .beat')];
  box.innerHTML = (rings.still ? '' : lines(kind, 'rest', rest, on)) + (open ? lines(kind, 'open', wide, on) : '') + `<span class="how-mid" style="--rest:${put(0, 0.5 + LAID.rest.sign)};--open:${put(0, 0.5 + LAID.open.sign + low())}">${signOf(s.over.way)}</span>`;
  const add = (cls: string, title: string, i: number): HTMLElement => {
    const e = document.createElement('span');
    e.className = cls;
    e.title = title;
    const [a, b] = [rest[i], wide[i]!];
    // One who comes only now comes out of the back of the ring.
    const from = a ?? { x: b.x * 0.6, y: 0.5 + LAID.rest.at - LAID.rest.ry, k: 0.82 };
    e.style.cssText = `--rest:${foot(from)};--open:${foot(b)};--k:${(a ?? b).k.toFixed(3)}`;
    e.toggleAttribute('data-late', !a);
    e.toggleAttribute('data-front', (a?.y ?? 0) > 0.5 + LAID.rest.at);
    box.append(e);
    return e;
  };
  faces.forEach((f, i) => {
    const title = [f.name || 'Somebody', f.ofName ? botWords(f.ofName) : '', f.on ? 'here now' : ''].filter(Boolean).join(', ');
    const e = add('dot', title, i);
    e.dataset.person = f.did;
    e.dataset.tint = tintOf(f.hue);
    e.setAttribute('aria-label', title);
    e.toggleAttribute('data-on', Boolean(f.on));
    if (f.picture) e.style.backgroundImage = `url(${JSON.stringify(f.picture)})`;
    else if (s.letters && f.name) e.textContent = [...f.name][0]!.toUpperCase();
    else e.classList.add('nobody');
    if (f.ofName) e.append(botSign(f.ofName));
  });
  if (more && open) add('dot more', `${more} more`, faces.length).textContent = `+${more}`;
  box.append(...keep);
}

const RISES = 260;
const turning = new WeakMap<HTMLElement, number>();
/** Somebody looks at it, or no more: the circle rises and the ring opens. `frame` is what holds both. */
export function openRing(frame: HTMLElement, yes: boolean): void {
  const box = frame.querySelector<HTMLElement>(':scope > .ring');
  if (!box || rings.still || box.hasAttribute('data-open') === yes) return;
  const s = given.get(box);
  if (!s) return;
  clearTimeout(turning.get(box));
  if (yes) {
    // First as it was, with those who are to come; then it moves.
    box.setAttribute('data-open', '');
    stand(box, s);
    box.removeAttribute('data-open');
    void box.offsetWidth;
  }
  frame.toggleAttribute('data-turns', true);
  frame.toggleAttribute('data-open', yes);
  box.toggleAttribute('data-open', yes);
  turning.set(box, window.setTimeout(() => {
    frame.removeAttribute('data-turns');
    if (!yes && box.isConnected) stand(box, given.get(box)!);
  }, RISES + 30));
}

// ---- the lights ----

const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
const [EACH, LONG, LIGHTS] = [430, 950, 6];
const runs = new Map<HTMLElement, { move: Move; n: number }>();
let clock = 0;
/** A frame has no size of its own: it is where the middle of its circle is. */
const inSight = (box: HTMLElement): boolean => { const r = box.parentElement?.getBoundingClientRect(); return Boolean(r && r.right > -80 && r.left < innerWidth + 80 && r.bottom > -80 && r.top < innerHeight + 80); };

/** `out`: it ends at somebody, and not in the circle, where it fades. */
function light(box: HTMLElement, way: { x: number; y: number }[], out = false): void {
  if (box.querySelectorAll(':scope > .beat').length >= LIGHTS) return;
  const d = parseFloat(getComputedStyle(box).getPropertyValue('--d'));
  const e = document.createElement('span');
  e.className = 'beat';
  box.append(e);
  const run = e.animate(way.map(({ x, y }, i) => ({ transform: `translate(${(x * d).toFixed(1)}px, ${(y * d).toFixed(1)}px)`, opacity: i === way.length - 1 && !out ? 0 : 1, easing: 'ease-in-out' })), { duration: LONG });
  run.onfinish = run.oncancel = () => e.remove();
}
function step(): void {
  for (const [box, r] of runs) {
    if (!box.isConnected) { runs.delete(box); continue; }
    if (document.hidden || !inSight(box)) continue;
    const open = box.hasAttribute('data-open');
    const how = open ? 'open' : 'rest';
    const dots = [...box.querySelectorAll<HTMLElement>(':scope > .dot')];
    const at = spots(dots.length, how).map(down);
    const sign = { x: 0, y: 0.5 + LAID[how].sign + low() };
    const top = { x: 0, y: (open && !rings.still ? -RISE : 0) + 0.12 };
    const here = dots.flatMap((e, i) => (e.hasAttribute('data-on') ? [at[i]!] : []));
    const { move } = r;
    const n = r.n++;
    if (move.in) {
      // From whoever made it, when they are here. Else what comes was kept: at the server, or by somebody nobody names.
      const i = move.from ? dots.findIndex((e) => e.dataset.person === move.from && e.hasAttribute('data-on')) : -1;
      light(box, [...(i >= 0 && n % 2 === 0 ? [at[i]!] : []), sign, top]);
    }
    if (move.out) light(box, [top, sign, ...(here.length ? [here[n % here.length]!] : [])], true);
  }
  if (!runs.size) clearInterval(clock), (clock = 0);
}
/** Something moves there now, or nothing does. The lights that are on their way go to their end. */
export function flow(box: HTMLElement, move: Move): void {
  // Also with reduced motion the sign is lit as long as it goes: it only does not beat.
  box.toggleAttribute('data-moving', move.in || move.out);
  if (!(move.in || move.out) || still()) return void runs.delete(box);
  const had = runs.get(box);
  if (had) return void (had.move = move);
  runs.set(box, { move, n: 0 });
  if (!clock) clock = window.setInterval(step, EACH);
  step();
}
