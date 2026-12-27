/**
 * Changing what a space is made of: the views it brings, and the kinds of things it can hold. The same for every source:
 * a source keeps the statements, and what they mean, what may be changed and what it is called is said here.
 *
 * A view is kept as versions, and nothing is written over: a change is one more version, taking a view away is a version
 * that says so, and bringing an earlier one back is a new version with the old text. They stand at the address `views:`,
 *
 *   GROUP ( NAME views:, CAN ( ACTION install, ACTION remove ), RECORD <id> ( KEY, NAME, WHAT_FOR, VERSION, BODY, GONE, DRAFT, MADE_WITH, BY, AT ) )
 *
 * where KEY says which of them are versions of one view. The latest version counts; with two of the same number the later
 * one, and then the address decides, so that everybody sees the same one.
 *
 * One with DRAFT is a proposal, as a model writes it. It is no version of anything: to take it is to install its text.
 *
 * A kind is changed by the action `shape` of the space, which takes a `SHAPE` as the spec writes it. A kind that is there
 * already gets the fields it does not have. No field is changed or taken away: there may be things that have it.
 *
 * Both are `GUARD`ed: no view can ask for them (`guard.rs`), only the browser's own hands, and the person is asked each time.
 */
import type { PropertyShape, Shape } from './shapes';
import { node as n, part, textOf, type Tree } from './tree';

export const VIEWS = 'views:';
/** A view is a page of text and not a program: more than this is refused, here and when it is read. */
export const MOST = { text: 100_000, views: 60, name: 80, whatFor: 300, fields: 40 };

export interface Version { id: string; key: string; name: string; whatFor: string; version: number; /** Not there yet: undefined. */ body?: string; gone: boolean; /** A proposal: nothing shows it before somebody takes it. */ draft?: boolean; madeWith: string; by: string; at: string }
export interface Kept { now: Version; /** Latest first. */ before: Version[] }

const p = (name: string, label: string, ...more: Tree[]): Tree => n('PARAM', null, n('NAME', name), n('TYPE', name === 'after' ? 'number' : 'string'), n('LABEL', label), ...more);
/** What can be done with the views of a space, by who may change its DNA. */
export const viewsCan = (): Tree => ['CAN', VIEWS, true, [
  n('ACTION', null, n('NAME', 'install'), n('KIND', 'install'), n('GUARD', 'install'), n('LABEL', 'Put a view in'), n('PARAMS', null, p('key', 'which view'), p('name', 'name', n('REQUIRED')), p('whatFor', 'what it is for'), p('body', 'text of the view', n('REQUIRED')), p('after', 'made from version'), p('madeWith', 'made with'))),
  n('ACTION', null, n('NAME', 'remove'), n('KIND', 'install'), n('GUARD', 'install'), n('LABEL', 'Take a view away'), n('PARAMS', null, p('key', 'which view', n('REQUIRED')), p('name', 'name'), p('after', 'made from version'))),
]];
/** The action of a space that adds a kind, or fields to one. */
export const shapeCan = (): Tree => n('ACTION', null, n('NAME', 'shape'), n('KIND', 'rules'), n('GUARD', 'rules'), n('LABEL', 'New kind of thing'), n('TAKES', 'SHAPE'), n('HINT', 'Adds a kind of thing, or fields to one that is here'), n('PARAMS'));

export const versionTree = (v: Version): Tree => n('RECORD', v.id, n('OF', 'view'), n('KEY', v.key), n('NAME', v.name), ...(v.whatFor ? [n('WHAT_FOR', v.whatFor)] : []), n('VERSION', v.version), ...(v.gone ? [n('GONE')] : []), ...(v.draft ? [n('DRAFT')] : []),
  ...(v.madeWith ? [n('MADE_WITH', v.madeWith)] : []), v.body === undefined ? n('PENDING') : n('BODY', v.body), n('BY', v.by), n('AT', v.at));

/** The views of a space, each with its earlier versions. Whatever can not be a version is left out. */
export const keptIn = (group: Tree | null): Kept[] => read(group, false);
/** The proposals in a space, the latest first. */
export const draftsIn = (group: Tree | null): Version[] => read(group, true).flatMap((k) => [k.now, ...k.before]).sort((a, b) => b.at.localeCompare(a.at));
function read(group: Tree | null, drafts: boolean): Kept[] {
  const by = new Map<string, Version[]>();
  for (const r of group?.[3] ?? []) {
    if (r[0] !== 'RECORD' || Boolean(part(r, 'DRAFT')) !== drafts) continue;
    const version = Number(part(r, 'VERSION')?.[1]);
    const key = textOf(r, 'KEY');
    if (!key || !Number.isSafeInteger(version) || version < 1) continue;
    by.set(key, [...(by.get(key) ?? []), { id: String(r[1]), key, name: (textOf(r, 'NAME') ?? '').slice(0, MOST.name), whatFor: (textOf(r, 'WHAT_FOR') ?? '').slice(0, MOST.whatFor), version, body: part(r, 'PENDING') ? undefined : (textOf(r, 'BODY') ?? ''), gone: Boolean(part(r, 'GONE')), draft: drafts, madeWith: textOf(r, 'MADE_WITH') ?? '', by: textOf(r, 'BY') ?? '', at: textOf(r, 'AT') ?? '' }]);
  }
  const later = (a: Version, b: Version) => b.version - a.version || b.at.localeCompare(a.at) || (a.id < b.id ? 1 : -1);
  return [...by.values()].map((list) => { const [now, ...before] = list.sort(later); return { now, before }; }).sort((a, b) => later({ ...a.now, version: 0 }, { ...b.now, version: 0 }));
}

/** The version an action would write, or why not. `after` is the version it was made from: somebody may have changed it since. */
export function nextVersion(list: Kept[], name: string, values: Record<string, unknown>, own: { id: string; key: string; by: string; at: string }): Version | string {
  const text = (k: string) => String(values[k] ?? '');
  const had = list.find((k) => k.now.key === text('key'));
  if (name === 'remove' && (!had || had.now.gone)) return 'There is no such view here';
  if (text('key') && !had) return 'There is no such view here';
  if (had && values.after !== undefined && Number(values.after) !== had.now.version) return `Somebody changed “${had.now.name}” meanwhile: it is version ${had.now.version} now, and this was made from ${Number(values.after)}`;
  if (text('body').length > MOST.text) return `A view can be ${MOST.text.toLocaleString('en-GB')} letters long, and this one has ${text('body').length.toLocaleString('en-GB')}`;
  if (!had && list.filter((k) => !k.now.gone).length >= MOST.views) return `A place can have ${MOST.views} views, and this one has that many`;
  const gone = name === 'remove';
  return { ...own, key: had?.now.key ?? own.key, name: (gone ? had!.now.name : text('name')).slice(0, MOST.name), whatFor: (gone ? had!.now.whatFor : text('whatFor')).slice(0, MOST.whatFor), version: (had?.now.version ?? 0) + 1, body: gone ? '' : text('body'), gone, madeWith: text('madeWith').slice(0, 80) };
}

// ---- kinds ----

export const TYPES = ['string', 'number', 'boolean', 'time', 'picture'];
const TYPE: Record<string, string> = { string: 'text', number: 'number', boolean: 'yes or no', time: 'time', picture: 'picture' };
export const typeName = (type: string): string => TYPE[type] ?? type;

/** Whether an action takes a tree of its own, and the tree: `EMIT ( OP act ( ARG at, ARG shape, ARG ( SHAPE … ) ) )`. */
export const shapeIn = (act: Tree): Tree | undefined => act[3][0]?.[3][2]?.[3].find((t) => t[0] === 'SHAPE');

export interface NewField { name: string; type: string; many: boolean; required: boolean; whatFor: string; of: string; options: string[] }
export interface ShapeChange {
  name: string; label: string; icon: string; colour?: number; whatFor: string;
  /** What is new. Those that are there already as they were asked for are not in it. */
  add: NewField[];
  /** The kind that is there already. */
  had?: Shape;
}

/** What a field that is there is, in the words fields are asked for with. */
export function typeIn(q: PropertyShape): string {
  if (!q.datatype && (q.relation_kind || q.class || q.target_class_name || q.node_kind === 'IRI')) return `a link${q.target_class_name ? ` to ${q.target_class_name}` : ''}`;
  const type = q.datatype?.replace(/^.*#/, '') ?? 'string';
  return ['decimal', 'integer', 'int', 'long', 'float', 'double'].includes(type) ? 'number' : ['dateTime', 'date'].includes(type) ? 'time' : type === 'boolean' ? type : 'string';
}

/** What a `SHAPE` asks for, against what is there. A text is the reason why it can not be, with what can be done instead. */
export function shapeChange(t: Tree, shapes: Map<string, Shape>, reserved: string[] = []): ShapeChange | string {
  const name = textOf(t, 'NAME') ?? '';
  if (!/^[A-Z][A-Za-z0-9]{0,39}$/.test(name)) return `A kind needs a NAME: one word that begins with a big letter, like Recipe. This one is “${name}”`;
  if (reserved.includes(name)) return `${name} is used by the browser itself. Take another name`;
  const had = shapes.get(name);
  const list = t[3].filter((c) => c[0] === 'PROPERTY' || c[0] === 'RELATION');
  const odd = t[3].find((c) => !['NAME', 'LABEL', 'ICON', 'COLOUR', 'WHAT_FOR', 'PROPERTY', 'RELATION'].includes(c[0]));
  if (odd) return `${odd[0]} is not a word of a SHAPE here. It has NAME, LABEL, ICON, COLOUR, WHAT_FOR, PROPERTY and RELATION`;
  if (list.length > MOST.fields) return `A kind can have ${MOST.fields} fields`;
  const add: NewField[] = [];
  const seen = new Set<string>();
  for (const f of list) {
    const field = textOf(f, 'NAME') ?? '';
    if (!/^[a-z][A-Za-z0-9]{0,39}$/.test(field)) return `A field needs a NAME: one word that begins with a small letter, like dueDate. This one is “${field}”`;
    if (['id', 'type', 'author', 'createdAt', 'updatedAt', 'timestamp', 'baseExpression'].includes(field)) return `“${field}” is there for every thing already. Take another name`;
    if (seen.has(field)) return `“${field}” is there twice`;
    seen.add(field);
    const link = f[0] === 'RELATION';
    const type = link ? 'ref' : (textOf(f, 'TYPE') ?? 'string');
    const of = textOf(f, 'SHAPE') ?? '';
    if (!link && !TYPES.includes(type)) return `“${field}” can not be “${type}”. A PROPERTY has the TYPE ${TYPES.join(', ')}; a link to another thing is a RELATION`;
    if (link && !of) return `The RELATION “${field}” needs a SHAPE: the kind it leads to`;
    if (link && of !== name && !shapes.has(of)) return `There is no kind ${of} here for “${field}” to lead to. Add that kind first`;
    const now = had?.properties.find((q) => q.name === field);
    if (now) {
      const [is, asked] = [typeIn(now), link ? `a link to ${of}` : type === 'picture' ? 'string' : type];
      if (is !== asked) return `“${field}” of ${name} is ${typeName(is)} already, and a field that things may have can not be changed. Add another field with another name, and leave the old one as it is`;
      continue;
    }
    const required = Boolean(part(f, 'REQUIRED'));
    if (required && had) return `“${field}” can not be REQUIRED: the ${had.label ?? name} that are there do not have it. Add it without REQUIRED`;
    add.push({ name: field, type, many: Boolean(part(f, 'MANY')), required, whatFor: textOf(f, 'WHAT_FOR') ?? '', of, options: (part(f, 'ONE_OF')?.[3] ?? []).map((v) => String(v[1])) });
  }
  const colour = part(t, 'COLOUR')?.[1];
  if (colour !== undefined && !(typeof colour === 'number' && colour >= 0 && colour <= 360)) return 'COLOUR is a number from 0 to 360, on the wheel of colours';
  const label = (textOf(t, 'LABEL') ?? had?.label ?? '').slice(0, 60);
  const icon = textOf(t, 'ICON') ?? had?.icon ?? '';
  if (icon && !/^[a-z0-9-]{1,40}$/.test(icon)) return 'ICON is the name of an icon, like plant or book-open';
  const whatFor = (textOf(t, 'WHAT_FOR') ?? had?.hint ?? '').slice(0, 300);
  if (!had && !add.length) return 'A new kind needs at least one PROPERTY';
  if (had && !add.length && label === (had.label ?? '') && icon === (had.icon ?? '') && whatFor === (had.hint ?? '') && (colour === undefined || colour === had.colour)) return `${name} is like that already: there is nothing to add`;
  return { name, label, icon, colour: (colour as number | undefined) ?? had?.colour, whatFor, add, had };
}

/** The kind with what is new in it. `path` gives a field its address. */
export function grown(c: ShapeChange, cls: string, path: (field: string) => string): Shape {
  const XSD: Record<string, string> = { number: '#decimal', boolean: '#boolean', time: '#dateTime' };
  const fields = c.add.map((f): PropertyShape => ({
    path: path(f.name), name: f.name, interpretation_hint: f.whatFor || undefined, min_count: f.required ? 1 : undefined,
    ...(f.type === 'ref' ? { node_kind: 'IRI', relation_kind: f.many ? 'hasMany' : 'hasOne', target_class_name: f.of, adder: [{}] } : { datatype: XSD[f.type] ?? '#string', collection: f.many || undefined, writable: true, setter: [{}], in: f.options.length ? f.options.map((value) => ({ value })) : undefined }),
  }));
  return { name: c.name, cls, parents: [], abstract: false, ...c.had, label: c.label || undefined, icon: c.icon || undefined, colour: c.colour, hint: c.whatFor || undefined, properties: [...(c.had?.properties ?? []), ...fields] };
}
