/**
 * Proposals of the agent, put to use by the person: each is read and checked here first, then one question says all that would
 * change, and only then it is sent, as the person's own actions. One undo takes back all of an answer that can be taken back.
 */
import { asAct, guarded, offered, outcome } from '../can';
import { describe, type Description } from '../describe';
import { type Kept, keptIn, shapeChange, VIEWS } from '../dna';
import { change } from '../dna-page';
import { answerTo, open, portOf, send, sureAll, treeAct, valuesAct } from '../engine';
import { titleOf } from '../names';
import { checkText, treeOf } from '../preview';
import type { PropertyShape, Shape } from '../shapes';
import { node as n, part, textOf, type Tree } from '../tree';
import type { Checked } from '../views';
import { type Fields, lint } from './lint';
import type { Proposal } from './words';

export interface Act { address: string; name: string; values: Record<string, unknown>; raw: Tree }
export interface Plan { shapes: Tree[]; views: { text: string; it: Checked }[]; acts: Act[]; errors: string[]; /** Each in a few words. */ says: string[] }

export const kindsAt = (source: string): Description[] => (describe((a, ask) => open(source, a, ask), '')?.inside ?? []).flatMap((i) => describe((a, ask) => open(source, a, ask), i.name)?.each ?? []);
/** A kind as its description says it is: enough to see whether something fits to it. */
const shapeFrom = (d: Description): Shape => ({
  name: d.name, cls: d.name, label: d.label, hint: d.whatFor, colour: d.colour, parents: [], abstract: false,
  properties: d.fields.map((f): PropertyShape => ({ path: f.name, name: f.name, ...(f.type === 'ref' ? { relation_kind: f.many ? 'hasMany' : 'hasOne', target_class_name: f.of } : { datatype: { number: '#decimal', boolean: '#boolean', time: '#dateTime' }[f.type] ?? '#string' }) })),
});
export const kindShapes = (source: string): Map<string, Shape> => new Map(kindsAt(source).map((d) => [d.name, shapeFrom(d)]));
/** A kind that is there just so. */
const SAME = /is like that already/;
const why = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const valueOf = (e: Tree): unknown => (e[0] === 'LIST' ? e[3].map((v) => v[1]) : e[1]);

/** Read and check all of an answer. Nothing is sent. */
export function plan(source: string, list: Proposal[]): Plan {
  const out: Plan = { shapes: [], views: [], acts: [], errors: [], says: [] };
  const icon = (kind: string) => { const each = part(open(source, kind, n('DESCRIBE')) ?? n(''), 'EACH'); return each && textOf(each, 'ICON'); };
  const known = new Map<string, Shape>(kindsAt(source).map((d) => [d.name, { ...shapeFrom(d), icon: icon(d.name) }]));
  /** Kinds that were asked for and can not be read yet: that they are not here is no mistake of its own. */
  let unread = false;
  const fields: Fields = new Map([...known].map(([k, s]) => [k, new Set(s.properties.map((p) => p.name!))]));
  for (const p of list.filter((x) => x.kind === 'shape')) {
    try {
      const t = treeOf(p.text);
      const c = t[0] === 'SHAPE' ? shapeChange(t, known) : 'A shape begins with SHAPE';
      if (typeof c === 'string') { if (!SAME.test(c)) (unread = true), out.errors.push(`shape: ${c}`); continue; }
      const now = new Set([...(fields.get(c.name) ?? []), ...c.add.map((f) => f.name)]);
      fields.set(c.name, now);
      known.set(c.name, { ...(c.had ?? { name: c.name, cls: c.name, parents: [], abstract: false }), properties: [...now].map((name) => ({ path: name, name })) });
      out.shapes.push(t);
      out.says.push(c.had ? (c.add.length ? `${c.add.map((f) => f.name).join(', ')} for ${c.had.label ?? c.name}` : `another look for ${c.had.label ?? c.name}`) : `A new kind: ${c.label || c.name}, with ${c.add.map((f) => f.name).join(', ')}`);
    } catch (e) {
      unread = true;
      out.errors.push(`shape: ${why(e)}. It is one tree: SHAPE on the first line, and all the rest indented by two spaces below it`);
    }
  }
  for (const p of list.filter((x) => x.kind === 'view')) {
    const it = checkText(p.text);
    const errors = it.errors.length ? it.errors : lint(it.tree!, fields).filter((e) => !(unread && e.startsWith('There is no kind')));
    if (errors.length) out.errors.push(...errors.map((e) => `view${it.name ? ` “${it.name}”` : ''}: ${e}`));
    else out.views.push({ text: p.text, it }), out.says.push(`A view: ${it.name || 'without a name'}`);
  }
  for (const p of list.filter((x) => x.kind === 'do')) for (const one of p.text.split(/^(?=(?:CREATE|UPDATE|DELETE|EMIT)\b)/m)) {
    if (!one.trim()) continue;
    try {
      const t = treeOf(one.trimEnd());
      const raw = asAct(t[0] === 'EMIT' ? t : ['EMIT', null, false, [t]]);
      const op = raw[3][0];
      if (op?.[0] !== 'OP' || op[1] !== 'act') throw new Error('it is CREATE <kind>, UPDATE <id> or DELETE <id>');
      const [address, name] = [String(op[3][0]?.[1] ?? ''), String(op[3][1]?.[1] ?? '')];
      const values = Object.fromEntries((op[3][2]?.[3][0]?.[3] ?? []).map((e) => [String(e[3][0]?.[1]), valueOf(e[3][1])]));
      const at = open(source, address);
      const offer = at && offered(at).find((o) => o.name === name);
      // What no view may ask for the agent may not either: money, rights, secrets, the rules, and what runs.
      if (offer && (guarded(offer) || offer.held)) throw new Error(`“${offer.label}” is for the person alone`);
      const new_ = !at || at[0] !== 'GROUP' ? out.shapes.some((s) => textOf(s, 'NAME') === address) : false;
      const kind = name === 'create' ? address : (at && textOf(at, 'OF')) ?? '';
      if (name === 'create' && !fields.has(address)) throw new Error(`there is no kind ${address} here`);
      if (name !== 'create' && (at?.[0] !== 'RECORD' || !kind)) throw new Error(`there is nothing with the id ${address}. Read the ids with your tools`);
      for (const f of Object.keys(values)) if (fields.has(kind) && !fields.get(kind)!.has(f)) throw new Error(`${kind} has no field “${f}”`);
      if (!new_ && !offer) throw new Error(`“${name}” is not offered for ${address}`);
      out.acts.push({ address, name, values, raw });
      const title = Object.values(values).find((v) => typeof v === 'string') ?? '';
      out.says.push(name === 'create' ? `New: ${String(title) || kind}` : `${name === 'delete' ? 'Delete' : 'Change'}: ${titleOf(at!)}`);
    } catch (e) {
      out.errors.push(`do: ${one.trim().slice(0, 60)}: ${why(e)}`);
    }
  }
  if (out.acts.length > 25) out.errors.push(`do: ${out.acts.length} things at once are too many to look at. 25 is the most`);
  return out;
}

export interface Done { text: string; failed: boolean; undo?: () => Promise<string> }
const until = async (f: () => boolean, ms = 8000): Promise<boolean> => { for (const t = Date.now(); Date.now() - t < ms; await new Promise((r) => setTimeout(r, 80))) if (f()) return true; return false; };
/**
 * After a new kind the space reads again what can be done in it, and refuses until it knows: then nothing was sent, and it is
 * tried again. Only then: of anything else nobody could say that it would not be done twice.
 */
const UNSENT = 'nothing was sent';
async function patient(f: () => Promise<string>): Promise<string> {
  let no = await f();
  for (const t = Date.now(); no.includes(UNSENT) && Date.now() - t < 10_000; no = await f()) await new Promise((r) => setTimeout(r, 200));
  return no;
}
/** The view that a new one takes the place of: the same name, or for the same kind at the same size. */
export function before(source: string, it: Checked): Kept | undefined {
  const list = keptIn(open(source, VIEWS)).filter((k) => !k.now.gone);
  return list.find((k) => k.now.name === it.name) ?? list.find((k) => { const c = k.now.body === undefined ? undefined : checkText(k.now.body); return c && c.size === it.size && c.fits.some((f) => it.fits.includes(f)); });
}
const installing = (source: string, v: Plan['views'][number], model: string): Record<string, unknown> => {
  const had = before(source, v.it);
  return { name: v.it.name || 'A view', whatFor: v.it.whatFor, body: v.text, madeWith: model, ...(had ? { key: had.now.key, after: had.now.version } : {}) };
};
/** The values a record has now for some fields: what an undo writes back. */
function had(t: Tree, names: string[]): Record<string, unknown> {
  return Object.fromEntries(names.map((name) => {
    const f = t[3].find((c) => c[0] === name || (c[0] === 'GROUP' && textOf(c, 'NAME') === name));
    return [name, !f ? null : f[0] === 'GROUP' ? f[3].filter((r) => r[0] === 'REF').map((r) => r[1]) : (f[1] ?? f[3].map((v) => v[1]))];
  }));
}

/** Put a checked answer to use. The person is asked first, in the browser's own sentences. */
export async function use(source: string, it: Plan, model: string): Promise<Done> {
  const by = `The agent of your node proposes this (${model}). What it really does stands above.`;
  const undo: (() => Promise<string>)[] = [];
  const stays: string[] = [];
  const made: string[] = [];
  const back = async (): Promise<string> => {
    const no: string[] = [];
    for (const f of undo.splice(0).reverse()) { const w = await f(); if (w) no.push(w); }
    return [no.length ? `Not all of it could be taken back: ${no.join('. ')}` : 'Taken back', ...stays].join('. ');
  };
  const end = (failed: string): Done => ({ failed: Boolean(failed), text: failed || 'Done', ...(undo.length ? { undo: back } : {}) });
  const first = [...it.shapes.map((t) => treeAct('', 'shape', t)), ...it.views.map((v) => valuesAct(VIEWS, 'install', installing(source, v, model)))];
  if (!(await sureAll(source, first, by))) return { failed: true, text: 'Nothing was changed' };
  for (const t of it.shapes) {
    const no = await patient(() => change(source, '', 'shape', t, true));
    // Somebody made it the same meanwhile: that is what was wanted.
    if (no && !SAME.test(no)) return end(no);
    const name = textOf(t, 'NAME')!;
    const wanted = t[3].filter((c) => c[0] === 'PROPERTY' || c[0] === 'RELATION').map((c) => textOf(c, 'NAME')!);
    if (!(await until(() => { const d = kindsAt(source).find((k) => k.name === name); return Boolean(d && wanted.every((w) => d.fields.some((f) => f.name === w))); }))) return end(`The kind ${name} was sent and is not here yet. Try the rest once more in a moment`);
    stays.push(`The kind “${textOf(t, 'LABEL') ?? name}” stays: a kind can not be taken away here`);
  }
  for (const v of it.views) {
    const was = before(source, v.it)?.now;
    const no = await patient(() => change(source, VIEWS, 'install', installing(source, v, model), true));
    if (no) return end(no);
    undo.push(async () => {
      const k = before(source, v.it)?.now;
      if (!k) return '';
      if (k.body !== v.text) return `“${k.name}” was changed since, and stays as it is`;
      return patient(() => change(source, VIEWS, was?.body ? 'install' : 'remove', was?.body ? { key: k.key, after: k.version, name: was.name, whatFor: was.whatFor, body: was.body, ...(was.madeWith ? { madeWith: was.madeWith } : {}) } : { key: k.key, name: k.name, after: k.version }, true));
    });
  }
  if (it.acts.length) {
    // Now the new kinds are here, and what is asked about is what is offered.
    if (!(await sureAll(source, it.acts.map((a) => a.raw), by))) return { ...end(''), failed: true, text: `${first.length ? 'The kind and the view are in. ' : ''}The things were not made` };
    for (const a of it.acts) {
      const t = a.name === 'create' ? null : open(source, a.address);
      const offer = offered(open(source, a.address) ?? n('')).find((o) => o.name === a.name);
      if (!offer || guarded(offer) || offer.held) return end(`“${a.name}” is not offered for ${a.address}`);
      const was = t && a.name === 'edit' ? had(t, Object.keys(a.values)) : undefined;
      let answer = n('');
      const no = await patient(async () => {
        answer = send(source, a.address, a.name, a.values);
        const how = answer[0] === 'RECEIPT' ? await answerTo(source, answer) : outcome(n('LAST', null, answer));
        return how?.state === 'done' ? '' : (how?.text ?? 'No answer came');
      });
      if (no) return end(`${no}. What was done before that stays, and can be taken back`);
      const id = String(answer[1] ?? '');
      if (a.name === 'create') made.push(id);
      const say = (act: string, values: Record<string, unknown>, at: string) => patient(async () => { const w = await answerTo(source, send(source, at, act, values)); return w?.state === 'done' ? '' : (w?.text ?? 'no answer'); });
      if (a.name === 'create') undo.push(() => say('delete', {}, id));
      else if (was) undo.push(() => say('edit', was, a.address));
      else stays.push(`What was deleted stays deleted`);
    }
    // It says so at each of them. Without it they are the person's own all the same, so this does not stop anything.
    if (made.length) await Promise.resolve(portOf(source)?.mark?.(made, model)).catch((e: unknown) => console.warn('a mark', e));
  }
  return end('');
}
