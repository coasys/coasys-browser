/**
 * What hangs on what, read from the kinds and from what is there. A link can be said by either end: a task names the task it is part
 * of, or a goal names all that it needs. It can name one or many, and lead to any kind. Each such field is followed in one of the two
 * directions: `up`, the thing that has the field stands below what it names, or `down`, what it names stands below it.
 *
 * No kind, no field and no word of one is known here.
 */
import type { Description } from './describe';

/** A field that is followed. `down`: those it names hang on the one that has it. */
export interface Follow { kind: string; field: string; of: string; down: boolean }
/** What a field was used for, among the things that are here. */
interface Use { kind: string; field: string; many: boolean; /** So many links. */ n: number; own: number; /** Who has the field, and who is named by it. */ from: Set<string>; to: Set<string>; /** Leads to its own kind, by what the kind says. */ self: boolean; into: Map<string, number> }
export interface Row { id: string; kind: string; names: { field: string; to: string[]; many: boolean }[] }

/** How many are brought together by it: so many hang on something, less those they hang on. */
const worth = (u: Use): number => (down(u) ? u.to.size - u.from.size : u.many ? u.from.size - u.to.size : u.n - u.to.size);
/** One that names many of its own kind says what it is made of. Of another kind it can be the other way: many things name the same few. */
const down = (u: Use): boolean => u.many && (u.self || u.to.size >= u.from.size);
const before = (a: Use, b: Use): number => worth(b) - worth(a) || b.n - a.n || (a.field < b.field ? -1 : a.field > b.field ? 1 : a.kind < b.kind ? -1 : 1);

/**
 * The fields that are followed, the first one first, and the kinds that make a tree of themselves. Where a kind is linked to itself, that
 * is the tree, from the first thing on, and things of other kinds hang on it by the field of theirs that leads into it. Where none is,
 * it is the one field that most have, as `guess`; and where there is none of these either, nothing.
 */
export function hanging(kinds: Map<string, Description | undefined>, rows: Row[], skip: (kind: string, field?: string) => boolean): { follow: Follow[]; trees: Set<string>; guess?: { kind: string; field: string } } {
  const of = new Map(rows.filter((r) => !skip(r.kind)).map((r) => [r.id, r.kind]));
  const uses = new Map<string, Use>();
  for (const [kind, d] of kinds) for (const f of d?.fields ?? []) if (f.type === 'ref' && f.of === kind && !skip(kind) && !skip(kind, f.name)) uses.set(`${kind}.${f.name}`, { kind, field: f.name, many: f.many, n: 0, own: 0, from: new Set(), to: new Set(), self: true, into: new Map() });
  for (const r of rows) for (const { field, to, many } of r.names) {
    if (skip(r.kind, field)) continue;
    for (const id of to) {
      const k = of.get(id);
      if (k === undefined || id === r.id) continue;
      const key = `${r.kind}.${field}`;
      let u = uses.get(key);
      if (!u) uses.set(key, (u = { kind: r.kind, field, many, n: 0, own: 0, from: new Set(), to: new Set(), self: false, into: new Map() }));
      u.n++;
      if (k === r.kind) u.own++;
      u.from.add(r.id);
      u.to.add(id);
      u.into.set(k, (u.into.get(k) ?? 0) + 1);
    }
  }
  // A field that says nothing of where it leads, and leads to its own kind most of the time, is one of these too.
  for (const u of uses.values()) u.self ||= u.own * 2 > u.n;
  const all = [...uses.values()].sort(before);
  const there = new Set(rows.map((r) => r.kind));
  const trees = new Map<string, Use>();
  for (const u of all) if (u.self && there.has(u.kind) && !trees.has(u.kind)) trees.set(u.kind, u);
  const leads = (u: Use): string => [...u.into].sort((a, b) => b[1] - a[1])[0]?.[0] ?? (u.self ? u.kind : '');
  const follow = (u: Use): Follow => ({ kind: u.kind, field: u.field, of: leads(u), down: down(u) && (u.self || !trees.has(leads(u))) });
  if (trees.size) {
    const out = [...trees.values()].map(follow);
    // Who has a tree of its own hangs on nothing else: whoever does a task is not what the task is part of.
    const rest = all.filter((u) => u.n && !u.self).map((u) => ({ u, f: follow(u) })).filter(({ u, f }) => !trees.has(f.down ? f.of : u.kind));
    const into = ({ u, f }: { u: Use; f: Follow }): number => (trees.has(f.down ? u.kind : f.of) ? 0 : 1);
    out.push(...rest.sort((a, b) => into(a) - into(b) || before(a.u, b.u)).map(({ f }) => f));
    return { follow: out, trees: new Set(trees.keys()) };
  }
  // A field that names one says more than a list, as long as it brings anything together.
  const used = all.filter((u) => u.n);
  const single = used.filter((u) => !u.many);
  const best = single[0] && (worth(single[0]) > 0 || !used.some((u) => u.many && worth(u) > 0)) ? single[0] : used.find((u) => u.many && worth(u) > 0);
  return best ? { follow: [{ ...follow(best), of: '' }], trees: new Set(), guess: { kind: best.kind, field: best.field } } : { follow: [], trees: new Set() };
}

/**
 * Of what each hangs on by all that is followed, the one it stands at. `ups` has them for each, the first one first. The others are
 * lines. What goes round in a circle is opened: at one that can stand somewhere else, or else at the first of them.
 */
export function standing(ups: number[][]): Int32Array {
  const by = Int32Array.from(ups, (u, i) => u.find((p) => p !== i) ?? -1);
  // 0: not looked at, 1: on this way, 2: it leads to an end.
  const state = new Uint8Array(ups.length);
  /** Whether one comes from `a` to one of these. */
  const reaches = (a: number, ring: Set<number>): boolean => { for (let x = a, k = 0; x >= 0 && k <= ups.length; x = by[x]!, k++) if (ring.has(x)) return true; return false; };
  for (let s = 0; s < ups.length; s++) {
    const way: number[] = [];
    let x = s;
    while (x >= 0 && !state[x]) (state[x] = 1), way.push(x), (x = by[x]!);
    if (x >= 0 && state[x] === 1) {
      const ring = new Set(way.slice(way.indexOf(x)));
      const list = [...ring].sort((a, b) => a - b);
      let open = list[0]!;
      let to = -1;
      for (const i of list) { const other = ups[i]!.find((p) => p !== i && !ring.has(p) && !reaches(p, ring)); if (other !== undefined) { open = i; to = other; break; } }
      by[open] = to;
      // Where it stands now may be a circle of its own that nobody has looked at.
      for (const i of way) state[i] = 0;
      s--;
      continue;
    }
    for (const i of way) state[i] = 2;
  }
  return by;
}
