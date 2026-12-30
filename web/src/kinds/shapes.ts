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
import { ordered } from '../dna/dna-edit';
import { keyOf, ME, type Reads } from './stages';
import type { Tree } from '../engine/tree';

/** A field of a shape, as SHACL says it. `interpretation_hint` is the sentence that says what it is for. */
export interface PropertyShape {
  path: string;
  /** What it means beyond this shape, when that is not its own predicate. */
  anchor?: string;
  name?: string;
  interpretation_hint?: string;
  datatype?: string;
  node_kind?: string;
  has_value?: string;
  relation_kind?: string;
  class?: string;
  target_class_name?: string;
  writable?: boolean;
  collection?: boolean;
  min_count?: number;
  max_count?: number;
  setter?: object[];
  adder?: object[];
  in?: { value: string; label?: string; /** The colour somebody gave the word. */ hue?: number }[];
  /** What stands beside the shape (`dna-edit.ts`): the word people read, that it is not shown, and what a text is. */
  label?: string;
  hide?: boolean;
  is?: string;
  /** A thing is called by it. */
  identity?: boolean;
  /** What a space in the page may say beyond SHACL: a change counts after a restart, it is a secret, where it belongs. */
  restart?: boolean;
  secret?: boolean;
  section?: string;
  /** In a list of these things it is a column, the first one with 1. */
  column?: number;
  /** The unit a number is counted in, when the shape says one. */
  unit?: string;
}
/** `uri` is the shape's own address, `parents` those of the shapes it says it is one of. */
export interface Shape { /** The names of its properties in the order somebody gave them. */ order?: string[]; name: string; cls: string; uri?: string; hint?: string; label?: string; colour?: number; icon?: string; /** Of what is suggested in a call it is shown before the others: the lowest first. */ first?: number; /** What people read, where the hints are for a model: by field, and for the kind itself under no name. */ say?: Record<string, string>; /** It is for connecting two things: `CONNECTS ( FROM, TO, WORDS )`, by the names of its fields. */ connects?: Tree; /** How they stand on a level, as a tree. */ arrange?: Tree; /** There is one of it, and not a list. */ one?: boolean; section?: string; /** When it came into the place. */ since?: string; parents: string[]; /** Those of `parents` it does not say itself: they are said for it. */ assumed?: string[]; abstract: boolean; properties: PropertyShape[] }
/** How a record of some shapes goes from state to state. `needs`: so many people have to say so. */
/** `entry`: it begins at a state nobody sees, from which it is put where it stands (a flow We installed). */
/** `gives`: the kinds that come out, where they are something new. `many`: many become one, one becomes many, or both. `says`: one sentence for people. */
export interface Flow { name: string; of: string[]; hint?: string; gives?: string[]; many?: 'in' | 'out' | 'both'; says?: string; states: { name: string; hint?: string }[]; steps: Step[]; entry?: boolean; /** It follows a field (`stages.ts`). */ reads?: Reads; /** It names its kind in a way AD4M does not find (`ad4m/dna.ts`). */ old?: boolean }
export interface Step { name: string; from: string; to: string; needs: number; hint?: string }
/** Where a record is in a flow. Without a state it has not begun. `votes` are those for a step that needs more. */
export interface Run { flow: string; state?: string; votes?: { to: string; by: string }[]; /** Who said that it is there, when, and with which words. */ by?: string; at?: string; says?: string; /** When the field its flow follows was written last. */ since?: string }
/** What this person may do with records here, beside what the shapes allow. */
export interface Rights { create: boolean; edit: boolean; delete: boolean }
const ALL: Rights = { create: true, edit: true, delete: true };

/** The address of a perspective in its own links: what a record that belongs to the space points at. */
export const SELF = 'ad4m://self';

const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
export const words = (s: string): string => s.replace(/^.*[/#]/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase();
/** The first letter, as the tool bar writes a kind. */
export const capital = (s: string): string => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());

/** What people call a kind: as it says, or else its name without We's word for its own building stones, unless another kind here has just that name. */
export function labelOf(name: string, shapes: Map<string, Shape>): string {
  const plain = words(name);
  const short = plain.replace(/ block$/, '');
  return shapes.get(name)?.label ?? ([...shapes.keys()].some((k) => k !== name && words(k) === short) ? plain : short);
}
/** The same name, as the tool bar shows it. */
export const kindLabel = (name: string, shapes: Map<string, Shape>): string => capital(labelOf(name, shapes));

export const isReference = (p: PropertyShape): boolean => !p.datatype && Boolean(p.relation_kind || p.class || p.target_class_name || p.node_kind === 'IRI');
export const isMany = (p: PropertyShape): boolean => Boolean(p.collection || p.relation_kind === 'hasMany');
const isWritable = (p: PropertyShape): boolean => Boolean(p.name) && p.has_value === undefined && !p.relation_kind?.startsWith('belongsTo') && p.writable !== false && Boolean(p.writable || p.setter?.length || p.adder?.length);

/** One way a new record can be tied to a node: by a field of its own, or by a list the node has. */
export interface Tie { name: string; of: string; shape: Shape; field: PropertyShape; held: boolean }

export function typeOf(p: PropertyShape): string {
  if (isReference(p)) return 'ref';
  const type = p.datatype?.replace(/^.*#/, '') ?? 'string';
  if (['decimal', 'integer', 'int', 'long', 'float', 'double', 'nonNegativeInteger'].includes(type)) return 'number';
  if (['dateTime', 'date'].includes(type)) return 'time';
  return ['boolean', 'lines'].includes(type) ? type : 'string';
}

export class Offers {
  /** By the name of its group: the shape of a reference is looked up here. */
  constructor(private shapes: Map<string, Shape>, readonly flows: Flow[] = [], private rights: Rights = ALL) {
    for (const [on, target] of [[undefined, undefined], ...shapes] as [string | undefined, Shape | undefined][]) {
      const ties: Tie[] = [];
      for (const [of, shape] of shapes)
        // What connects two things is drawn between them, and not added to one.
        if (!shape.connects) for (const field of shape.properties) {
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
    this.known = [...new Set([...shapes.values()].flatMap((s) => s.parents.filter((p) => !s.assumed?.includes(p))))];
  }
  /** How a call can go through this space: `signals` between people, `relay` by the executor. */
  carries: string[] = [];
  private ties = new Map<string | undefined, Tie[]>();
  private called = (name: string): string => labelOf(name, this.shapes);
  private known: string[];

  /** The shape a relation leads to, `undefined` for any, `null` for one that is not in the space. */
  private target(p: PropertyShape): Shape | null | undefined {
    if (!p.target_class_name && !p.class) return undefined;
    return [...this.shapes.values()].find((s) => s.name === p.target_class_name || (p.class && (s.cls === p.class || s.uri === p.class))) ?? null;
  }
  tie(name: string): Tie | undefined {
    for (const list of this.ties.values()) for (const t of list) if (t.name === name) return t;
    return undefined;
  }

  /** The kinds that are said in a talk and name what they are about: those that say so, or, where none does, those with one text and nothing else. */
  talks(interfaces: string[]): Tie[] {
    const all = [...new Map([...this.ties.values()].flat().filter((t) => !t.held).map((t) => [t.name, t])).values()];
    const said = this.known.some((i) => interfaces.includes(i));
    return all.filter((t) => { const rest = t.shape.properties.filter((p) => isWritable(p) && p !== t.field); return said ? t.shape.parents.some((i) => interfaces.includes(i)) : rest.length === 1 && typeOf(rest[0]) === 'string' && !rest[0].in?.length && !isMany(rest[0]); });
  }

  /** The sentence of a field is for a model, and stands in the description: whoever writes is asked in other words (`KindSet.asks`). */
  private params(shape: Shape, but?: PropertyShape): Tree[] {
    return ordered(shape).filter((p) => isWritable(p) && p !== but && !p.hide).map((p) => {
      const tree = n('PARAM', null, n('NAME', p.name!), n('TYPE', typeOf(p)), n('LABEL', p.label ?? words(p.name!)), n('ANCHOR', p.anchor ?? p.path));
      if (p.min_count) tree[3].push(n('REQUIRED'));
      if (p.secret) tree[3].push(n('SECRET'));
      if (isMany(p)) tree[3].push(n('MANY'));
      const to = isReference(p) ? this.target(p) : undefined;
      if (to) tree[3].push(n('OF', [...this.shapes].find(([, s]) => s === to)![0]));
      if (p.in?.length) tree[3].push(n('ONE_OF', null, ...p.in.map((o) => n('VALUE', o.value, ...(o.label ? [n('LABEL', o.label)] : [])))));
      return tree;
    });
  }
  /** What is made can be taken away again, by who may do that. */
  private get undo(): Tree[] {
    return this.rights.delete ? [n('UNDO', 'delete')] : [];
  }
  private action(name: string, kind: string, label: string, ...more: Tree[]): Tree {
    return n('ACTION', null, n('NAME', name), n('KIND', kind), n('LABEL', label), ...more);
  }
  private adds(on: string | undefined, id: string): Tree[] {
    return (this.rights.create ? (this.ties.get(on) ?? []) : []).map((t) =>
      this.action(t.name, 'add', `New ${this.called(t.of)}`, n('OF', t.of), n('INTO', intoOf(t, id)), ...this.undo, ...(t.held ? [n('FIELD', t.field.name!)] : []), ...t.shape.parents.map((i) => n('IS', i)), n('PARAMS', null, ...this.params(t.shape, t.held ? undefined : t.field))),
    );
  }

  /** Being at a node, for as long as somebody is there: nothing of it is a record. */
  here = (address: string): Tree => ['CAN', address, true, [this.action('put', 'be', 'Be here'), this.action('take', 'leave', 'Leave')]];
  /** Being somewhere in the space, for as long as somebody is there, and pointing at things. */
  around = (address: string): Tree => ['CAN', address, true, [this.action('be', 'be', 'Be seen here'), this.action('point', 'be', 'Point'), this.action('leave', 'leave', 'Not be seen')]];
  /** `at` is the node's address: the space's is empty. The interfaces the space's shapes have come with it. */
  private can(at: string, actions: Tree[]): Tree {
    return ['CAN', at, true, [...actions, ...this.known.map((i) => n('KNOWS', i)), ...this.carries.map((c) => n('CARRIES', c))]];
  }
  space = (): Tree => this.can('', this.adds(undefined, SELF));
  group = (name: string): Tree => this.can(name, this.creates(name) ? [this.action('create', 'create', `New ${this.called(name)}`, ...this.undo, n('PARAMS', null, ...this.params(this.shapes.get(name)!)))] : []);
  /** The records tied to one node are a group too: what is new there is tied to that node. */
  into = (tie: Tie, id: string): Tree => this.can(intoOf(tie, id), !this.rights.create ? [] : [this.action('create', 'create', `New ${this.called(tie.of)}`, ...this.undo, n('PARAMS', null, ...this.params(tie.shape, tie.held ? undefined : tie.field)))]);
  creates = (name: string): boolean => this.rights.create && this.shapes.get(name)!.properties.some(isWritable);
  /** What a step writes about whoever takes it. The page fills it in, and nobody is asked. */
  private mine(name: string, sets: Record<string, string> = {}): Tree[] {
    return Object.entries(sets).filter(([, v]) => v === ME).flatMap(([field]) => { const p = this.shapes.get(name)?.properties.find((q) => q.name === field); return p ? [n('PARAM', null, n('NAME', field), n('TYPE', typeOf(p)), n('LABEL', p.label ?? words(field)), n('ME'))] : []; });
  }
  /** The steps a record can take from where it is, one action each: `<flow>.<step>`. A step that needs more people is a vote. */
  private steps(name: string, runs: Run[], me?: string): Tree[] {
    if (!this.rights.edit) return [];
    return this.flows.filter((f) => f.of.includes(name)).flatMap((f) => {
      const run = runs.find((r) => r.flow === f.name);
      // One that follows a field has no step for a thing that takes no part in it.
      const at = run?.state ?? (f.reads ? undefined : f.states[0]?.name);
      const ways = (f.reads?.ways ?? []).filter((w) => w.from === at).map((w) => this.action(`${f.name}.${w.name}`, 'step', w.name, n('FLOW', f.name), n('SETS', null, ...Object.entries(w.sets).map(([k, v]) => n(k, v))), n('PARAMS', null, ...this.mine(name, w.sets))));
      return [...f.steps.filter((s) => s.from === at || (s.from === '*' && s.to !== at)).map((s) => {
        const votes = (run?.votes ?? []).filter((v) => v.to === s.to).map((v) => v.by);
        const tree = this.action(`${f.name}.${s.name}`, 'step', s.name, n('FLOW', f.name), n('TO', s.to));
        const move = f.reads?.steps[keyOf(s.from, s.name)];
        if (move?.sets) tree[3].push(n('SETS', null, ...Object.entries(move.sets).map(([k, v]) => n(k, v))));
        if (move?.other) tree[3].push(n('OTHER', move.other === true ? null : move.other));
        tree[3].push(n('PARAMS', null, ...this.mine(name, move?.sets), ...(move?.asks ? [n('PARAM', null, n('NAME', SAYS), n('TYPE', 'string'), n('LABEL', move.asks), n('REQUIRED'))] : [])));
        if (s.hint) tree[3].push(n('HINT', s.hint));
        if (s.needs > 1) tree[3].push(n('COUNTS', null, n('HAVE', votes.length), n('NEEDS', s.needs), ...(me && votes.includes(me) ? [n('MINE')] : [])));
        return tree;
      }), ...ways];
    });
  }
  record(name: string, id: string, title: string, runs: Run[] = [], me?: string): Tree {
    const shape = this.shapes.get(name)!;
    const params = this.rights.edit ? this.params(shape) : [];
    return this.can(id, [
      ...this.steps(name, runs, me),
      ...(params.length ? [this.action('edit', 'edit', 'Edit', n('PARAMS', null, ...params))] : []),
      ...shape.properties.filter((p) => this.rights.edit && isWritable(p) && isReference(p) && isMany(p)).flatMap((p) =>
        ['put', 'take'].map((k) => this.action(`${p.name}.${k}`, k, `${k === 'put' ? 'Add to' : 'Take from'} ${words(p.name!)}`, n('FIELD', p.name!), n('PARAMS', null, n('PARAM', null, n('NAME', p.name!), n('TYPE', 'ref'), n('LABEL', words(p.name!)), n('REQUIRED')))))),
      ...(this.rights.delete ? [this.action('delete', 'delete', 'Delete', n('CONFIRM', `Delete “${title}”? Everybody in this space loses it.`))] : []),
      ...this.adds(name, id),
    ]);
  }
}

/** The state of a record in its flows, as a part of its tree. */
export const runTree = (r: Run): Tree => n('RUN', null, n('FLOW', r.flow), ...(r.state ? [n('STATE', r.state)] : []), ...(r.by ? [n('BY', r.by)] : []), ...(r.at ? [n('AT', r.at)] : []), ...(r.says ? [n('SAYS', r.says)] : []), ...(r.votes ?? []).map((v) => n('VOTE', null, n('TO', v.to), n('BY', v.by))));

// ---- the same shapes and flows, as a description: what there can be, and what it means ----

/** A shape as a kind of record: what it is for, its fields, how it moves. */
/** The sentence of a kind, as people read it. */
export const sayOf = (s: Shape): string | undefined => s.say?.[''] ?? s.hint;
export function kindOf(name: string, shapes: Map<string, Shape>, flows: Flow[]): Tree[] {
  const shape = shapes.get(name)!;
  const target = (p: PropertyShape) => [...shapes].find(([, s]) => s.name === p.target_class_name || s.cls === p.class || (p.class && s.uri === p.class))?.[0];
  const fields = ordered(shape).filter((p) => p.name && p.has_value === undefined).map((p) => {
    const field = n('FIELD', null, n('NAME', p.name!), n('LABEL', p.label ?? words(p.name!)), n('TYPE', typeOf(p)), ...(p.label ? [n('NAMED')] : []), ...(p.hide ? [n('HIDDEN')] : []), ...(p.is ? [n('SHOWS', p.is)] : []), ...(p.identity ? [n('CALLED')] : []));
    const to = isReference(p) ? target(p) : undefined;
    if (to) field[3].push(n('OF', to));
    const why = shape.say?.[p.name!] ?? p.interpretation_hint;
    if (why) field[3].push(n('WHAT_FOR', why));
    if (p.min_count) field[3].push(n('REQUIRED'));
    if (isMany(p)) field[3].push(n('MANY'));
    if (!isWritable(p)) field[3].push(n('FIXED'));
    if (p.restart) field[3].push(n('RESTART'));
    if (p.secret) field[3].push(n('SECRET'));
    if (p.section) field[3].push(n('SECTION', p.section));
    if (p.column) field[3].push(n('COLUMN', p.column));
    if (p.unit) field[3].push(n('UNIT', p.unit));
    if (p.in?.length) field[3].push(n('ONE_OF', null, ...p.in.map((o) => n('VALUE', o.value, ...(o.label ? [n('LABEL', o.label)] : []), ...(o.hue === undefined ? [] : [n('COLOUR', o.hue)])))));
    return field;
  });
  const mine = flows.filter((f) => f.of.includes(name)).map((f) => n('FLOW', null, n('NAME', f.name), ...(f.hint ? [n('WHAT_FOR', f.hint)] : []), ...(f.gives ?? []).map((g) => n('GIVES', g)), ...(f.many ? [n('MANY', f.many)] : []), ...(f.says ? [n('SAYS', f.says)] : []), ...(f.reads ? [n('READS', JSON.stringify(f.reads))] : []), ...(f.old ? [n('OLD')] : []),
    ...f.states.map((s) => n('STATE', null, n('NAME', s.name), ...(s.hint ? [n('WHAT_FOR', s.hint)] : []))),
    ...f.steps.map((s) => n('STEP', null, n('NAME', s.name), n('FROM', s.from), n('TO', s.to), n('NEEDS', s.needs), ...(s.hint ? [n('WHAT_FOR', s.hint)] : [])))));
  return [n('KIND', 'RECORD'), n('NAME', name), ...(shape.order ? [n('ORDERED')] : []), ...(shape.cls ? [n('ADDRESS', shape.cls)] : []), n('LABEL', labelOf(name, shapes)), ...(sayOf(shape) ? [n('WHAT_FOR', sayOf(shape)!)] : []), ...(shape.colour === undefined ? [] : [n('COLOUR', shape.colour)]), ...(shape.first === undefined ? [] : [n('SUGGEST', shape.first)]), ...(shape.icon ? [n('ICON', shape.icon)] : []), ...(shape.arrange ? [shape.arrange] : []), ...fields, ...mine];
}
/** A group of records of one shape: what each of them is stands under `EACH`. */
export const groupOf = (address: string, name: string, shapes: Map<string, Shape>, flows: Flow[]): Tree =>
  n('DESCRIPTION', address, n('KIND', 'GROUP'), n('NAME', name), ...(shapes.get(name)!.label ? [n('LABEL', shapes.get(name)!.label!)] : []), ...(sayOf(shapes.get(name)!) ? [n('WHAT_FOR', sayOf(shapes.get(name)!)!)] : []), n('EACH', null, ...kindOf(name, shapes, flows)));
/** What can be inside a space: a group for each of its shapes. Shapes for bookkeeping are left out by `but`. */
export const insideOf = (shapes: Map<string, Shape>, but: string[] = []): Tree[] =>
  [...shapes].filter(([name]) => !but.includes(name)).map(([name, s]) => n('INSIDE', null, n('NAME', name), ...(s.cls ? [n('ADDRESS', s.cls)] : []), n('KIND', 'GROUP'), n('LABEL', labelOf(name, shapes)), ...(sayOf(s) ? [n('WHAT_FOR', sayOf(s)!)] : []), ...(s.colour === undefined ? [] : [n('COLOUR', s.colour)]), ...(s.icon ? [n('ICON', s.icon)] : []), ...(s.connects ? [s.connects] : []), ...(s.one ? [n('ONE')] : []), ...(s.since ? [n('SINCE', s.since)] : []), ...(s.section ? [n('SECTION', s.section)] : []), ...s.parents.map((i) => { const f = s.properties.find((p) => p.anchor === `${i.replace(/Shape$/, '')}.source`)?.name; return n('IS', i, ...(f ? [n('FIELD', f)] : [])); })));

/** The address of the records tied to one node: by `<kind>.<field>`. */
export const tiedTo = (name: string, id: string): string => `${INTO}${name}=${id}`;
/** What the host only copies, and sends nowhere: a link, a DID. */
export const copies = (name: string, label: string, what: string, hint: string): Tree => n('ACTION', null, n('NAME', name), n('KIND', 'copy'), n('LABEL', label), n('COPY', what), n('HINT', hint));

/** The words that go with a step. */
export const SAYS = 'says';
const INTO = 'in:';
export const intoOf = (tie: Tie, id: string): string => tiedTo(tie.name, id);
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
