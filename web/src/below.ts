/**
 * Putting one thing below another: which links go and which come, by what the map goes by. The link is written at the end where the kinds
 * have it: a parent that names its children gets one more and the old one loses it, or the child names another parent. No kind is known here.
 */
import { offered } from './can';
import { coded, type Levels, split } from './levels';
import { tieOf } from './suggest';
import { textOf } from './tree';

export interface Act { address: string; action: string; values: Record<string, unknown> }
type World = Pick<Levels, 'allOf' | 'about' | 'tree'>;

/** What is sent so that `child` hangs on `up`, by the ids of the page. Nothing where it can not, where it does already, or where that would go round in a circle. */
export function relink(world: World, child: string, up: string): Act[] | undefined {
  const { source, address: a } = split(child);
  const to = split(up).address;
  const m = split(up).source === source ? world.allOf(source) : undefined;
  const [i, j] = [m?.at.get(child), m?.at.get(up)];
  if (!m || i === undefined || j === undefined || i === m.heap || j === m.heap || m.by[i] === j) return undefined;
  for (let x = j; x >= 0; x = m.by[x]!) if (x === i) return undefined;
  const kindOf = (id: string): string => { const t = world.tree(id); return (t?.[0] === 'RECORD' && textOf(t, 'OF')) || ''; };
  const kind = (name: string) => { const d = world.about(source, name); return d?.each ?? d; };
  const can = (address: string, action: string, field?: string): boolean => { const t = world.tree(`${source}|${coded(address)}`); return Boolean(t && offered(t).some((x) => x.name === action && (field === undefined || x.params.some((p) => p.name === field)))); };
  const many = (k: string, field: string): boolean => Boolean(kind(k)?.fields.find((f) => f.name === field)?.many);
  const mine = kindOf(child);
  const tie = tieOf(m.rels, kind, mine, kindOf(up));
  if (!mine || !tie) return undefined;
  const { field } = tie;
  const list = tie.down || many(mine, field);
  const come: Act = tie.down ? { address: to, action: `${field}.put`, values: { [field]: a } } : list ? { address: a, action: `${field}.put`, values: { [field]: to } } : { address: a, action: 'edit', values: { [field]: to } };
  if (!can(come.address, come.action, field)) return undefined;
  const had = m.by[i]!;
  if (had < 0 || had === m.heap) return [come];
  const old = m.things[had]!.id;
  const was = tieOf(m.rels, kind, mine, kindOf(old));
  if (!was) return undefined;
  // One that names a single parent has let go of the old one with the new.
  if (!was.down && !many(mine, was.field) && was.field === field && !tie.down) return [come];
  const at = split(old).address;
  const go: Act = was.down ? { address: at, action: `${was.field}.take`, values: { [was.field]: a } } : many(mine, was.field) ? { address: a, action: `${was.field}.take`, values: { [was.field]: at } } : { address: a, action: 'edit', values: { [was.field]: '' } };
  return can(go.address, go.action, was.field) ? [come, go] : undefined;
}
