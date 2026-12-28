/** Who is in a call and where the strip sends the map. No DOM: the call view draws it. */
import { part, type Tree } from './tree';

/** Louder than this, of 1, is speaking. It holds across the gaps between words. */
export const LOUD = 0.02;
export const HOLD = 700;

export type Size = 'small' | 'middle' | 'large';

/** Whether a voice is speaking now. Muted is silent. A loud moment is kept for `HOLD`. */
export function speaking(muted: boolean, level: number, heard: number, now: number): { speaks: boolean; heard: number } {
  if (muted) return { speaks: false, heard: 0 };
  const at = level > LOUD ? now : heard;
  return { speaks: now - at < HOLD, heard: at };
}

/** The next size. The big one is the whole stage, and Back returns to the size it had. */
export function resize(now: Size, ask: Size | 'back', before: Size): { size: Size; before: Size } {
  if (ask === 'back' || (ask === 'large' && now === 'large')) {
    const size: Size = before === 'large' ? 'small' : before;
    return { size, before: size };
  }
  if (ask === 'large') return { size: 'large', before: now };
  return { size: ask, before: ask };
}

/** Absent means this browser tells where it is. */
export function tellsPlace(kept: { where?: false } | undefined): boolean {
  return kept?.where !== false;
}
/** What is kept of that choice. On stores nothing, the same as the other map controls. */
export function keptPlace(on: boolean): { where?: false } {
  return on ? {} : { where: false };
}

/**
 * What this browser writes of its own place.
 * Off, and not in a call: it leaves, so others have no row.
 * Off, and in a call: it stays in the call with an empty way, so there is no place to put a face.
 */
export function ownPlace(show: boolean, path: string[], call: boolean): { write: 'leave' } | { write: 'be'; path: string[] } {
  if (show) return { write: 'be', path };
  if (call) return { write: 'be', path: [] };
  return { write: 'leave' };
}

export interface Stood { did: string; path: string[]; point?: string; call?: string }

/** One row for each person heard, including the one looking. The row that is in a call is the one kept. */
export function stood(tree: Tree | null): Stood[] {
  const all = new Map<string, Stood & { inCall: boolean }>();
  for (const w of tree?.[3] ?? []) {
    if (w[0] !== 'WHO') continue;
    const did = String(w[1] ?? '');
    if (!did) continue;
    if (all.get(did)?.inCall) continue;
    const call = part(w, 'CALL');
    const point = part(w, 'POINT');
    const on = point?.[1];
    all.set(did, {
      did,
      inCall: Boolean(call),
      path: (part(w, 'PATH')?.[3] ?? []).map((v) => String(v[1] ?? '')),
      ...(call && call[1] !== null && call[1] !== undefined ? { call: String(call[1]) } : {}),
      ...(on !== null && on !== undefined && on !== '' ? { point: String(on) } : {}),
    });
  }
  return [...all.values()].sort((a, b) => (a.did < b.did ? -1 : 1)).map(({ did, path, point, call }) => ({ did, path, ...(point ? { point } : {}), ...(call ? { call } : {}) }));
}

export interface Aim { where: string; open: string[]; frame?: string }

/** Where a face sends the map: the thing they look at, or the place they are in, or the space. */
export function aim(path: string[], point: string | undefined, nameOf: (address: string) => string): Aim {
  const name = (address: string) => nameOf(address) || address;
  if (point) {
    const place = path.at(-1);
    return { where: place ? `${name(place)} · ${name(point)}` : name(point), open: path, frame: point };
  }
  const last = path.at(-1);
  if (last) return { where: name(last), open: path, frame: last };
  return { where: 'the space', open: [] };
}

export interface Face { did: string; name: string; where: string; open: string[]; frame?: string; speaks: boolean; muted: boolean; along: boolean }

export function keyOf(face: { open: string[]; frame?: string }): string {
  return `${face.open.join('/')}|${face.frame ?? ''}`;
}

/** The people in this call: me, the list, and whoever is heard in this call. My place is the one I am in, not the one I published. */
export function facesIn(input: {
  me: string;
  meName: string;
  mePath: string[];
  meMuted: boolean;
  present: { did: string; name: string }[];
  around: Stood[];
  callId: string;
  nameOfDid: (did: string) => string;
  muted: (did: string) => boolean;
  speaks: readonly string[];
  alongDid?: string;
  nameOfPlace: (address: string) => string;
}): Face[] {
  const byDid = new Map(input.around.map((s) => [s.did, s]));
  const loud = new Set(input.speaks);
  const rows = new Map<string, { did: string; name: string; path: string[]; point?: string; muted: boolean }>();
  const add = (did: string, name: string, path: string[], point: string | undefined, muted: boolean) => {
    if (!did || rows.has(did)) return;
    rows.set(did, { did, name, path, ...(point ? { point } : {}), muted });
  };
  if (input.me) add(input.me, input.meName, input.mePath, undefined, input.meMuted);
  for (const p of input.present) {
    const at = byDid.get(p.did);
    add(p.did, p.name, at?.path ?? [], at?.point, input.muted(p.did));
  }
  for (const s of input.around) if (s.call === input.callId) add(s.did, input.nameOfDid(s.did), s.path, s.point, input.muted(s.did));
  const me = [...rows.values()].filter((r) => r.did === input.me);
  const rest = [...rows.values()].filter((r) => r.did !== input.me).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.did < b.did ? -1 : 1));
  return [...me, ...rest].map((r) => {
    const at = aim(r.path, r.point, input.nameOfPlace);
    return { did: r.did, name: r.name, where: r.muted ? `${at.where} · muted` : at.where, open: at.open, frame: at.frame, speaks: loud.has(r.did) && !r.muted, muted: r.muted, along: r.did === input.alongDid };
  });
}

export interface Tail { did: string; name: string; key: string; open: string[]; frame?: string }

export const movedAway = 'You moved, so you no longer go along.';
export const goingAlong = (name: string): string => `Going along with ${name}.`;
export const leftAlong = (name: string): string => `${name} is not in the call now. You do not go along.`;

/** Follow one person until they move, they leave, or the viewer moves. The same place is not flown to again. */
export function stepAlong(tail: Tail | undefined, person: { did: string; name: string; open: string[]; frame?: string } | undefined, own: boolean): { tail?: Tail; go?: { open: string[]; frame?: string }; said?: string } {
  if (!tail) return {};
  if (own) return { said: movedAway };
  if (!person || person.did !== tail.did) return { said: leftAlong(tail.name) };
  const next: Tail = { did: person.did, name: person.name, key: keyOf(person), open: [...person.open], frame: person.frame };
  if (next.key === tail.key) return { tail: next };
  return { tail: next, go: { open: next.open, frame: next.frame } };
}
