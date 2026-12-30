/**
 * Where somebody put a thing by hand on the map. It is kept in the place, for everybody: one spot for each thing and each way the map can
 * stand (`IN round`, `IN tree`), on the map of the place or on the one inside a thing (`INSIDE`). A spot is a part of the free width and
 * height of the window from its middle, and never pixels: so it holds on every screen.
 *
 *   spots:   GROUP ( CAN ( ACTION spots ), SPOT <address> ( IN, INSIDE, X, Y, BY, AT ) )
 *
 * The action takes many at once, as what hangs on a thing goes along with it. Without `x` these are let go.
 */
import { node as n, part, textOf, type Tree } from '../engine/tree';

export const SPOTS = 'spots:';
export type Way = 'round' | 'tree';
export interface Spot { id: string; how: string; inside: string; x: number; y: number; by: string; at: string }

const param = (name: string, type: string, ...more: Tree[]): Tree => n('PARAM', null, n('NAME', name), n('TYPE', type), n('LABEL', name), ...more);
/** What one may do with them, where one may. */
export const spotsCan = (): Tree => ['CAN', SPOTS, true, [n('ACTION', null, n('NAME', 'spots'), n('KIND', 'place'), n('LABEL', 'Move'), n('PARAMS', null,
  param('in', 'string', n('REQUIRED')), param('inside', 'string'), param('node', 'string', n('REQUIRED'), n('MANY')), param('x', 'number', n('MANY')), param('y', 'number', n('MANY'))))]];
export const spotTree = (s: Spot): Tree => ['SPOT', s.id, true, [n('IN', s.how), ...(s.inside ? [n('INSIDE', s.inside)] : []), n('X', s.x), n('Y', s.y), n('BY', s.by), n('AT', s.at)]];
export const spotOf = (t: Tree): Spot => ({ id: String(t[1]), how: textOf(t, 'IN') ?? '', inside: textOf(t, 'INSIDE') ?? '', x: Number(part(t, 'X')?.[1] ?? 0), y: Number(part(t, 'Y')?.[1] ?? 0), by: textOf(t, 'BY') ?? '', at: textOf(t, 'AT') ?? '' });

export interface Put { how: string; inside: string; to: { id: string; x?: number; y?: number }[] }
/** The values of the action, read. A text says what is wrong with them. */
export function putOf(values: Record<string, unknown>): Put | string {
  const [ids, x, y] = [values.node, values.x ?? [], values.y ?? []] as [string[], number[], number[]];
  if (values.in !== 'round' && values.in !== 'tree') return 'A spot is on the round map or on the tree';
  if (x.length !== y.length || (x.length && x.length !== ids.length)) return 'Each thing needs a spot of its own';
  if ([...x, ...y].some((v) => !Number.isFinite(v) || Math.abs(v) > 4)) return 'A spot is a part of the map';
  return { how: values.in, inside: String(values.inside ?? ''), to: ids.map((id, i) => ({ id, ...(x.length ? { x: x[i], y: y[i] } : {}) })) };
}
/** Of two about one thing the later word counts. */
export function latest(list: Spot[]): Spot[] {
  const out = new Map<string, Spot>();
  for (const s of list) { const key = `${s.how} ${s.inside} ${s.id}`; const had = out.get(key); if (!had || had.at <= s.at) out.set(key, s); }
  return [...out.values()];
}
