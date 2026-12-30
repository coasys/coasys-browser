/**
 * Proposals of the agent, put to use by the person: each is read and checked here first, then one question says all that would
 * change, and only then it is sent, as the person's own actions. One undo takes back all of an answer that can be taken back.
 */
import { asAct, guarded, offered, outcome } from '../engine/can';
import { describe, type Description } from '../kinds/describe';
import { flowChange, type Kept, keptIn, ofBundle, shapeChange, VIEWS } from '../dna/dna';
import { factsOf, type KindSet, offerOf } from '../dna/dna-map';
import { change, sets } from '../dna/dna-page';
import { answerTo, open, portOf, send, sureAll, treeAct, valuesAct } from '../engine/engine';
import { titleOf } from '../kinds/names';
import { checkText, treeOf } from '../workspace/preview';
import type { Flow, PropertyShape, Shape } from '../kinds/shapes';
import { node as n, part, textOf, type Tree } from '../engine/tree';
import type { Checked } from '../kinds/views';
import { type Fields, lint } from './lint';
import { type Act, type Hangs, MOST, type Plan } from './pieces';
import type { Proposal } from './words';

export const kindsAt = (source: string): Description[] => (describe((a, ask) => open(source, a, ask), '')?.inside ?? []).flatMap((i) => describe((a, ask) => open(source, a, ask), i.name)?.each ?? []);
/** A kind as its description says it is: enough to see whether something fits to it. */
const shapeFrom = (d: Description): Shape => ({
  name: d.name, cls: d.name, label: d.label, hint: d.whatFor, colour: d.colour, parents: [], abstract: false,
  properties: d.fields.map((f): PropertyShape => ({ path: f.name, name: f.name, ...(f.type === 'ref' ? { relation_kind: f.many ? 'hasMany' : 'hasOne', target_class_name: f.of } : { datatype: { number: '#decimal', boolean: '#boolean', time: '#dateTime' }[f.type] ?? '#string' }) })),
});
export const kindShapes = (source: string): Map<string, Shape> => new Map(kindsAt(source).map((d) => [d.name, shapeFrom(d)]));
/** How the things of a place move on, one for each name. */
const flowsOf = (kinds: Description[]): Flow[] => {
  const out = new Map<string, Flow>();
  for (const d of kinds) for (const f of d.flows) {
    const had = out.get(f.name);
    if (had) had.of.push(d.name);
    else out.set(f.name, { name: f.name, of: [d.name], hint: f.whatFor || undefined, states: f.states.map((x) => ({ name: x.name, hint: x.whatFor || undefined })), steps: f.steps.map((x) => ({ name: x.name, from: x.from, to: x.to, needs: x.needs })) });
  }
  return [...out.values()];
};
const labelOf = (t: Tree): string => textOf(t, 'LABEL') ?? textOf(t, 'NAME') ?? '';
const looks = (t: Tree): { icon?: string; hue?: number } => { const hue = part(t, 'COLOUR')?.[1]; return { ...(textOf(t, 'ICON') ? { icon: textOf(t, 'ICON') } : {}), ...(typeof hue === 'number' ? { hue } : {}) }; };
/** The sets that are ready and not here yet. */
export function setsFor(source: string): KindSet[] {
  const facts = factsOf((a, ask) => open(source, a, ask));
  return facts ? sets.filter((s) => s.bundle && offerOf(facts, s.bundle).tree) : [];
}
/** A kind that is there just so. */
const SAME = /is like that already/;
const why = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const valueOf = (e: Tree): unknown => (e[0] === 'LIST' ? e[3].map((v) => v[1]) : e[1]);

/** Read and check all of an answer. Nothing is sent. */
export function plan(source: string, list: Proposal[]): Plan {
  const out: Plan = { sets: [], shapes: [], flows: [], views: [], acts: [], errors: [], pieces: [] };
  const icon = (kind: string) => { const each = part(open(source, kind, n('DESCRIBE')) ?? n(''), 'EACH'); return each && textOf(each, 'ICON'); };
  const here = kindsAt(source);
  const known = new Map<string, Shape>(here.map((d) => [d.name, { ...shapeFrom(d), icon: icon(d.name) }]));
  /** Kinds that were asked for and can not be read yet: that they are not here is no mistake of its own. */
  let unread = false;
  const fields: Fields = new Map([...known].map(([k, s]) => [k, new Set(s.properties.map((p) => p.name!))]));
  /** What a kind comes with, when it is not here yet. */
  const comes = new Map<string, string>();
  const facts = list.some((x) => x.kind === 'set') ? factsOf((a, ask) => open(source, a, ask)) : undefined;
  for (const p of list.filter((x) => x.kind === 'set')) for (const word of p.text.split(/[\n,]/).map((l) => l.replace(/^\s*(?:SET\b|[-*])?\s*/, '').replace(/^["'“]|["'”]$/g, '').trim()).filter(Boolean)) {
    const set = sets.find((x) => x.bundle && (x.key === word.toLowerCase() || x.name.toLowerCase() === word.toLowerCase()));
    if (!set || !facts) { out.errors.push(`set: there is no set “${word}”. The sets are ${setsFor(source).map((x) => x.key).join(', ') || 'all here already'}`); continue; }
    const { tree } = offerOf(facts, set.bundle!);
    if (!tree || out.sets.some((x) => x.set === set)) continue;
    const kinds = ofBundle(tree, 'SHAPE');
    for (const k of kinds) {
      const name = textOf(k, 'NAME') ?? '';
      const own = k[3].filter((f) => f[0] === 'PROPERTY' || f[0] === 'RELATION');
      comes.set(name, `set:${out.sets.length}`);
      fields.set(name, new Set(own.map((f) => textOf(f, 'NAME')!)));
      known.set(name, { name, cls: textOf(k, 'ADDRESS') ?? name, label: textOf(k, 'LABEL'), parents: [], abstract: false, properties: own.map((f): PropertyShape => ({ path: textOf(f, 'NAME')!, name: textOf(f, 'NAME')!, ...(f[0] === 'RELATION' ? { relation_kind: part(f, 'MANY') ? 'hasMany' : 'hasOne', target_class_name: textOf(f, 'SHAPE') } : {}) })) });
    }
    out.pieces.push({ of: 'set', at: out.sets.length, say: set.name, why: textOf(set.bundle!, 'WHAT_FOR'), icon: set.icon, hue: set.hue, kinds: kinds.map((k) => ({ label: labelOf(k), ...looks(k) })), brings: kinds.map((k) => textOf(k, 'NAME') ?? '') });
    out.sets.push({ set, tree });
  }
  for (const p of list.filter((x) => x.kind === 'shape')) {
    try {
      const t = treeOf(p.text);
      const c = t[0] === 'SHAPE' ? shapeChange(t, known) : 'A shape begins with SHAPE';
      if (typeof c === 'string') { if (!SAME.test(c)) (unread = true), out.errors.push(`shape: ${c}`); continue; }
      const now = new Set([...(fields.get(c.name) ?? []), ...c.add.map((f) => f.name)]);
      fields.set(c.name, now);
      known.set(c.name, { ...(c.had ?? { name: c.name, cls: c.name, parents: [], abstract: false }), properties: [...now].map((name) => ({ path: name, name })) });
      const names = c.add.map((f) => f.name).join(', ');
      if (!c.had) comes.set(c.name, `shape:${out.shapes.length}`);
      const led = [...new Set(c.add.filter((f) => f.of && f.of !== c.name && comes.has(f.of)).map((f) => comes.get(f.of)!))];
      out.pieces.push({ of: 'shape', at: out.shapes.length, say: c.had ? (c.add.length ? `${names} for ${c.had.label ?? c.name}` : `Another look for ${c.had.label ?? c.name}`) : `A new kind: ${c.label || c.name}, with ${names}`, why: c.had ? undefined : c.whatFor, icon: c.icon, hue: c.colour, ...(c.had ? {} : { brings: [c.name] }), needs: [...(c.had && comes.has(c.name) ? [comes.get(c.name)!] : []), ...led] });
      out.shapes.push(t);
    } catch (e) {
      unread = true;
      out.errors.push(`shape: ${why(e)}. It is one tree: SHAPE on the first line, and all the rest indented by two spaces below it`);
    }
  }
  for (const p of list.filter((x) => x.kind === 'flow')) {
    try {
      const t = treeOf(p.text);
      const c = t[0] === 'FLOW' ? flowChange(t, flowsOf(here), known) : 'How a kind moves on begins with FLOW';
      if (typeof c === 'string') { if (!SAME.test(c)) out.errors.push(`flow: ${c}`); continue; }
      const label = known.get(c.of)?.label ?? c.of;
      const states = c.states.map((x) => `“${x.name}”`).join(', ');
      const steps = c.steps.map((x) => `${x.name} (${x.from} → ${x.to})`).join(', ');
      out.pieces.push({ of: 'flow', at: out.flows.length, say: c.had ? `How ${label} moves on, more of it: ${[states && `the state${c.states.length > 1 ? 's' : ''} ${states}`, steps && `the step${c.steps.length > 1 ? 's' : ''} ${steps}`].filter(Boolean).join(', ')}` : `How ${label} moves on: ${c.states.map((x) => x.name).join(' → ')}, by ${steps}`, icon: 'arrows-clockwise', needs: comes.has(c.of) ? [comes.get(c.of)!] : [] });
      out.flows.push(t);
    } catch (e) {
      out.errors.push(`flow: ${why(e)}. It is one tree: FLOW on the first line, and all the rest indented by two spaces below it`);
    }
  }
  for (const p of list.filter((x) => x.kind === 'view')) {
    const it = checkText(p.text);
    const errors = it.errors.length ? it.errors : lint(it.tree!, fields).filter((e) => !(unread && e.startsWith('There is no kind')));
    if (errors.length) out.errors.push(...errors.map((e) => `view${it.name ? ` “${it.name}”` : ''}: ${e}`));
    else out.pieces.push({ of: 'view', at: out.views.length, say: `A view: ${it.name || 'without a name'}`, why: it.whatFor, icon: 'layout', needs: [...new Set(it.fits.filter((f) => comes.has(f)).map((f) => comes.get(f)!))] }), out.views.push({ text: p.text, it });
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
      const new_ = !at || at[0] !== 'GROUP' ? comes.has(address) : false;
      const kind = name === 'create' ? address : (at && textOf(at, 'OF')) ?? '';
      if (name === 'create' && !fields.has(address)) throw new Error(`there is no kind ${address} here`);
      if (name !== 'create' && (at?.[0] !== 'RECORD' || !kind)) throw new Error(`there is nothing with the id ${address}. Read the ids with your tools`);
      let below: Act['below'];
      if ('BELOW' in values) {
        const to = String(values.BELOW);
        delete values.BELOW;
        const number = /^#(\d+)$/.exec(to);
        const creates = out.acts.flatMap((a, i) => (a.name === 'create' ? [i] : []));
        if (name !== 'create') throw new Error('BELOW is for a thing that is made');
        if (number && creates[Number(number[1]) - 1] === undefined) throw new Error(`BELOW "${to}" is not there: only a thing made before this one in the same answer has a number`);
        if (!number && open(source, to)?.[0] !== 'RECORD') throw new Error(`there is nothing with the id ${to} to put it below`);
        below = number ? creates[Number(number[1]) - 1]! : to;
      }
      for (const f of Object.keys(values)) if (fields.has(kind) && !fields.get(kind)!.has(f)) throw new Error(`${kind} has no field “${f}”`);
      if (!new_ && !offer) throw new Error(`“${name}” is not offered for ${address}`);
      const title = Object.values(values).find((v) => typeof v === 'string') ?? '';
      const label = known.get(kind)?.label ?? kind;
      const up = typeof below === 'number' ? out.pieces.find((x) => x.of === 'do' && x.at === below) : undefined;
      out.pieces.push({ of: 'do', at: out.acts.length, say: name === 'create' ? String(title) || label : `${name === 'delete' ? 'Delete' : 'Change'}: ${titleOf(at!)}`, why: name === 'create' ? [label, typeof below === 'string' ? `below “${titleOf(open(source, below)!)}”` : ''].filter(Boolean).join(', ') : name === 'delete' ? undefined : Object.entries(values).map(([k, v]) => `${k}: ${String(v)}`).join(', '), icon: name === 'create' ? (known.get(kind)?.icon ?? 'plus') : name === 'delete' ? 'trash' : 'pencil-simple', deep: up ? (up.deep ?? 0) + 1 : 0, needs: [...(comes.has(kind) ? [comes.get(kind)!] : []), ...(typeof below === 'number' ? [`do:${below}`] : [])] });
      out.acts.push({ address, name, values, raw: below === undefined ? raw : valuesAct(address, name, values), below, kind });
    } catch (e) {
      out.errors.push(`do: ${one.trim().slice(0, 60)}: ${why(e)}`);
    }
  }
  if (out.acts.length > MOST) out.errors.push(`do: ${out.acts.length} things at once are too many to look at. ${MOST} is the most`);
  return out;
}

export interface Done { /** The things that were made. */ made?: { id: string; name: string }[]; text: string; failed: boolean; /** What came out otherwise than it was proposed. */ notes?: string[]; undo?: () => Promise<string> }
const known = (source: string, kind: string): string => kindsAt(source).find((k) => k.name === kind)?.label ?? kind;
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
export async function use(source: string, it: Plan, model: string, hangs: Hangs): Promise<Done> {
  const by = `The agent of your node proposes this (${model}). What it really does stands above.`;
  const undo: (() => Promise<string>)[] = [];
  const stays: string[] = [];
  const notes: string[] = [];
  const made: { id: string; name: string }[] = [];
  const back = async (): Promise<string> => {
    const no: string[] = [];
    for (const f of undo.splice(0).reverse()) { const w = await f(); if (w) no.push(w); }
    return [no.length ? `Not all of it could be taken back: ${no.join('. ')}` : 'Taken back', ...stays].join('. ');
  };
  const end = (failed: string): Done => ({ failed: Boolean(failed), text: failed || 'Done', ...(made.length ? { made } : {}), ...(notes.length ? { notes } : {}), ...(undo.length ? { undo: back } : {}) });
  const first = [...it.sets.map((x) => treeAct('', 'bring', x.tree)), ...it.shapes.map((t) => treeAct('', 'shape', t)), ...it.flows.map((t) => treeAct('', 'flow', t)), ...it.views.map((v) => valuesAct(VIEWS, 'install', installing(source, v, model)))];
  // What a new kind needs is not there to be asked about yet. Of things alone one question is enough.
  const later = it.acts.map((a) => a.raw);
  if (first.length && !(await sureAll(source, first, by))) return { failed: true, text: 'Nothing was changed' };
  for (const { set, tree } of it.sets) {
    const no = await patient(() => change(source, '', 'bring', tree, true));
    if (no) return end(no);
    const names = ofBundle(tree, 'SHAPE').map((k) => textOf(k, 'NAME')!);
    if (!(await until(() => { const now = kindsAt(source).map((k) => k.name); return names.every((k) => now.includes(k)); }, 20_000))) return end(`“${set.name}” was sent and is not here yet. Try the rest once more in a moment`);
    stays.push(`“${set.name}” stays: a kind can not be taken away here`);
  }
  for (const t of it.shapes) {
    const no = await patient(() => change(source, '', 'shape', t, true));
    // Somebody made it the same meanwhile: that is what was wanted.
    if (no && !SAME.test(no)) return end(no);
    const name = textOf(t, 'NAME')!;
    const wanted = t[3].filter((c) => c[0] === 'PROPERTY' || c[0] === 'RELATION').map((c) => textOf(c, 'NAME')!);
    if (!(await until(() => { const d = kindsAt(source).find((k) => k.name === name); return Boolean(d && wanted.every((w) => d.fields.some((f) => f.name === w))); }))) return end(`The kind ${name} was sent and is not here yet. Try the rest once more in a moment`);
    stays.push(`The kind “${textOf(t, 'LABEL') ?? name}” stays: a kind can not be taken away here`);
  }
  for (const t of it.flows) {
    const no = await patient(() => change(source, '', 'flow', t, true));
    if (no && !SAME.test(no)) return end(no);
    stays.push(`How ${textOf(t, 'FOR') ?? 'it'} moves on stays: a state and a step can not be taken away here`);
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
    if (!(await sureAll(source, later, by))) return { ...end(''), failed: true, text: first.length ? 'What was asked before is in. The things were not made' : 'Nothing was changed' };
    /** The ids of what was made, by the place in the plan. */
    const ids: string[] = [];
    for (const [i, a] of it.acts.entries()) {
      const up = typeof a.below === 'number' ? ids[a.below] : a.below;
      const t = a.name === 'create' ? null : open(source, a.address);
      const was = t && a.name === 'edit' ? had(t, Object.keys(a.values)) : undefined;
      let answer = n('');
      let lost = '';
      const no = await patient(async () => {
        // Below another one it is that one's own action that makes it. It may take a moment until what was made just now can be read.
        let way: { address: string; name: string } = a;
        if (up !== undefined) {
          await until(() => hangs(up, a.kind) !== undefined, 6000);
          const by = hangs(up, a.kind);
          if (by) way = { address: up, name: by };
          else lost = `“${String(Object.values(a.values)[0] ?? a.kind)}” stands by itself: a ${known(source, a.kind)} can not hang there`;
        }
        const offer = offered(open(source, way.address) ?? n('')).find((o) => o.name === way.name);
        if (!offer || guarded(offer) || offer.held) return `“${way.name}” is not offered for ${way.address}`;
        answer = send(source, way.address, way.name, a.values);
        const how = answer[0] === 'RECEIPT' ? await answerTo(source, answer) : outcome(n('LAST', null, answer));
        return how?.state === 'done' ? '' : (how?.text ?? 'No answer came');
      });
      if (lost) notes.push(lost);
      if (no) return end(`${no}. What was done before that stays, and can be taken back`);
      const id = String(answer[1] ?? '');
      ids[i] = id;
      if (a.name === 'create') made.push({ id, name: String(Object.values(a.values).find((v) => typeof v === 'string') ?? a.kind) });
      const say = (act: string, values: Record<string, unknown>, at: string) => patient(async () => { const w = await answerTo(source, send(source, at, act, values)); return w?.state === 'done' ? '' : (w?.text ?? 'no answer'); });
      if (a.name === 'create') undo.push(() => say('delete', {}, id));
      else if (was) undo.push(() => say('edit', was, a.address));
      else stays.push(`What was deleted stays deleted`);
    }
    // It says so at each of them. Without it they are the person's own all the same, so this does not stop anything.
    if (made.length) await Promise.resolve(portOf(source)?.mark?.(made.map((m) => m.id), model)).catch((e: unknown) => console.warn('a mark', e));
  }
  return end('');
}
