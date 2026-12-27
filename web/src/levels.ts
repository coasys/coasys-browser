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
import { clip, hueOf, plainly, shown, TITLES, titleOf, waiting, words } from './names';
import { hex, ring } from './pack';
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
  /** Measurement only: so many circles of the start once more. */
  copies: number;
  /** Views that read nothing but the records of the space they are in, so that any space with their shapes can have them. */
  forSpaces: string[];
  /** The view that is for a shape or a kind of node, and the shapes a view asks for. */
  fits(what: string): string | undefined;
  asks(view: string): string[];
}
export const PAGE = 18;

/** One kind of thing that can be made at a level now, and how it is asked for. `at` is where it was let go. */
export interface Kind { key: string; label: string; whatFor: string; hue: number; ask(done?: (id: string) => void): Ask }
export interface Tray { make: Kind[]; say: string }
/** A place as the panel beside it shows it. */
export interface About { name: string; kind: string; whatFor: string; fields: { id: string; label: string; value: string; whatFor: string; restart: boolean; write: boolean; note: string }[]; kept?: { who: string; what: string }; missing: string[]; guessed: boolean }

/** How a core kind looks. There are no other kinds, and nothing else decides it. */
const LOOKS: Record<string, string> = { PERSPECTIVE: 'closed', NEIGHBOURHOOD: 'ring', GROUP: 'soft', RECORD: 'card', EXPRESSION: 'card', LANGUAGE: 'card' };
/** Kinds of action that have a place of their own, and are not on the rim. */
const PLACED = ['create', 'edit', 'add', 'put', 'take', 'place'];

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

export class Levels {
  root = 'home';
  private mode = new Map<string, Mode>();
  private cache = new Map<string, Link[]>();
  private trees = new Map<string, Tree | null>();
  private said = new Map<string, Description | null>();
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

  constructor(private port: Port, private setting: Setting) {
    for (const s of setting.sources) port.watch(s, this.changed);
  }
  private changed = (): void => {
    this.cache.clear();
    this.trees.clear();
    this.said.clear();
    this.onChange?.();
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
  private follow(source: string): void {
    if (!this.watched.has(source)) this.watched.set(source, this.port.watch(source, this.changed));
  }
  /** Whether what a level shows is still there to be asked. */
  has(id: string): boolean {
    const { source } = split(id);
    return id === this.root || this.setting.sources.includes(source) || this.beside.includes(source) || this.quiet.has(source);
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
      t = this.port.open(source, address, address ? page(from, PAGE) : this.asleep(source) ? HEAD : undefined);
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
  private me(source: string): string | undefined {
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
      fields: own.map((f) => { const it = `${id}/.${coded(f.name)}`; return { id: it, label: f.label, value: value(f), whatFor: f.whatFor, restart: f.restart, write: Boolean(this.edits(id, f.name)), note: this.noted(it)?.kind ?? '' }; }),
      kept: d.kept && { who: CORE[d.kept.by]?.name ?? d.kept.by, what: d.kept.what },
    };
  }
  private nameOf = (source: string, address: string): string => { const t = this.port.open(source, address); return t && !part(t, 'PENDING') ? plainly(titleOf(t)) : middle(address); };

  /** A name for an agent, when the place knows one. */
  private person(source: string, did: string): string {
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
      id, title: action.label, params, now, confirm: action.confirm, secret: params.some((p) => p.secret), picks: this.picks(source), makes: action.kind === 'create',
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
          this.onChange?.();
        });
        this.onChange?.();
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
  /** What else is offered at the level one is in: on its rim, not as circles. */
  rim(id: string): Rim | undefined {
    const { source, address, field, make } = split(id);
    if (id === this.root || field || make || this.modeOf(id) !== 'data') return undefined;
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
    return fit ?? (t[0] === 'NODE' || part(t, 'CAN')?.[3].length ? 'record' : undefined);
  }

  modes(id: string): Mode[] {
    if (id === this.root || split(id).field || split(id).make || split(id).word !== undefined) return [];
    return this.viewOf(id) ? ['view', 'data', 'raw'] : ['data', 'raw'];
  }
  modeOf(id: string): Mode {
    const set = this.mode.get(id);
    if (set) return set;
    return this.start(id)?.view ? 'view' : 'data';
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
    // The colour a place or a kind of thing says it has.
    const colour = this.asleep(source) ? undefined : address ? this.kindAt(source, t)?.colour : (part(t, 'COLOUR')?.[1] as number | undefined);
    const members = t[3].filter((m) => m[0] === 'MEMBER');
    return {
      ...plain, look, ...(typeof colour === 'number' ? { hue: colour } : {}),
      ...(members.length ? { faces: members.map((m) => ({ name: textOf(m, 'NAME') ?? '', hue: hueOf(String(m[1])) })) } : {}),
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
      const total = Number(part(this.tree(`${source}|`)?.[3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === address) ?? ['', null, false, []], 'COUNT')?.[1] ?? from + PAGE);
      return { name: `${from + 1} to ${Math.min(total, from + PAGE)}`, kind: words(address), hue: hueOf(address) };
    }
    const t = this.tree(id);
    if (field && t && this.edits(id, field)) {
      const { param } = this.edits(id, field)!;
      const f = t[3].find((c) => c[0] === field);
      if (!f || f[2]) return { name: param.label, kind: f ? 'change' : param.many && part(t, 'GROUP') ? 'choose' : undefined, hue: hueOf(field), tone: 'empty' };
      return { name: clip(plainly(shown(f)), 160), kind: field, hue: hueOf(field), tone: 'written' };
    }
    if (field && t) return { name: field === 'BY' ? this.person(source, shown(t[3].find((f) => f[0] === field) ?? t)) : clip(plainly(shown(t[3].find((f) => f[0] === field) ?? t)), 160), kind: { BY: 'by', AT: 'at' }[field] ?? field, hue: hueOf(field) };
    if (!t) return { name: space ? middle(address) : address || source, kind: space ? 'not a record here' : 'gone', hue: 0 };
    if (t[0] === 'GROUP') {
      const total = Number(part(t, 'COUNT')?.[1] ?? 0);
      const of = textOf(t, 'OF') ?? address;
      return { name: from ? `${from + 1} to ${Math.min(total, from + PAGE)}` : (textOf(t, 'LABEL') ?? words(of)), kind: waiting(t) ?? (from ? words(address) : String(total)), hue: hueOf(textOf(t, 'OF') ?? address) };
    }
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
      for (const s of this.beside) ids.push(`${s}|`);
      ids.push(...this.sorted());
      if (this.origin) ids.push(...this.empties(this.origin));
      // Measurement only: the same frames again, as frames of their own.
      for (let i = 0; i < copies; i++) ids.push(`${start[i % start.length].id}~${i + 1}`);
      return ids.length > 18 ? hex(ids) : ring(ids);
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
      for (const r of t[3]) if (r[0] === 'RECORD') ids.push(to(String(r[1])));
      if (from + PAGE < Number(part(t, 'COUNT')?.[1] ?? 0)) ids.push(`${to(address)}@${from + PAGE}`);
    } else if (t[0] === 'RECORD') {
      for (const f of t[3]) {
        if (f[0] === 'GROUP') for (const r of f[3]) r[0] === 'REF' && ids.length < 30 && ids.push(to(String(r[1])));
        else if (f[2] && f[0] !== 'CAN') ids.push(to(String(f[1])));
        else if (shown(f) && !['OF', 'NAME', 'CAN', 'LAST', 'REFUSAL', 'PENDING', 'RUN', 'PLACES', 'PROOF'].includes(f[0])) ids.push(`${to(address)}/.${coded(f[0])}`);
      }
      const acts = this.actionsOf(id);
      const params = acts.filter((a) => a.kind === 'edit').flatMap((a) => a.params);
      // What can be written and is empty, or is picked from others.
      for (const p of params) if (p.type === 'ref' || !t[3].some((f) => f[0] === p.name && shown(f))) ids.push(`${to(address)}/.${coded(p.name)}`);
      // What can be tied to it is a group inside it. One that is a list of its own is among the fields.
      for (const a of acts) if (a.kind === 'add' && !params.some((p) => p.name === a.field)) ids.push(to(a.into));
    } else for (const g of t[3]) if (g[0] === 'GROUP') ids.push(to(textOf(g, 'NAME') ?? ''));
    return hex([...new Set(ids)]);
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
    return split(id).word !== undefined || (id !== this.root && !split(id).field && !split(id).make && (this.modeOf(id) === 'raw' || (this.modeOf(id) === 'view' && Boolean(this.viewOf(id)))));
  }
}
