/**
 * A question of the port (`ASK`, its form is in `vocab.rs`) as AD4M's model query. What AD4M would answer
 * otherwise than the port means it, or not at all, is not sent: it is named in `left`, and whoever asked
 * does it over what comes.
 */
import { part, type Tree } from '../engine/tree';
import { isMany, isReference, typeOf } from '../kinds/shapes';
import type { PropertyShape, Shape } from '../kinds/shapes';

type Json = null | string | number | boolean | Json[] | { [k: string]: Json };
type Where = Record<string, unknown>;
export interface Query {
  where?: Where;
  /** `where` only leaves out what the kind itself leaves out: the answer is all there is of it. */
  whole?: boolean;
  order: [string, 'ASC' | 'DESC'][];
  /** Records a list of one node names: which predicate that list is has to be looked up. */
  list?: { id: string; name: string };
  limit?: number;
  from: number;
  /** The parts that are left to whoever asked. */
  left: string[];
  /** The fields that decide which records these are. */
  reads: Set<string>;
  /** Those that decide their order; the order by time needs none. */
  sorts: Set<string>;
}

/** A value written as a tree, as `values.rs` reads it. */
export function valueOf(t: Tree): Json {
  if (t[0] === 'LIST') return t[3].map(valueOf);
  if (t[0] === 'OBJECT') return Object.fromEntries(t[3].filter((e) => e[0] === 'ENTRY').map((e) => [String(part(e, 'NAME')?.[1]), valueOf(e[3].find((c) => c[0] !== 'NAME') ?? ['VALUE', null, false, []])]));
  return t[1];
}
const held = (ask: Tree | undefined, symbol: string): Json | undefined => {
  const p = ask && part(ask, symbol);
  return p && (p[3][0] ? valueOf(p[3][0]) : p[1]);
};
const number = (v: Json | undefined): number | undefined => (typeof v === 'number' ? Math.max(0, Math.floor(v)) : undefined);

/** Fields every record has, by their names in the port, and what kind of value they are. */
const OWN: Record<string, string> = { id: 'ref', author: 'ref', createdAt: 'time' };
const kindOf = (shape: Shape, name: string): string | undefined => {
  if (name in OWN) return OWN[name];
  const p = shape.properties.find((x) => x.name === name);
  return p && p.has_value === undefined && !isMany(p) ? typeOf(p) : undefined;
};
const isText = (p: PropertyShape): boolean => Boolean(p.name) && p.has_value === undefined && !isMany(p) && !isReference(p) && typeOf(p) === 'string';

const fits = (kind: string, v: Json): boolean => (kind === 'number' || kind === 'boolean' ? typeof v === kind : typeof v === 'string' && v !== '');
/** Whether a field has a value at all, or has none. */
function exists(kind: string, name: string, yes: boolean): Where {
  const has: Where = kind === 'number' ? { [name]: { gte: -1e15 } } : kind === 'boolean' ? { OR: [{ [name]: true }, { [name]: false }] } : { [name]: { contains: '' } };
  return yes ? has : { NOT: has };
}

/** One condition on one field, or undefined when AD4M can not be asked for it. */
function field(kind: string, name: string, want: Json): Where | undefined {
  if (Array.isArray(want)) return want.length && want.every((v) => fits(kind, v)) && kind !== 'boolean' ? { [name]: want } : undefined;
  if (want === null || typeof want !== 'object') return fits(kind, want) && (kind !== 'time' || name === 'createdAt') ? { [name]: want } : undefined;
  // The first of these that is there answers alone, in this order.
  if ('exists' in want) return exists(kind, name, Boolean(want.exists));
  if ('contains' in want) return ['string', 'ref'].includes(kind) && typeof want.contains === 'string' ? { [name]: { contains: want.contains } } : undefined;
  const bounds = ['lt', 'lte', 'gt', 'gte'].filter((k) => k in want);
  if (bounds.length) {
    // Of the times only the record's own can be compared: AD4M finds nothing by the bounds of a field with a time.
    const time = name === 'createdAt';
    const of = bounds.map((k): [string, number] => [k, time ? Date.parse(String(want[k])) : typeof want[k] === 'number' ? (want[k] as number) : NaN]);
    return (time || kind === 'number') && of.every(([, v]) => !Number.isNaN(v)) ? { [name]: Object.fromEntries(of) } : undefined;
  }
  if ('startsWith' in want || 'endsWith' in want || !('not' in want)) return undefined;
  // AD4M's own `not` passes over records that have no such field.
  const not: Where | undefined = want.not === null || want.not === undefined ? exists(kind, name, false) : field(kind, name, want.not);
  return not && { NOT: not };
}

export function whereOf(shape: Shape, want: Json, reads: Set<string>): Where | undefined {
  if (!want || typeof want !== 'object' || Array.isArray(want)) return undefined;
  const all: (Where | undefined)[] = Object.entries(want).map(([key, v]) => {
    if (key === 'NOT') {
      const no = whereOf(shape, v, reads);
      return no ? { NOT: no } : undefined;
    }
    if (key === 'OR' || key === 'AND') {
      const list = Array.isArray(v) && v.length ? v.map((w) => whereOf(shape, w, reads)) : [undefined];
      return list.includes(undefined) ? undefined : { [key]: list };
    }
    reads.add(key);
    const kind = kindOf(shape, key);
    return kind ? field(kind, key, v) : undefined;
  });
  return all.includes(undefined) ? undefined : both(all as Where[]);
}
/** All of them, as flat as they can be written. */
export function both(list: Where[]): Where {
  const flat: Where = {};
  const more = list.filter((w) => !Object.keys(w).every((k) => !(k in flat) && ((flat[k] = w[k]), true)));
  return more.length ? { AND: list } : flat;
}

export function queryOf(ask: Tree | undefined, shape: Shape): Query {
  const q: Query = { order: [], from: number(held(ask, 'FROM')) ?? 0, limit: number(held(ask, 'LIMIT')), left: [], reads: new Set(), sorts: new Set() };
  const all: Where[] = [];
  const add = (what: string, w: Where | undefined) => (w ? all.push(w) : q.left.push(what));

  const where = held(ask, 'WHERE');
  if (where !== undefined && where !== null) add('where', whereOf(shape, where, q.reads));

  const text = String(held(ask, 'TEXT') ?? '').trim();
  if (text) {
    const texts = shape.properties.filter(isText).map((p) => p.name!);
    for (const t of texts) q.reads.add(t);
    add('text', texts.length ? (texts.length > 1 ? { OR: texts.map((t) => ({ [t]: { contains: text } })) } : { [texts[0]]: { contains: text } }) : undefined);
  }

  const tie = ask && part(ask, 'TIE');
  if (tie) {
    const id = String(part(tie, 'NODE')?.[1] ?? '');
    const list = part(tie, 'LIST')?.[1];
    const own = String(part(tie, 'FIELD')?.[1] ?? '');
    if (list) q.list = { id, name: String(list) };
    else {
      q.reads.add(own);
      add('tie', kindOf(shape, own) === 'ref' ? { [own]: id } : undefined);
    }
  }

  const order = Object.entries((held(ask, 'ORDER') as Record<string, Json> | undefined) ?? {});
  for (const [key] of order) if (key !== 'createdAt') q.sorts.add(key);
  // A field AD4M does not know orders nothing, and it would not say so.
  if (order.every(([key]) => kindOf(shape, key))) q.order = order.map(([key, d]) => [key === 'createdAt' ? 'timestamp' : key, String(d).toLowerCase() === 'desc' ? 'DESC' : 'ASC']);
  else q.left.push('order');
  if (!q.order.some(([k]) => k === 'timestamp')) q.order.push(['timestamp', 'DESC']);
  if (all.length) q.where = both(all);
  return q;
}

/** Whether one record comes before another in the order of a question: the later by time first where nothing else decides. */
export function before(a: Tree, b: Tree, order: Query['order']): boolean {
  const of = (t: Tree, key: string) => part(t, key === 'timestamp' ? 'AT' : key)?.[1] ?? '';
  for (const [key, way] of order) {
    const [x, y] = [of(a, key), of(b, key)];
    if (x === y) continue;
    // One without a value is last either way, and numbers are before texts.
    if (x === '' || y === '') return y === '';
    const less = typeof x === typeof y ? x < y : typeof x === 'number';
    return way === 'DESC' ? !less : less;
  }
  return false;
}
