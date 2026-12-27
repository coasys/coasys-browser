/**
 * What may be done in a space, read from its shapes and from what the caller may do: the `CAN` of the
 * space, of a group and of a record. No shape is named here. A shape says which of its fields can be
 * written; a relation says which records it can tie together.
 *
 *   create   a new record of a group
 *   edit     the fields of a record that can be written
 *   delete   a record
 *   put      one entry into a list of references of it, `take` one out: two people can do that at once,
 *            where an edit writes the whole list
 *   add      a new record tied to this one, or to the space itself: `INTO` is the address of the group
 *            of records tied here, `FIELD` the list of this record it goes into when it is one, and
 *            `IS` an interface its shape says it has
 *
 * The executor checks a write against the shape and the caller's capability. It knows no rule about
 * whose record it is, and neither does this.
 */
import type { Tree } from '../tree';
import type { PropertyShape, Shape } from './reader';

/** The address of a perspective in its own links: what a record that belongs to the space points at. */
export const SELF = 'ad4m://self';

const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
export const words = (s: string): string => s.replace(/^.*[/#]/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase();

export const isReference = (p: PropertyShape): boolean => !p.datatype && Boolean(p.relation_kind || p.class || p.target_class_name || p.node_kind === 'IRI');
export const isMany = (p: PropertyShape): boolean => Boolean(p.collection || p.relation_kind === 'hasMany');
const isWritable = (p: PropertyShape): boolean => Boolean(p.name) && p.has_value === undefined && !p.relation_kind?.startsWith('belongsTo') && Boolean(p.writable || p.setter?.length || p.adder?.length);

/** One way a new record can be tied to a node: by a field of its own, or by a list the node has. */
export interface Tie { name: string; of: string; shape: Shape; field: PropertyShape; held: boolean }

export function typeOf(p: PropertyShape): string {
  if (isReference(p)) return 'ref';
  const type = p.datatype?.replace(/^.*#/, '') ?? 'string';
  if (['decimal', 'integer', 'int', 'long', 'float', 'double', 'nonNegativeInteger'].includes(type)) return 'number';
  if (['dateTime', 'date'].includes(type)) return 'time';
  return type === 'boolean' ? type : 'string';
}

export class Offers {
  /** By the name of its group: the shape of a reference is looked up here. */
  constructor(private shapes: Map<string, Shape>) {
    for (const [on, target] of [[undefined, undefined], ...shapes] as [string | undefined, Shape | undefined][]) {
      const ties: Tie[] = [];
      for (const [of, shape] of shapes)
        for (const field of shape.properties) {
          if (!isReference(field) || !isWritable(field) || isMany(field)) continue;
          // A relation that names no shape takes any address, the space's own too.
          const to = this.target(field);
          if (to === undefined || (target && to === target)) ties.push({ name: `${of}.${field.name}`, of, shape, field, held: false });
        }
      for (const field of target?.properties ?? []) {
        // A list that names no shape takes any record: that offers everything, so it offers nothing.
        const to = isReference(field) && isWritable(field) && isMany(field) ? this.target(field) : undefined;
        const of = to && [...shapes].find(([, s]) => s === to)?.[0];
        if (to && of) ties.push({ name: `${on}.${field.name}`, of, shape: to, field, held: true });
      }
      this.ties.set(on, ties);
    }
    this.known = [...new Set([...shapes.values()].flatMap((s) => s.parents))];
  }
  /** How a call can go through this space: `signals` between people, `relay` by the executor. */
  carries: string[] = [];
  private ties = new Map<string | undefined, Tie[]>();
  private known: string[];

  /** The shape a relation leads to, `undefined` for any, `null` for one that is not in the space. */
  private target(p: PropertyShape): Shape | null | undefined {
    if (!p.target_class_name && !p.class) return undefined;
    return [...this.shapes.values()].find((s) => s.name === p.target_class_name || s.cls === p.class || s.uri === p.class) ?? null;
  }
  tie(name: string): Tie | undefined {
    for (const list of this.ties.values()) for (const t of list) if (t.name === name) return t;
    return undefined;
  }

  private params(shape: Shape, but?: PropertyShape): Tree[] {
    return shape.properties.filter((p) => isWritable(p) && p !== but).map((p) => {
      const tree = n('PARAM', null, n('NAME', p.name!), n('TYPE', typeOf(p)), n('LABEL', words(p.name!)), n('ANCHOR', p.path));
      if (p.min_count) tree[3].push(n('REQUIRED'));
      if (isMany(p)) tree[3].push(n('MANY'));
      const to = isReference(p) ? this.target(p) : undefined;
      if (to) tree[3].push(n('OF', [...this.shapes].find(([, s]) => s === to)![0]));
      if (p.in?.length) tree[3].push(n('ONE_OF', null, ...p.in.map((o) => n('VALUE', o.value, ...(o.label ? [n('LABEL', o.label)] : [])))));
      return tree;
    });
  }
  private action(name: string, kind: string, label: string, ...more: Tree[]): Tree {
    return n('ACTION', null, n('NAME', name), n('KIND', kind), n('LABEL', label), ...more);
  }
  private adds(on: string | undefined, id: string): Tree[] {
    return (this.ties.get(on) ?? []).map((t) =>
      this.action(t.name, 'add', `New ${words(t.of)}`, n('OF', t.of), n('INTO', intoOf(t, id)), ...(t.held ? [n('FIELD', t.field.name!)] : []), ...t.shape.parents.map((i) => n('IS', i)), n('PARAMS', null, ...this.params(t.shape, t.held ? undefined : t.field))),
    );
  }

  /** Being at a node, for as long as somebody is there: nothing of it is a record. */
  here = (address: string): Tree => ['CAN', address, true, [this.action('put', 'be', 'Be here'), this.action('take', 'leave', 'Leave')]];
  /** `at` is the node's address: the space's is empty. The interfaces the space's shapes have come with it. */
  private can(at: string, actions: Tree[]): Tree {
    return ['CAN', at, true, [...actions, ...this.known.map((i) => n('KNOWS', i)), ...this.carries.map((c) => n('CARRIES', c))]];
  }
  space = (): Tree => this.can('', this.adds(undefined, SELF));
  group = (name: string): Tree => this.can(name, this.creates(name) ? [this.action('create', 'create', `New ${words(name)}`, n('PARAMS', null, ...this.params(this.shapes.get(name)!)))] : []);
  /** The records tied to one node are a group too: what is new there is tied to that node. */
  into = (tie: Tie, id: string): Tree => this.can(intoOf(tie, id), [this.action('create', 'create', `New ${words(tie.of)}`, n('PARAMS', null, ...this.params(tie.shape, tie.held ? undefined : tie.field)))]);
  creates = (name: string): boolean => this.shapes.get(name)!.properties.some(isWritable);
  record(name: string, id: string, title: string): Tree {
    const shape = this.shapes.get(name)!;
    const params = this.params(shape);
    return this.can(id, [
      ...(params.length ? [this.action('edit', 'edit', 'Edit', n('PARAMS', null, ...params))] : []),
      ...shape.properties.filter((p) => isWritable(p) && isReference(p) && isMany(p)).flatMap((p) =>
        ['put', 'take'].map((k) => this.action(`${p.name}.${k}`, k, `${k === 'put' ? 'Add to' : 'Take from'} ${words(p.name!)}`, n('FIELD', p.name!), n('PARAMS', null, n('PARAM', null, n('NAME', p.name!), n('TYPE', 'ref'), n('LABEL', words(p.name!)), n('REQUIRED')))))),
      this.action('delete', 'delete', 'Delete', n('CONFIRM', `Delete “${title}”? Everybody in this space loses it.`)),
      ...this.adds(name, id),
    ]);
  }
}

/** What the host only copies, and sends nowhere: a link, a DID. */
export const copies = (name: string, label: string, what: string, hint: string): Tree => n('ACTION', null, n('NAME', name), n('KIND', 'copy'), n('LABEL', label), n('COPY', what), n('HINT', hint));

const INTO = 'in:';
export const intoOf = (tie: Tie, id: string): string => `${INTO}${tie.name}=${id}`;
/** The tie and the node of an `INTO` address. */
export function readInto(address: string): [string, string] | undefined {
  const cut = address.indexOf('=');
  return address.startsWith(INTO) && cut > 0 ? [address.slice(INTO.length, cut), address.slice(cut + 1)] : undefined;
}

/** The values of an action, as an operation of the executor takes them. A field the action did not name is a mistake. */
export function valuesFor(action: Tree, given: Map<string, unknown>, clear: boolean): Record<string, unknown> | string {
  const params = action[3].find((c) => c[0] === 'PARAMS')?.[3] ?? [];
  const word = (p: Tree, s: string) => p[3].find((c) => c[0] === s);
  const out: Record<string, unknown> = {};
  for (const name of given.keys()) if (!params.some((p) => word(p, 'NAME')?.[1] === name)) return `${name} can not be written here`;
  for (const p of params) {
    const name = String(word(p, 'NAME')![1]);
    const label = String(word(p, 'LABEL')![1]);
    const value = given.get(name);
    const empty = value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length);
    if (empty) {
      if (word(p, 'REQUIRED') && (!clear || given.has(name))) return `${label} is needed`;
      // An edit names the fields that change; an empty one is taken away.
      if (clear && given.has(name)) out[name] = word(p, 'MANY') ? [] : null;
      continue;
    }
    const type = word(p, 'TYPE')![1];
    const one = (v: unknown): unknown => (type === 'number' ? Number(v) : type === 'boolean' ? v === true || v === 'true' : v);
    out[name] = Array.isArray(value) ? value.map(one) : word(p, 'MANY') ? [one(value)] : one(value);
    if (type === 'number' && [out[name]].flat().some((v) => Number.isNaN(v))) return `${label} is not a number`;
    const choices = word(p, 'ONE_OF')?.[3].map((v) => v[1]);
    if (choices && [out[name]].flat().some((v) => !choices.includes(v as never))) return `${label} is one of ${choices.join(', ')}`;
  }
  return out;
}
