/**
 * What was said in a space since a time, out of the statements themselves: each has who made it and when. Nothing is kept for this and
 * nothing written. Which of it is new to the one who looks, the page says (`../since.ts`): here it is only sorted by what it is about.
 *
 * What was taken away leaves no statement behind. So a thing that was deleted is not among these, and neither is what a field said before.
 */
import { isReference, type Shape } from '../kinds/shapes';
import { node as n, type Tree } from '../engine/tree';
import type { LinkSeen } from './reader';
import { COLLECTION, LINE, type TalkForm } from './we';

export interface Stated {
  me: string;
  shapes: Shape[];
  form?: TalkForm;
  /** The kinds that are said in a talk. */
  messages: Shape[];
  /** The record each run of a flow is about, by the run. */
  runs: ReadonlyMap<string, string>;
  /** The thing each spot is of, by the spot. */
  spots: ReadonlyMap<string, string>;
}
type Said = LinkSeen & { author: string; at: string };
const said = (links: Iterable<LinkSeen>): Said[] => [...links].filter((l): l is Said => Boolean(l.author && l.at));
/** The word of a statement whose end is a text. */
const word = (t: string | undefined): string => { if (!t?.startsWith('literal:')) return t ?? ''; try { return decodeURIComponent(t.replace(/^literal:(\/\/)?string:/, '')); } catch { return t; } };
const by = (l: { author: string; at: string }): Tree[] => [n('BY', l.author), n('AT', l.at)];
const flagged = (s: Shape, l: LinkSeen): boolean => s.properties.some((p) => p.has_value !== undefined && p.path === l.predicate && l.target.endsWith(p.has_value));

export function sinceTree(links: Iterable<LinkSeen>, how: Stated): Tree[] {
  const all = said(links);
  const marks = new Map<string, string>();
  for (const l of all) if (l.at > (marks.get(l.author) ?? '')) marks.set(l.author, l.at);
  const fields = new Map<string, { name: string; ref: boolean }>();
  for (const s of how.shapes) for (const p of s.properties) if (p.name && p.has_value === undefined && !fields.has(p.path)) fields.set(p.path, { name: p.name, ref: isReference(p) });
  /** Of what others said: one entry for each thing and each field of it, the latest. */
  const out = new Map<string, [string, Tree]>();
  const put = (key: string, l: Said, tree: () => Tree): void => { if (l.at > (out.get(key)?.[0] ?? '')) out.set(key, [l.at, tree()]); };
  const about = new Map<string, Said[]>();
  for (const l of all) (about.get(l.source) ?? about.set(l.source, []).get(l.source)!).push(l);
  const value = (id: string, path: string): string | undefined => about.get(id)?.find((x) => x.predicate === path)?.target;
  // A kind that says it is a call, also where nothing here can be a line of it.
  const callShape = how.shapes.find((s) => s.cls === how.form?.call || s.parents.some((i) => i.endsWith('#CallShape')));
  const source = how.form?.source;
  const calls = new Map<string, Said>();
  for (const l of all) {
    if (l.author === how.me) continue;
    const f = fields.get(l.predicate);
    if (f) put(`c ${l.source} ${f.name} ${f.ref ? l.target : ''}`, l, () => n('CHANGE', l.source, n('NAME', f.name), ...(f.ref ? [n('TO', l.target)] : []), ...by(l)));
    const run = how.runs.get(l.source) ?? how.runs.get(l.target);
    if (run) put(`s ${run}`, l, () => n('STEP', run, ...by(l)));
    const thing = how.spots.get(l.source);
    if (thing) put(`m ${thing}`, l, () => n('MOVE', thing, ...by(l)));
    if (callShape && flagged(callShape, l) && (callShape.cls !== COLLECTION || word(value(l.source, 'we://kind')) === 'call')) calls.set(l.source, l);
    // In We's shapes a text is a message when it says that it was typed: what was spoken in a call is none.
    else if (how.form?.we && l.predicate === source && word(l.target) === 'typed' && how.shapes.some((s) => s.cls === LINE && (about.get(l.source) ?? []).some((x) => flagged(s, x)))) put(`t ${l.source}`, l, () => n('SAID', l.source, ...by(l)));
    else if (how.messages.some((s) => s.cls !== LINE && s.cls !== COLLECTION && flagged(s, l))) {
      // One that was heard in a call and written down is not a message.
      if (!source || !['spoken', 'corrected'].includes(word(value(l.source, source)))) put(`t ${l.source}`, l, () => n('SAID', l.source, ...by(l)));
    }
  }
  if (calls.size) {
    // A call goes on as long as something is said about it, or in it: its lines name it, or it names them.
    const ends = new Map([...calls].map(([id, l]) => [id, l.at]));
    for (const l of all) for (const id of [l.source, l.target]) if (ends.has(id) && l.at > ends.get(id)!) ends.set(id, l.at);
    for (const l of all) for (const line of callShape!.cls === COLLECTION ? [] : (ends.has(l.target) ? about.get(l.source) ?? [] : [])) if (line.at > ends.get(l.target)!) ends.set(l.target, line.at);
    // A kind of call that says itself when it began and ended is taken at its word.
    const told = (id: string, what: 'started' | 'ended'): string | undefined => {
      const p = callShape!.properties.find((x) => (x.anchor ?? x.path).endsWith(`Call.${what}`));
      const t = word(p && value(id, p.path));
      return Number.isNaN(Date.parse(t)) ? undefined : new Date(t).toISOString();
    };
    for (const [id, l] of calls) out.set(`k ${id}`, [l.at, n('CALL', id, ...by(l), n('START', told(id, 'started') ?? l.at), n('END', told(id, 'ended') ?? ends.get(id)!))]);
  }
  return [...[...marks].map(([who, at]) => n('MARK', who, n('AT', at))), ...[...out.values()].map(([, t]) => t)];
}
