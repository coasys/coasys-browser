/**
 * Who is in a shared perspective, on the ground below its circle: small faces on a flat ring, in its middle the sign of what
 * connects them, and a stem from there up to the circle. Over a server each has a line to it. Over Holochain there is no middle,
 * so the lines go from one to the next, and the sign is only a word about them.
 *
 * All is measured in parts of the circle's width, so it goes with it when it is moved nearer or farther. A light runs along a
 * line when something came from somebody or went out, and only then.
 */
import { GROUND } from '../land';
import { tintOf } from '../look';
import { kindOf, type Over, signOf, wordsOf } from './signs';

export interface Face { did: string; name: string; hue: number; picture?: string; /** Here now. */ on?: boolean }
export interface Standing { over: Over; /** The others: not I. */ faces: Face[]; /** How it stands with them: a word of `SYNC`. */ state: string; /** So far away only the shape of it is drawn. */ small: boolean; /** There is room for a letter. */ letters: boolean }

/** So many faces stand there. The rest is a number. */
export const MOST = 7;
const { rx: RX, ry: RY, at: AT, face: FACE } = GROUND;

/** The way round the ring in small steps, each with how far one has come: seen so flat, equal angles would put people on each other at the sides. */
const ROUND = ((): { a: number; far: number }[] => {
  const out = [{ a: Math.PI / 2, far: 0 }];
  for (let i = 1; i <= 360; i++) {
    const [a, b] = [Math.PI / 2 + ((i - 1) / 180) * Math.PI, Math.PI / 2 + (i / 180) * Math.PI];
    out.push({ a: b, far: out[i - 1]!.far + Math.hypot((Math.cos(b) - Math.cos(a)) * RX, (Math.sin(b) - Math.sin(a)) * RY) });
  }
  return out;
})();
/** Where each of so many stands: x and y from the middle of the ring, and how big: further back is smaller. The front is open, so that nobody hides the sign. */
export function spots(n: number): { x: number; y: number; k: number }[] {
  const all = ROUND[360]!.far;
  return Array.from({ length: n }, (_, i) => {
    const { a } = ROUND.find((r) => r.far >= ((i + 0.5) / n) * all)!;
    return { x: Math.cos(a) * RX, y: Math.sin(a) * RY, k: 0.91 + 0.09 * Math.sin(a) };
  });
}
/** Those who are here now first, each time in the same order. */
export function shown(faces: Face[]): { faces: Face[]; more: number } {
  const all = [...faces].sort((a, b) => Number(Boolean(b.on)) - Number(Boolean(a.on)) || Number(Boolean(b.picture || b.name)) - Number(Boolean(a.picture || a.name)));
  const some = all.slice(0, MOST);
  // Whoever is shown stands where they stood when somebody comes or goes: by their key, not by who is here.
  return { faces: some.sort((a, b) => (a.did < b.did ? -1 : 1)), more: all.length - some.length };
}

const pct = (v: number): string => `calc(var(--d) * ${v.toFixed(4)})`;
/** How high above its foot the middle of a face is. */
const UP = 0.42;
const W = 2 * RX + FACE;
const H = AT + RY + 0.04;
/** The lines, in a box as wide as the ring, from the lower rim of the circle down. */
const lines = (cls: string, d: string): string => (d ? `<svg class="${cls}" viewBox="${-50 * W} 0 ${100 * W} ${100 * H}" aria-hidden="true">${d}</svg>` : '');
const p = (x: number, y: number): string => `${(x * 100).toFixed(2)} ${((AT + y) * 100).toFixed(2)}`;

/** Draws it into `box`, which stands in the middle of the circle. */
export function stand(box: HTMLElement, s: Standing): void {
  const { faces, more } = shown(s.faces);
  const at = spots(faces.length + (more ? 1 : 0));
  const kind = kindOf(s.over.way);
  Object.assign(box.dataset, { way: kind, state: s.state });
  box.toggleAttribute('data-small', s.small);
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', `Shared ${wordsOf(s.over)}`);
  // From each to the middle, or from each to the next. Who is here now has a line of their own, which can be brighter.
  const line = (i: number): string => (kind === 'holochain' ? (at.length < 2 || (at.length === 2 && i) ? '' : `M${p(at[i]!.x, at[i]!.y)}L${p(at[(i + 1) % at.length]!.x, at[(i + 1) % at.length]!.y)}`) : `M${p(at[i]!.x, at[i]!.y)}L${p(0, 0)}`);
  const here = (i: number): boolean => Boolean(faces[i]?.on && (kind !== 'holochain' || faces[(i + 1) % at.length]?.on));
  const [lit, pale] = [at.map((_, i) => (here(i) ? line(i) : '')).join(''), at.map((_, i) => (here(i) ? '' : line(i))).join('')];
  box.innerHTML = lines('flat', `<ellipse cx="0" cy="${AT * 100}" rx="${RX * 100}" ry="${RY * 100}"/><path class="stem" d="M0 0L${p(0, 0)}"/><path d="${pale}"/>`) + lines('live', lit && `<path d="${lit}"/>`) + `<span class="how-mid">${signOf(s.over.way)}</span>`;
  const spot = (e: HTMLElement, i: number): void => {
    const { x, y, k } = at[i]!;
    e.style.cssText += `;--x:${pct(x)};--y:${pct(0.5 + AT + y - FACE * k * UP)};--k:${k.toFixed(3)};z-index:${y > 0 ? 3 : 1}`;
    box.append(e);
  };
  faces.forEach((f, i) => {
    const e = document.createElement('span');
    e.className = 'dot';
    e.title = `${f.name || 'Somebody'}${f.on ? ', here now' : ''}`;
    e.dataset.person = f.did;
    e.dataset.tint = tintOf(f.hue);
    e.toggleAttribute('data-on', Boolean(f.on));
    if (f.picture) e.style.backgroundImage = `url(${JSON.stringify(f.picture)})`;
    else if (s.letters && f.name) e.textContent = [...f.name][0]!.toUpperCase();
    else e.classList.add('nobody');
    spot(e, i);
  });
  if (more) {
    const e = document.createElement('span');
    e.className = 'dot more';
    e.textContent = s.letters ? `+${more}` : '';
    e.title = `${more} more`;
    spot(e, at.length - 1);
  }
}

const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** So many lights at once are enough to see that much is coming. */
const LIGHTS = 3;
/** Something came from `did`, or I sent something (`did` is nothing): a light runs its way. Nothing where it is not seen. */
export function beat(box: HTMLElement, did?: string): void {
  if (still() || document.hidden || box.querySelectorAll(':scope > .beat').length >= LIGHTS) return;
  const r = box.parentElement!.getBoundingClientRect();
  if (r.right < -200 || r.left > innerWidth + 200 || r.bottom < -200 || r.top > innerHeight + 200) return;
  const d = parseFloat(getComputedStyle(box).getPropertyValue('--d'));
  const from = did ? box.querySelector<HTMLElement>(`:scope > .dot[data-person="${CSS.escape(did)}"]`) ?? box.querySelector<HTMLElement>(':scope > .more') : undefined;
  if (did && !from) return;
  const i = from ? [...box.querySelectorAll(':scope > .dot')].indexOf(from) : -1;
  const all = spots(box.querySelectorAll(':scope > .dot').length);
  const px = (x: number, y: number): string => `translate(${(x * d).toFixed(1)}px, ${((0.5 + AT + y) * d).toFixed(1)}px)`;
  const [mid, up] = [px(0, 0), px(0, -AT)];
  // Over Holochain what somebody wrote goes on from one to the next as well.
  const next = i >= 0 && box.dataset.way === 'holochain' && all.length > 1 ? all[(i + 1) % all.length] : undefined;
  const ways = from ? [[px(all[i]!.x, all[i]!.y), mid, up], ...(next ? [[px(all[i]!.x, all[i]!.y), px(next.x, next.y)]] : [])] : box.dataset.way === 'holochain' ? all.slice(0, 2).map((s) => [up, mid, px(s.x, s.y)]) : [[up, mid]];
  for (const way of ways) {
    const e = document.createElement('span');
    e.className = 'beat';
    box.append(e);
    const run = e.animate(way.map((transform, n) => ({ transform, opacity: n === 0 || n === way.length - 1 ? 0.15 : 1, easing: 'ease-in-out' })), { duration: 1500 });
    run.onfinish = run.oncancel = () => e.remove();
  }
}
