/**
 * Changing what a place is made of, by hand: on the page that says what it is. The views it brings, each with who made it
 * and when, the earlier versions of each, and a form for a new kind of thing or for more fields. Every change is asked
 * about in the browser's own sentence before it is sent.
 */
import { answerTo, open, send, sendTree, sure, treeAct, valuesAct } from '../engine/engine';
import { keptByWe } from '../kinds/builtin';
import { draftsIn, keptIn, VIEWS, WE_KEEPS, type Version } from './dna';
import { type Draft, flowForm, kindForm } from './dna-form';
import { dressForm } from '../appearance/dressing';
import { factsOf, groupsOf, type KindSet, offerOf } from './dna-map';
import { describe, type Page, type Piece, type Sentence } from '../kinds/describe';
import { offered } from '../engine/can';
import type { Living } from './modules';
import { plainly, words } from '../kinds/names';
import { el } from '../panels/panel';
import type { Preview } from '../workspace/preview';
import type { Tree } from '../engine/tree';
import type { Views } from '../kinds/views';
import { checkText } from '../workspace/preview';

let told: (source: string, word: string, of?: string) => Page | undefined = () => undefined;
let run: (source: string, what: string) => void = () => {};
/** SEAM(map-m5): the map asks for the sentences this page already makes, and sends a deed the way a word does. */
export function bindTold(fn: typeof told): void {
  told = fn;
}
export function bindDeed(fn: (source: string, what: string) => void): void {
  run = fn;
}
export const toldOf = (source: string, word: string, of?: string): Page | undefined => told(source, word, of);
export const deedOf = (source: string, what: string): void => run(source, what);

/** At which word the page is (a kind, a view, or all of it), and the thing one came from. Who turns the page says it (`flip.ts`); a press on it asks there. */
export const aim: { now: { word: string; of?: string }; heard: Set<() => void>; show(to: { word: string; of?: string }): void; go(word: string, of?: string): void } = {
  now: { word: '' }, heard: new Set(), show(to) { this.now = to; for (const f of this.heard) f(); }, go: () => {},
};

/** The one line at the bottom of the window (`ask.ts`). While the first view of the page is up it stands in it, at `seat`. Set by the page. */
export const line: { sit(seat: HTMLElement | undefined): void; /** Begins to write to the agent. */ ask(text: string): void } = { sit: () => {}, ask: () => {} };
/** A view that shows things of a kind here. `tree`: what it is made of, where it is a text somebody brought. `key`: its page, with its versions. */
export interface Shows { name: string; from: 'browser' | 'space' | 'mine'; how: 'map' | 'list' | 'view'; fits: string[]; tree?: Tree; bad?: string; key?: string; open(): void }
/** What is in each flow of a place now, as the map has it, the newest first; and the way to one of them. Set by the page. */
export const living: { of(source: string): Living; lead(source: string, id: string): void } = { of: () => new Map(), lead: () => {} };
/** The views of a place. Set by the page. */
export const showing: { of(source: string): Shows[] } = { of: () => [] };

/** The sets of kinds that are known: the bundles one can bring in, and what a place can begin with. Set by the page. */
export const sets: KindSet[] = [];
/** A kind out of a sentence, where the node of a place has a model. Set by the page; without one nothing of it is shown. */
export const helper: { ready(source: string): Promise<boolean>; propose(source: string, text: string, stop: AbortSignal): Promise<Draft | string> } = { ready: async () => false, propose: async () => 'Nothing here can do that' };
/** The form for a new kind, begun with a proposal. Only the person adds it. */
export const drafted = (source: string, draft: Draft): void => kindForm(source, '', said, change, false, draft);
let said: (text: string) => void = () => {};
const facts = (source: string) => factsOf((a, ask) => open(source, a, ask));
/** Bring in what of a bundle is not here yet, after a yes: why not, or nothing. */
export async function bringIn(source: string, key: string, asked = false): Promise<string> {
  const [set, here] = [sets.find((s) => s.key === key && s.bundle), facts(source)];
  if (!set || !here) return 'This place is still being read. Once more in a moment';
  const { tree } = offerOf(here, set.bundle!);
  return tree ? change(source, '', 'bring', tree, asked) : `All of “${set.name}” is here already`;
}

const say = (...pieces: Piece[]): Sentence => ({ style: 'say', pieces });
const t = (text: string): Piece => ({ text });
const deed = (text: string, what: string): Piece => ({ text, to: `!${what}` });
/** Whether the views and the kinds of a place can be changed by who is here. */
export const mayViews = (source: string): boolean => { const g = open(source, VIEWS); return Boolean(g && offered(g).some((a) => a.name === 'install')); };
export const mayKinds = (source: string): boolean => { const g = open(source, ''); return Boolean(g && offered(g).some((a) => a.name === 'shape')); };

/** Send it after the person said yes: the reason why not, or nothing. */
export async function change(source: string, address: string, action: string, what: Record<string, unknown> | Tree, asked = false): Promise<string> {
  const tree = Array.isArray(what);
  const raw = tree ? treeAct(address, action, what as Tree) : valuesAct(address, action, what as Record<string, unknown>);
  if (!asked && !(await sure(source, raw))) return 'Nothing was changed';
  const how = await answerTo(source, tree ? sendTree(source, address, action, what as Tree) : send(source, address, action, what as Record<string, unknown>));
  return how?.state === 'done' ? '' : (how?.text ?? 'No answer came');
}
export const install = (source: string, text: string, more: { key?: string; after?: number; madeWith?: string; name?: string } = {}, asked = false): Promise<string> => {
  const it = checkText(text);
  if (it.errors.length) return Promise.resolve(it.errors.join('. '));
  return change(source, VIEWS, 'install', { name: more.name || it.name || 'A view', whatFor: it.whatFor, body: text, ...(more.key ? { key: more.key, after: more.after } : {}), ...(more.madeWith ? { madeWith: more.madeWith } : {}) }, asked);
};

/** What stands on the page of a place about its views, and the page of one view. */
export class DnaPages {
  constructor(private views: Views, private person: (source: string, did: string) => string, private preview: Preview, private tell: (text: string) => void) { said = tell; }

  /** Go to the place and ask for a new thing of a kind. */
  make: (source: string, kind: string) => void = () => {};
  private made = (source: string, v: Version): string => `${v.madeWith ? `made with ${v.madeWith}, ` : ''}by ${v.by ? this.person(source, v.by).replace(/^You$/, 'you') : 'somebody'}${v.at ? `, ${plainly(v.at)}` : ''}`;
  /** Words of a page that are about views: `~<key>` is the page of one. */
  page(source: string, address: string, word: string, was: Page | undefined): Page | undefined {
    if (word.startsWith('~')) return this.one(source, word.slice(1));
    if (word.startsWith('@')) { const f = word.length > 1 && word !== '@+' ? facts(source) : undefined; return { title: f ? groupsOf(f, sets).find((g) => g.key === word.slice(1))?.name ?? '' : word === '@+' ? 'Add' : 'All together', kind: 'modules', sentences: [] }; }
    if (!was) return was;
    const kind = word.split('>')[0] || address;
    if (word.includes('>') || word.startsWith('=')) return was;
    const extra: Sentence[] = [];
    if (!kind) extra.push(...this.all(source));
    else if (open(source, kind)?.[0] === 'GROUP') extra.push(...this.may(source, kind));
    if (kind) for (const b of this.views.list(source)) if (b.fits.includes(kind)) extra.push(say(t(`It is shown by the view `), b.version ? { text: `“${b.name}”`, to: `~${b.version.key}` } : t(`“${b.name}”, which only you have`), t(b.bad ? `, which does not work: ${b.bad}.` : '.')));
    return { ...was, sentences: [...was.sentences, ...extra] };
  }
  /** What one may do with a kind: make one, and change it. What can not be is said, and not offered. */
  private may(source: string, kind: string): Sentence[] {
    const make = offered(open(source, kind) ?? ['', null, false, []]).some((a) => a.kind === 'create') ? [deed('Make one', `make ${kind}`)] : [];
    if (!mayKinds(source)) return make.length ? [say(...make)] : [];
    const d = describe((a, ask) => open(source, a, ask), kind)?.each;
    const fixed = keptByWe(d?.cls ?? '');
    const row = [...make, deed('Change it', `edit ${kind}`), ...(fixed ? [] : [deed('Add a field', `field ${kind}`)]), deed(d?.flows.length ? 'Add a state or a step' : 'Say how it moves on', `flow ${kind}`)];
    return [say(...row.flatMap((p, i) => (i ? [t(' '), p] : [p]))), ...(fixed ? [{ style: 'note' as const, pieces: [t(`It gets no new field here: it ${WE_KEEPS}.`)] }] : [])];
  }
  private all(source: string): Sentence[] {
    const kept = this.views.kept(source);
    const out: Sentence[] = [];
    for (const { now, before } of kept) out.push(say(t(now.gone ? 'It had the view ' : 'It brings the view '), { text: `“${now.name}”`, to: `~${now.key}` }, t(`, ${this.made(source, now)}${now.gone ? ', taken away' : ''}${before.length ? `. There ${before.length > 1 ? `are ${before.length} earlier versions` : 'is an earlier version'}` : ''}.`)));
    for (const d of draftsIn(open(source, VIEWS))) out.push(say(t(`Somebody proposes the view “${d.name}”, ${this.made(source, d)}: `), deed('look at it', `draft ${d.id}`), t('.')));
    for (const b of this.views.list(source)) if (b.from === 'mine') out.push(say(t(`Only for you there is the view “${b.name}”: `), deed('let it go', `mine ${b.name}`), t('.')));
    if (mayKinds(source)) out.push(say(t('You may change what can be here: '), deed('add a kind of thing', 'kind'), t('.')));
    return out;
  }
  private one(source: string, key: string): Page | undefined {
    const k = this.views.kept(source).find((x) => x.now.key === key);
    if (!k) return undefined;
    const may = mayViews(source);
    const { now, before } = k;
    const b = this.views.list(source).find((x) => x.version?.key === key);
    return { title: now.name, kind: now.gone ? 'a view that was taken away' : 'a view of this place', sentences: [
      ...(now.whatFor ? [{ style: 'big' as const, pieces: [t(now.whatFor)] }] : []),
      ...(b?.fits.length ? [say(t(`It shows ${b.fits.map((f) => words(f).toLowerCase()).join(', ')}${b.size ? `, as a ${b.size} card` : ''}.`))] : []),
      say(t(`This is version ${now.version}, ${this.made(source, now)}.`)),
      ...(b?.bad ? [say(t(`It does not work, and nobody sees it: ${b.bad}.`))] : []),
      say(t('It is a text of a member, not of the browser: whatever it wants to send is asked about first.')),
      ...(may && !now.gone ? [say(deed('Take it away', `remove ${key}`), t(' here. It can be brought back.'))] : []),
      ...before.map((v) => say(t(`Version ${v.version}, ${this.made(source, v)}${v.gone ? ': it was taken away.' : ': '}`), ...(v.gone || v.body === undefined ? [] : [deed('look at it', `see ${key} ${v.id}`), ...(may ? [t(' or '), deed('bring it back', `back ${key} ${v.id}`)] : []), t('.')]))),
    ] };
  }

  /** Somebody pressed a deed on one of these pages. */
  async press(source: string, what: string): Promise<void> {
    const [verb, ...rest] = what.split(' ');
    const [key, id] = rest;
    const k = this.views.kept(source).find((x) => x.now.key === key);
    const v = k?.before.find((x) => x.id === id);
    const out = async (work: Promise<string>, good: string) => this.tell((await work) || good);
    if (verb === 'look') return dressForm(source, this.tell);
    if (verb === 'kind' || verb === 'field' || verb === 'edit') return kindForm(source, verb === 'kind' ? '' : key, this.tell, change, verb === 'field');
    if (verb === 'flow') return flowForm(source, key, this.tell, change);
    if (verb === 'make') return this.make(source, key);
    if (verb === 'bundle') return out(bringIn(source, key), `“${sets.find((x) => x.key === key)?.name}” is here now, for everybody in this place`);
    if (verb === 'mine') return this.views.drop(source, rest.join(' ')), this.tell('It is gone from this device');
    if (verb === 'remove' && k) return out(change(source, VIEWS, 'remove', { key, name: k.now.name, after: k.now.version }), `“${k.now.name}” was taken away. It can be brought back on this page`);
    if (verb === 'back' && k && v) return out(install(source, v.body!, { key, after: k.now.version, madeWith: v.madeWith, name: v.name }), `“${v.name}” is as it was in version ${v.version}`);
    if (verb === 'see' && v) return this.look(source, v.body!, []);
    if (verb === 'draft') {
      const d = draftsIn(open(source, VIEWS)).find((x) => x.id === key);
      if (d?.body === undefined) return this.tell('It is on its way: once more in a moment');
      const take = el('button', 'yes', 'Put it in for everybody');
      take.type = 'button';
      const had = this.views.kept(source).find((x) => x.now.key === d.key || x.now.name === d.name);
      take.onclick = () => void install(source, d.body!, { key: had?.now.key, after: had?.now.version, madeWith: d.madeWith, name: d.name }).then((no) => { this.tell(no || `“${d.name}” is in`); if (!no) this.preview.close(); });
      this.look(source, d.body, mayViews(source) ? [take] : []);
    }
  }
  private look(source: string, text: string, buttons: HTMLElement[]): void {
    const { errors } = this.preview.show(source, text, undefined, buttons);
    if (errors.length) this.tell(errors.join('. '));
  }
}
