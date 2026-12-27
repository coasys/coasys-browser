/** What the plane shows: the levels, over the engine's sources, with the test scenario at the start and views mounted in them. */
import { addPort, addView, answerTo, engine, pokeAll, open, send, start, watch } from './engine';
import { Connections } from './connect';
import { Levels } from './levels';
import { MACHINES, mount, mountCard, sheets } from './mount';
import type { Content, World } from './plane';
import { MemorySpace } from './memory';
import { disturb, EXAMPLE, HELD, SOURCES, START } from './scenario';
import { textOf, type Tree } from './tree';
import { file, names } from './trees';
import { split } from './levels';

export type { Mode } from './levels';

const VIEWS = ['ported/coasys', 'ported/tool-library', 'ported/field-guide', 'polls', 'habits', 'canvas', 'raw', 'record', 'bar', 'chat', 'call', 'describe'];
/** Views for one kind of thing, as a card. Which kind and which size stands in each. */
const FRAGMENTS = names('fragments/');
/** Views a node could bring for things of its own. */
const NODES = names('node/');
const THEMES = ['glow-dark', 'glow-light', 'glow', 'moss', 'workshop'];

export class Shown extends Levels implements World {
  readonly disturb = disturb;
  readonly connections = new Connections(this, { open, send, answerTo, watch });

  private constructor(copies: number, private views: Map<string, string>, private cards: Map<string, string>, private themes: Map<string, unknown>, readonly loaded: { ms: number; nodes: number }, node: string) {
    const fits = views;
    super({ open, send, answerTo, watch }, { examples: true, start: START, sources: SOURCES, node, beneath: MACHINES, copies, forSpaces: ['ported/tool-library', 'ported/field-guide'], fits: (what) => fits.get(what), card: (kind, size) => cards.get(`${kind} ${size}`), asks: (view) => engine.asks(view), store: localStorage });
  }
  /** `node`: what is behind the gear while no node is connected. */
  static async load(copies: number, withCards = true, node = EXAMPLE): Promise<Shown> {
    await start();
    const t0 = performance.now();
    let nodes = 0;
    const fits = new Map<string, string>();
    for (const s of HELD) addPort(s, new MemorySpace(JSON.parse(engine.tree(file(`data/${s}`))) as Tree, () => pokeAll(s)));
    for (const s of SOURCES.filter((s) => !HELD.includes(s))) nodes += engine.addSource(s, file(`data/${s}`));
    for (const v of VIEWS) {
      nodes += addView(v, file(v), true);
      for (const f of engine.fits(v)) if (!['*', 'NEIGHBOURHOOD', 'BAR', 'DESCRIPTION'].includes(f)) fits.set(f, v);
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
  mountCard(id: string, view: string, el: HTMLElement): Content {
    const { source, address } = split(id);
    return mountCard(source, address, view, el);
  }
  mount(id: string, el: HTMLElement): Content {
    return mount(this, this.themes, id, el);
  }
}
