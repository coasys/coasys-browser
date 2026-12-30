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
 * How things of a kind move is changed by the action `flow`, which takes a `FLOW` in the same way: states and steps are
 * added, and none is taken away, for a thing may be in it.
 *
 * Several kinds that make sense together come with the action `bring`, which takes a `BUNDLE` (`trees/bundles`). A kind of it has an
 * `ADDRESS`, and that is what it is known by: whoever takes the same bundle, twice or at the same moment as somebody else,
 * gets the same kinds. What is there already stays as it is.
 *
 * All are `GUARD`ed: no view can ask for them (`guard.rs`), only the browser's own hands, and the person is asked each time.
 */
import type { Flow, PropertyShape, Shape } from '../kinds/shapes';
import { type Reads, readsIn } from '../kinds/stages';
import { node as n, part, textOf, type Tree } from '../engine/tree';

export const VIEWS = 'views:';
/** A view is a page of text and not a program: more than this is refused, here and when it is read. */
export const MOST = { text: 100_000, /** The nodes of one view. */ nodes: 4000, views: 60, name: 80, whatFor: 300, /** The sentence of a kind, which a model reads. */ hint: 2000, fields: 40, states: 20 };

/** Kinds of place: a view for these would stand over a whole space, and only the browser's own may. */
export const PLACES = ['*', 'PERSPECTIVE', 'NEIGHBOURHOOD', 'NODE', 'GROUP', 'RECORD', 'BAR', 'DESCRIPTION', 'person', 'view'];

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

/** The other two: how things of a kind move, and several kinds together. */
export const flowCan = (): Tree => n('ACTION', null, n('NAME', 'flow'), n('KIND', 'rules'), n('GUARD', 'rules'), n('LABEL', 'How things move'), n('TAKES', 'FLOW'), n('HINT', 'Adds a flow for a kind, or states and steps to one that is here'), n('PARAMS'));
export const bringCan = (): Tree => n('ACTION', null, n('NAME', 'bring'), n('KIND', 'rules'), n('GUARD', 'rules'), n('LABEL', 'Bring in a set of kinds'), n('TAKES', 'BUNDLE'), n('HINT', 'Adds the kinds and flows of a bundle that are not here yet'), n('PARAMS'));
/** Why nothing of this can be done here, for who looks at the page and finds no button. */
export const shutFor = (what: string): Tree => n('REASON', null, n('WHAT', what));
/** Said of a kind that a field can not be added to. */
export const WE_KEEPS = 'is one of WE’s own kinds. WE puts it back as it was whenever somebody opens this place there, and a new field would be gone. Make a kind of your own beside it';
export const NOT_YOURS = 'Who keeps the rules of this place did not let you change what can be here';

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
export const shapeIn = (act: Tree): Tree | undefined => treeIn(act, 'SHAPE');
const TAKEN = ['SHAPE', 'FLOW', 'BUNDLE'];
export const treeIn = (act: Tree, ...what: string[]): Tree | undefined => act[3][0]?.[3][2]?.[3].find((t) => (what.length ? what : TAKEN).includes(t[0]));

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
  // Who changes something else leaves the words for the model as they are: what they read may be other ones.
  const read = had?.say?.[''] ?? had?.hint ?? '';
  const said = textOf(t, 'WHAT_FOR')?.slice(0, MOST.hint) ?? read;
  const whatFor = said === read ? had?.hint ?? '' : said;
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

// ---- how things of a kind move ----

export interface NewState { name: string; whatFor: string; needs: number }
export interface NewStep { name: string; from: string; to: string }
/** What the maker of a flow, or a person here, says of it beside its states: what comes out, whether one becomes many or many one, and a sentence. */
export interface Facts { gives?: string[]; many?: 'in' | 'out' | 'both'; says?: string; /** It follows a field, and how. */ reads?: Reads }
export const factsIn = (t: Tree): Facts => {
  const gives = t[3].filter((c) => c[0] === 'GIVES').map((c) => String(c[1]));
  const many = textOf(t, 'MANY');
  const says = textOf(t, 'SAYS')?.trim().slice(0, 120);
  const reads = readsIn(t);
  return { ...(reads ? { reads } : {}), ...(gives.length ? { gives } : {}), ...(many === 'in' || many === 'out' || many === 'both' ? { many } : {}), ...(says ? { says } : {}) };
};
export interface FlowChange { /** The kinds it takes are named anew, as AD4M looks for them. */ mend?: boolean; /** Only what is said anew. */ facts?: Facts; name: string; of: string; whatFor: string; states: NewState[]; steps: NewStep[]; /** The one that is there already. */ had?: Flow }
/** What a state or a step can be called: it is a part of an address too. */
const CALLED = /^[\p{L}\p{N}][\p{L}\p{N} '’-]{0,39}$/u;

/** What a `FLOW` asks for, against what is there. A text is the reason why it can not be. */
export function flowChange(t: Tree, flows: Flow[], shapes: Map<string, Shape>): FlowChange | string {
  const name = textOf(t, 'NAME') ?? '';
  const had = flows.find((f) => f.name === name);
  if (!had && !/^[A-Z][A-Za-z0-9]{0,39}$/.test(name)) return `A flow needs a NAME: one word that begins with a big letter, like Doing. This one is “${name}”`;
  const of = textOf(t, 'FOR') ?? had?.of[0] ?? '';
  if (!shapes.has(of)) return `There is no kind ${of} here for the flow to be about`;
  if (had && !had.of.includes(of)) return `“${name}” is already how ${had.of.join(', ')} moves. Take another name`;
  if (!had && flows.some((f) => f.of.includes(of))) return `${shapes.get(of)!.label ?? of} moves by “${flows.find((f) => f.of.includes(of))!.name}” already. Add states and steps to that one`;
  const known = new Set(had?.states.map((s) => s.name) ?? []);
  const states: NewState[] = [];
  const needs = new Map<string, number>();
  for (const s of t[3].filter((c) => c[0] === 'TRANSITION')) { const k = Number(part(s, 'NEEDS')?.[1] ?? 1); if (!Number.isInteger(k) || k < 1 || k > 50) return 'NEEDS is how many people have to say so, from 1 to 50'; const to = textOf(s, 'TO') ?? ''; needs.set(to, Math.max(needs.get(to) ?? 1, k)); }
  for (const s of t[3].filter((c) => c[0] === 'STATE')) {
    const state = (textOf(s, 'NAME') ?? '').trim();
    if (!CALLED.test(state)) return `“${state}” can not be the name of a state: letters, numbers and spaces, 40 at most`;
    if (known.has(state) || states.some((x) => x.name === state)) continue;
    states.push({ name: state, whatFor: (textOf(s, 'WHAT_FOR') ?? '').slice(0, MOST.whatFor), needs: needs.get(state) ?? 1 });
  }
  const steps: NewStep[] = [];
  for (const s of t[3].filter((c) => c[0] === 'TRANSITION')) {
    const [step, from, to] = ['NAME', 'FROM', 'TO'].map((w) => (textOf(s, w) ?? '').trim());
    if (!CALLED.test(step)) return `“${step}” can not be the name of a step: letters, numbers and spaces, 40 at most`;
    for (const end of [from, to]) if (!known.has(end) && !states.some((x) => x.name === end)) return `The step “${step}” needs the state “${end}”, which is not there`;
    if (from === to) return `The step “${step}” leads from “${from}” to where it is already`;
    if (had?.steps.some((x) => x.name === step && x.from === from && x.to === to) || steps.some((x) => x.name === step && x.from === from && x.to === to)) continue;
    if ([...(had?.steps ?? []), ...steps].some((x) => x.name === step && x.from === from)) return `From “${from}” there is a step “${step}” already. Take another name`;
    const now = known.has(to) ? (had!.steps.find((x) => x.to === to)?.needs ?? 1) : undefined;
    if (now !== undefined && (needs.get(to) ?? 1) !== now) return `${now === 1 ? 'One person is' : `${now} people are`} enough to get to “${to}”, and that can not be changed: a vote may be going on`;
    steps.push({ name: step, from, to });
  }
  if (known.size + states.length > MOST.states) return `A flow can have ${MOST.states} states`;
  if (!had && states.length < 2) return 'A flow needs two states at least: where a thing begins, and where it gets to';
  const lost = states.find((s, i) => (had || i > 0) && !steps.some((x) => x.to === s.name));
  if (lost) return `Nothing leads to “${lost.name}”. Add a step to it`;
  const said = factsIn(t);
  const strange = said.gives?.find((g) => !shapes.has(g));
  if (strange) return `There is no kind ${strange} here that could come out of “${name}”`;
  const facts = Object.fromEntries(Object.entries(said).filter(([k, v]) => JSON.stringify(had?.[k as keyof Facts]) !== JSON.stringify(v))) as Facts;
  const mend = Boolean(part(t, 'MEND') && had);
  if (!mend && !states.length && !steps.length && !Object.keys(facts).length) return `${name} is like that already: there is nothing to add`;
  return { ...(mend ? { mend } : {}), ...(Object.keys(facts).length ? { facts } : {}), name, of, whatFor: (textOf(t, 'WHAT_FOR') ?? had?.hint ?? '').slice(0, MOST.hint), states, steps, had };
}
/**
 * The number of each new state among those that are there. It stands after the state one comes from, so that the way reads in the
 * order one goes it. None comes before the first: that is where a thing begins, and it stays so.
 */
export function numbered(c: FlowChange, there: { name: string; value: number }[]): Map<string, number> {
  const all = there.filter((s) => Number.isFinite(s.value));
  const out = new Map<string, number>();
  for (const s of c.states) {
    const from = all.find((x) => c.steps.some((t) => t.to === s.name && t.from === x.name))?.value ?? Math.max(-1, ...all.map((x) => x.value));
    const next = Math.min(...all.map((x) => x.value).filter((v) => v > from));
    const value = Number.isFinite(next) ? (from + next) / 2 : from + 1;
    out.set(s.name, value);
    all.push({ name: s.name, value });
  }
  return out;
}
/** The flow with what is new in it. */
export function flowing(c: FlowChange): Flow {
  const needs = (to: string) => c.states.find((s) => s.name === to)?.needs ?? c.had?.steps.find((s) => s.to === to)?.needs ?? 1;
  const had = c.had?.states.map((s, i) => ({ ...s, value: i })) ?? [];
  const at = numbered(c, had);
  const states = [...had, ...c.states.map((s) => ({ name: s.name, hint: s.whatFor || undefined, value: at.get(s.name)! }))].sort((a, b) => a.value - b.value).map(({ value: _, ...s }) => s);
  const { gives, many, says, reads } = { ...c.had, ...c.facts };
  return { ...(reads ? { reads } : {}), ...(gives ? { gives } : {}), ...(many ? { many } : {}), ...(says ? { says } : {}), name: c.name, of: c.had?.of ?? [c.of], hint: c.whatFor || undefined, states, steps: [...(c.had?.steps ?? []), ...c.steps.map((s) => ({ ...s, needs: needs(s.to) }))] };
}

// ---- several kinds together ----

export interface Choice { value: string; label: string }
/** What a kind that is here gets: the words of a choice as they are then, those that are new among them. */
export interface More { kind: Tree; fields: { name: string; words: Choice[]; add: Choice[] }[] }
/** What a set has by now for a kind that is here. A word that somebody here gave another name keeps it: only the one the set itself had before (`WAS`) is replaced. */
export function moreOf(kind: Tree, choices: (field: string) => Choice[] | undefined): More | undefined {
  const fields = kind[3].filter((p) => p[0] === 'PROPERTY' && part(p, 'ONE_OF')).flatMap((p) => {
    const name = textOf(p, 'NAME')!;
    const had = choices(name);
    if (!had?.length) return [];
    const own = part(p, 'ONE_OF')![3].map((v) => ({ value: String(v[1]), label: textOf(v, 'LABEL') ?? String(v[1]), was: v[3].filter((c) => c[0] === 'WAS').map((c) => String(c[1])) }));
    const add = own.filter((o) => !had.some((h) => h.value === o.value)).map(({ value, label }) => ({ value, label }));
    // A kind that says it in other words altogether is not ours to add to.
    if (!add.length || !own.some((o) => had.some((h) => h.value === o.value))) return [];
    const words = [...own.map((o) => { const h = had.find((x) => x.value === o.value); return { value: o.value, label: h && h.label !== h.value && !o.was.includes(h.label) ? h.label : o.label }; }), ...had.filter((h) => !own.some((o) => o.value === h.value))];
    return [{ name, words, add }];
  });
  return fields.length ? { kind, fields } : undefined;
}

/** What is in a place, as far as a bundle has to know: its kinds, its flows, and the interfaces something here has already. */
export interface Have { kinds: { name: string; cls: string; /** The words a field of it can have, where it is a choice. */ choices?: (field: string) => Choice[] | undefined }[]; flows: string[]; means: string[] }
export interface Bringing {
  /** The bundle with only what is new. Nothing when all of it is here. */
  tree?: Tree;
  add: Tree[]; flows: Tree[];
  /** The kinds of it that are here. */
  here: Tree[];
  /** Those of them for which the set has more by now. */
  more: More[];
  /** What is here under this name, or for this, and is another one: it stays, and the bundle's own is left out. */
  other: { kind: Tree; why: string }[];
}
export const ofBundle = (b: Tree, what: 'SHAPE' | 'FLOW'): Tree[] => b[3].filter((c) => c[0] === what);
const called = (t: Tree): string => textOf(t, 'LABEL') ?? textOf(t, 'NAME') ?? '';
/** What of a bundle comes into a place. */
export function bringing(b: Tree, have: Have): Bringing {
  const out: Bringing = { add: [], flows: [], here: [], more: [], other: [] };
  for (const kind of ofBundle(b, 'SHAPE')) {
    const [name, cls] = [textOf(kind, 'NAME') ?? '', textOf(kind, 'ADDRESS') ?? ''];
    const is = kind[3].filter((c) => c[0] === 'IS').map((c) => String(c[1]));
    const now = have.kinds.find((k) => k.cls === cls);
    const more = now?.choices && moreOf(kind, now.choices);
    if (more) out.more.push(more);
    if (now) out.here.push(kind);
    else if (have.kinds.some((k) => k.name === name)) out.other.push({ kind, why: `There is another kind called ${name} here: it stays as it is` });
    else if (is.some((i) => have.means.includes(i))) out.other.push({ kind, why: `Something here is a ${called(kind)} already` });
    else out.add.push(kind);
  }
  const mine = new Set([...out.add, ...out.here].map((k) => textOf(k, 'NAME')));
  for (const flow of ofBundle(b, 'FLOW')) if (!have.flows.includes(textOf(flow, 'NAME') ?? '') && flow[3].filter((c) => c[0] === 'FOR').every((f) => mine.has(String(f[1])))) out.flows.push(flow);
  if (out.add.length || out.flows.length || out.more.length) out.tree = [b[0], b[1], false, [...b[3].filter((c) => !['SHAPE', 'FLOW'].includes(c[0])), ...out.add, ...out.more.map(({ kind: [w, v, l, c], fields }): Tree => [w, v, l, [...c, n('ADDS', null, ...fields.flatMap((f) => f.add.map((a) => n('VALUE', a.label))))]]), ...(out.flows.length ? out.here.filter((k) => !out.more.some((m) => m.kind === k)).map(([w, v, l, c]): Tree => [w, v, l, [...c, n('STAYS')]]) : []), ...out.flows]];
  return out;
}
/** Why a tree is no bundle: a kind without an address of its own would be another one for each who takes it. */
export function notABundle(b: Tree | undefined): string {
  if (b?.[0] !== 'BUNDLE') return 'A set of kinds is a BUNDLE';
  const kinds = ofBundle(b, 'SHAPE');
  if (kinds.length > 12) return 'A bundle can bring 12 kinds';
  for (const k of kinds) {
    const [name, at] = [textOf(k, 'NAME') ?? '', textOf(k, 'ADDRESS') ?? ''];
    if (!/^[A-Z][A-Za-z0-9]{0,39}$/.test(name) || !/^[a-z][a-z0-9+.-]*:\/\/[^\s<>"{}|\\^`]+$/.test(at) || !at.endsWith(`/${name}`)) return `The kind “${name}” of this bundle has no ADDRESS that ends with its name`;
  }
  return '';
}
/** The interfaces that something in a place has: of its kinds, and of what can be added. */
export const meansOf = (can: Tree | undefined): string[] => [...new Set((can?.[3] ?? []).flatMap((a) => (a[0] === 'KNOWS' ? [String(a[1])] : a[3].filter((c) => c[0] === 'IS').map((c) => String(c[1])))))];
