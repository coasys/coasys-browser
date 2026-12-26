/**
 * The levels of the prototype: which frame is at which address, how each may be shown, and where its
 * children are. A frame is an address in a source. Which view it gets is decided by what the node
 * says it is (its kind, or the shape a group or record is of) and the `FOR` of the views.
 */
import { applyThemeVars } from '@we/schema-shared';

import type { Ad4mSpaces } from './ad4m/spaces';
import { offered, shut, went } from './can';
import { engine, mountView, open, part, pokeAll, start, textOf, type Tree, watch } from './engine';
import { clip, hueOf, shown, titleOf, waiting, words } from './names';
import type { Content, Link, World } from './plane';
import { hex, ring } from './pack';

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
  /** Other sources beside the spaces, each one circle at level 0: an executor itself, as a node. */
  private beside: string[] = [];
  private unwatch: (() => void)[] = [];
  /** The data of a source changed: labels and children may be others. */
  onChange?: () => void;
  readonly loaded: { ms: number; nodes: number };

  constructor(private copies: number) {
    const t0 = performance.now();
    let nodes = 0;
    for (const s of SOURCES) nodes += engine.addSource(s, file(`data/${s}`));
    for (const v of ['ported/coasys', 'ported/tool-library', 'ported/field-guide', 'polls', 'habits', 'canvas', 'raw', 'record', 'bar']) {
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
  connect(ad4m?: Ad4mSpaces, beside: string[] = []): void {
    if (ad4m !== this.ad4m) this.entered.clear();
    this.ad4m = ad4m;
    for (const f of this.unwatch) f();
    this.beside = beside;
    this.unwatch = beside.map((source) => watch(source, this.changed));
    for (const uuid of this.entered) if (!ad4m?.space(uuid)) this.entered.delete(uuid);
    this.changed();
  }
  /** Whether what a level shows is still there to be asked. */
  has(id: string): boolean {
    const { source } = this.split(id);
    return id === this.root || SOURCES.includes(source) || this.beside.includes(source) || Boolean(this.ad4m?.space(source));
  }
  /** Somebody is here. A space asks its executor for nothing before that: level 0 may hold a hundred. */
  arrived(path: string[]): void {
    for (const id of path) {
      const { source } = this.split(id);
      if (!this.ad4m?.space(source) || this.entered.has(source)) continue;
      this.entered.add(source);
      this.ad4m.follow(source, this.changed);
      this.changed();
    }
  }

  theme(id: string): unknown {
    return this.themes.get(id);
  }

  // ---- addresses: `source|address`, a page of a group as `source|address@from`, a field as `source|address/.name` ----

  private start(id: string) {
    return START.find((s) => s.id === id.replace(/~\d+$/, ''));
  }
  private split(id: string): { source: string; address: string; from: number; field?: string } {
    const [source, rest = ''] = id.replace(/~\d+$/, '').split('|');
    const [whole, field] = rest.split('/.');
    const [address, from] = whole.replace(/#.*$/, '').split('@');
    return { source, address: plain(address), from: Number(from ?? 0), field: field && plain(field) };
  }
  private tree(id: string): Tree | null {
    let t = this.trees.get(id);
    if (t === undefined) {
      const { source, address, from } = this.split(id);
      const isGroup = open(source, '')?.[3].some((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === address);
      t = isGroup ? open(source, address, from, PAGE) : open(source, address);
      this.trees.set(id, t);
    }
    return t;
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
    if (!t || field) return undefined;
    // A shape's view is for the whole group of it; one record gets the view for records.
    const fit = t[0] === 'GROUP' ? this.fits.get(textOf(t, 'OF') ?? '') : this.fits.get(t[0]);
    // Whatever offers actions, or is a node, can be shown by the view for any record: fields, then what can be done.
    return fit ?? (t[0] === 'NODE' || part(t, 'CAN')?.[3].length ? 'record' : undefined);
  }

  modes(id: string): Mode[] {
    if (id === this.root || this.split(id).field) return [];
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

  label(id: string) {
    if (id === this.root) return { name: 'Universe', hue: 277 };
    const put = this.start(id);
    if (put) return { name: put.name, kind: put.note, hue: hueOf(put.id) };
    const { source, address, from, field } = this.split(id);
    const space = this.ad4m?.space(source);
    if (space && !address) return { name: space.handle.name, kind: `${space.handle.sharedUrl ? 'Neighbourhood' : 'Perspective'} · ${middle(space.address.replace(/^.*\//, ''), 18)}`, hue: hueOf(source) };
    if (space && from) {
      // The name of a page is known without its records.
      const total = Number(part(open(source, '')?.[3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === address) ?? ['', null, false, []], 'COUNT')?.[1] ?? from + PAGE);
      return { name: `${from + 1} to ${Math.min(total, from + PAGE)}`, kind: words(address), hue: hueOf(address) };
    }
    const t = this.tree(id);
    if (field && t) return { name: clip(shown(t[3].find((f) => f[0] === field) ?? t), 160), kind: field, hue: hueOf(field) };
    if (!t) return { name: space ? middle(address) : address || source, kind: space ? 'not a record here' : 'gone', hue: 0 };
    if (t[0] === 'GROUP') {
      const total = Number(part(t, 'COUNT')?.[1] ?? 0);
      return { name: from ? `${from + 1} to ${Math.min(total, from + PAGE)}` : (textOf(t, 'LABEL') ?? words(address)), kind: waiting(t) ?? (from ? words(address) : String(total)), hue: hueOf(textOf(t, 'OF') ?? address) };
    }
    const shape = textOf(t, 'OF') ?? (t[0] === 'NODE' ? 'Node' : t[0]);
    return { name: space && titleOf(t) === address ? middle(address) : titleOf(t), kind: waiting(t) ?? words(shape), hue: hueOf(shape) };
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
      // Measurement only: the same frames again, as frames of their own.
      for (let i = 0; i < this.copies; i++) ids.push(`${START[i % START.length].id}~${i + 1}`);
      return ids.length > 18 ? hex(ids) : ring(ids);
    }
    if (this.modeOf(id) !== 'data') return [];
    const { source, address, from, field } = this.split(id);
    if (this.ad4m?.space(source) && !this.entered.has(source)) return [];
    const t = this.tree(id);
    if (!t || field) return [];
    const ids: string[] = [];
    const to = (address: string) => `${source}|${coded(address)}`;
    if (t[0] === 'GROUP') {
      for (const r of t[3]) if (r[0] === 'RECORD') ids.push(to(String(r[1])));
      if (from + PAGE < Number(part(t, 'COUNT')?.[1] ?? 0)) ids.push(`${to(address)}@${from + PAGE}`);
    } else if (t[0] === 'RECORD') {
      for (const f of t[3]) {
        if (f[0] === 'GROUP') for (const r of f[3]) r[0] === 'REF' && ids.length < 30 && ids.push(to(String(r[1])));
        else if (f[2] && f[0] !== 'CAN') ids.push(to(String(f[1])));
        else if (shown(f) && !['OF', 'CAN', 'LAST', 'REFUSAL', 'PENDING'].includes(f[0])) ids.push(`${to(address)}/.${coded(f[0])}`);
      }
    } else for (const g of t[3]) if (g[0] === 'GROUP') ids.push(to(textOf(g, 'NAME') ?? ''));
    return hex([...new Set(ids)]);
  }

  hasContent(id: string): boolean {
    return id !== this.root && !this.split(id).field && (this.modeOf(id) === 'raw' || (this.modeOf(id) === 'view' && Boolean(this.viewOf(id))));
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
      const page = this.tree(id)?.[0] === 'GROUP';
      const show = () => m.session.provide('raw', clip(engine.open(source, address, page ? from : undefined, page ? PAGE : undefined) ?? '', 200_000));
      show();
      m.session.flush();
      const stop = watch(source, show);
      return { setLive: m.setLive, dispose: () => (stop(), m.dispose()) };
    }
    const view = this.viewOf(id)!;
    // A view over an executor's space asks for whole shapes while it is there.
    if (space && view !== 'record') space.views++;
    // What somebody typed into the form of an action, by action and field. Kept here, never in a source.
    const typed = new Map<string, Record<string, unknown>>();
    let show = (): void => {};
    const forms = {
      'form.set': (action: string, field: string, value: unknown) => {
        typed.set(action, { ...typed.get(action), [field]: value });
        show();
      },
      'form.sent': (action: string) => {
        typed.delete(action);
        show();
      },
    };
    const mounted = mountView(el, view, source, this.ad4m && space ? this.ad4m.host(source, files[`../../trees/host/${view.replace('ported/', '')}.tree`]) : (files[`../../trees/host/${source}.tree`] ?? ''), '', { ...PRESENCE, ...forms });
    const m = space && view !== 'record' ? { ...mounted, dispose: () => (space.views--, mounted.dispose()) } : mounted;
    if (view === 'record') {
      show = () => {
        const t = open(source, address);
        const name = (r: Tree) => titleOf(open(source, String(r[1])) ?? r);
        const many = (t?.[3] ?? []).filter((g) => g[0] === 'GROUP' && part(g, 'REF')).map((g) => ({ name: textOf(g, 'NAME') ?? '', value: g[3].filter((r) => r[0] === 'REF').slice(0, 30).map(name).join(', ') }));
        // The groups of a node, by their count or by why there is none.
        const groups = (t?.[3] ?? []).filter((g) => g[0] === 'GROUP' && !part(g, 'REF') && t?.[0] !== 'GROUP').map((g) => ({ name: textOf(g, 'LABEL') ?? textOf(g, 'NAME') ?? '', value: waiting(g) ?? String(part(g, 'COUNT')?.[1] ?? '') }));
        const fields = (t?.[3] ?? []).filter((f) => shown(f) && !['OF', 'CAN', 'NAME', 'LABEL', 'COUNT', 'FROM', 'RECORD', 'LAST'].includes(f[0])).map((f) => ({ name: f[0], value: f[2] ? name(f) : clip(shown(f), 2000) }));
        const rows = (t?.[0] === 'GROUP' ? t[3] : []).filter((r) => r[0] === 'RECORD').slice(0, 40).map((r, i) => ({ name: String(i + 1), value: titleOf(r) }));
        const actions = t ? offered(t).map((a) => ({ ...a, values: typed.get(a.name) ?? {}, params: a.params.map((p) => ({ ...p, value: String(typed.get(a.name)?.[p.name] ?? '') })) })) : [];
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
