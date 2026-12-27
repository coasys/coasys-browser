/** What the plane shows: the levels, over the engine's sources, with the test scenario at the start and views mounted in them. */
import { addPort, answerTo, engine, pokeAll, open, send, start, watch } from './engine';
import { Levels } from './levels';
import { CARD, mount, mountCard } from './mount';
import type { Content, World } from './plane';
import { MemorySpace } from './memory';
import { disturb, HELD, SOURCES, START } from './scenario';
import { textOf, type Tree } from './tree';
import { file, names } from './trees';
import { split } from './levels';

export type { Mode } from './levels';

const VIEWS = ['ported/coasys', 'ported/tool-library', 'ported/field-guide', 'polls', 'habits', 'canvas', 'raw', 'record', 'bar', 'chat', 'call', 'describe'];
/** Views for one kind of thing, as a card. Which kind and which size stands in each. */
const FRAGMENTS = names('fragments/');
const THEMES = ['glow', 'moss', 'workshop'];

export class Shown extends Levels implements World {
  readonly disturb = disturb;

  private constructor(copies: number, fits: Map<string, string>, private cards: Map<string, string>, private themes: Map<string, unknown>, readonly loaded: { ms: number; nodes: number }) {
    super({ open, send, answerTo, watch }, { start: START, sources: SOURCES, copies, forSpaces: ['ported/tool-library', 'ported/field-guide'], fits: (what) => fits.get(what), card: (kind, size) => cards.get(`${kind} ${size}`), asks: (view) => engine.asks(view), store: localStorage });
  }
  static async load(copies: number): Promise<Shown> {
    await start();
    const t0 = performance.now();
    let nodes = 0;
    const fits = new Map<string, string>();
    for (const s of HELD) addPort(s, new MemorySpace(JSON.parse(engine.tree(file(`data/${s}`))) as Tree, () => pokeAll(s)));
    for (const s of SOURCES.filter((s) => !HELD.includes(s))) nodes += engine.addSource(s, file(`data/${s}`));
    for (const v of VIEWS) {
      nodes += engine.addView(v, file(v));
      for (const f of engine.fits(v)) if (!['*', 'NEIGHBOURHOOD', 'BAR', 'DESCRIPTION'].includes(f)) fits.set(f, v);
    }
    const cards = new Map<string, string>();
    for (const f of FRAGMENTS) {
      nodes += engine.addView(f, file(f));
      const t = JSON.parse(engine.tree(file(f))) as Tree;
      for (const k of t[3]) if (k[0] === 'FOR') cards.set(`${String(k[1])} ${textOf(t, 'SIZE') ?? 'small'}`, f);
    }
    const themes = new Map(THEMES.map((t) => [t, JSON.parse(engine.read(file(`themes/${t}`)))]));
    return new Shown(copies, fits, cards, themes, { ms: performance.now() - t0, nodes });
  }

  theme(id: string): unknown {
    return this.themes.get(id);
  }
  /** One more space held in the page, from its tree. */
  hold(name: string, text: string): void {
    addPort(name, new MemorySpace(JSON.parse(engine.tree(text)) as Tree, () => pokeAll(name)));
    this.include(name);
  }
  /** The side a fragment is drawn at. */
  cardSide = (view: string): number => ([...this.cards].find(([, v]) => v === view)?.[0].endsWith(' large') ? CARD.large : CARD.small);
  mountCard(id: string, view: string, el: HTMLElement): Content {
    const { source, address } = split(id);
    return mountCard(source, address, view, this.themes, el);
  }
  mount(id: string, el: HTMLElement): Content {
    return mount(this, this.themes, id, el);
  }
}
