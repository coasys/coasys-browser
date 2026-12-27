/**
 * The levels of the prototype: which frame is at which address, how each may be shown, and where its
 * children are. A frame is an address in a source. Which view it gets is decided by what the node
 * says it is (its kind, or the shape a group or record is of) and the `FOR` of the views.
 */
import { applyThemeVars } from '@we/schema-shared';

import type { Ad4mSpaces } from './ad4m/spaces';
import { type Offered, offered, type Param, shut, went } from './can';
import { answerTo, engine, mountView, open, page, part, pokeAll, send, start, textOf, type Tree, watch } from './engine';
import { type Ask, type Picks, refusalText, type Rim } from './hands';
import type { Place } from './side';
import { clip, hueOf, shown, titleOf, plainly, TITLES, waiting, words } from './names';
import type { Content, Link, World } from './plane';
import { hex, ring } from './pack';
import { node } from './tree';

const files = import.meta.glob<string>('../../trees/**/*.tree', { query: '?raw', import: 'default', eager: true });
const file = (name: string): string => {
  const text = files[`../../trees/${name}.tree`];
  if (text === undefined) throw new Error(`no tree ${name}`);
  return text;
};

export type Mode = 'view' | 'data' | 'raw';

/** Level 0: what is beside each other at the start. Its links say where, and how big. */
const START: { id: string; name: string; theme?: string; view?: string; note: string }[] = [
  { id: 'coasys|', name: 'Lantern Commons', theme: 'glow', view: 'ported/coasys', note: 'The Coasys app’s space' },
  { id: 'coasys|#canvas', name: 'Tree canvas', theme: 'glow', view: 'canvas', note: 'What Lantern Commons knows' },
  { id: 'tool-library|', name: 'Elm Road Tools', theme: 'workshop', view: 'ported/tool-library', note: 'Tool Library' },
  { id: 'field-guide|', name: 'Field Guide', theme: 'moss', view: 'ported/field-guide', note: 'Field Guide' },
  { id: 'circle|Poll', name: 'Polls', view: 'polls', note: 'New, written as a tree' },
  { id: 'circle|Habit', name: 'Habits', view: 'habits', note: 'New, written as a tree' },
];
/** Views say where their reader is. Nobody else is here to be told. */
const PRESENCE = { 'modules.live.setWhere': () => null, 'modules.feed.watchFeed': () => null };
const SOURCES = ['coasys', 'tool-library', 'field-guide', 'circle'];
const PAGE = 18;
/** Ported templates that read nothing but the records of the space they are in. */
const FOR_SPACES = ['ported/tool-library', 'ported/field-guide'];

/** An address inside a level's id: the signs that ids are cut at are written as codes. */
const CODES: Record<string, string> = { '%': '%25', '|': '%7C', '@': '%40', '~': '%7E', '#': '%23', '/': '%2F' };
const coded = (address: string): string => address.replace(/[%|@~#/]/g, (c) => CODES[c]);
const plain = (text: string): string => text.replace(/%(25|7C|40|7E|23|2F)/g, (_, c: string) => String.fromCharCode(parseInt(c, 16)));

/** An address with its middle left out: enough to tell two apart. */
const middle = (s: string, most = 44): string => (s.length > most ? `${s.slice(0, most - 9)}…${s.slice(-8)}` : s);

export class Levels implements World {
  root = 'home';
  private mode = new Map<string, Mode>();
  private cache = new Map<string, Link[]>();
  private trees = new Map<string, Tree | null>();
  private themes = new Map<string, unknown>();
  private fits = new Map<string, string>();
  /** The spaces of an AD4M executor, once connected, and those somebody has been in. */
  private ad4m?: Ad4mSpaces;
  private entered = new Set<string>();
  private followed = new Set<string>();
  /** Other sources beside the spaces, each one circle at level 0: an executor itself, as a node. */
  private beside: string[] = [];
  /** The group whose empty circles stand at level 0 too: where a new space is made. */
  private origin = '';
  /** What was sent from a circle, until the answer has been seen. */
  private sent = new Map<string, { refused?: string }>();
  private unwatch: (() => void)[] = [];
  /** Something was refused: what was typed goes back to the circle it was typed in. */
  onRefused?: (id: string, values: Record<string, unknown>, params: Param[]) => void;
  /** A level is not there any more, by the hand of who is in it. */
  onGone?: (id: string) => void;
  press?: (path: string[]) => boolean;
  /** The data of a source changed: labels and children may be others. */
  onChange?: () => void;
  readonly loaded: { ms: number; nodes: number };

  constructor(private copies: number) {
    const t0 = performance.now();
    let nodes = 0;
    for (const s of SOURCES) nodes += engine.addSource(s, file(`data/${s}`));
    for (const v of ['ported/coasys', 'ported/tool-library', 'ported/field-guide', 'polls', 'habits', 'canvas', 'raw', 'record', 'bar', 'chat', 'call']) {
      nodes += engine.addView(v, file(v));
      for (const f of engine.fits(v)) if (!['*', 'NEIGHBOURHOOD', 'BAR'].includes(f)) this.fits.set(f, v);
    }
    for (const t of ['glow', 'moss', 'workshop']) this.themes.set(t, JSON.parse(engine.read(file(`themes/${t}`))));
    this.loaded = { ms: performance.now() - t0, nodes };
    for (const s of SOURCES) watch(s, this.changed);
  }
  private changed = (): void => {
    this.cache.clear();
    this.trees.clear();
    this.onChange?.();
  };

  /** Put the spaces of an executor beside the test data; without one they go. Also when one came, went or was renamed. */
  connect(ad4m?: Ad4mSpaces, beside: string[] = [], origin = ''): void {
    this.origin = ad4m ? origin : '';
    if (ad4m !== this.ad4m) this.entered.clear(), this.followed.clear();
    this.ad4m = ad4m;
    for (const f of this.unwatch) f();
    this.beside = beside;
    this.unwatch = beside.map((source) => watch(source, this.changed));
    for (const uuid of this.entered) if (!ad4m?.space(uuid)) this.entered.delete(uuid), this.followed.delete(uuid);
    this.changed();
  }
  /** Whether what a level shows is still there to be asked. */
  has(id: string): boolean {
    const { source } = this.split(id);
    return id === this.root || SOURCES.includes(source) || this.beside.includes(source) || Boolean(this.ad4m?.space(source));
  }
  /** Where somebody was last, by source, and when it was left. */
  private was = new Map<string, number>();
  /** A space nobody has been in for some minutes is a plain circle again, so that nothing asks it for its content. */
  leave = (path: string[], after = 3 * 60_000): void => {
    const here = new Set(path.map((id) => this.split(id).source));
    for (const source of this.entered) {
      if (here.has(source)) this.was.delete(source);
      else if (!this.was.has(source)) this.was.set(source, Date.now());
      else if (Date.now() - this.was.get(source)! >= after) {
        this.entered.delete(source);
        this.was.delete(source);
        this.changed();
      }
    }
  };
  /** Somebody is here. A space asks its executor for nothing before that: level 0 may hold a hundred. */
  arrived(path: string[]): void {
    for (const id of path) {
      const { source } = this.split(id);
      if (!this.ad4m?.space(source) || this.entered.has(source)) continue;
      this.entered.add(source);
      if (!this.followed.has(source)) this.ad4m.follow(source, this.changed);
      this.followed.add(source);
      this.changed();
    }
  }

  theme(id: string): unknown {
    return this.themes.get(id);
  }

  // ---- addresses: `source|address`, a page of a group as `source|address@from`, a field as `source|address/.name`, an empty circle as `source|address/+action` ----

  private start(id: string) {
    return START.find((s) => s.id === id.replace(/~\d+$/, ''));
  }
  private split(id: string): { source: string; address: string; from: number; field?: string; make?: string } {
    const [source, rest = ''] = id.replace(/~\d+$/, '').split('|');
    const [before, make] = rest.split('/+');
    const [whole, field] = before.split('/.');
    const [address, from] = whole.replace(/#.*$/, '').split('@');
    return { source, address: plain(address), from: Number(from ?? 0), field: field && plain(field), make: make && plain(make) };
  }
  private tree(id: string): Tree | null {
    let t = this.trees.get(id);
    if (t === undefined) {
      const { source, address, from } = this.split(id);
      // A group is asked for as a page. Whatever is not one takes no notice.
      t = address ? open(source, address, page(from, PAGE)) : open(source, '');
      this.trees.set(id, t);
    }
    return t;
  }

  /** A level as a node somebody is at: what panels beside it are about. A field and an empty circle are none. */
  at(id: string): Place | undefined {
    const { source, address, field, make } = this.split(id);
    if (id === this.root || field || make || (this.ad4m?.space(source) && !this.entered.has(source))) return undefined;
    return { id, source, address, tree: this.tree(id), name: this.label(id).name, me: this.ad4m?.me };
  }

  media = (source: string, room: string, carries: string[], own: MediaStream) => (this.ad4m ? this.ad4m.media(source, room, carries, own) : Promise.reject(new Error('nothing here carries a call')));

  // ---- what can be done, in the circle it is about ----

  private actionsOf(id: string): Offered[] {
    const { address } = this.split(id);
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
    const t = open(source, p.of, page(0, 50, ...(words ? [node('TEXT', words)] : [])));
    if (!t || part(t, 'PENDING')) return undefined;
    return { list: t[3].filter((r) => r[0] === 'RECORD').map((r) => ({ value: String(r[1]), label: titleOf(r) })), total: Number(part(t, 'COUNT')?.[1] ?? 0) };
  };
  private asking(id: string, source: string, address: string, action: Offered, params: Param[], now: Record<string, unknown> = {}): Ask {
    return {
      id, title: action.label, params, now, confirm: action.confirm, secret: params.some((p) => p.secret), picks: this.picks(source), makes: action.kind === 'create',
      send: (values) => {
        const answer = send(source, address, action.name, values);
        if (answer[0] !== 'RECEIPT') return refusalText(answer);
        const sent: { refused?: string } = {};
        this.sent.set(id, sent);
        void answerTo(source, answer).then((how) => {
          // Something else was sent from there since.
          if (this.sent.get(id) !== sent) return;
          if (how && how.state !== 'done') {
            sent.refused = how.text;
            this.onRefused?.(id, values, params);
          } else {
            this.sent.delete(id);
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
    const { source, address, field, make } = this.split(id);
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
    const { source, address, field, make } = this.split(id);
    if (id === this.root || field || make || this.modeOf(id) !== 'data') return undefined;
    const acts = this.actionsOf(id).filter((a) => !['create', 'edit', 'add', 'put', 'take'].includes(a.kind));
    return acts.length ? { id, note: this.rimNote(id), acts: acts.map((a) => ({ ...this.asking(`${id}/!${a.name}`, source, address, a, a.params), danger: a.kind === 'delete' || Boolean(a.confirm) })) } : undefined;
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
  private viewOf(id: string): string | undefined {
    const put = this.start(id)?.view;
    if (put || id === this.root) return put;
    const { source, address, field } = this.split(id);
    const space = this.ad4m?.space(source);
    if (space && !address) {
      const names = space.shapeNames();
      return FOR_SPACES.find((v) => engine.asks(v).every((s) => names.has(s)));
    }
    const t = this.tree(id);
    if (!t || field || this.split(id).make) return undefined;
    // A shape's view is for the whole group of it; one record gets the view for records.
    const fit = t[0] === 'GROUP' ? this.fits.get(textOf(t, 'OF') ?? '') : this.fits.get(t[0]);
    // Whatever offers actions, or is a node, can be shown by the view for any record: fields, then what can be done.
    return fit ?? (t[0] === 'NODE' || part(t, 'CAN')?.[3].length ? 'record' : undefined);
  }

  modes(id: string): Mode[] {
    if (id === this.root || this.split(id).field || this.split(id).make) return [];
    return this.viewOf(id) ? ['view', 'data', 'raw'] : ['data', 'raw'];
  }
  modeOf(id: string): Mode {
    const set = this.mode.get(id);
    if (set) return set;
    return this.start(id) ? 'view' : 'data';
  }
  setMode(id: string, mode: Mode): void {
    this.mode.set(id, mode);
    this.cache.delete(id);
  }

  label(id: string): { name: string; kind?: string; hue: number; tone?: string } {
    const note = this.noted(id);
    return note ? { ...this.plainLabel(id), ...note } : this.plainLabel(id);
  }
  private plainLabel(id: string): { name: string; kind?: string; hue: number; tone?: string } {
    if (id === this.root) return { name: 'Universe', hue: 277 };
    const put = this.start(id);
    if (put) return { name: put.name, kind: put.note, hue: hueOf(put.id) };
    const { source, address, from, field, make } = this.split(id);
    if (make) return { name: this.actionsOf(id).find((a) => a.name === make)?.label ?? make, hue: hueOf(address), tone: 'empty' };
    const space = this.ad4m?.space(source);
    if (space && !address) return { name: space.handle.name, kind: `${space.kind} · ${middle(space.address.replace(/^.*\//, ''), 18)}`, hue: hueOf(source) };
    if (space && from) {
      // The name of a page is known without its records.
      const total = Number(part(open(source, '')?.[3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === address) ?? ['', null, false, []], 'COUNT')?.[1] ?? from + PAGE);
      return { name: `${from + 1} to ${Math.min(total, from + PAGE)}`, kind: words(address), hue: hueOf(address) };
    }
    const t = this.tree(id);
    if (field && t && this.edits(id, field)) {
      const { param } = this.edits(id, field)!;
      const f = t[3].find((c) => c[0] === field);
      if (!f || f[2]) return { name: param.label, kind: f ? 'change' : param.many && part(t, 'GROUP') ? 'choose' : undefined, hue: hueOf(field), tone: 'empty' };
      return { name: clip(plainly(shown(f)), 160), kind: field, hue: hueOf(field), tone: 'written' };
    }
    if (field && t) return { name: clip(plainly(shown(t[3].find((f) => f[0] === field) ?? t)), 160), kind: { BY: 'by', AT: 'at' }[field] ?? field, hue: hueOf(field) };
    if (!t) return { name: space ? middle(address) : address || source, kind: space ? 'not a record here' : 'gone', hue: 0 };
    if (t[0] === 'GROUP') {
      const total = Number(part(t, 'COUNT')?.[1] ?? 0);
      const of = textOf(t, 'OF') ?? address;
      return { name: from ? `${from + 1} to ${Math.min(total, from + PAGE)}` : (textOf(t, 'LABEL') ?? words(of)), kind: waiting(t) ?? (from ? words(address) : String(total)), hue: hueOf(textOf(t, 'OF') ?? address) };
    }
    const shape = textOf(t, 'OF') ?? (t[0] === 'NODE' ? 'Node' : t[0]);
    return { name: space && titleOf(t) === address ? middle(address) : plainly(titleOf(t)), kind: waiting(t) ?? words(shape), hue: hueOf(shape) };
  }

  links(id: string): Link[] {
    let list = this.cache.get(id);
    if (!list) this.cache.set(id, (list = this.place(id)));
    return list;
  }

  private place(id: string): Link[] {
    if (id === this.root) {
      const ids = START.map((s) => s.id);
      for (const s of this.beside) ids.push(`${s}|`);
      for (const s of this.ad4m?.list() ?? []) ids.push(`${s.handle.uuid}|`);
      if (this.origin) ids.push(...this.empties(this.origin));
      // Measurement only: the same frames again, as frames of their own.
      for (let i = 0; i < this.copies; i++) ids.push(`${START[i % START.length].id}~${i + 1}`);
      return ids.length > 18 ? hex(ids) : ring(ids);
    }
    if (this.modeOf(id) !== 'data') return [];
    const { source, address, from, field } = this.split(id);
    if (this.ad4m?.space(source) && !this.entered.has(source)) return [];
    const t = this.tree(id);
    if (!t || field || this.split(id).make) return [];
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
        else if (shown(f) && !['OF', 'NAME', 'CAN', 'LAST', 'REFUSAL', 'PENDING'].includes(f[0])) ids.push(`${to(address)}/.${coded(f[0])}`);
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

  private empties(id: string): string[] {
    const { source, address } = this.split(id);
    return this.actionsOf(id).filter((a) => a.kind === 'create').map((a) => `${source}|${coded(address)}/+${coded(a.name)}`);
  }

  hasContent(id: string): boolean {
    return id !== this.root && !this.split(id).field && !this.split(id).make && (this.modeOf(id) === 'raw' || (this.modeOf(id) === 'view' && Boolean(this.viewOf(id))));
  }

  mount(id: string, el: HTMLElement): Content {
    const { source, address, from } = this.split(id);
    const mode = this.modeOf(id);
    const space = this.ad4m?.space(source);
    const theme = START.find((s) => s.theme && (space ? mode === 'view' && !address && s.view === this.viewOf(id) : s.id.startsWith(`${source}|`)))?.theme ?? 'glow';
    applyThemeVars(el, this.themes.get(theme) as never, { crossFade: false });
    if (mode === 'raw') {
      const m = mountView(el, 'raw', source, '', '');
      // A group is printed as the page of it that this level is.
      const ask = this.tree(id)?.[0] === 'GROUP' ? `ASK ( FROM ${from}, LIMIT ${PAGE} )` : undefined;
      const show = () => m.session.provide('raw', clip(engine.open(source, address, ask) ?? '', 200_000));
      show();
      m.session.flush();
      const stop = watch(source, show);
      return { setLive: m.setLive, dispose: () => (stop(), m.dispose()) };
    }
    const view = this.viewOf(id)!;
    // What somebody typed into the form of an action, by action and field. Kept here, never in a source.
    const typed = new Map<string, Record<string, unknown>>();
    const busy = new Set<string>();
    let show = (): void => {};
    const forms = {
      'form.set': (action: string, field: string, value: unknown) => {
        typed.set(action, { ...typed.get(action), [field]: value });
        show();
      },
      'form.sending': (action: string) => (busy.add(action), show()),
      // What was typed is let go when it is saved, and not before.
      'form.sent': (action: string) => (busy.delete(action), typed.delete(action), show()),
      'form.refused': (action: string) => (busy.delete(action), show()),
    };
    const m = mountView(el, view, source, this.ad4m && space ? this.ad4m.host(source, files[`../../trees/host/${view.replace('ported/', '')}.tree`]) : (files[`../../trees/host/${source}.tree`] ?? ''), '', { ...PRESENCE, ...forms });
    if (view === 'record') {
      show = () => {
        const t = open(source, address, page(0, 40));
        const name = (r: Tree) => titleOf(open(source, String(r[1])) ?? r);
        const many = (t?.[3] ?? []).filter((g) => g[0] === 'GROUP' && part(g, 'REF')).map((g) => ({ name: textOf(g, 'NAME') ?? '', value: g[3].filter((r) => r[0] === 'REF').slice(0, 30).map(name).join(', ') }));
        // The groups of a node, by their count or by why there is none.
        const groups = (t?.[3] ?? []).filter((g) => g[0] === 'GROUP' && !part(g, 'REF') && t?.[0] !== 'GROUP').map((g) => ({ name: textOf(g, 'LABEL') ?? textOf(g, 'NAME') ?? '', value: waiting(g) ?? String(part(g, 'COUNT')?.[1] ?? '') }));
        const fields = (t?.[3] ?? []).filter((f) => shown(f) && !['OF', 'CAN', 'NAME', 'LABEL', 'COUNT', 'FROM', 'RECORD', 'LAST'].includes(f[0])).map((f) => ({ name: f[0], value: f[2] ? name(f) : clip(shown(f), 2000) }));
        const rows = (t?.[0] === 'GROUP' ? t[3] : []).filter((r) => r[0] === 'RECORD').slice(0, 40).map((r, i) => ({ name: String(i + 1), value: titleOf(r) }));
        const actions = t ? offered(t).map((a) => ({ ...a, busy: busy.has(a.name), values: typed.get(a.name) ?? {}, params: a.params.map((p) => ({ ...p, value: String(typed.get(a.name)?.[p.name] ?? '') })) })) : [];
        m.session.provide('record', { at: address, kind: words((t && (textOf(t, 'OF') ?? (t[0] === 'NODE' ? 'Node' : ''))) ?? ''), title: t ? (textOf(t, 'LABEL') ?? titleOf(t)) : '', fields: [...fields, ...groups, ...many, ...rows], actions, closed: t ? shut(t) : [], last: (t && went(t)) ?? null });
      };
      show();
      m.session.flush();
      const stop = watch(source, show);
      return { setLive: m.setLive, dispose: () => (stop(), m.dispose()) };
    }
    return m;
  }

  /** One record of every source changes, as if somebody else had written it. Every live view looks. */
  disturb = (): void => {
    this.turn++;
    const say = (source: string, address: string, field: string, text: string) => {
      engine.act(source, `EMIT ( UPDATE ${address} ( ${field} ${JSON.stringify(text)} ) )`);
      pokeAll(source);
    };
    say('coasys', 'call-0', 'title', `Weekly, 22 December (${this.turn})`);
    say('coasys', 'action-0-0-0', 'title', `Call the roofer (${this.turn})`);
    say('tool-library', 'item-drill', 'description', `18V, two batteries, ${this.turn} bits.`);
    say('field-guide', 'species-otter', 'description', `Seen ${this.turn} times.`);
    say('circle', 'p1', 'question', `Shall we meet outside next week? (${this.turn})`);
    say('circle', 'h1', 'name', `Walk before noon (${this.turn})`);
  };
  private turn = 0;
}

export async function levels(copies: number): Promise<Levels> {
  await start();
  return new Levels(copies);
}
