/** What the plane shows: the levels, over the engine's sources, with the test scenario at the start and views mounted in them. */
import { componentsView } from '../components/page';
import { libraries } from '../components/registry';
import { addPort, addView, answerTo, engine, pokeAll, open, send, start, trust, watch, watchKey } from '../engine/engine';
import { Connections } from '../map/connect';
import { clip, plainly, titleOf } from '../kinds/names';
import { Levels } from './levels';
import { MACHINES, mount, mountCard, sheets } from './mount';
import type { Page } from '../kinds/describe';
import type { Content, World } from './plane';
import { MemorySpace } from './memory';
import { disturb, EXAMPLE, HELD, SOURCES, START } from './scenario';
import { part, textOf, type Tree } from '../engine/tree';
import { file, names } from '../engine/trees';
import { coded, split } from './levels';
import { type Way as Below, wayBelow } from '../map/below';
import { offered } from '../engine/can';
import { branch } from '../map/byhand';
import { SPOTS } from '../map/spots';
import { type Step, Undo } from '../panels/undo';
import { Views } from '../kinds/views';

export type { Mode } from './levels';

const VIEWS = ['ported/coasys', 'ported/tool-library', 'ported/field-guide', 'polls', 'habits', 'components', 'canvas', 'raw', 'record', 'bar', 'chat', 'call', 'callbar'];
/** Views for one kind of thing, as a card. Which kind and which size stands in each. */
const FRAGMENTS = names('fragments/');
/** Views a node could bring for things of its own. */
const NODES = names('node/');
/** The one map for all is how a space is looked at. The four arrangements and the levels for kinds from before are behind this switch, until it is decided. */
export const ONE = localStorage.getItem('ways') !== 'old';
const THEMES = ['glow-dark', 'glow-light', 'glow', 'moss', 'workshop'];

export class Shown extends Levels implements World {
  readonly disturb = disturb;
  readonly brings: Views;
  readonly connections: Connections;
  /** What was done here by hand, to be taken back. All that a hand sends goes through it. */
  readonly undo: Undo;
  /** What there is to take back is another now, and that a thing was deleted. Set by who shows it. */
  onUndo?: () => void;
  onDeleted?: (source: string, step: Step) => void;

  private constructor(copies: number, private views: Map<string, string>, private cards: Map<string, string>, private themes: Map<string, unknown>, readonly loaded: { ms: number; nodes: number }, node: string) {
    const brings = new Views({ tree: (t) => JSON.parse(engine.tree(t)) as Tree, add: (name, t) => void addView(name, t, false), fits: (v) => engine.fits(v) }, open, trust.spaceOf, { view: (w) => views.get(w), card: (w) => cards.get(w) }, typeof localStorage === 'undefined' ? undefined : localStorage);
    // It asks the levels for names, and they send through it: whoever is made second is told to the first.
    let self: Shown | undefined;
    const undo = new Undo({
      open, send, answerTo,
      name: (source, address) => { const t = open(source, address); return t?.[0] === 'RECORD' && !part(t, 'PENDING') ? clip(plainly(titleOf(t)), 48) : ''; },
      fields: (source, address) => self!.about(source, address)?.fields.map((f) => f.name) ?? [],
      field: (source, address, field) => self!.fieldOf(source, address, field),
      hangs: (source, address) => { const m = self!.allOf(source); const i = m?.at.get(`${source}|${coded(address)}`); return i === undefined ? 0 : m!.kids[i]!.length; },
      changed: () => self!.onUndo?.(),
      deleted: (source, step) => self!.onDeleted?.(source, step),
    });
    super({ open, send: undo.send, answerTo, watch, watchKey }, { examples: true, start: START, sources: SOURCES, node, beneath: MACHINES, copies, forSpaces: ['ported/tool-library', 'ported/field-guide'], fits: brings.view, card: brings.card, brought: brings.brought, others: brings.all, forget: brings.forget, asks: (view) => engine.asks(view), talk: () => engine.fits('chat'), calls: () => engine.fits('call'), store: localStorage, one: ONE });
    this.brings = brings;
    this.undo = undo;
    this.connections = new Connections(this, { open, send: undo.send, answerTo, watch });
    self = this;
  }
  /** `node`: what the settings are of while no node is connected. */
  static async load(copies: number, withCards = true, node = EXAMPLE): Promise<Shown> {
    await start();
    const t0 = performance.now();
    let nodes = 0;
    const fits = new Map<string, string>();
    for (const s of HELD) addPort(s, new MemorySpace(JSON.parse(engine.tree(file(`data/${s}`))) as Tree, () => pokeAll(s)));
    for (const s of SOURCES.filter((s) => !HELD.includes(s))) nodes += engine.addSource(s, file(`data/${s}`));
    for (const v of VIEWS) {
      // This one is made of what there is, and not written.
      nodes += addView(v, v === 'components' ? componentsView(libraries()) : file(v), true);
      for (const f of engine.fits(v)) if (!['*', 'NEIGHBOURHOOD', 'BAR', 'CALL_WINDOW', 'DESCRIPTION'].includes(f)) fits.set(f, v);
    }
    addPort(EXAMPLE, new MemorySpace(JSON.parse(engine.tree(file(`data/${EXAMPLE}`))) as Tree, () => pokeAll(EXAMPLE)));
    const own = new Map<string, string>();
    for (const v of NODES) {
      nodes += addView(v, file(v), true);
      for (const f of engine.fits(v)) own.set(f, v);
    }
    sheets.view = (kind) => own.get(kind);
    const cards = new Map<string, string>();
    for (const f of withCards ? FRAGMENTS : []) {
      nodes += addView(f, file(f), true);
      const t = JSON.parse(engine.tree(file(f))) as Tree;
      for (const k of t[3]) if (k[0] === 'FOR') cards.set(`${String(k[1])} ${textOf(t, 'SIZE') ?? 'small'}`, f);
    }
    const themes = new Map(THEMES.map((t) => [t, JSON.parse(engine.read(file(`themes/${t}`)))]));
    return new Shown(copies, fits, cards, themes, { ms: performance.now() - t0, nodes }, node);
  }

  /** What is asked of a place as a part of something bigger: one step for who takes it back. */
  override does = (...a: Parameters<Undo['does']>): Promise<string> => this.undo.does(...a);

  override sending = <T>(title: string, run: () => T): T => this.undo.called(title, run);

  addressOf = (id: string): string => split(id).address;
  sourceOf = (id: string): string => split(id).source;
  kindOf = (id: string): string => { const t = this.tree(id); return (t?.[0] === 'RECORD' && textOf(t, 'OF')) || ''; };
  idAt = (level: string, address: string): string => `${split(level).source}|${coded(address)}`;
  /** Whether two things of a map can be connected: in one's own words, or by a field of one of their kinds. `brings`: the kind for that can be brought in. */
  canJoin(level: string, brings: boolean): boolean {
    const { source } = split(level);
    if (this.foreign(source)) return false;
    if (!this.connections.why(level)) return true;
    const space = this.tree(`${source}|`);
    if (brings && space && offered(space).length) return true;
    const kinds = new Set(this.about(source, '')?.inside.map((i) => i.name));
    return this.places(level) && [...kinds].some((k) => { const d = this.about(source, k); return (d?.each ?? d)?.fields.some((f) => f.type === 'ref' && f.of && kinds.has(f.of) && !f.fixed); });
  }
  /** Brings the kind for connections into a place that has none, where one may: why not, or nothing. Said by the page. */
  bringLines?: (source: string) => (() => Promise<string>) | undefined;
  private below = (id: string, up: string | undefined): Below => wayBelow(this, id, up, this.connections.lines(split(id).source));
  /** Whether a thing can be put below another one, or below none: what is sent for it. */
  goesBelow = (id: string, up?: string): boolean => { const way = this.below(id, up); return Boolean(way.acts || (way.kind && this.bringLines?.(split(id).source))); };
  /** Why it can not, in a sentence. Nothing where it can, and where it hangs there already. */
  whyNotBelow = (id: string, up: string): string => { const way = this.below(id, up); return way.acts || way.there || this.goesBelow(id, up) ? '' : way.no; };
  /** It hangs on that one from now on, for everybody, or with no `up` on nothing. Where people had put it, or what hangs on it, says nothing any more: it stands by the new one. */
  async putBelow(id: string, up?: string): Promise<string> {
    let way = this.below(id, up);
    const bring = way.acts || !way.kind ? undefined : this.bringLines?.(split(id).source);
    if (bring) {
      const no = await bring();
      if (no) return no;
      for (const until = Date.now() + 20_000; !(way = this.below(id, up)).acts && Date.now() < until; ) await new Promise((r) => setTimeout(r, 120));
      if (!way.acts) return 'It is not ready here yet. Once more in a moment.';
    }
    const { acts } = way;
    if (!acts) return way.no;
    const { source } = split(id);
    const all = this.allOf(source);
    if (!all) return 'It can not be put below that one.';
    const name = (x: string): string => clip(this.label(x).name, 40);
    const own = new Set(branch(all, all.at.get(id)!).map((i) => split(all.things[i]!.id).address));
    return this.undo.together(up === undefined ? `${name(id)} put by itself` : `${name(id)} put below ${name(up)}`, source, async () => {
      for (const a of acts) { const no = await this.undo.does(source, a.address, a.action, a.values); if (no) return no; }
      for (const s of this.spotsOf(source, own)) { const no = await this.undo.does(source, SPOTS, 'spots', { in: s.how, ...(s.inside ? { inside: s.inside } : {}), node: s.node }); if (no) return no; }
      return '';
    });
  }

  theme(id: string): unknown {
    return this.themes.get(id);
  }
  /** A view that did not come with the browser. It is drawn like any other, and what it sends is asked about. */
  bring(name: string, text: string): void {
    addView(name, text, false);
    const t = JSON.parse(engine.tree(text)) as Tree;
    for (const k of t[3]) if (k[0] === 'FOR') t[0] === 'FRAGMENT' ? this.cards.set(`${String(k[1])} ${textOf(t, 'SIZE') ?? 'small'}`, name) : this.views.set(String(k[1]), name);
    this.again();
  }
  /** One more space held in the page, from its tree. */
  hold(name: string, text: string): void {
    addPort(name, new MemorySpace(JSON.parse(engine.tree(text)) as Tree, () => pokeAll(name)));
    this.include(name);
  }
  /** Another view for a level is another content. */
  contentOf = (id: string): string => (this.hasContent(id) ? `${this.modeOf(id)} ${this.modeOf(id) === 'view' ? (this.viewOf(id) ?? '') : ''}` : '');
  /** Why a level has not the look somebody made for it. */
  wrong(id: string): string {
    const { source, address, field, word } = split(id);
    if (!address || field || word !== undefined || !this.has(id)) return '';
    const t = this.tree(id);
    return t && ['GROUP', 'RECORD'].includes(t[0]) ? this.brings.problem(textOf(t, 'OF') ?? '', source) : '';
  }
  /** A view did not work when it was drawn: the level goes without it. */
  broke(id: string, view: string, why: string): boolean {
    if (!this.brings.which(split(id).source, view)) return false;
    this.brings.broke(view, why);
    setTimeout(() => this.again());
    return true;
  }
  /** What stands on a page about views and kinds, beside what the place says itself. */
  pages?: { page(source: string, address: string, word: string, was: Page | undefined): Page | undefined };
  override page(id: string): Page | undefined {
    const { source, address, word } = split(id);
    const was = /^[~@]/.test(word ?? '') ? undefined : super.page(id);
    return word === undefined || !this.pages ? was : this.pages.page(source, address, word, was);
  }
  mountCard(id: string, view: string, el: HTMLElement): Content {
    const { source, address } = split(id);
    return mountCard(source, address, view, el, (why) => this.broke(id, view, why));
  }
  /** The view of a thing at its place on the map, whatever its level shows when one is in it. `over`: it did not work, and the thing goes without it. */
  mountPlace({ id, view, card }: { id: string; view: string; card: boolean }, el: HTMLElement, over: () => void): Content {
    const { source, address } = split(id);
    const broke = (why: string) => void (this.broke(id, view, why) && over());
    return card ? mountCard(source, address, view, el, broke) : mount(this, this.themes, id, el, broke, 'view');
  }
  mount(id: string, el: HTMLElement): Content {
    const view = this.modeOf(id) === 'view' ? this.viewOf(id) : undefined;
    return mount(this, this.themes, id, el, (why) => view && this.broke(id, view, why));
  }
}
