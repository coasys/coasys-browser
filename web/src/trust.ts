/**
 * What a button does, said by the browser and not by the view it is in. A view that is not trusted sends nothing by
 * itself: before an action goes to a source the person reads one sentence, made from the action, and says yes, always or
 * no. "Always" holds for that text of the view, that kind of action and that space, on this device only. Some things
 * can not be had for always. The views that come with this browser are trusted; reading and local state never ask.
 */
import { asAct, offered, type Offered, type Went } from './can';
import { clip, plainly, shown, titleOf, words } from './names';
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
}
export interface Question extends Said { view: string; label: string; raw: Tree }
export type Choice = 'do' | 'always' | 'no';
export interface Allowed { hash: string; view: string; name: string; space: string; short: string; at: string }
type Open = (address: string) => Tree | null;

const quoted = (s: string): string => `“${clip(plainly(s), 80)}”`;
const entries = (act: Tree): [string, Tree][] => (act[3][2]?.[3][0]?.[3] ?? []).map((e) => [String(e[3][0]?.[1] ?? ''), e[3][1] ?? n('VALUE')]);

/** What a space is known by, whatever it is called here. */
export const spaceOf = (home: Tree | null): string => (home && textOf(home, 'ADDRESS')) ?? (home?.[1] === null || !home ? 'this place' : String(home[1]));

/** The sentence for an action, from its tree and from what the source offers. The view has no say in it. */
export function say(action: Tree, open: Open): Said {
  const op = asAct(action)[3][0];
  const home = open('');
  const space = spaceOf(home);
  const place = quoted((home && textOf(home, 'NAME')) ?? space);
  const atNode = home?.[0] === 'NODE';
  if (!op || op[0] !== 'OP' || op[1] !== 'act') return { sentence: `This asks ${place} for something that has no name here: ${clip(String(op?.[1] ?? op?.[0] ?? 'nothing'), 60)}.`, short: String(op?.[1] ?? ''), name: `?.${String(op?.[1] ?? '')}`, space, each: 'nobody knows what it does' };
  const [address, name] = [String(op[3][0]?.[1] ?? ''), String(op[3][1]?.[1] ?? '')];
  const at = open(address);
  const offer: Offered | undefined = at ? offered(at).find((a) => a.name === name) : undefined;
  const kind = offer?.kind || name;
  const of = (at && textOf(at, 'OF')) ?? address;
  const thing = at ? (at[0] === 'RECORD' ? quoted(titleOf(at)) : quoted(textOf(at, 'LABEL') ?? textOf(at, 'NAME') ?? address)) : quoted(address);
  const label = (f: string) => offer?.params.find((p) => p.name === f)?.label ?? words(f).toLowerCase();
  const value = (f: string, v: Tree): string => {
    if (offer?.params.find((p) => p.name === f)?.secret) return 'a secret';
    const list = v[0] === 'LIST' ? v[3] : [v];
    return list.map((x) => { const r = x[2] || offer?.params.find((p) => p.name === f)?.type === 'ref' ? open(String(x[1])) : null; return r ? quoted(titleOf(r)) : x[1] === null || x[1] === '' ? 'nothing' : quoted(shown(['', x[1], false, []])); }).join(', ') || 'nothing';
  };
  const given = entries(op);
  const has = given.map(([f, v]) => `${label(f)} ${value(f, v)}`).join(', ');
  const new_ = (offer?.label ?? `new ${words(address)}`).replace(/^New /i, '').toLowerCase();
  const text = (): [string, string] => {
    switch (kind) {
      case 'create': return [`This adds a new ${new_} to ${place}${has ? `, with ${has}` : ''}.`, `add a ${new_}`];
      case 'add': return [`This adds a new ${new_} to ${address ? `${thing} in ` : ''}${place}${has ? `, with ${has}` : ''}.`, `add a ${new_}`];
      case 'edit': return [`This changes ${thing} in ${place}: ${given.map(([f, v]) => `${label(f)} becomes ${value(f, v)}`).join(', ') || 'nothing'}.`, `change a ${words(of).toLowerCase()}`];
      case 'delete': return [`This deletes ${thing} from ${place}.`, `delete a ${words(of).toLowerCase()}`];
      case 'put': case 'take': return [`This ${kind === 'put' ? 'adds' : 'takes'} ${given.map(([f, v]) => `${value(f, v)} ${kind === 'put' ? 'to' : 'from'} ${label(f)}`).join(', ')} of ${thing} in ${place}.`, `${kind === 'put' ? 'add to' : 'take from'} a list of a ${words(of).toLowerCase()}`];
      case 'step': {
        const to = quoted(textOf(part(at!, 'CAN')![3].find((a) => textOf(a, 'NAME') === name)!, 'TO') ?? '');
        return offer!.needs > 1 ? [`This says for you that ${thing} in ${place} may go on to ${to}. ${offer!.needs} people have to say so, ${offer!.have} did.`, `agree that a ${words(of).toLowerCase()} goes on to ${to}`] : [`This takes ${thing} in ${place} on to ${to}.`, `take a ${words(of).toLowerCase()} on to ${to}`];
      }
      case 'place': return [`This changes where things stand in ${place}.`, 'move things'];
      default: return offer ? [`This does “${offer.label}” with ${thing} ${atNode ? 'on' : 'in'} ${place}${has ? `, with ${has}` : ''}.`, offer.label.toLowerCase()] : [`This asks ${place} for “${clip(name, 40)}” with ${thing}. That is not offered there and will be refused.`, name];
    }
  };
  const [sentence, short] = text();
  const each = atNode ? 'it changes the node itself' : kind === 'delete' || name === 'delete' ? 'what is deleted is gone' : offer?.params.some((p) => p.secret) ? 'it takes a secret' : offer?.confirm ? 'the place wants it to be asked' : offer?.kind === 'rules' ? 'it changes the rules' : !offer && !['create', 'edit', 'update'].includes(name) ? 'it is not offered' : '';
  return { sentence, short, name: `${kind === 'create' ? address : of}.${name}`, space, each };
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
  revoke(a: Allowed): void {
    this.save(this.list().filter((x) => !(x.hash === a.hash && x.name === a.name && x.space === a.space)));
  }
  /** Whether an action of a view may go. Asks when nobody said "always" for just this. */
  async may(view: string, label: string, raw: Tree, open: Open, ask: (q: Question) => Promise<Choice>): Promise<boolean> {
    const it = say(raw, open);
    const hash = await (this.views.get(view)?.hash ?? '');
    const same = (a: Allowed) => a.hash === hash && a.name === it.name && a.space === it.space;
    if (hash && !it.each && this.list().some(same)) return true;
    const choice = await ask({ ...it, view, label, raw });
    if (choice === 'always' && hash && !it.each) this.save([...this.list().filter((a) => !same(a)), { hash, view, name: it.name, space: it.space, short: it.short, at: new Date().toISOString() }]);
    return choice !== 'no';
  }
}

/** The question, drawn by the browser over everything else. */
export function askPerson(q: Question): Promise<Choice> {
  const box = document.createElement('dialog');
  box.className = 'trust';
  const add = (tag: string, text: string, cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; box.append(e); return e; };
  add('p', q.sentence, 'sentence');
  add('p', q.label ? `The button of the view says: “${clip(q.label, 60)}”` : 'The view did this without a press on a button.', 'says');
  if (q.each) add('p', `This is asked each time: ${q.each}.`, 'says');
  const raw = document.createElement('details');
  raw.innerHTML = '<summary>The action as it is</summary><pre></pre>';
  raw.querySelector('pre')!.textContent = lines(q.raw).join('\n');
  box.append(raw);
  const row = document.createElement('div');
  row.className = 'end';
  box.append(row);
  document.body.append(box);
  return new Promise((done) => {
    const end = (c: Choice) => (box.remove(), done(c));
    const button = (text: string, c: Choice, name: string) => { const b = document.createElement('button'); b.type = 'button'; b.name = name; b.textContent = text; b.onclick = () => end(c); row.append(b); return b; };
    const no = button('No', 'no', 'no');
    if (!q.each) button('Always for this view', 'always', 'always');
    button('Do it', 'do', 'do');
    box.addEventListener('cancel', () => end('no'));
    box.showModal();
    no.focus();
  });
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
