/**
 * What is in an answer of the agent, piece by piece: what it would bring, what each needs, and what is left when somebody wants only
 * some of it. Nothing is read and nothing is sent here.
 */
import type { KindSet } from '../dna/dna-map';
import type { Tree } from '../engine/tree';
import type { Checked } from '../kinds/views';

export interface Act { address: string; name: string; values: Record<string, unknown>; raw: Tree; /** What a new thing hangs on: the id of one that is here, or the number of one made in the same answer, from 0. */ below?: string | number; /** The kind of the thing it is about. */ kind: string }
/** One thing somebody can take or leave. `needs`: it is of a kind that only comes with those. */
export interface Piece { of: 'set' | 'shape' | 'flow' | 'view' | 'do'; at: number; say: string; why?: string; icon?: string; hue?: number; kinds?: { label: string; icon?: string; hue?: number }[]; deep?: number; needs?: string[]; brings?: string[] }
export interface Plan { sets: { set: KindSet; tree: Tree }[]; shapes: Tree[]; flows: Tree[]; views: { text: string; it: Checked }[]; acts: Act[]; errors: string[]; pieces: Piece[] }
export const keyOf = (p: Piece): string => `${p.of}:${p.at}`;
/** How a thing of a kind is hung on another one here: the action of that one that adds it. Said by whoever knows how the map stands. */
export type Hangs = (parent: string, kind: string) => string | undefined;
/** So many things at once somebody can still look at. */
export const MOST = 40;

/** What is left of a plan when somebody wants only some of it. What can not be without what was left out goes with it. */
export function only(it: Plan, off: ReadonlySet<string>): Plan {
  const out = gone(it, off);
  const has = (of: Piece['of']) => (_: unknown, i: number) => !out.has(`${of}:${i}`);
  const moved = new Map<number, number>();
  it.acts.forEach((_, i) => { if (!out.has(`do:${i}`)) moved.set(i, moved.size); });
  return { ...it, sets: it.sets.filter(has('set')), shapes: it.shapes.filter(has('shape')), flows: it.flows.filter(has('flow')), views: it.views.filter(has('view')), acts: it.acts.filter(has('do')).map((a) => (typeof a.below === 'number' ? { ...a, below: moved.get(a.below)! } : a)), pieces: it.pieces.filter((p) => !out.has(keyOf(p))) };
}
export function gone(it: Plan, off: ReadonlySet<string>): Set<string> {
  const out = new Set(off);
  for (let more = true; more; ) {
    more = false;
    for (const p of it.pieces) if (!out.has(keyOf(p)) && p.needs?.some((k) => out.has(k))) out.add(keyOf(p)), (more = true);
  }
  return out;
}
