/**
 * The levels: which node is at which address, how each may be shown, where its children are and what can be
 * done there. A level is an address in a source, and all that is known of it is in the trees of that source.
 * Which view it gets is decided by what the node says it is (its kind, or the shape a group or record is of)
 * and the `FOR` of the views.
 *
 * No DOM and no engine here: a source is asked through `Port`, and the views are known by what they are for.
 */
import { type Offered, offered, type Param, refusalText, type Went } from './can';
import { CORE, describe, type Description, type Now, type Page, page as pageOf } from './describe';
import type { Ask, Picks, Rim } from './hands';
import { clip, hueOf, plainly, shown, TITLES, titleOf, waiting, whoIs, words } from './names';
import { arrange, type Arrange, type Item, type ModeOf, MODES, over, readArrange, sizeFor, type Spot, stepOf } from './arrange';
import { hex, ring } from './pack';
import { tiedTo } from './shapes';
import type { Back, Label, Link } from './plane';
import type { Place } from './side';
import { HEAD, node, page, part, textOf, type Tree } from './tree';

export type Mode = 'view' | 'data' | 'raw';

/** What the levels need of the sources, by name. */
export interface Port {
  open(source: string, address: string, ask?: Tree): Tree | null;
  /** An action somebody asked for here, and how it went. */
  send(source: string, address: string, action: string, values: Record<string, unknown>): Tree;
  answerTo(source: string, receipt: Tree): Promise<Went | undefined>;
  watch(source: string, look: () => void): () => void;
}
/** A circle at level 0, put there by hand. */
export interface Start { id: string; name?: string; theme?: string; view?: string; note?: string }
export interface Setting {
  start: Start[];
  /** The sources that are always here. */
  sources: string[];
  /** The node that is shown while none is connected. */
  node?: string;
  /** Sources a page of the node shows too. */
  beneath?: string[];
  /** Measurement only: so many circles of the start once more. */
  copies: number;
  /** Views that read nothing but the records of the space they are in, so that any space with their shapes can have them. */
  forSpaces: string[];
  /** The view that is for a shape or a kind of node, and the shapes a view asks for. */
  fits(what: string): string | undefined;
  /** The fragment for a kind, at a size. */
  card?(kind: string, size: 'small' | 'large'): string | undefined;
  asks(view: string): string[];
  /** Where what is only for me is kept. Without it, it is for as long as the page is there. */
  store?: Pick<Storage, 'getItem' | 'setItem'>;
}
/** So many things at once, when nothing is said. */
export const PAGE = 18;
const KEEP = 'arrange:';
/** What I said about a level, for me alone. */
interface Mine { arrange?: Arrange; pins?: Record<string, Spot>; beside?: Record<string, boolean>; only?: boolean }

/** One kind of thing that can be made at a level now, and how it is asked for. `at` is where it was let go. */
export interface Kind { key: string; label: string; whatFor: string; hue: number; ask(done?: (id: string) => void): Ask }
/** A view for one kind of thing, drawn as a card: `size` is `small` on a level and `large` when one is in it. */
export interface Tray { make: Kind[]; say: string }
/** A place as the panel beside it shows it. */
export interface About { name: string; kind: string; whatFor: string; fields: { id: string; name: string; type: string; label: string; value: string; whatFor: string; section: string; restart: boolean; write: boolean; note: string }[]; kept?: { who: string; what: string }; missing: string[]; guessed: boolean }

/** How a core kind looks. There are no other kinds, and nothing else decides it. */
const LOOKS: Record<string, string> = { PERSPECTIVE: 'closed', NEIGHBOURHOOD: 'ring', GROUP: 'soft', RECORD: 'card', EXPRESSION: 'card', LANGUAGE: 'card' };
/** Kinds of action that have a place of their own, and are not on the rim. */
const PLACED = ['create', 'edit', 'add', 'put', 'take', 'place', 'be', 'leave'];

// ---- the id of a level: `source|address`, a page of a group as `source|address@from`, a field as `source|address/.name`, an empty circle as `source|address/+action`, a word of what a place is as `source|address/?word` ----

/** An address inside an id: the signs that ids are cut at are written as codes. */
const CODES: Record<string, string> = { '%': '%25', '|': '%7C', '@': '%40', '~': '%7E', '#': '%23', '/': '%2F' };
export const coded = (address: string): string => address.replace(/[%|@~#/]/g, (c) => CODES[c]);
const plain = (text: string): string => text.replace(/%(25|7C|40|7E|23|2F)/g, (_, c: string) => String.fromCharCode(parseInt(c, 16)));

export function split(id: string): { source: string; address: string; from: number; field?: string; make?: string; word?: string } {
  const [source, rest = ''] = id.replace(/~\d+$/, '').split('|');
  const [all, word] = rest.split('/?');
  const [before, make] = all.split('/+');
  const [whole, field] = before.split('/.');
  const [address, from] = whole.replace(/#.*$/, '').split('@');
  return { source, address: plain(address), from: Number(from ?? 0), field: field && plain(field), make: make && plain(make), ...(word === undefined ? {} : { word: plain(word) }) };
}

/** An address with its middle left out: enough to tell two apart. */
const middle = (s: string, most = 44): string => (s.length > most ? `${s.slice(0, most - 9)}…${s.slice(-8)}` : s);

/** Values inside values as somebody reads them, as far as that goes in a line or two. */
function flat(text: string): string {
  const say = (v: unknown): string => (v === null || v === undefined || v === '' ? '' : Array.isArray(v) ? (v.length > 6 ? `${v.length} of them` : v.map(say).filter(Boolean).join('; ')) : typeof v === 'object' ? Object.entries(v).map(([k, x]) => [words(k).replace(/_/g, ' ').toLowerCase(), say(x)]).filter(([, x]) => x).map(([k, x]) => `${k}: ${x}`).join(', ') : String(v));
  try {
    return clip(/^[[{]/.test(text) ? say(JSON.parse(text)) || 'nothing' : text, 600);
  } catch {
    return text;
  }
}

export class Levels {
  root = 'home';
  private mode = new Map<string, Mode>();
  private cache = new Map<string, Link[]>();
  private trees = new Map<string, Tree | null>();
  private said = new Map<string, Description | null>();
  /** By level: where its items stand while somebody looks, and at what size. Nothing of it is stored. */
  private stood = new Map<string, { at: Map<string, Spot>; d: number }>();
  private before = new Map<string, { at: Map<string, Spot>; d: number }>();
  /** By level: the lines between its items, how many belong to each and whether they stand beside it, and who had no room. */
  private drawn = new Map<string, { lines: [string, string][]; kids: Map<string, { n: number; beside: boolean }>; why: Map<string, string>; folded: number }>();
  private path: string[] = [];
  /** Whether there is a call at a level now, for its look. */
  live?: (id: string) => boolean;
  /** Somebody pressed a word of a page: the level that explains it. */
  onWord?: (id: string) => void;
  /** Sources that ask somebody else: nothing is asked of one before somebody is in it. And those somebody has been in. */
  private quiet = new Set<string>();
  private entered = new Set<string>();
  private watched = new Map<string, () => void>();
  /** Other sources beside the spaces, each one circle at level 0: an executor itself, as a node. */
  private beside: string[] = [];
  /** The group whose empty circles stand at level 0 too: where a new space is made. */
  private origin = '';
  /** What was sent from a circle, until the answer has been seen. */
  private sent = new Map<string, { refused?: string }>();
  /** Something was refused: what was typed goes back to the circle it was typed in. */
  onRefused?: (id: string, values: Record<string, unknown>, params: Param[]) => void;
  /** A level is not there any more, by the hand of who is in it. */
  onGone?: (id: string) => void;
  press?: (path: string[]) => boolean;
  /** The data of a source changed: labels and children may be others. */
  onChange?: () => void;
  /** Pages that are open, who want to know the same. */
  readonly heard = new Set<() => void>();
  private told = (): void => {
    this.onChange?.();
    for (const f of this.heard) f();
  };

  constructor(private port: Port, private setting: Setting) {
    for (const s of [...setting.sources, ...(setting.node ? [setting.node] : []), ...(setting.beneath ?? [])]) port.watch(s, this.changed);
  }
  private changed = (): void => {
    this.cache.clear();
    this.trees.clear();
    this.said.clear();
    this.told();
  };

  /**
   * Put sources beside those that are always here; without any they go. Also when one came, went or was renamed.
   * `spaces` are quiet until somebody goes in, `beside` are not, and `origin` is the group where a new one is made.
   */
  connect(spaces: string[] = [], beside: string[] = [], origin = ''): void {
    this.origin = spaces.length || beside.length ? origin : '';
    this.quiet = new Set(spaces);
    this.beside = beside;
    for (const source of this.entered) if (!this.quiet.has(source)) this.entered.delete(source);
    for (const [source, stop] of this.watched) if (!beside.includes(source) && !this.entered.has(source)) stop(), this.watched.delete(source);
    for (const source of beside) this.follow(source);
    this.changed();
  }
  /** A source that is always here from now on, with a circle at the start. One that was here is read again. */
  protected include(source: string): void {
    if (!this.setting.sources.includes(source)) {
      this.setting.sources.push(source);
      this.setting.start.push({ id: `${source}|` });
    }
    this.port.watch(source, this.changed);
    this.changed();
  }
  /** The views are others: everything is looked at again. */
  protected again = (): void => this.changed();
  private follow(source: string): void {
    if (!this.watched.has(source)) this.watched.set(source, this.port.watch(source, this.changed));
  }
  /** The node one is connected to, or the example. It is not a circle: it is what carries them, and has a page. */
  get node(): string {
    return `${this.beside[0] ?? this.setting.node ?? ''}|`;
  }
  /** Whether what a level shows is still there to be asked. */
  has(id: string): boolean {
    const { source } = split(id);
    return id === this.root || source === this.setting.node || this.setting.sources.includes(source) || this.beside.includes(source) || this.quiet.has(source);
  }
  /** Where somebody was last, by source, and when it was left. */
  private was = new Map<string, number>();
  /** A space nobody has been in for some minutes is a plain circle again, so that nothing asks it for its content. */
  leave = (path: string[], after = 3 * 60_000): void => {
    const here = new Set(path.map((id) => split(id).source));
    for (const source of this.entered) {
      if (here.has(source)) this.was.delete(source);
      else if (!this.was.has(source)) this.was.set(source, Date.now());
      else if (Date.now() - this.was.get(source)! >= after) {
        this.entered.delete(source);
        this.was.delete(source);
        this.watched.get(source)?.();
        this.watched.delete(source);
        this.changed();
      }
    }
  };
  /** Somebody is here. A space asks its executor for nothing before that: level 0 may hold a hundred. */
  arrived(path: string[]): void {
    this.path = path;
    this.cache.delete(path[path.length - 1]);
    for (const id of path) {
      const { source } = split(id);
      if (!this.quiet.has(source) || this.entered.has(source)) continue;
      this.entered.add(source);
      this.follow(source);
      this.changed();
    }
  }
  /** Nobody has been in it: only what it is called is known. */
  private asleep = (source: string): boolean => this.quiet.has(source) && !this.entered.has(source);

  private start(id: string) {
    return this.setting.start.find((s) => s.id === id.replace(/~\d+$/, ''));
  }
  tree(id: string): Tree | null {
    let t = this.trees.get(id);
    if (t === undefined) {
      const { source, address, from } = split(id);
      // A group is asked for as a page. Whatever is not one takes no notice.
      t = this.port.open(source, address, address ? page(from, this.room(source, address)) : this.asleep(source) ? HEAD : undefined);
      this.trees.set(id, t);
    }
    return t;
  }

  /** A level as a node somebody is at: what panels beside it are about. A field and an empty circle are none. */
  at(id: string): Place | undefined {
    const { source, address, field, make, word } = split(id);
    if (id === this.root || field || make || word !== undefined || this.asleep(source)) return undefined;
    return { id, source, address, tree: this.tree(id), name: this.plainLabel(id).name, me: this.me(source), person: (did) => this.person(source, did) };
  }

  /** Who is looking, as the source knows them. */
  me(source: string): string | undefined {
    const t = this.tree(`${source}|`);
    return t ? textOf(t, 'ME') : undefined;
  }

  // ---- what a place is ----

  /** What a place says it is, or what can be read from it. */
  about(source: string, address: string): Description | undefined {
    const key = `${source}|${address}`;
    let d = this.said.get(key);
    if (d === undefined && !this.asleep(source)) {
      d = describe((a, ask) => this.port.open(source, a, ask), address) ?? null;
      this.said.set(key, d);
    }
    return d ?? undefined;
  }
  /** What may be done now, for the page of a place or of a kind of thing in it. */
  private now = (source: string) => (address: string, kind?: string): Now | undefined => {
    const can = (t: Tree | null | undefined) => (t ? offered(t) : []);
    const tree = this.port.open(source, address, kind ? page(0, 1) : undefined);
    if (!tree) return undefined;
    if (!kind) return tree[0] === 'GROUP' || tree[0] === 'RECORD' ? undefined : { make: (this.tray(`${source}|${coded(address)}`)?.make ?? []).map((m) => ({ name: m.key, label: m.label })), write: false, remove: false, any: Boolean(can(tree).length) };
    const one = tree[3].find((r) => r[0] === 'RECORD');
    if (!one) return undefined;
    const acts = can(this.port.open(source, String(one[1])));
    return { make: [], write: acts.some((a) => a.kind === 'edit'), remove: acts.some((a) => a.kind === 'delete'), any: acts.some((a) => a.kind !== 'place') };
  };
  /** The page behind a word: what it is, in sentences, each word of them with the level it opens. */
  page(id: string): Page | undefined {
    const { source, address, word } = split(id);
    return word === undefined ? undefined : pageOf((a, ask) => this.port.open(source, a, ask), address, word, this.now(source));
  }
  /** A thing of the same source, as an item of a level. */
  idOf = (level: string, address: string): string => `${split(level).source}|${coded(address)}`;
  /** The level that says what this one is. */
  wordOf(id: string, word = ''): string | undefined {
    const { source, address, field, make } = split(id);
    return id === this.root || field || make || this.asleep(source) ? undefined : `${source}|${coded(address)}/?${coded(word)}`;
  }
  /** Whether a place says itself what it is. */
  private speaks = (source: string, address: string): boolean => { const d = this.about(source, address); return Boolean(d && !d.guessed); };

  /** What can be made here now, by the CAN. Nothing for a place that says nothing of itself: nobody knows then. */
  tray(id: string): Tray | undefined {
    const at = this.at(id);
    if (!at?.tree || this.modeOf(id) !== 'data' || !this.speaks(at.source, at.address)) return undefined;
    const { source, address, tree } = at;
    const d = this.about(source, address)!;
    const make: Kind[] = [];
    const kind = (name: string) => { const g = this.about(source, name); return g?.each ?? g; };
    const push = (of: string, where: string, action: Offered) => {
      const k = kind(of);
      if (!make.some((m) => m.key === of)) make.push({ key: of, label: k?.label ?? words(of), whatFor: k?.whatFor ?? '', hue: k?.colour ?? hueOf(of), ask: (done) => this.asking(`${id}/!make`, source, where, action, this.asked(action.params), {}, done) });
    };
    if (tree[0] === 'GROUP') for (const a of offered(tree)) if (a.kind === 'create') push(textOf(tree, 'OF') ?? address, address, a);
    if (d.inside.length) for (const i of d.inside) {
      const g = this.port.open(source, i.name, HEAD);
      for (const a of g ? offered(g) : []) if (a.kind === 'create') push(i.name, i.name, a);
    }
    if (tree[0] === 'RECORD') for (const a of offered(tree)) if (a.kind === 'add') push(a.of || a.name, address, a);
    const may = offered(tree).some((a) => a.kind !== 'place');
    return { make, say: make.length ? '' : may ? 'Nothing new can be made here' : 'You can only read here' };
  }
  /** Whether there is a tray at a level, also before anything of it was asked: the camera has to know it on the way there. */
  hasTray(id: string): boolean {
    const { source, field, make, word } = split(id);
    return this.quiet.has(source) ? !field && !make && word === undefined && this.modeOf(id) === 'data' : Boolean(this.tray(id));
  }
  /** One line for somebody who comes in for the first time, and by what name that is remembered. */
  intro(id: string): { key: string; text: string } | undefined {
    const at = this.at(id);
    if (!at?.tree || !['PERSPECTIVE', 'NEIGHBOURHOOD'].includes(at.tree[0])) return undefined;
    const text = this.about(at.source, at.address)?.whatFor;
    return text ? { key: textOf(at.tree, 'ADDRESS') ?? at.source, text } : undefined;
  }
  /** What the panel beside a place shows: its own fields, and who keeps the rules. */
  panel(id: string): About | undefined {
    const at = this.at(id);
    if (!at?.tree) return undefined;
    const d = this.about(at.source, at.address);
    if (!d) return undefined;
    const own = d.kind === 'GROUP' ? [] : d.fields;
    const seen = (f: { name: string }) => at.tree![3].find((c) => c[0] === f.name || (c[0] === 'GROUP' && textOf(c, 'NAME') === f.name));
    const value = (f: { name: string }) => { const t = seen(f); return !t ? '' : t[0] === 'GROUP' ? t[3].filter((r) => r[0] === 'REF').map((r) => this.nameOf(at.source, String(r[1]))).join(', ') : t[2] ? this.nameOf(at.source, String(t[1])) : plainly(shown(t)); };
    return {
      name: at.name, kind: CORE[d.kind]?.name ?? d.kind, whatFor: d.whatFor, missing: d.missing, guessed: d.guessed,
      fields: own.map((f) => { const it = `${id}/.${coded(f.name)}`; return { id: it, name: f.name, type: f.type, section: f.section, label: f.label, value: f.type === 'boolean' && value(f) ? (value(f) === 'true' ? 'yes' : 'no') : f.type === 'lines' ? '' : f.type === 'json' ? flat(value(f)) : value(f), whatFor: f.whatFor, restart: f.restart, write: Boolean(this.edits(id, f.name)), note: this.noted(it)?.kind ?? '' }; }),
      kept: d.kept && { who: CORE[d.kept.by]?.name ?? d.kept.by, what: d.kept.what },
    };
  }
  private nameOf = (source: string, address: string): string => { const t = this.port.open(source, address); return t && !part(t, 'PENDING') ? plainly(titleOf(t)) : middle(address); };

  /** A name for an agent, when the place knows one. */
  private person(source: string, did: string): string {
    const known = /^did:/.test(did) ? this.port.open(source, did) : null;
    if (did === this.me(source) || known?.[0] === 'RECORD') return whoIs(did, () => known, this.me(source));
    const member = this.tree(`${source}|`)?.[3].find((m) => m[0] === 'MEMBER' && String(m[1]) === did);
    return (member && textOf(member, 'NAME')) ?? plainly(did);
  }
  /** The back of something one holds: who said it, when, where it is, and whether its signature was checked. */
  back(id: string): Back | undefined {
    const { source, address } = split(id);
    const t = this.port.open(source, address, node('ASK', null, node('PROOF')));
    if (!t) return undefined;
    const by = textOf(t, 'BY');
    const proof = part(t, 'PROOF');
    return {
      who: by === undefined ? 'not known' : by === this.me(source) ? 'you' : this.person(source, by), did: by ?? '',
      when: part(t, 'AT') ? plainly(textOf(t, 'AT')!) : 'not known', address,
      signed: proof && part(proof, 'PENDING') ? 'looking' : ({ valid: 'signed, and checked', invalid: 'the signature is wrong' }[String(proof?.[1])] ?? 'not known'), tone: String(proof?.[1] ?? ''),
      kind: this.about(source, address)?.label ?? words(textOf(t, 'OF') ?? t[0]),
    };
  }
  /** A value as somebody reads it: a DID as the one it is. */
  private reads(source: string, text: string): string {
    return /^did:\S+$/.test(text) ? this.person(source, text) : plainly(text);
  }

  // ---- what can be done, in the circle it is about ----

  private actionsOf(id: string): Offered[] {
    const { address } = split(id);
    const t = this.tree(id);
    // An action without a kind is one of the test data: it says nothing of how it is done.
    return t && (address || t[0] !== 'GROUP') ? offered(t).filter((a) => a.kind) : [];
  }
  /** The action that writes a field of a node, and what it takes for it. */
  private edits(id: string, field: string): { action: Offered; param: Param } | undefined {
    for (const action of this.actionsOf(id)) {
      const param = action.kind === 'edit' ? action.params.find((p) => p.name === field) : undefined;
      if (param) return { action, param };
    }
    return undefined;
  }
  /** What a new thing is asked for at first: what it needs, or else its name. The rest are empty circles inside it. */
  private asked(params: Param[]): Param[] {
    const needed = params.filter((p) => p.required);
    if (needed.length) return needed;
    const texts = params.filter((p) => p.type === 'string' && !p.options.length && !p.many);
    const first = texts.find((p) => TITLES.includes(p.name)) ?? texts[0];
    return first ? [first] : [];
  }
  private picks = (source: string) => (p: Param, words: string): Picks | undefined => {
    const t = this.port.open(source, p.of, page(0, 50, ...(words ? [node('TEXT', words)] : [])));
    if (!t || part(t, 'PENDING')) return undefined;
    return { list: t[3].filter((r) => r[0] === 'RECORD').map((r) => ({ value: String(r[1]), label: titleOf(r) })), total: Number(part(t, 'COUNT')?.[1] ?? 0) };
  };
  private asking(id: string, source: string, address: string, action: Offered, params: Param[], now: Record<string, unknown> = {}, done?: (id: string) => void): Ask {
    return {
      id, title: action.label, params, now, confirm: action.confirm, secret: params.some((p) => p.secret), picks: this.picks(source), makes: action.kind === 'create', copy: action.copy, hint: action.hint,
      send: (values) => {
        const answer = this.port.send(source, address, action.name, values);
        if (answer[0] !== 'RECEIPT') return refusalText(answer);
        const sent: { refused?: string } = {};
        this.sent.set(id, sent);
        void this.port.answerTo(source, answer).then((how) => {
          // Something else was sent from there since.
          if (this.sent.get(id) !== sent) return;
          if (how && how.state !== 'done') {
            sent.refused = how.text;
            this.onRefused?.(id, values, params);
          } else {
            this.sent.delete(id);
            if (how) done?.(String(answer[1] ?? ''));
            if (how && action.kind === 'delete') this.onGone?.(id.slice(0, id.indexOf('/!')));
          }
          this.told();
        });
        this.told();
        return undefined;
      },
    };
  }
  /** The writing a press on a circle is for: a field, or something new. */
  ask(path: string[]): Ask | undefined {
    const id = path[path.length - 1];
    const { source, address, field, make } = split(id);
    if (make) {
      const action = this.actionsOf(id).find((a) => a.name === make);
      return action && this.asking(id, source, address, action, this.asked(action.params));
    }
    const edit = field && this.edits(id, field);
    if (!edit) return undefined;
    const t = this.tree(id)!;
    const f = t[3].find((c) => c[0] === field || (c[0] === 'GROUP' && textOf(c, 'NAME') === field));
    const now = !f ? undefined : f[0] === 'GROUP' ? f[3].filter((r) => r[0] === 'REF').map((r) => r[1]) : (f[1] ?? f[3].map((v) => v[1]));
    return this.asking(id, source, address, { ...edit.action, label: edit.param.label }, [edit.param], { [field]: now });
  }
  written = (path: string[]): boolean => Boolean(this.ask(path));
  /** Everything that can be done with a thing or in a list, but writing its fields: for a page of it. */
  deeds(id: string): (Ask & { danger: boolean })[] {
    const { source, address } = split(id);
    return this.actionsOf(id).filter((a) => !['edit', 'place', 'put', 'take'].includes(a.kind)).map((a) => ({ ...this.asking(`${id}/!${a.name}`, source, address, a, a.params), danger: a.kind === 'delete' || Boolean(a.confirm) }));
  }
  noteOf = (id: string): string => this.rimNote(id);
  /** What else is offered at the level one is in: on its rim, not as circles. */
  rim(id: string): Rim | undefined {
    const { source, address, field, make } = split(id);
    // Seen from outside its actions stand under it. One is in a view of it: the view shows them.
    if (id === this.root || field || make || (this.modeOf(id) !== 'data' && this.path[this.path.length - 1] === id)) return undefined;
    const acts = this.actionsOf(id).filter((a) => !PLACED.includes(a.kind));
    const said = (a: Offered) => (a.needs > 1 ? `${a.label} · ${a.have} of ${a.needs}` : a.label);
    return acts.length ? { id, note: this.rimNote(id), acts: acts.map((a) => ({ ...this.asking(`${id}/!${a.name}`, source, address, a, a.params), title: said(a), danger: a.kind === 'delete' || Boolean(a.confirm) })) } : undefined;
  }
  /** How it went with what was sent from a circle. */
  private noted(id: string): { kind: string; tone: string } | undefined {
    const s = this.sent.get(id);
    return s && { kind: s.refused ?? 'saving', tone: s.refused ? 'refused' : 'sending' };
  }
  /** Of the rim of a level: refusals have no circle of their own there. */
  private rimNote(id: string): string {
    return [...this.sent].filter(([k, s]) => k.startsWith(`${id}/!`) && s.refused).map(([, s]) => s.refused).join(' · ');
  }

  /** The view for a level: the one it was put here with, or the one that is FOR its shape or kind. */
  viewOf(id: string): string | undefined {
    const put = this.start(id)?.view;
    if (put || id === this.root) return put;
    const { source, address, field } = split(id);
    const t = this.tree(id);
    if (!t || field || split(id).make || split(id).word !== undefined) return undefined;
    if (this.quiet.has(source) && !address) {
      // A view that was written for another space fits where the shapes it asks for are.
      const names = part(t, 'SHAPES')?.[3].map((s) => String(s[1])) ?? [];
      return this.setting.forSpaces.find((v) => this.setting.asks(v).every((s) => names.includes(s)));
    }
    // A shape's view is for the whole group of it; one record gets the view for records.
    const fit = t[0] === 'GROUP' ? this.setting.fits(textOf(t, 'OF') ?? '') : this.setting.fits(t[0]);
    // Whatever offers actions, or is a node, can be shown by the view for any record: fields, then what can be done.
    return t[0] === 'NODE' ? 'sheet' : fit ?? (part(t, 'CAN')?.[3].length ? 'record' : undefined);
  }

  /** The fragment a thing is drawn with, if there is one for its kind: by its size on the screen, and whether one is in it. */
  card(id: string, px: number, entered: boolean): string | undefined {
    const { field, make, word, source } = split(id);
    if (!this.setting.card || id === this.root || field || make || word !== undefined || this.asleep(source)) return undefined;
    const t = this.tree(id);
    if (t?.[0] !== 'RECORD' || (entered && this.modeOf(id) !== 'view')) return undefined;
    const kind = textOf(t, 'OF') ?? '';
    return this.setting.card(kind, entered || px > 420 ? 'large' : 'small') ?? this.setting.card(kind, 'small');
  }

  modes(id: string): Mode[] {
    if (id === this.root || split(id).field || split(id).make || split(id).word !== undefined) return [];
    return this.viewOf(id) ? ['view', 'data', 'raw'] : ['data', 'raw'];
  }
  modeOf(id: string): Mode {
    const set = this.mode.get(id);
    if (set) return set;
    return this.start(id)?.view || this.hasLarge(id) || (id === this.node && this.tree(id)?.[0] === 'NODE') ? 'view' : 'data';
  }
  /** What is shown whole when one is in it: a kind with a fragment for that. */
  private hasLarge(id: string): boolean {
    const { source, field, make, word } = split(id);
    if (!this.setting.card || field || make || word !== undefined || this.asleep(source)) return false;
    const t = this.tree(id);
    return t?.[0] === 'RECORD' && Boolean(this.setting.card(textOf(t, 'OF') ?? '', 'large'));
  }
  setMode(id: string, mode: Mode): void {
    this.mode.set(id, mode);
    this.cache.delete(id);
  }

  label(id: string): Label {
    const { source, address, field, make, word } = split(id);
    if (word !== undefined) return { name: word ? (this.page(id)?.title ?? word) : 'What it is', kind: 'in words', hue: 277, look: 'page' };
    const note = this.noted(id);
    const plain = note ? { ...this.plainLabel(id), ...note } : this.plainLabel(id);
    const t = id === this.root || field || make ? undefined : this.tree(id);
    if (!t) return plain;
    const look = LOOKS[t[0]];
    const level = this.path[this.path.length - 1] ?? this.root;
    const kids = this.kids(level, id);
    const why = this.drawn.get(level)?.why.get(id);
    const folded = this.drawn.get(id)?.folded;
    if (why && plain.kind && !note) plain.kind += ` · ${why}`;
    if (folded && id === level) plain.kind += ` · ${folded} without room`;
    // The colour a place or a kind of thing says it has.
    const colour = this.asleep(source) ? undefined : address ? this.kindAt(source, t)?.colour : (part(t, 'COLOUR')?.[1] as number | undefined);
    const members = t[3].filter((m) => m[0] === 'MEMBER');
    return {
      ...plain, look, ...(kids ? { kids } : {}), ...(typeof colour === 'number' ? { hue: colour } : {}),
      ...(members.length ? { faces: members.map((m) => ({ name: textOf(m, 'NAME') ?? '', hue: hueOf(String(m[1])), picture: textOf(m, 'PICTURE') })) } : {}),
      ...(look === 'ring' && !this.asleep(source) && this.live?.(id) ? { glow: true } : {}),
    };
  }
  /** What is said about the kind of a group or of a record, without asking for more than is known. */
  private kindAt(source: string, t: Tree): Description | undefined {
    const of = textOf(t, 'OF');
    if (!of) return undefined;
    const d = this.about(source, of);
    return d?.each ?? d;
  }
  private plainLabel(id: string): Label {
    if (id === this.root) return { name: 'Universe', hue: 277 };
    const put = this.start(id);
    if (put?.name) return { name: put.name, kind: put.note, hue: hueOf(put.id) };
    const { source, address, from, field, make } = split(id);
    if (make) return { name: this.actionsOf(id).find((a) => a.name === make)?.label ?? make, hue: hueOf(address), tone: 'empty' };
    const space = this.quiet.has(source);
    const home = space && !address ? this.tree(id) : undefined;
    if (home) return { name: textOf(home, 'NAME') ?? source, kind: `${home[0][0]}${home[0].slice(1).toLowerCase()} · ${middle((textOf(home, 'ADDRESS') ?? '').replace(/^.*\//, ''), 18)}`, hue: hueOf(source) };
    if (space && from) {
      // The name of a page is known without its records.
      const group = this.tree(`${source}|`)?.[3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === address) ?? ['', null, false, []];
      const total = Number(part(group, 'COUNT')?.[1] ?? from + this.room(source, address));
      return { name: `${from + 1} to ${Math.min(total, from + this.room(source, address))}`, kind: textOf(group, 'LABEL') ?? words(address), hue: hueOf(address) };
    }
    const t = this.tree(id);
    if (field && t && this.edits(id, field)) {
      const { param } = this.edits(id, field)!;
      const f = t[3].find((c) => c[0] === field);
      if (!f || f[2]) return { name: param.label, kind: f ? 'change' : param.many && part(t, 'GROUP') ? 'choose' : undefined, hue: hueOf(field), tone: 'empty' };
      return { name: clip(this.reads(source, shown(f)), 160), kind: field, hue: hueOf(field), tone: 'written' };
    }
    // Where the DID itself is what is shown it is shown whole.
    if (field && t) return { name: clip(field === 'DID' ? shown(t[3].find((f) => f[0] === field) ?? t) : this.reads(source, shown(t[3].find((f) => f[0] === field) ?? t)), 160), kind: { BY: 'by', AT: 'at' }[field] ?? field, hue: hueOf(field) };
    if (!t) return { name: space ? middle(address) : address || source, kind: space ? 'not a record here' : 'gone', hue: 0 };
    if (t[0] === 'GROUP') {
      const total = Number(part(t, 'COUNT')?.[1] ?? 0);
      const of = textOf(t, 'OF') ?? address;
      return { name: from ? `${from + 1} to ${Math.min(total, from + this.room(source, address))}` : (textOf(t, 'LABEL') ?? words(of)), kind: waiting(t) ?? (from ? words(address) : String(total)), hue: hueOf(textOf(t, 'OF') ?? address) };
    }
    const picture = textOf(t, 'PICTURE');
    if (address.startsWith('did:')) return { name: whoIs(address, () => t, this.me(source)), kind: textOf(t, 'kind') ?? words(textOf(t, 'OF') ?? ''), hue: hueOf(address), picture };
    const shape = textOf(t, 'OF') ?? (t[0] === 'NODE' ? 'Node' : (CORE[t[0]]?.name ?? t[0]));
    const state = part(t, 'RUN') && textOf(part(t, 'RUN')!, 'STATE');
    if (state) return { name: plainly(titleOf(t)), kind: `${this.kindAt(source, t)?.label ?? words(shape)} · ${state}`, hue: hueOf(shape) };
    return { name: space && titleOf(t) === address ? middle(address) : plainly(titleOf(t)), kind: waiting(t) ?? words(shape), hue: hueOf(shape) };
  }

  links(id: string): Link[] {
    let list = this.cache.get(id);
    if (!list) this.cache.set(id, (list = this.place(id)));
    return list;
  }

  private place(id: string): Link[] {
    if (id === this.root) {
      const { start, copies } = this.setting;
      const ids = start.map((s) => s.id);
      ids.push(...this.sorted());
      if (this.origin) ids.push(...this.empties(this.origin));
      // Measurement only: the same frames again, as frames of their own.
      for (let i = 0; i < copies; i++) ids.push(`${start[i % start.length].id}~${i + 1}`);
      const links = ids.length > 18 ? hex(ids) : ring(ids);
      const pins = new Map(Object.entries(this.mine('', '').pins ?? {}).filter(([i]) => ids.includes(i)));
      return pins.size ? links.map((l) => ({ ...l, ...(pins.has(l.child) ? { x: pins.get(l.child)![0], y: pins.get(l.child)![1] } : {}) })) : links;
    }
    if (this.modeOf(id) !== 'data') return [];
    const { source, address, from, field } = split(id);
    if (this.asleep(source)) return [];
    const t = this.tree(id);
    if (!t || field || split(id).make || split(id).word !== undefined) return [];
    const ids: string[] = [];
    const to = (address: string) => `${source}|${coded(address)}`;
    if (t[0] === 'GROUP') {
      if (!from) ids.push(...this.empties(id));
      const room = this.room(source, address);
      if (from + room < Number(part(t, 'COUNT')?.[1] ?? 0)) ids.push(`${to(address)}@${from + room}`);
      return this.stand(id, source, address, t, ids, t[3].filter((r) => r[0] === 'RECORD').map((r) => String(r[1])));
    } else if (t[0] === 'RECORD') {
      for (const f of t[3]) {
        if (f[0] === 'GROUP') for (const r of f[3]) r[0] === 'REF' && ids.length < 30 && ids.push(to(String(r[1])));
        else if (f[2] && !['CAN', 'HERE'].includes(f[0])) ids.push(to(String(f[1])));
        // Who wrote it is a circle one can go into, where the source knows people.
        else if (f[0] === 'BY' && this.port.open(source, String(f[1]))?.[0] === 'RECORD') ids.push(to(String(f[1])));
        else if (shown(f) && !['OF', 'NAME', 'CAN', 'LAST', 'REFUSAL', 'PENDING', 'RUN', 'PLACES', 'PROOF', 'PICTURE', 'ALIKE'].includes(f[0])) ids.push(`${to(address)}/.${coded(f[0])}`);
      }
      const acts = this.actionsOf(id);
      const params = acts.filter((a) => a.kind === 'edit').flatMap((a) => a.params);
      // What can be written and is empty, or is picked from others.
      for (const p of params) if (p.type === 'ref' || !t[3].some((f) => f[0] === p.name && shown(f))) ids.push(`${to(address)}/.${coded(p.name)}`);
      // What can be tied to it is a group inside it. One that is a list of its own is among the fields.
      for (const a of acts) if (a.kind === 'add' && !params.some((p) => p.name === a.field)) ids.push(to(a.into));
      // And what belongs to it by what its kind says is followed, also for who may only read. Asked when one is here.
      if (this.path.includes(id)) for (const f of this.kindAt(source, t)?.arrange.follow ?? []) {
        const into = tiedTo(f.rel, address);
        if (Number(part(this.port.open(source, into, page(0, 1)) ?? HEAD, 'COUNT')?.[1] ?? 0)) ids.push(to(into));
      }
    } else for (const g of t[3]) if (g[0] === 'GROUP') ids.push(to(textOf(g, 'NAME') ?? ''));
    return this.stand(id, source, address, t, [...new Set(ids)], []);
  }

  // ---- where things stand on a level ----

  /** What is said about a level: by the kind of what is in it, by the level itself, by me. */
  arrangeOf(source: string, address: string): Arrange {
    const g = address ? this.about(source, address) : undefined;
    const level = this.port.open(source, address, HEAD);
    return over(g?.each?.arrange ?? {}, readArrange(level ? part(part(level, 'PLACES') ?? HEAD, 'ARRANGE') : undefined), this.mine(source, address).arrange ?? {});
  }
  private room = (source: string, address: string): number => (address && !this.asleep(source) ? this.arrangeOf(source, address).room : undefined) ?? PAGE;
  /** My own: kept on this device, by the address of the space. */
  private key = (source: string): string => { const t = this.port.open(source, '', HEAD); return `${KEEP}${(t && textOf(t, 'ADDRESS')) ?? source}`; };
  private kept = new Map<string, Record<string, Mine>>();
  mine(source: string, address: string): Mine {
    const key = source ? this.key(source) : `${KEEP}home`;
    let all = this.kept.get(key);
    if (!all) this.kept.set(key, (all = JSON.parse(this.setting.store?.getItem(key) ?? '{}') as Record<string, Mine>));
    return (all[address] ??= {});
  }
  private keep(source: string, address: string, change: (m: Mine) => void): void {
    change(this.mine(source, address));
    const key = source ? this.key(source) : `${KEEP}home`;
    this.setting.store?.setItem(key, JSON.stringify(this.kept.get(key)));
  }
  /** Whether everybody can be told where things stand here: by the CAN of the level. */
  private shares(id: string): boolean {
    const { source, address } = split(id);
    return id !== this.root && !this.mine(source, address).only && this.actionsOf(id).some((a) => a.name === 'place');
  }

  /**
   * The items of a level, with those that stand beside what they belong to, at their places. `ids` are those that
   * are no records: something new, the next page, groups. They have no wish of their own.
   */
  private stand(id: string, source: string, address: string, t: Tree, ids: string[], records: string[]): Link[] {
    const to = (a: string) => `${source}|${coded(a)}`;
    const said = this.arrangeOf(source, address);
    const pins = new Map<string, Spot>();
    for (const p of part(t, 'PLACES')?.[3] ?? []) if (p[0] === 'PLACE') pins.set(to(textOf(p, 'NODE') ?? ''), [Number(part(p, 'X')?.[1] ?? 0), Number(part(p, 'Y')?.[1] ?? 0)]);
    for (const [a, at] of Object.entries(this.mine(source, address).pins ?? {})) pins.set(to(a), at);
    const items: Item[] = [];
    const lines: [string, string][] = [];
    const kids = new Map<string, { n: number; beside: boolean }>();
    const why = new Map<string, string>();
    const { up, down } = this.belongs(source, t, records, said);
    const seen = new Set<string>();
    const add = (a: string, depth: number, by?: string): void => {
      if (seen.has(a)) return;
      seen.add(a);
      const mine = (down.get(a) ?? []).filter((k) => !seen.has(k.id));
      const beside = mine.length > 0 && (this.mine(source, address).beside?.[a] ?? mine.some((k) => depth < k.depth));
      items.push({ id: to(a), by: by && to(by), size: (depth ? 0.78 ** depth : 1) * this.sizeOf(source, a, said, (down.get(a) ?? []).length, why, to(a)) });
      if (by) lines.push([to(by), to(a)]);
      if (mine.length) kids.set(to(a), { n: mine.length, beside });
      if (beside) for (const k of mine) add(k.id, depth + 1, a);
      else hide(mine.map((k) => k.id));
    };
    /** What is inside is not on this level, nor what belongs to that. */
    const hide = (list: string[]): void => { for (const k of list) if (!seen.has(k)) seen.add(k), hide((down.get(k) ?? []).map((x) => x.id)); };
    for (const a of records) if (!up.has(a)) add(a, 0);
    // A circle of things that belong to each other: one of them has to be first.
    for (const a of records) add(a, 0);
    const known = new Set([...ids, ...items.map((i) => i.id)]);
    // What somebody put on this level is on it, whatever it is.
    for (const [p] of pins) {
      const { address: a } = split(p);
      if (known.has(p) || seen.has(a) || !this.port.open(source, a) || a === address) continue;
      items.push({ id: p });
    }
    const more = (i: string) => split(i).from > 0;
    const bare = (l: string[]) => l.map((i): Item => ({ id: i }));
    const all = [...bare(ids.filter((i) => !more(i))), ...items, ...bare(ids.filter(more))];
    const list = all.map((i) => i.id);
    const mode: ModeOf = said.mode ?? 'circles';
    const was = this.stood.get(id);
    const plain = mode === 'circles' && !lines.length && all.every((i) => (i.size ?? 1) === 1);
    let links: Link[];
    let folded: string[] = [];
    if (plain && !was) {
      links = hex(list);
      if (list.some((i) => pins.has(i))) ({ links, folded } = this.fill(all, { mode, pins, was: new Map(links.map((l) => [l.child, [l.x, l.y]])), d: Math.min(0.24, links[0].d) }));
    } else ({ links, folded } = this.fill(all, { mode, pins, was: was?.at, seed: id, d: was?.d }));
    // Only things keep their place while one looks: the fields of a record are in their order. Who went inside, or is on another page, comes back to where it stood.
    if ((records.length || t[0] !== 'RECORD') && !part(t, 'PENDING')) this.stood.set(id, { at: new Map([...(was?.at ?? []), ...links.map((l): [string, Spot] => [l.child, [l.x, l.y]])]), d: links.length ? Math.max(...links.map((l) => l.d)) / Math.max(1, ...all.map((i) => i.size ?? 1)) : (was?.d ?? sizeFor(1)) });
    this.drawn.set(id, { lines, kids, why, folded: folded.length });
    return links;
  }
  /** At the size it had, or smaller when that leaves somebody without a place. */
  private fill(items: Item[], opt: { mode: ModeOf; pins: Map<string, Spot>; was?: Map<string, Spot>; seed?: string; d?: number }) {
    const best = sizeFor(items.reduce((s, i) => s + (i.size ?? 1) ** 2, 0));
    let now = arrange(items, opt);
    for (let d = Math.min(opt.d ?? best, best), i = 0; now.folded.length && i < 6; i++, d *= 0.82) now = arrange(items, { ...opt, d });
    return now;
  }
  /** Bigger by a few steps, and why. */
  private sizeOf(source: string, address: string, said: Arrange, inside: number, why: Map<string, string>, id: string): number {
    if (!said.size) return 1;
    if (said.size === 'count') {
      if (inside) why.set(id, `${inside} inside`);
      return 1 + 0.16 * stepOf(inside);
    }
    const t = this.port.open(source, address);
    const v = Number((t && part(t, said.size)?.[1]) ?? NaN);
    if (Number.isNaN(v)) return 1;
    why.set(id, `${words(said.size).toLowerCase()} ${v}`);
    return 1 + 0.16 * stepOf(v);
  }
  /** Who belongs to whom, by the relations that are followed. A field names what it belongs to; a list names what belongs to it. */
  private belongs(source: string, t: Tree, records: string[], said: Arrange) {
    const up = new Map<string, string>();
    const down = new Map<string, { id: string; depth: number }[]>();
    const here = new Set(records);
    const own = textOf(t, 'OF');
    for (const f of said.follow ?? []) {
      const [kind, field] = [f.rel.slice(0, f.rel.lastIndexOf('.')), f.rel.slice(f.rel.lastIndexOf('.') + 1)];
      const rows = kind === own ? t[3] : (this.port.open(source, kind, page(0, 200))?.[3] ?? []);
      const depth = said.depth ?? f.depth;
      const tie = (a: string, b: string) => { if (a !== b && !up.has(b) && !this.reaches(up, a, b)) up.set(b, a), down.set(a, [...(down.get(a) ?? []), { id: b, depth }]); };
      for (const r of rows) {
        if (r[0] !== 'RECORD') continue;
        const id = String(r[1]);
        const list = r[3].find((c) => c[0] === 'GROUP' && textOf(c, 'NAME') === field);
        if (list) for (const x of list[3]) x[0] === 'REF' && tie(id, String(x[1]));
        else if (textOf(r, field) && (here.has(textOf(r, field)!) || down.has(textOf(r, field)!) || kind !== own)) tie(textOf(r, field)!, id);
      }
    }
    // One that belongs to something that is not here stands by itself.
    for (const [b, a] of up) if (here.has(b) && !here.has(a) && !up.has(a)) up.delete(b);
    return { up, down };
  }
  private reaches(up: Map<string, string>, from: string, to: string): boolean {
    for (let x: string | undefined = from, i = 0; x && i < 50; x = up.get(x), i++) if (x === to) return true;
    return false;
  }

  /** The lines of a level, between two of its items each. */
  lines = (id: string): [string, string][] => { this.links(id); return this.drawn.get(id)?.lines ?? []; };
  /** What belongs to an item, and where that stands. */
  kids(level: string, id: string): { n: number; beside: boolean } | undefined {
    this.links(level);
    return this.drawn.get(level)?.kids.get(id);
  }
  /** What belongs to an item goes beside it, or back into it. Only here, and only for me. */
  toggle(level: string, id: string): void {
    const now = this.kids(level, id);
    if (!now) return;
    const { source, address } = split(level);
    this.keep(source, address, (m) => { (m.beside ??= {})[split(id).address] = !now.beside; });
    this.cache.delete(level);
  }
  /** Whether somebody may take it and put it elsewhere. Fields and empty circles stay where they are. */
  movable(level: string, id: string): boolean {
    const { field, make, word, from } = split(id);
    return this.modeOf(level) === 'data' && !field && !make && word === undefined && !from && !id.includes('/!');
  }
  /** Somebody put an item somewhere: for all, where the level can say so, or for me. */
  move(level: string, id: string, at: Spot): void {
    const { source, address } = split(level);
    const item = level === this.root ? id : split(id).address;
    const spot: Spot = [Math.round(at[0] * 1e4) / 1e4, Math.round(at[1] * 1e4) / 1e4];
    this.stood.get(level)?.at.set(id, spot);
    if (this.shares(level)) this.port.send(source, address, 'place', { node: item, x: spot[0], y: spot[1] });
    else this.keep(level === this.root ? '' : source, level === this.root ? '' : address, (m) => { (m.pins ??= {})[item] = spot; });
    this.cache.delete(level);
  }
  /** Change how a level is arranged: for all, or for me. */
  setArrange(id: string, set: { MODE?: string; DEPTH?: number; BY?: string; ROOM?: number }): void {
    const { source, address } = split(id);
    if (this.shares(id)) this.port.send(source, address, 'arrange', set);
    else this.keep(source, address, (m) => { m.arrange = over(m.arrange ?? {}, { mode: MODES.find((x) => x === set.MODE), depth: set.DEPTH, size: set.BY, room: set.ROOM }); });
    this.tidy(id);
  }
  /** Find better places for all that nobody put somewhere. Nothing does this by itself, and it can be taken back. */
  tidy(id: string): void {
    const now = this.stood.get(id);
    if (now) this.before.set(id, now);
    this.stood.delete(id);
    this.cache.clear();
    this.trees.clear();
    this.told();
  }
  untidy(id: string): void {
    const was = this.before.get(id);
    if (!was) return;
    this.stood.set(id, was);
    this.before.delete(id);
    this.cache.delete(id);
    this.told();
  }
  /** Whether where things stand here is only for me: by choice, or because the place has no way to keep it. */
  arrangement(id: string): { mode: string; depth?: number; room: number; size: string; follows: boolean; only: boolean; can: boolean; undo: boolean; folded: number; pins: number } | undefined {
    const at = this.at(id);
    if (!at || this.modeOf(id) !== 'data' || at.tree?.[0] === 'RECORD') return undefined;
    const { source, address } = at;
    const said = this.arrangeOf(source, address);
    const can = this.actionsOf(id).some((a) => a.name === 'place');
    return { mode: said.mode ?? 'circles', depth: said.depth ?? said.follow?.[0]?.depth, room: said.room ?? PAGE, size: said.size ?? '', follows: Boolean(said.follow?.length), only: !this.shares(id), can, undo: this.before.has(id), folded: this.drawn.get(id)?.folded ?? 0, pins: Object.keys(this.mine(source, address).pins ?? {}).length };
  }
  setOnly(id: string, only: boolean): void {
    const { source, address } = split(id);
    this.keep(source, address, (m) => { m.only = only; if (!only) delete m.pins, delete m.arrange; });
    this.tidy(id);
  }

  /** The spaces, those that are shared first, then by name. */
  private sorted(): string[] {
    const known = [...this.quiet].map((source) => { const t = this.tree(`${source}|`); return { id: `${source}|`, alone: t?.[0] !== 'NEIGHBOURHOOD', name: (t && textOf(t, 'NAME')) ?? '' }; });
    return known.sort((a, b) => Number(a.alone) - Number(b.alone) || a.name.localeCompare(b.name)).map((s) => s.id);
  }
  private empties(id: string): string[] {
    const { source, address } = split(id);
    return this.actionsOf(id).filter((a) => a.kind === 'create').map((a) => `${source}|${coded(address)}/+${coded(a.name)}`);
  }

  hasContent(id: string): boolean {
    return split(id).word !== undefined || (id !== this.root && !split(id).field && !split(id).make && (this.modeOf(id) === 'raw' || (this.modeOf(id) === 'view' && !this.hasLarge(id) && Boolean(this.viewOf(id)))));
  }
}
