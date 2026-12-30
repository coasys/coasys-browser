/**
 * Putting one thing below another: which links go and which come, by what the map goes by. The link is written at the end where the kinds
 * have it: a parent that names its children gets one more and the old one loses it, or the child names another parent. Where the kinds have
 * nothing for these two it is a record of the kind for connections, with the words that kind has for "is a part of". No kind is known here.
 */
import { offered } from '../engine/can';
import type { Connects } from '../kinds/describe';
import { coded, type Levels, split } from '../workspace/levels';
import { tieOf } from '../calls/suggest';
import { textOf } from '../engine/tree';

export interface Act { address: string; action: string; values: Record<string, unknown> }
type World = Pick<Levels, 'allOf' | 'about' | 'tree'>;
/** The kind of a place for connections. `make`: what makes one, where somebody may. `values`: what one says of these two. */
export interface Lines { name: string; how: Connects; make?: string; values(from: string, to: string, words: string): Record<string, unknown> }
/** What is sent, or in a short sentence why it can not be. `kind`: it could, with a kind for connections. `there`: it hangs there already. */
export type Way = { acts: Act[]; no?: undefined } | { acts?: undefined; no: string; kind?: boolean; there?: boolean };

/** What is sent so that `child` hangs on `up`, or, with no `up`, on nothing: by the ids of the page. */
export function wayBelow(world: World, child: string, up: string | undefined, lines?: Lines): Way {
  const { source, address: a } = split(child);
  const m = up === undefined || split(up).source === source ? world.allOf(source) : undefined;
  const [i, j] = [m?.at.get(child), up === undefined ? -1 : m?.at.get(up)];
  const kindOf = (id: string): string => { const t = world.tree(id); return (t?.[0] === 'RECORD' && textOf(t, 'OF')) || ''; };
  if (!m || i === undefined || j === undefined || i === m.heap || (j >= 0 && j === m.heap)) return { no: 'Only things on this map can go below each other.' };
  const mine = kindOf(child);
  if (!mine || (up !== undefined && !kindOf(up))) return { no: 'Only a thing can go below another thing.' };
  if (i === j) return { no: 'It can not go below itself.' };
  const had = m.by[i]!;
  const old = had < 0 || had === m.heap ? undefined : m.things[had]!.id;
  // Where things stand by their kind, the kind is no thing it hangs on.
  const hangs = old !== undefined && Boolean(kindOf(old));
  if (up !== undefined ? had === j : !hangs) return { no: 'It is there already.', there: true };
  for (let x = j; x >= 0; x = m.by[x]!) if (x === i) return { no: 'That one stands below it. It would go round in a circle.' };

  const kind = (name: string) => { const d = world.about(source, name); return d?.each ?? d; };
  const may = (address: string) => { const t = world.tree(`${source}|${coded(address)}`); return t ? offered(t) : []; };
  const can = (address: string, action: string, field?: string, clear = false): boolean => may(address).some((x) => x.name === action && (field === undefined || x.params.some((p) => p.name === field && !(clear && p.required))));
  const many = (k: string, field: string): boolean => Boolean(kind(k)?.fields.find((f) => f.name === field)?.many);
  const no = 'You can not change that here.';
  const hung = m.hung?.get(a);

  // How it comes off the one it hangs on. A record that says it is only changed, where another one takes its place.
  let go: Act | undefined;
  let own: string | undefined;
  const was = hangs && !hung ? tieOf(m.rels, kind, mine, kindOf(old!)) : undefined;
  if (was) {
    const at = split(old!).address;
    // One that names a single parent has let go of the old one with the new.
    if (!was.down && !many(mine, was.field)) own = was.field;
    go = was.down ? { address: at, action: `${was.field}.take`, values: { [was.field]: a } } : many(mine, was.field) ? { address: a, action: `${was.field}.take`, values: { [was.field]: at } } : { address: a, action: 'edit', values: { [was.field]: '' } };
  } else if (hangs && hung) go = { address: hung.record, action: 'delete', values: {} };
  const goes = go && can(go.address, go.action, was?.field, own !== undefined) ? [go] : undefined;
  if (up === undefined) return goes ? { acts: goes } : { no };

  const to = split(up).address;
  const tie = tieOf(m.rels, kind, mine, kindOf(up));
  if (tie) {
    const { field } = tie;
    const come: Act = tie.down ? { address: to, action: `${field}.put`, values: { [field]: a } } : many(mine, field) ? { address: a, action: `${field}.put`, values: { [field]: to } } : { address: a, action: 'edit', values: { [field]: to } };
    if (can(come.address, come.action, field)) {
      if (!hangs || (!tie.down && own === field)) return { acts: [come] };
      if (goes) return { acts: [come, ...goes] };
    }
    return { no };
  }
  if (!lines?.how.below) return { no: 'This place has no kind for connections, and its own kinds do not say that one of these goes below the other.', kind: true };
  const { how } = lines;
  const values = lines.values(to, a, how.below!);
  if (hung) {
    if (!can(hung.record, 'edit', how.from)) return { no };
    return { acts: [{ address: hung.record, action: 'edit', values: Object.fromEntries([how.from, how.fromKind, how.key].flatMap((f) => (f && f in values ? [[f, values[f]]] : []))) }] };
  }
  if (!lines.make) return { no };
  // What a thing has to say, as what a note is about, stays said: then it is a line, and the thing stands where it was put.
  return { acts: [{ address: lines.name, action: lines.make, values }, ...(goes ?? [])] };
}
/** The same as what is sent. Nothing where it can not, where it does already, or where that would go round in a circle. */
export const relink = (world: World, child: string, up: string | undefined, lines?: Lines): Act[] | undefined => wayBelow(world, child, up, lines).acts;
