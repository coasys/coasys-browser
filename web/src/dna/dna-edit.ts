/**
 * Changing the properties of a kind that is there. What AD4M can do to a shape in use is little, and only that is done here:
 *
 * - A property has a name in its address, and views, flows and programs know it by that. So what is changed is the word people read for it.
 * - A value is a link, and it stays when the shape says something else of it. So the kind of value is changed, and a property taken out of the
 *   shape, only while no thing has a value there. Else it can be hidden: nobody is shown it here, and nothing is lost.
 * - A thing that lacks a value AD4M calls needed is not found any more. So one is needed only when every thing has it.
 *
 * The word, what is hidden, the colours of the words and the order stand in the note beside the shape (`ad4m/kinds.ts`), as SHACL has none.
 *
 * It goes as part of a `SHAPE` through the action `shape`. Every change says what it was made from (`WAS`): is it something else by then, somebody
 * changed it meanwhile, and it is refused with what it is now.
 *
 *   SHAPE ( NAME Task, CHANGE ( NAME due, TO ( LABEL "ready by", NEEDED true ), WAS ( LABEL "due", NEEDED false ) ), ORDER ( TO ( VALUE title, VALUE due ), WAS ( … ) ), GONE cost )
 */
import { words } from '../kinds/names';
import type { PropertyShape, Shape } from '../kinds/shapes';
import { node as n, part, textOf, type Tree } from '../engine/tree';

/** One of the words a choice has. `value` is what stands in a thing and stays; `label` is what one reads. */
export interface Word { value: string; label: string; hue?: number }
/** All that can be said of a property. */
export interface Aspects { label?: string; hide?: boolean; needed?: boolean; many?: boolean; /** The kind of value: `string`, `number`, `boolean`, `time`. */ type?: string; /** What a text is, where it is more than one: `picture`, `person`. */ is?: string; words?: Word[] }
export interface Edit { name: string; to: Aspects; was: Aspects }
export interface Edits { fields: Edit[]; gone: string[]; order?: { to: string[]; was: string[] } }
/** What is made of a kind already. `values`: what each thing has in a field, an empty list where it has nothing. Undefined: there are too many to look at all. */
export interface Made { count: number; values(field: string): unknown[][] | undefined }

const WORDS = ['CHANGE', 'ORDER', 'GONE'];
const TELL = { label: 'LABEL', hide: 'HIDE', needed: 'NEEDED', many: 'MANY', type: 'TYPE', is: 'IS' } as const;
const aspectTree = (a: Aspects): Tree[] => [
  ...Object.entries(TELL).flatMap(([k, w]) => { const v = a[k as keyof typeof TELL]; return v === undefined ? [] : [n(w, v)]; }),
  ...(a.words ? [n('ONE_OF', null, ...a.words.map((w) => n('VALUE', w.value, n('LABEL', w.label), ...(w.hue === undefined ? [] : [n('COLOUR', w.hue)]))))] : []),
];
const aspectsIn = (t?: Tree): Aspects => {
  const out: Record<string, unknown> = {};
  for (const [k, w] of Object.entries(TELL)) { const v = t && part(t, w); if (v) out[k] = v[1]; }
  const list = t && part(t, 'ONE_OF');
  if (list) out.words = list[3].map((v): Word => ({ value: String(v[1]), label: textOf(v, 'LABEL') ?? String(v[1]), ...(part(v, 'COLOUR') ? { hue: Number(part(v, 'COLOUR')![1]) } : {}) }));
  return out;
};
const names = (t?: Tree): string[] => t?.[3].map((v) => String(v[1])) ?? [];
export const editTrees = (e: Edits): Tree[] => [
  ...e.fields.map((f) => n('CHANGE', null, n('NAME', f.name), n('TO', null, ...aspectTree(f.to)), n('WAS', null, ...aspectTree(f.was)))),
  ...(e.order ? [n('ORDER', null, n('TO', null, ...e.order.to.map((v) => n('VALUE', v))), n('WAS', null, ...e.order.was.map((v) => n('VALUE', v))))] : []),
  ...e.gone.map((g) => n('GONE', g)),
];
/** The changes in a `SHAPE`, and the rest of it: what `shapeChange` reads. `only`: there is nothing in the rest. */
export function editsIn(t: Tree): { edits?: Edits; rest: Tree; only: boolean } {
  const mine = t[3].filter((c) => WORDS.includes(c[0]));
  const rest: Tree = [t[0], t[1], t[2], t[3].filter((c) => !WORDS.includes(c[0]))];
  if (!mine.length) return { rest, only: false };
  const order = mine.find((c) => c[0] === 'ORDER');
  return { rest, only: rest[3].every((c) => c[0] === 'NAME'), edits: {
    fields: mine.filter((c) => c[0] === 'CHANGE').map((c) => ({ name: textOf(c, 'NAME') ?? '', to: aspectsIn(part(c, 'TO')), was: aspectsIn(part(c, 'WAS')) })),
    gone: mine.filter((c) => c[0] === 'GONE').map((c) => String(c[1])),
    ...(order ? { order: { to: names(part(order, 'TO')), was: names(part(order, 'WAS')) } } : {}),
  } };
}

const isLink = (p: PropertyShape): boolean => Boolean(p.relation_kind) || (!p.datatype && p.node_kind === 'IRI');
const kindOfValue = (p: PropertyShape): string => { const t = p.datatype?.replace(/^.*#/, '') ?? 'string'; return isLink(p) ? 'ref' : ['decimal', 'integer', 'int', 'long', 'float', 'double'].includes(t) ? 'number' : ['dateTime', 'date'].includes(t) ? 'time' : t; };
const isMany = (p: PropertyShape): boolean => Boolean(p.collection) || Boolean(p.relation_kind?.endsWith('Many'));
/** What is said of a property now. */
export const aspectsOf = (p: PropertyShape): Required<Omit<Aspects, 'words'>> & { words: Word[] } => ({
  label: p.label ?? words(p.name ?? ''), hide: Boolean(p.hide), needed: Boolean(p.min_count), many: isMany(p), type: kindOfValue(p), is: p.is ?? '',
  words: (p.in ?? []).map((o) => ({ value: o.value, label: o.label ?? o.value, ...(o.hue === undefined ? {} : { hue: o.hue }) })),
});
const SAY: Record<keyof Aspects, (v: never) => string> = {
  label: (v: string) => `it is called “${v}” now`, hide: (v: boolean) => (v ? 'it is hidden now' : 'it is shown now'), needed: (v: boolean) => (v ? 'it is needed now' : 'it is not needed now'),
  many: (v: boolean) => (v ? 'it holds many now' : 'it holds one now'), type: () => 'it holds another kind of value now', is: () => 'it is shown in another way now', words: (v: Word[]) => `its words are ${v.map((w) => w.label).join(', ') || 'gone'} now`,
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
export const orderOf = (s: Pick<Shape, 'properties' | 'order'>): string[] => ordered(s).filter((p) => p.name && p.has_value === undefined).map((p) => p.name!);
/** The properties in the order somebody gave them; those that came later stand after. */
export function ordered(s: Pick<Shape, 'properties' | 'order'>): PropertyShape[] {
  if (!s.order?.length) return s.properties;
  const at = (p: PropertyShape) => { const i = s.order!.indexOf(p.name ?? ''); return i < 0 ? s.order!.length : i; };
  return s.properties.map((p, i) => [p, at(p), i] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([p]) => p);
}

/** Why the changes can not be, or nothing. What is as it was asked for already is no fault: of two who say the same both are right. */
export function whyNot(e: Edits, shape: Shape, made: Made): string {
  const thing = shape.label ?? words(shape.name).toLowerCase();
  const held = (name: string): number | undefined => made.count === 0 ? 0 : made.values(name)?.filter((v) => v.length).length;
  const many = 'There are too many to look whether one of them has a value there';
  for (const g of e.gone) {
    const p = shape.properties.find((x) => x.name === g);
    if (!p) continue;
    if (p.identity || shape.properties.filter((x) => x.name && x.has_value === undefined).length === 1) return `“${aspectsOf(p).label}” is what a ${thing} is called by, and stays`;
    const h = held(g);
    if (h === undefined) return `${many}. Hide it instead`;
    if (h) return `${h} of “${thing}” ${h === 1 ? 'has' : 'have'} a value in “${aspectsOf(p).label}”. Hide it instead`;
  }
  for (const f of e.fields) {
    const p = shape.properties.find((x) => x.name === f.name);
    if (!p) return `Somebody took “${f.was.label ?? f.name}” away meanwhile`;
    const now = aspectsOf(p);
    const called = now.label;
    for (const k of Object.keys(f.to) as (keyof Aspects)[]) {
      if (same(now[k], f.to[k])) continue;
      if (k in f.was && !same(now[k], f.was[k])) return `Somebody changed “${called}” meanwhile: ${SAY[k](now[k] as never)}`;
      if (k === 'label' && (!f.to.label?.trim() || f.to.label.length > 60)) return 'A property needs a name, of 60 letters at most';
      if (k === 'label' && shape.properties.some((x) => x !== p && x.has_value === undefined && x.name && !x.hide && aspectsOf(x).label.toLowerCase() === f.to.label!.trim().toLowerCase())) return `There is a “${f.to.label}” already`;
      if (k === 'hide' && f.to.hide && (now.needed && f.to.needed !== false)) return `“${called}” is needed for every ${thing}: who makes one could not write it. First say that it is not needed`;
      if (k === 'hide' && f.to.hide && p.identity) return `“${called}” is what a ${thing} is called by, and stays`;
      if (k === 'needed' && f.to.needed) {
        const has = made.count === 0 ? 0 : made.values(f.name);
        if (has === undefined) return `${many}`;
        const lack = has === 0 ? 0 : has.filter((v) => !v.length).length;
        if (lack) return `${lack} of “${thing}” ${lack === 1 ? 'has' : 'have'} no “${called}”, and would not be found any more. Give ${lack === 1 ? 'it' : 'them'} one first`;
      }
      if (k === 'type' && held(f.name) !== 0) return `The kind of value of “${called}” stays: ${held(f.name) === undefined ? 'things have one there' : `${held(f.name)} of “${thing}” have one there`}. Hide it, and add another`;
      if (k === 'type' && (now.type === 'ref' || !['string', 'number', 'boolean', 'time'].includes(f.to.type!))) return `“${called}” can not become that`;
      if (k === 'many' && !f.to.many) {
        const has = made.count === 0 ? [] : made.values(f.name);
        if (has === undefined) return many;
        const more = has.filter((v) => v.length > 1).length;
        if (more) return `${more} of “${thing}” ${more === 1 ? 'has' : 'have'} more than one there: only one would be seen`;
      }
      if (k === 'many' && f.to.many && now.type !== 'ref' && held(f.name) !== 0) return `“${called}” holds one text in things that are there, and stays so`;
      if (k === 'words') {
        const w = f.to.words!;
        if (w.length > 20) return 'A choice can have 20 words';
        if (w.some((x) => !x.label.trim() || !x.value.trim()) || new Set(w.map((x) => x.label.trim().toLowerCase())).size < w.length || new Set(w.map((x) => x.value)).size < w.length) return `Every word of “${called}” is there once, and none is empty`;
        if (w.length && (f.to.type ?? now.type) !== 'string') return `Only a text can be a choice`;
      }
    }
  }
  if (e.order && shape.order && !same(shape.order, e.order.was) && !same(shape.order, e.order.to) && e.order.was.length && !same(orderOf(shape), e.order.was)) return 'Somebody put them into another order meanwhile';
  return '';
}

const act = (action: string, path: string) => [{ action, source: 'this', predicate: path, target: 'value' }];
/** What the shape itself says anew of a property. What stands in the note is not in it. */
export function reshaped<P extends PropertyShape>(p: P, to: Aspects): P {
  const out: P = { ...p };
  if (to.needed !== undefined) { if (to.needed) out.min_count = 1; else delete out.min_count; }
  if (to.type !== undefined) { out.datatype = (p.datatype?.replace(/#.*$/, '') ?? '') + '#' + ({ number: 'decimal', boolean: 'boolean', time: 'dateTime' }[to.type] ?? 'string'); if (to.type !== 'string') delete out.in; }
  if (to.words) { if (to.words.length) out.in = to.words.map(({ value, label }) => ({ value, ...(label !== value ? { label } : {}) })); else delete out.in; }
  if (to.many !== undefined) {
    if (isLink(p)) out.relation_kind = `${p.relation_kind?.startsWith('belongsTo') ? 'belongsTo' : 'has'}${to.many ? 'Many' : 'One'}`;
    else if (to.many) Object.assign(out, { collection: true, adder: act('addLink', p.path), remover: act('removeLink', p.path) }), delete out.setter;
    else { Object.assign(out, { setter: act('setSingleTarget', p.path) }); for (const k of ['collection', 'adder', 'remover']) delete (out as Record<string, unknown>)[k]; }
    if (to.many) delete out.max_count; else out.max_count = 1;
  }
  return out;
}
/** What stands beside the shape for a property. */
export interface Beside { label?: string; hide?: boolean; is?: string; hues?: Record<string, number> }
export const besideOf = (had: Beside, to: Aspects): Beside => ({
  ...had, ...(to.label !== undefined ? { label: to.label.trim() } : {}), ...(to.hide !== undefined ? { hide: to.hide } : {}), ...(to.is !== undefined ? { is: to.is } : {}),
  ...(to.words ? { hues: Object.fromEntries(to.words.flatMap((w) => (w.hue === undefined ? [] : [[w.value, w.hue]]))) } : {}),
});
export const withBeside = (p: PropertyShape, b?: Beside): PropertyShape => (!b ? p : { ...p, ...(b.label ? { label: b.label } : {}), ...(b.hide ? { hide: true } : {}), ...(b.is ? { is: b.is } : {}), ...(p.in && b.hues ? { in: p.in.map((o) => (b.hues![o.value] === undefined ? o : { ...o, hue: b.hues![o.value] })) } : {}) });
/** Whether something of it stands in the shape itself. */
export const ofShape = (a: Aspects): boolean => ['needed', 'many', 'type', 'words'].some((k) => k in a);
export const ofNote = (a: Aspects): boolean => ['label', 'hide', 'is', 'words'].some((k) => k in a);
/** The kind with the changes in it, as a place on the page keeps it. */
export function edited(e: Edits, shape: Shape): Shape {
  return { ...shape, ...(e.order ? { order: e.order.to } : {}), properties: shape.properties.filter((p) => !e.gone.includes(p.name ?? '')).map((p) => {
    const f = e.fields.find((x) => x.name === p.name);
    if (!f) return p;
    const { label, hide, is, ...bare } = reshaped(p, f.to);
    const hues = f.to.words ? {} : Object.fromEntries((p.in ?? []).flatMap((o) => (o.hue === undefined ? [] : [[o.value, o.hue]])));
    return withBeside(bare as PropertyShape, besideOf({ label, hide, is, hues }, f.to));
  }) };
}
