/**
 * What somebody is about to change in the models of a perspective, before it is taken in. Nothing of it is in the perspective: it stands here, by
 * perspective, until it is taken in or thrown away, also while one looks elsewhere. No DOM.
 */
import type { Field } from '../kinds/describe';
import type { Aspects, Edits, Word } from './dna-edit';
import { editTrees } from './dna-edit';
import { node as n, type Tree } from '../engine/tree';

/** A property that is not there yet. `of`: the model a relation leads to; `make`: that model is new too, and is called so. */
export interface Fresh { id: number; label: string; type: string; is?: string; of?: string; make?: string; many: boolean; needed: boolean; words: Word[] }
/** `was`: how each property was when somebody began to change it. */
export interface Draft { to: Record<string, Aspects>; was: Record<string, Aspects>; add: Fresh[]; gone: string[]; order?: { to: string[]; was: string[] } }
export const none = (): Draft => ({ to: {}, was: {}, add: [], gone: [] });

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
export const valueOf = (f: Field): string => (f.type === 'ref' || f.of ? 'ref' : f.type);
/** What is said of a property, as the page has read it. */
export const nowOf = (f: Field, hidden = false): Required<Aspects> => ({ label: f.label, hide: hidden, needed: f.required, many: f.many, type: valueOf(f), is: f.is ?? '', words: f.options.map((o) => ({ value: o.value, label: o.label, ...(o.hue === undefined ? {} : { hue: o.hue }) })) });
/** One more change of a property. What is as it was again is no change. `reads`: the word one reads for it, where a set has another than the place. */
export function put(d: Draft, name: string, now: Aspects, change: Aspects, reads = now.label): Draft {
  const was = { ...d.was[name] };
  const to: Record<string, unknown> = { ...d.to[name] };
  for (const k of Object.keys(change) as (keyof Aspects)[]) {
    if (!(k in was)) Object.assign(was, { [k]: now[k] });
    if (k === 'label' ? same(reads, change[k]) : same(was[k], change[k])) delete to[k], delete (was as Record<string, unknown>)[k];
    else to[k] = change[k];
  }
  const { [name]: _, ...rest } = d.to;
  const { [name]: __, ...before } = d.was;
  return { ...d, to: Object.keys(to).length ? { ...rest, [name]: to as Aspects } : rest, was: Object.keys(to).length ? { ...before, [name]: was } : before };
}
/** The property is as it was before. */
export const back = (d: Draft, name: string): Draft => { const { [name]: _, ...to } = d.to; const { [name]: __, ...was } = d.was; return { ...d, to, was, gone: d.gone.filter((g) => g !== name) }; };
/** One place up or down among all. */
export function moved(d: Draft, now: string[], name: string, by: number): Draft {
  const was = d.order?.was ?? now;
  const list = [...(d.order?.to ?? now)];
  const from = list.indexOf(name);
  const to = Math.max(0, Math.min(list.length - 1, from + by));
  if (from < 0 || to === from) return d;
  list.splice(to, 0, ...list.splice(from, 1));
  const { order: _, ...rest } = d;
  return same(list, was) ? rest : { ...rest, order: { to: list, was } };
}
const written = (d: Draft): Fresh[] => d.add.filter((a) => a.label.trim());
/** How many things are other than before, as one counts them: a property that is changed is one, however much of it. */
export const countOf = (d: Draft): number => Object.keys(d.to).length + written(d).length + d.gone.length + (d.order ? 1 : 0);

export const camel = (s: string, big: boolean): string => s.trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w, i) => (i || big ? w[0]!.toUpperCase() : w[0]!.toLowerCase()) + w.slice(1)).join('').normalize('NFD').replace(/[^A-Za-z0-9]/g, '').slice(0, 38);
const RESERVED = ['id', 'type', 'author', 'createdAt', 'updatedAt', 'timestamp', 'baseExpression'];
/** A name no other has: one that is hidden has its name still, and its values. */
export const free = (label: string, had: string[], big = false): string => { const base = camel(label, big).replace(/^[^A-Za-z]+/, '') || (big ? 'Thing' : 'property'); let name = base; for (let i = 2; had.includes(name) || (!big && RESERVED.includes(name)); i++) name = `${base}${i}`; return name; };

/**
 * What is sent, one `SHAPE` for each model, those that are new first. `fields`: the names a model has now, also of what is hidden; `kinds`: the models
 * that are here.
 */
export function treesOf(drafts: Record<string, Draft>, fields: (kind: string) => string[], kinds: string[]): { kind: string; tree: Tree }[] {
  const all = [...kinds];
  const made = new Map<string, string>();
  const out: { kind: string; tree: Tree }[] = [];
  for (const d of Object.values(drafts)) for (const a of written(d)) if (a.type === 'ref' && a.make?.trim() && !made.has(a.make.trim())) {
    const name = free(a.make, all, true);
    all.push(name);
    made.set(a.make.trim(), name);
    out.push({ kind: name, tree: n('SHAPE', null, n('NAME', name), n('LABEL', a.make.trim()), n('ICON', 'cube'), n('PROPERTY', null, n('NAME', 'title'), n('TYPE', 'string'))) });
  }
  for (const [kind, d] of Object.entries(drafts)) {
    if (!countOf(d)) continue;
    const had = [...fields(kind)];
    const adds: Tree[] = [];
    const more: Edits['fields'] = [];
    const names = new Map<number, string>();
    for (const a of written(d)) {
      const name = free(a.label, had);
      had.push(name);
      names.set(a.id, name);
      const of = a.make?.trim() ? made.get(a.make.trim())! : a.of ?? '';
      adds.push(a.type === 'ref' ? n('RELATION', null, n('NAME', name), n('SHAPE', of), ...(a.many ? [n('MANY')] : [])) : n('PROPERTY', null, n('NAME', name), n('TYPE', a.type), ...(a.many ? [n('MANY')] : []), ...(a.words.length ? [n('ONE_OF', null, ...a.words.map((w) => n('VALUE', w.value)))] : [])));
      const to: Aspects = { label: a.label.trim(), ...(a.is ? { is: a.is } : {}), ...(a.needed ? { needed: true } : {}), ...(a.words.some((w) => w.hue !== undefined) ? { words: a.words } : {}) };
      more.push({ name, to, was: {} });
    }
    const edits: Edits = { fields: [...Object.entries(d.to).filter(([name]) => !d.gone.includes(name)).map(([name, to]) => ({ name, to, was: d.was[name] ?? {} })), ...more], gone: d.gone, ...(d.order ? { order: { to: d.order.to.filter((x) => !d.gone.includes(x)).concat([...names.values()]), was: d.order.was } } : {}) };
    out.push({ kind, tree: n('SHAPE', null, n('NAME', kind), ...adds, ...editTrees(edits)) });
  }
  return out;
}
/** What the changes mean for what is made already, in short sentences. `many`: how many of it there are. */
export function meansOf(d: Draft, thing: string, many: number): string[] {
  const out: string[] = [];
  const list = (l: string[]) => l.map((x) => `“${x}”`).join(', ');
  const fresh = written(d);
  if (fresh.length && many) out.push(`${list(fresh.map((a) => a.label.trim()))} ${fresh.length === 1 ? 'is' : 'are'} still empty in the ${many} of “${thing}” made so far`);
  const hidden = Object.entries(d.to).filter(([, a]) => a.hide).map(([name, a]) => a.label ?? d.was[name]?.label ?? name);
  if (hidden.length) out.push('What is hidden is kept, and can be shown again');
  if (Object.entries(d.to).some(([name, a]) => a.words && d.was[name]?.words?.some((w) => !a.words!.some((x) => x.value === w.value))) && many) out.push('A thing that has a word you took out keeps it');
  return out;
}
