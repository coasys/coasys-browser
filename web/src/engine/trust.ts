/**
 * What a button does, said by the browser and not by the view it is in. A view that is not trusted sends nothing by
 * itself: before an action goes to a source the person reads one sentence, made from the action, and says yes, always or
 * no. "Always" is small: only for adding something that can be taken away again, for that text of the view and that
 * space, on this device, and each time it is said what was added, with an undo. The views that come with this browser are
 * trusted; reading and local state never ask. What no view may do at all the engine refuses (`guard.rs`).
 *
 * In the sentence every text that comes from a record or a place is marked: somebody wrote it, and not the browser. The
 * address stands beside each name, because names can be the same.
 */
import { APP } from '../app/brand';
import { asAct, offered, type Offered, type Went } from './can';
import { factsIn, ofBundle, treeIn, typeName, VIEWS } from '../dna/dna';
import { clip, flowWords, plainly, shown, titleOf, words } from '../kinds/names';
import { node as n, part, textOf, type Tree } from './tree';

export interface Said {
  /** What will happen and where, in one sentence. */
  sentence: string;
  /** Without the values: for the list of what is allowed always. */
  short: string;
  /** What the action is called for "always": the kind of thing and the action. */
  name: string;
  space: string;
  /** Why it has to be asked each time, or nothing. */
  each: string;
  /** The sentence in pieces: what the browser says, and texts of others with the address they are from. */
  parts: Piece[];
  /** Everything the action carries, whole. */
  args: { label: string; value: string; address?: string }[];
}
export interface Piece { text: string; theirs?: boolean; address?: string }
export interface Question extends Said { view: string; label: string; raw: Tree; /** The view came with the browser. */ own: boolean; /** The person asked for it themselves, on a page of the browser. */ plain?: boolean; /** Whose wish it is, when it is not a view's. */ by?: string }
export type Choice = 'do' | 'always' | 'no';
export interface Allowed { hash: string; view: string; name: string; space: string; short: string; at: string; /** It is a part the view may show, and nothing it does. */ part?: true }
/**
 * What a view from a space wants before it gets a part that is not simply open (`components/libraries/we.asks.ts`). `name` is what an answer
 * counts for: the part, and with it the server where there is one, for the sentence is about that one.
 */
export interface Wish { name: string; /** What it wants, and what follows from it. */ sentence: string; /** The same in a few words, for lists. */ short: string }
type Open = (address: string) => Tree | null;

// A text of somebody else inside a sentence of the browser: between signs that no such text can have, with its address.
const [OPEN, AT, SHUT] = ['\uE000', '\uE001', '\uE002'];
const bare = (s: string): string => s.replace(/[\uE000-\uE002]/g, '').replace(/\p{Cc}/gu, ' ');
const quoted = (s: string, address = ''): string => `${OPEN}${bare(clip(plainly(s), 80))}${AT}${bare(address)}${SHUT}`;
/** The sentence as text. */
const plain = (s: string): string => s.replace(/\uE000([^\uE001]*)\uE001[^\uE002]*\uE002/g, '“$1”');
const pieces = (s: string): Piece[] => s.split(/(\uE000[^\uE002]*\uE002)/).filter(Boolean).map((x) => (x[0] === OPEN ? { text: x.slice(1, x.indexOf(AT)), theirs: true, ...(x.slice(x.indexOf(AT) + 1, -1) ? { address: x.slice(x.indexOf(AT) + 1, -1) } : {}) } : { text: x }));
/** Enough of an address to tell two apart. */
export const short = (a: string): string => (a.length > 26 ? `${a.slice(0, 14)}…${a.slice(-8)}` : a);
const entries = (act: Tree): [string, Tree][] => (act[3][2]?.[3][0]?.[3] ?? []).map((e) => [String(e[3][0]?.[1] ?? ''), e[3][1] ?? n('VALUE')]);

/** What a view is called by who made it. The page knows it by more than that (`views.ts`). */
export const viewName = (id: string): string => /^“([^]*)” (?:\d+ )?\([^]*\)$/.exec(id)?.[1] ?? id;
/** What a space is known by, whatever it is called here. */
export const spaceOf = (home: Tree | null): string => (home && textOf(home, 'ADDRESS')) ?? (home?.[1] === null || !home ? 'this place' : String(home[1]));

/** It takes away what a field has. */
const empties = (v: Tree): boolean => (v[0] === 'LIST' ? !v[3].length : (v[1] === null && !v[3].length) || v[1] === '');
/** From so many on, new things of one kind are asked about in one sentence. What each of them says stands below it all the same. */
const MANY = 4;
/** One question for several actions, in the order they are done. */
export function together(all: Said[], raws: Tree[], open: Open): Pick<Said, 'sentence' | 'parts' | 'args'> {
  const args = all.flatMap((a) => a.args);
  const kinds = new Set(raws.map((r) => { const op = asAct(r)[3][0]; return op?.[3][1]?.[1] === 'create' ? String(op[3][0]?.[1]) : ''; }));
  const [kind] = kinds;
  if (all.length < MANY || kinds.size !== 1 || !kind) return { sentence: all.map((a) => a.sentence).join(' '), parts: all.flatMap((a, i) => [...(i ? [{ text: ' ' }] : []), ...a.parts]), args };
  const home = open('');
  const space = spaceOf(home);
  const at = open(kind);
  const offer = at ? offered(at).find((a) => a.name === 'create') : undefined;
  const text = `This adds ${all.length} new things to ${quoted((home && textOf(home, 'NAME')) ?? space, space)}, each a ${quoted((offer?.label ?? words(kind)).replace(/^New /i, '').toLowerCase())}.`;
  return { sentence: plain(text), parts: pieces(text), args };
}
/** What an action writes, in a few words: for a list of buttons. */
export function briefly(action: Tree, open: Open): { text: string; empties: boolean } {
  const op = asAct(action)[3][0];
  const [address, name] = [String(op?.[3][0]?.[1] ?? ''), String(op?.[3][1]?.[1] ?? '')];
  if (op?.[1] !== 'act') return { text: `asks for “${bare(String(op?.[1] ?? 'nothing'))}”, which nothing here knows`, empties: false };
  const at = open(address);
  const offer = at ? offered(at).find((a) => a.name === name) : undefined;
  const kind = offer?.kind || name;
  const label = (f: string) => offer?.params.find((p) => p.name === f)?.label ?? words(f).toLowerCase();
  const value = (v: Tree): string => (v[0] === 'LIST' ? v[3].map(value).join(', ') : v[2] ? 'another thing' : bare(clip(plainly(String(v[1] ?? '')), 40)));
  const given = entries(op).map(([f, v]) => ({ gone: empties(v), f: label(f), v: value(v) }));
  const thing = words((at && textOf(at, 'OF')) ?? address).toLowerCase();
  const text = kind === 'edit' ? given.map((g) => (g.gone ? `empties ${g.f}` : `sets ${g.f} to ${g.v}`)).join(', ') || 'changes nothing'
    : kind === 'create' || kind === 'add' ? `adds a ${thing}${given.length ? ` with ${given.filter((g) => !g.gone).map((g) => `${g.f} ${g.v}`).join(', ')}` : ''}`
    : kind === 'delete' ? `deletes the ${thing}` : offer ? `does “${offer.label}”` : `asks for “${bare(clip(name, 40))}”, which is not offered`;
  return { text, empties: kind === 'edit' && given.some((g) => g.gone) };
}
/** The sentence for an action, from its tree and from what the source offers. The view has no say in it. */
export function say(action: Tree, open: Open): Said {
  const op = asAct(action)[3][0];
  const home = open('');
  const space = spaceOf(home);
  const place = quoted((home && textOf(home, 'NAME')) ?? space, space);
  const atNode = home?.[0] === 'NODE';
  const all = home?.[0] === 'NEIGHBOURHOOD' ? ', for everybody there' : '';
  if (!op || op[0] !== 'OP' || op[1] !== 'act') {
    const text = `This asks ${place} for something that has no name here: ${quoted(String(op?.[1] ?? op?.[0] ?? 'nothing'))}.`;
    return { sentence: plain(text), parts: pieces(text), args: (op?.[3] ?? []).map((a, i) => ({ label: `argument ${i + 1}`, value: a[1] === null ? lines(a).join(' ') : String(a[1]) })), short: String(op?.[1] ?? ''), name: `?.${String(op?.[1] ?? '')}`, space, each: 'nobody knows what it does' };
  }
  const [address, name] = [String(op[3][0]?.[1] ?? ''), String(op[3][1]?.[1] ?? '')];
  const at = open(address);
  const offer: Offered | undefined = at ? offered(at).find((a) => a.name === name) : undefined;
  const kind = offer?.kind || name;
  const of = (at && textOf(at, 'OF')) ?? address;
  const thing = at ? (at[0] === 'RECORD' ? quoted(titleOf(at), address) : quoted(textOf(at, 'LABEL') ?? textOf(at, 'NAME') ?? address, address)) : quoted(address);
  const label = (f: string) => offer?.params.find((p) => p.name === f)?.label ?? words(f).toLowerCase();
  const value = (f: string, v: Tree): string => {
    if (offer?.params.find((p) => p.name === f)?.secret) return 'a secret';
    const list = v[0] === 'LIST' ? v[3] : [v];
    return list.map((x) => { const r = x[2] || offer?.params.find((p) => p.name === f)?.type === 'ref' ? open(String(x[1])) : null; return r ? quoted(titleOf(r), String(x[1])) : x[1] === null || x[1] === '' ? 'nothing' : quoted(shown(['', x[1], false, []])); }).join(', ') || 'nothing';
  };
  const kindTree = treeIn(asAct(action));
  const given = kindTree ? [] : entries(op);
  const has = given.map(([f, v]) => `${label(f)} ${value(f, v)}`).join(', ');
  const new_ = (offer?.label ?? `new ${words(address)}`).replace(/^New /i, '').toLowerCase();
  const text = (): [string, string] => {
    switch (kind) {
      case 'install': {
        const of = (f: string) => String(given.find(([k]) => k === f)?.[1][1] ?? '');
        const old = of('key') ? ', in place of the one that is there. The earlier one can be brought back' : '';
        if (name === 'remove') return [`This takes the view ${quoted(of('name') || of('key'))} away from ${place}${all}. It can be brought back.`, 'take a view away'];
        return [`This puts the view ${quoted(of('name'))} into ${place}${all}${old}${of('madeWith') ? `. A model wrote it: ${quoted(of('madeWith'))}` : ''}.`, 'put a view in'];
      }
      case 'rules': {
        if (!kindTree) break;
        const names = (list: Tree[]) => list.map((x) => quoted(textOf(x, 'LABEL') ?? flowWords(textOf(x, 'NAME') ?? ''))).join(', ');
        if (kindTree[0] === 'BUNDLE') {
          const [all_, flows] = [ofBundle(kindTree, 'SHAPE').filter((k) => !part(k, 'STAYS')), ofBundle(kindTree, 'FLOW')];
          const [kinds, wider] = [all_.filter((k) => !part(k, 'ADDS')), all_.filter((k) => part(k, 'ADDS'))];
          const what = [kinds.length ? `${kinds.length === 1 ? 'a new kind of thing' : `${kinds.length} new kinds of things`}: ${names(kinds)}` : '', flows.length ? `how things move: ${names(flows)}` : '', ...wider.map((k) => `that a ${quoted(textOf(k, 'LABEL') ?? textOf(k, 'NAME') ?? '')} can also be ${part(k, 'ADDS')![3].map((v) => quoted(String(v[1]))).join(', ')}`)].filter(Boolean).join(', and ');
          return [`This adds to ${place}${all} ${what}. What is here stays as it is. ${kinds.length ? 'A kind' : 'This'} can not be taken away again.`, 'bring in a set of kinds'];
        }
        if (kindTree[0] === 'FLOW') {
          const [states, steps] = ['STATE', 'TRANSITION'].map((w) => kindTree[3].filter((c) => c[0] === w));
          const about = quoted(textOf(kindTree, 'LABEL') ?? textOf(kindTree, 'FOR') ?? '');
          // Only what is said about the flow: nothing of how a thing moves is another.
          const facts = factsIn(kindTree);
          if (part(kindTree, 'MEND')) return [`This names the kind of ${quoted(textOf(kindTree, 'NAME') ?? '')} in ${place}${all} the way AD4M looks for it, so that other programs and agents are offered this flow for such a thing. Nothing that is here changes.`, 'mend a flow'];
          if (!states.length && !steps.length) return [`This says more about how a ${about} moves in ${place}${all}: ${[facts.says && quoted(facts.says), facts.gives && `what comes out is ${facts.gives.map((g) => quoted(g)).join(', ')}`, facts.many && { in: 'many become one', out: 'one becomes many', both: 'many go in and many come out' }[facts.many]].filter(Boolean).join(', ')}. Nothing moves in another way.`, 'say more about a flow'];
          return [`This changes how a ${about} moves in ${place}${all}: ${[states.length && `it can be ${names(states)}`, steps.length && `there ${steps.length > 1 ? 'are the steps' : 'is the step'} ${names(steps)}`].filter(Boolean).join(', and ')}. States and steps can not be taken away again.`, 'change how things move'];
        }
        const fields = kindTree[3].filter((c) => c[0] === 'PROPERTY' || c[0] === 'RELATION').map((f) => `${quoted(textOf(f, 'NAME') ?? '')} (${f[0] === 'RELATION' ? 'a link' : typeName(textOf(f, 'TYPE') ?? 'string')})`);
        const kindName = quoted(textOf(kindTree, 'LABEL') ?? textOf(kindTree, 'NAME') ?? '');
        const there = open(textOf(kindTree, 'NAME') ?? '')?.[0] === 'GROUP';
        return [there ? `This changes what a ${kindName} is in ${place}${all}${fields.length ? `: it can have ${fields.join(', ')} too. Fields can not be taken away again` : ''}.` : `This adds a new kind of thing to ${place}${all}: ${kindName}, with ${fields.join(', ')}.`, 'change what can be here'];
      }
      case 'create': return [`This adds a new ${new_} to ${place}${has ? `, with ${has}` : ''}.`, `add a ${new_}`];
      case 'add': return [`This adds a new ${new_} to ${address ? `${thing} in ` : ''}${place}${has ? `, with ${has}` : ''}.`, `add a ${new_}`];
      case 'edit': return [`This changes ${thing} in ${place}: ${given.map(([f, v]) => (empties(v) ? `${label(f)} is emptied` : `${label(f)} becomes ${value(f, v)}`)).join(', ') || 'nothing'}.`, `change a ${words(of).toLowerCase()}`];
      case 'delete': return [`This deletes ${thing} from ${place}.`, `delete a ${words(of).toLowerCase()}`];
      case 'put': case 'take': return [`This ${kind === 'put' ? 'adds' : 'takes'} ${given.map(([f, v]) => `${value(f, v)} ${kind === 'put' ? 'to' : 'from'} ${label(f)}`).join(', ')} of ${thing} in ${place}.`, `${kind === 'put' ? 'add to' : 'take from'} a list of a ${words(of).toLowerCase()}`];
      case 'step': {
        if (offer && offer.to === undefined) return [`This says “${offer.label}” of ${thing} in ${place}.`, offer.label.toLowerCase()];
        const to = quoted(textOf(part(at!, 'CAN')![3].find((a) => textOf(a, 'NAME') === name)!, 'TO') ?? '');
        return offer!.needs > 1 ? [`This says for you that ${thing} in ${place} may go on to ${to}. ${offer!.needs} people have to say so, ${offer!.have} did.`, `agree that a ${words(of).toLowerCase()} goes on to ${to}`] : [`This takes ${thing} in ${place} on to ${to}.`, `take a ${words(of).toLowerCase()} on to ${to}`];
      }
      case 'place': return [`This changes where things stand in ${place}.`, 'move things'];
      default: return offer ? [`This does “${offer.label}” with ${thing} ${atNode ? 'on' : 'in'} ${place}${has ? `, with ${has}` : ''}.`, offer.label.toLowerCase()] : [`This asks ${place} for “${clip(name, 40)}” with ${thing}. That is not offered there and will be refused.`, name];
    }
    return [`This changes what ${place} is made of.`, name];
  };
  const [said, short] = text();
  // All of it, also what the sentence cuts: nobody says yes to what they were not shown.
  const args = kindTree && kindTree[0] !== 'SHAPE' ? carried(kindTree) : kindTree ? kindTree[3].filter((c) => c[0] !== 'NAME').map((c) => ({ label: c[0] === 'PROPERTY' || c[0] === 'RELATION' ? `field ${textOf(c, 'NAME') ?? ''}` : ({ LABEL: 'called', ICON: 'icon', COLOUR: 'colour', WHAT_FOR: 'what it is for' }[c[0]] ?? c[0]), value: c[1] === null ? [c[0] === 'RELATION' ? `a link to ${textOf(c, 'SHAPE') ?? '?'}` : typeName(textOf(c, 'TYPE') ?? 'string'), part(c, 'REQUIRED') && 'always needed', part(c, 'MANY') && 'any number', textOf(c, 'WHAT_FOR')].filter(Boolean).join('. ') : String(c[1]) })) : given.flatMap(([f, v]) => {
    // A page of text says nothing to anybody here: how long it is, and all of it under the raw action.
    if (address === VIEWS && f === 'body') return [{ label: label(f), value: `${String(v[1]).split('\n').length} lines, under “Show the raw action”` }];
    if (address === VIEWS && f === 'key') return [];
    if (offer?.params.find((p) => p.name === f)?.secret) return [{ label: label(f), value: 'a secret' }];
    const list = v[0] === 'LIST' ? v[3] : [v];
    if (!list.length) return [{ label: label(f), value: 'nothing' }];
    return list.map((x) => { const to = x[2] || offer?.params.find((p) => p.name === f)?.type === 'ref' ? String(x[1] ?? '') : ''; const r = to ? open(to) : null; return { label: label(f), value: r ? titleOf(r) : x[1] === null ? (x[3].length ? lines(x).join(' ') : 'nothing') : String(x[1]), ...(to ? { address: to } : {}) }; });
  });
  const each = atNode ? 'it changes the node itself' : kind === 'delete' || name === 'delete' ? 'what is deleted is gone' : offer?.params.some((p) => p.secret) ? 'it takes a secret' : offer?.confirm ? 'the place wants it to be asked' : offer?.kind === 'rules' || offer?.kind === 'install' ? 'it changes what this place is made of' : !offer ? 'it is not offered' : !['create', 'add'].includes(kind) ? 'only adding something can be allowed for always' : !offer.undo ? 'what is added here can not be taken away again' : '';
  return { sentence: plain(said), parts: pieces(said), args, short: plain(short), name: `${kind === 'create' ? address : of}.${name}`, space, each };
}

/** All that a bundle or a flow brings, one line for each. */
function carried(t: Tree): { label: string; value: string }[] {
  const [name, why] = [(x: Tree) => textOf(x, 'LABEL') ?? textOf(x, 'NAME') ?? '', (x: Tree) => (textOf(x, 'WHAT_FOR') ? `: ${textOf(x, 'WHAT_FOR')}` : '')];
  const way = (f: Tree) => f[3].flatMap((c) => (c[0] === 'STATE' ? [{ label: 'state', value: `${name(c)}${why(c)}` }] : c[0] === 'TRANSITION' ? [{ label: `step ${name(c)}`, value: `from ${textOf(c, 'FROM') ?? '?'} to ${textOf(c, 'TO') ?? '?'}${Number(part(c, 'NEEDS')?.[1] ?? 1) > 1 ? `, ${String(part(c, 'NEEDS')![1])} people have to say so` : ''}` }] : []));
  if (t[0] === 'FLOW') return [...(textOf(t, 'WHAT_FOR') ? [{ label: 'what it is for', value: textOf(t, 'WHAT_FOR')! }] : []), ...way(t)];
  return [...ofBundle(t, 'SHAPE').filter((s) => !part(s, 'STAYS')).map((s) => ({ label: name(s), value: `${textOf(s, 'WHAT_FOR') ?? ''}${textOf(s, 'WHAT_FOR') ? '. ' : ''}With ${s[3].filter((c) => c[0] === 'PROPERTY' || c[0] === 'RELATION').map((c) => textOf(c, 'NAME')).join(', ')}` })), ...ofBundle(t, 'FLOW').flatMap((f) => [{ label: `how “${flowWords(name(f)).toLowerCase()}” goes`, value: textOf(f, 'WHAT_FOR') ?? name(f) }, ...way(f)])];
}

const KEEP = 'trusted-actions';
/** Which views may do what without a question. */
export class Trust {
  private views = new Map<string, { hash: Promise<string>; own: boolean }>();
  /** `home` is the tree of a source itself. */
  constructor(private store?: Pick<Storage, 'getItem' | 'setItem'>, private home: (source: string) => Tree | null = () => null) {}
  spaceOf = (source: string): string => spaceOf(this.home(source));
  /** A view by its name, and the text it has now. `own`: it came with the browser. */
  view(name: string, text: string, own: boolean): void {
    this.views.set(name, { own, hash: crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then((b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')) });
  }
  own = (name: string): boolean => this.views.get(name)?.own ?? false;
  list(): Allowed[] {
    return JSON.parse(this.store?.getItem(KEEP) ?? '[]') as Allowed[];
  }
  private save = (list: Allowed[]): void => this.store?.setItem(KEEP, JSON.stringify(list));
  private heard = new Set<() => void>();
  /** Something was taken back: who shows a part by such a word asks again. */
  onRevoke(f: () => void): () => void {
    this.heard.add(f);
    return () => void this.heard.delete(f);
  }
  revoke(a: Allowed): void {
    this.save(this.list().filter((x) => !(x.hash === a.hash && x.name === a.name && x.space === a.space && x.part === a.part)));
    for (const f of [...this.heard]) f();
  }
  /** Where a view stands: its text, and the place. */
  private async at(view: string, source: string): Promise<{ hash: string; space: string }> {
    return { hash: await (this.views.get(view)?.hash ?? ''), space: this.spaceOf(source) };
  }
  /** Whether a view may show a part here without a question. */
  async mayShow(view: string, source: string, name: string): Promise<boolean> {
    const { hash, space } = await this.at(view, source);
    return Boolean(hash) && this.list().some((a) => a.part === true && a.hash === hash && a.name === name && a.space === space);
  }
  /** The person said “always” to a part: for this text of the view, in this place, on this device. */
  async show(view: string, source: string, wish: Wish): Promise<void> {
    const { hash, space } = await this.at(view, source);
    if (!hash || await this.mayShow(view, source, wish.name)) return;
    this.save([...this.list(), { hash, view, name: wish.name, space, short: wish.short, at: new Date().toISOString(), part: true }]);
  }
  /** A no is kept while the page is open, so that it is not asked at each way back to the view. */
  private noes = new Set<string>();
  async refused(view: string, source: string, name: string, now?: boolean): Promise<boolean> {
    const { hash, space } = await this.at(view, source);
    const key = JSON.stringify([hash, space, name]);
    if (now !== undefined) this.noes[now ? 'add' : 'delete'](key);
    return this.noes.has(key);
  }
  /** Whether an action of a view may go, and whether that was said once for always. Asks when nobody said so for just this. */
  async may(view: string, label: string, raw: Tree, open: Open, ask: (q: Question) => Promise<Choice>): Promise<{ yes: boolean; always: boolean; said: Said }> {
    const it = say(raw, open);
    const hash = await (this.views.get(view)?.hash ?? '');
    const same = (a: Allowed) => !a.part && a.hash === hash && a.name === it.name && a.space === it.space;
    if (hash && !it.each && !this.own(view) && this.list().some(same)) return { yes: true, always: true, said: it };
    const choice = await ask({ ...it, view, label, raw, own: this.own(view) });
    if (choice === 'always' && hash && !it.each) this.save([...this.list().filter((a) => !same(a)), { hash, view, name: it.name, space: it.space, short: it.short, at: new Date().toISOString() }]);
    return { yes: choice !== 'no', always: false, said: it };
  }
}

/**
 * The question, drawn by the browser in the top layer: over everything, and outside of every view. While it is open no
 * view changes (`engine.ts` holds them), so that nothing can come up over it.
 */
export function askPerson(q: Question): Promise<Choice> {
  const box = document.createElement('dialog');
  box.className = 'trust';
  box.setAttribute('aria-label', `${APP} asks`);
  const make = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
  const add = (tag: string, text = '', cls = '') => { const e = make(tag, text, cls); box.append(e); return e; };
  add('p', q.plain ? `${APP} asks` : `${APP} asks · not the ${q.by ? 'agent' : 'view'}`, 'who');
  const sentence = add('p', '', 'sentence');
  for (const p of q.parts) {
    sentence.append(p.theirs ? make('q', p.text) : p.text);
    if (p.address) { const a = make('code', short(p.address)); a.title = p.address; sentence.append(' ', a); }
  }
  if (q.args.length) {
    const list = add('dl', '', 'args');
    for (const a of q.args) {
      const value = make('dd');
      value.append(make('q', a.value));
      if (a.address) { const c = make('code', short(a.address)); c.title = a.address; value.append(' ', c); }
      list.append(make('dt', a.label), value);
    }
  }
  if (q.parts.some((p) => p.theirs) || q.args.length) { const e = add('p', '', 'says'); e.append(make('q', 'Marked like this'), ' is text somebody wrote. It is not from the browser.'); }
  if (!q.plain) add('p', q.by ?? (q.own ? 'This place wants it to be asked.' : q.label ? `The button of the view says: “${clip(q.label, 60)}”. The view is not trusted: what it really does stands above.` : 'The view did this without a press on a button.'), 'says');
  const raw = make('details') as HTMLDetailsElement;
  raw.innerHTML = '<summary>Show the raw action</summary><pre></pre>';
  raw.querySelector('pre')!.textContent = lines(q.raw).join('\n');
  box.append(raw);
  const row = add('div', '', 'end');
  if (!q.own && !q.by) add('p', q.each ? `This is asked each time: ${q.each}.` : `“Always” is only for “${q.short}” in this place, on this device. Each time you see it and can undo it. A view that changed asks again. Take it back under About.`, 'says');
  document.body.append(box);
  return new Promise((done) => {
    const end = (c: Choice) => (box.remove(), done(c));
    const button = (text: string, c: Choice, name: string) => { const b = document.createElement('button'); b.type = 'button'; b.name = name; b.textContent = text; b.onclick = (e) => e.isTrusted && end(c); row.append(b); return b; };
    button('Do it', 'do', 'do');
    if (!q.each && !q.own && !q.by) button('Always for this view', 'always', 'always');
    const no = button('No', 'no', 'no');
    box.addEventListener('cancel', () => end('no'));
    box.showModal();
    no.focus();
  });
}

/** What “always” is, for a part of a view. */
export const ALWAYS = '“Always” is only for this view in this place, on this device. A view that changed asks again. Take it back under About.';
/** The same on the line, which has less room and may stand there more than once. */
export const ALWAYS_SHORT = '“Always” is for this place and this device. Take it back under About.';
/**
 * The same question as the line in the place of a part (`asked.tsx`), over everything: for when the page can not be sure that the
 * line was seen as it was drawn.
 */
export function askPart(view: string, wish: Wish): Promise<Choice> {
  const box = document.createElement('dialog');
  box.className = 'trust';
  box.setAttribute('aria-label', `${APP} asks`);
  const p = (cls: string, ...inner: (string | Node)[]) => { const e = document.createElement('p'); e.className = cls; e.append(...inner); box.append(e); };
  const name = document.createElement('q');
  name.textContent = clip(plainly(viewName(view)), 80);
  p('who', `${APP} asks · not the view`);
  p('sentence', wish.sentence);
  p('says', 'The view is ', name, '.');
  const row = document.createElement('div');
  row.className = 'end';
  box.append(row);
  p('says', ALWAYS);
  document.body.append(box);
  return new Promise((done) => {
    const end = (c: Choice) => (box.remove(), done(c));
    for (const [text, c] of [['Allow once', 'do'], ['Always for this view', 'always'], ['No', 'no']] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.name = c;
      b.textContent = text;
      b.onclick = (e) => e.isTrusted && end(c);
      row.append(b);
    }
    box.addEventListener('cancel', () => end('no'));
    box.showModal();
    (row.lastElementChild as HTMLElement).focus();
  });
}

/** What a view did without a question, because that was allowed once: one line, and a way back. */
export function tellRun(said: Said, undo: () => Promise<string>): void {
  document.querySelectorAll('.ran').forEach((e) => e.remove());
  const line = document.createElement('div');
  line.className = 'ran';
  line.setAttribute('role', 'status');
  const text = document.createElement('span');
  text.textContent = said.short.replace(/^add/, 'Added');
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'Undo';
  b.onclick = () => { b.remove(); void undo().then((how) => { text.textContent = how; setTimeout(() => line.remove(), 4000); }); };
  line.append(text, ' · ', b);
  document.body.append(line);
  setTimeout(() => b.isConnected && line.remove(), 12_000);
}
/** A tree as somebody reads it. */
export const lines = (t: Tree, deep = 0): string[] => [`${'  '.repeat(deep)}${t[0]}${t[1] === null ? '' : ` ${t[2] ? `<${t[1]}>` : JSON.stringify(t[1])}`}`, ...t[3].flatMap((c) => lines(c, deep + 1))];

/** The answer to a ticket, from how it went. */
export function lastOf(ticket: string, went: Went | undefined): Tree {
  const how = went ?? { state: 'unknown', text: 'The place is gone: it is not known if this was done' };
  return n('LAST', null, n('TICKET', ticket), how.state === 'done' ? n('OK') : how.state === 'unknown' ? n('UNKNOWN', null, n('WHAT', how.text)) : n('REFUSAL', null, n('KIND', 'refused'), n('WHAT', how.text)));
}

let tip: HTMLElement | undefined;
const hush = (): void => (tip?.remove(), (tip = undefined));
/** The same sentence without pressing: when the pointer rests on it, or a finger does. */
export function telling(el: HTMLElement, sentences: () => string[]): () => void {
  let timer: ReturnType<typeof setTimeout> | 0 = 0;
  const show = (): boolean => {
    const text = sentences().join(' ');
    if (!text) return false;
    hush();
    tip = document.createElement('div');
    tip.className = 'tells';
    tip.setAttribute('role', 'tooltip');
    tip.textContent = text;
    document.body.append(tip);
    const r = el.getBoundingClientRect();
    tip.style.left = `${Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.x + r.width / 2 - tip.offsetWidth / 2))}px`;
    tip.style.top = `${r.bottom + 8 + tip.offsetHeight > innerHeight ? r.y - tip.offsetHeight - 8 : r.bottom + 8}px`;
    return true;
  };
  const wait = (e: PointerEvent): void => {
    clearTimeout(timer);
    const touch = e.type === 'pointerdown';
    if (touch === (e.pointerType === 'mouse')) return;
    timer = setTimeout(() => {
      // A finger that rested there wanted to know, and not to press.
      if (show() && touch) addEventListener('click', (c) => (c.stopPropagation(), c.preventDefault()), { once: true, capture: true });
    }, 550);
  };
  const end = (): void => (clearTimeout(timer), hush());
  el.addEventListener('pointerenter', wait);
  el.addEventListener('pointerdown', wait);
  for (const e of ['pointerleave', 'pointerup', 'pointercancel', 'click']) el.addEventListener(e, end);
  return end;
}
