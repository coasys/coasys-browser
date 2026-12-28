/**
 * Who is where on a map: a face at the thing each person looks at, fanned so they do not cover one another,
 * and a name that stops at the edge of a phone. Nothing here knows a kind. The trees come from the port.
 */
import { hueOf } from './names';
import { part, type Tree } from './tree';

/** How wide a face is, and how many stand on one thing before the rest are a count. */
export const FACE = 22;
export const MOST = 5;
/** How long a face takes to go from one thing to the next, in milliseconds. */
export const EASE = 200;

export interface Person {
  did: string;
  path: string[];
  /** The thing they point at, when they are on this level. */
  point?: string;
  /** The call they are in. Absent when they are only around. */
  call?: string;
  /** They turned “Show where I am” off: no mark on the map. */
  hidden?: boolean;
}
export interface FaceAt { x: number; y: number; /** On the last spot, how many more there are. Else 0. */ more: number }

const off = (node: Tree | undefined): boolean => node?.[1] === false || node?.[1] === 'off' || node?.[1] === 'no';

/** One person once: the device that is in a call, else the last that was heard. The one looking is left out. */
export function peopleIn(tree: Tree | null, me?: string): Person[] {
  const all = new Map<string, Person & { prefer: boolean }>();
  for (const w of tree?.[3] ?? []) {
    if (w[0] !== 'WHO') continue;
    const did = String(w[1] ?? '');
    if (!did || did === me) continue;
    const had = all.get(did);
    if (had?.prefer) continue;
    const call = part(w, 'CALL');
    const point = part(w, 'POINT');
    const prefer = Boolean(call);
    all.set(did, {
      did, prefer,
      path: (part(w, 'PATH')?.[3] ?? []).map((v) => String(v[1] ?? '')),
      ...(point && point[1] !== null && point[1] !== undefined ? { point: String(point[1]) } : {}),
      ...(prefer ? { call: String(call![1] ?? 'on') } : {}),
      // On the person, or on the call: they asked not to be shown.
      ...(off(part(w, 'SHOW')) || off(call && part(call, 'SHOW')) ? { hidden: true } : {}),
    });
  }
  return [...all.values()].sort((a, b) => (a.did < b.did ? -1 : 1)).map(({ did, path, point, call, hidden }) => ({ did, path, ...(point ? { point } : {}), ...(call ? { call } : {}), ...(hidden ? { hidden } : {}) }));
}

/**
 * The thing on this map a person looks at. `here` is the way from the space to the level one is in.
 * Inside something, that is the thing the way goes through. On the level itself, it is what they point at.
 */
export function lookedAt(path: string[], here: string[], point: string | undefined, onMap: (address: string) => boolean): string | undefined {
  if (path.length < here.length || here.some((a, i) => path[i] !== a)) return undefined;
  const rest = path.slice(here.length);
  if (!rest.length) return point && onMap(point) ? point : undefined;
  return onMap(rest[0]!) ? rest[0] : undefined;
}

/** People by the thing they look at, in the order they were given. */
export function gathered(people: Person[], here: string[], onMap: (address: string) => boolean): { address: string; people: Person[] }[] {
  const at = new Map<string, Person[]>();
  for (const p of people) {
    const id = lookedAt(p.path, here, p.point, onMap);
    if (!id) continue;
    const list = at.get(id);
    if (list) list.push(p);
    else at.set(id, [p]);
  }
  return [...at].map(([address, list]) => ({ address, people: list }));
}

/**
 * Faces in a fan beside a thing, centres at least `size` apart. Up to `most`, then one spot whose `more` is how many
 * are left. `above`: the fan is over the thing; else under it, when the top of the window is in the way.
 */
export function fan(x: number, y: number, r: number, n: number, above = true, most = MOST, size = FACE): FaceAt[] {
  if (n <= 0) return [];
  const shown = Math.min(n, most);
  const extra = n > most;
  const count = shown + (extra ? 1 : 0);
  const gap = size + 4;
  const dir = above ? -1 : 1;
  const lift = Math.max(0, r) + size * 0.65;
  const out: FaceAt[] = [];
  for (let i = 0; i < count; i++) {
    const u = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    out.push({ x: x + u * ((count - 1) * gap) / 2, y: y + dir * (lift + (1 - u * u) * size * 0.45), more: extra && i === count - 1 ? n - most : 0 });
  }
  return out;
}

/** Slow at the start and at the end. `t` is 0 at the start and 1 at the end. */
export function ease(t: number): number {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}
export const glide = (a: number, b: number, t: number): number => a + (b - a) * ease(t);

export interface Band { x: number; align: 'left' | 'center' | 'right'; screen: number; y0: number; y1: number; taken: [number, number, number, number][]; pad?: number }

/** How wide a name may be: up to the edge of the screen, and short of a name that is already there. */
export function roomFor(p: Band): number {
  const pad = p.pad ?? 8;
  let left = Math.max(0, p.x - pad);
  let right = Math.max(0, p.screen - pad - p.x);
  for (const q of p.taken) {
    if (p.y1 <= q[1] || p.y0 >= q[3]) continue;
    if (q[2] <= p.x) left = Math.min(left, Math.max(0, p.x - q[2] - 4));
    if (q[0] >= p.x) right = Math.min(right, Math.max(0, q[0] - p.x - 4));
  }
  if (p.align === 'left') return right;
  if (p.align === 'right') return left;
  return Math.min(left, right) * 2;
}

/** The end of a line, with an ellipsis, so that it is no wider than `room`. */
export function cutLine(text: string, widthOf: (s: string) => number, room: number): string {
  if (widthOf(text) <= room) return text;
  const mark = '…';
  if (room < widthOf(mark)) return '';
  let lo = 0;
  let hi = [...text].length;
  const chars = [...text];
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (widthOf(`${chars.slice(0, mid).join('').replace(/\s+$/, '')}${mark}`) <= room) lo = mid;
    else hi = mid - 1;
  }
  return lo ? `${chars.slice(0, lo).join('').replace(/\s+$/, '')}${mark}` : '';
}

/** A colour for a face, the same one the rest of the page uses for this person. */
export const faceHue = hueOf;
