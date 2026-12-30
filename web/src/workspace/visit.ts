/**
 * The way through the levels: the address of one, and which sources are quiet until somebody goes in.
 * The levels hold one of these and ask it. The path and the sets live here.
 */
import type { Inside } from '../kinds/describe';
import { describe } from '../kinds/describe';
import { SPOTS } from '../map/spots';
import { HEAD, page, part, textOf, type Tree } from '../engine/tree';

/** The place with what is only there to be looked at. */
export const EXAMPLES = 'examples|';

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

export class Visit {
  private path: string[] = [];
  private wish?: { level: string; kind: string };
  /** Where somebody was last, by source, and when it was left. */
  private was = new Map<string, number>();
  /** Where somebody is on the way to: what it holds is asked for, as if they were there. */
  private ahead?: string;
  /** Those that are asked before one is there. */
  private warming = new Map<string, () => void>();
  /** SEAM(key-wait): the shared place one is in, and not every place on the land. */
  private keyHeld = new Set<string>();
  /** Sources that ask somebody else: nothing is asked of one before somebody is in it. And those somebody has been in. */
  private quiet = new Set<string>();
  private entered = new Set<string>();
  private watched = new Map<string, () => void>();
  /** Other sources beside the spaces, each one circle at level 0: an executor itself, as a node. */
  private beside: string[] = [];
  /** The group whose empty circles stand at level 0 too: where a new space is made. */
  private origin = '';

  constructor(private need: {
    root(): string;
    /** The node that is shown while none is connected. */
    node(): string | undefined;
    sources(): readonly string[];
    /** What is put at the start stands in a place of its own. */
    examples(): boolean;
    /** A start circle is of this source. */
    started(source: string): boolean;
    /** One map for all of a space. */
    one(): boolean;
    changed(): void;
    dropCache(id: string): void;
    watch(source: string, look: () => void): () => void;
    open(source: string, address: string, ask?: Tree): Tree | null;
    /** So many are read at once, and so many in all. */
    read(): { page: number; most: number };
    /** Things of a kind are what is said in a talk. */
    spoken(i: Inside): boolean | string;
    showsBrought(id: string): boolean;
    /** Somebody set this level to the view. */
    viewChosen(id: string): boolean;
    /** The thing stands on the map of its space. */
    onMap(source: string, id: string): boolean;
    /** The tree already read for this id, or the head of the source. */
    held(id: string, source: string): Tree | null;
    /** Tell a source that its place is the one open, or that it was left. */
    watchKey(): ((source: string, open: boolean) => void) | undefined;
  }) {}

  pathOf(): string[] { return this.path; }
  setPath(ids: string[]): void { this.path = ids; }
  quietOf(): Set<string> { return this.quiet; }
  enteredOf(): Set<string> { return this.entered; }
  besideOf(): string[] { return this.beside; }
  originOf(): string { return this.origin; }
  aheadOf(): string | undefined { return this.ahead; }
  /** Nobody has been in it: only what it is called is known. */
  asleep(source: string): boolean { return this.quiet.has(source) && !this.entered.has(source); }

  /**
   * Put sources beside those that are always here; without any they go. Also when one came, went or was renamed.
   * `spaces` are quiet until somebody goes in, `beside` are not, and `origin` is the group where a new one is made.
   */
  connect(spaces: string[] = [], beside: string[] = [], origin = ''): void {
    this.origin = spaces.length || beside.length ? origin : '';
    this.quiet = new Set(spaces);
    this.beside = beside;
    for (const source of this.entered) if (!this.quiet.has(source)) this.entered.delete(source);
    for (const [source, end] of this.warming) if (!this.quiet.has(source)) end();
    for (const [source, stop] of this.watched) if (!beside.includes(source) && !this.entered.has(source)) stop(), this.watched.delete(source);
    for (const source of beside) this.follow(source);
    this.need.changed();
  }
  private follow(source: string): void {
    if (!this.watched.has(source)) this.watched.set(source, this.need.watch(source, this.need.changed));
  }
  /** The node one is connected to, or the example. It is not a circle: it is what carries them, and has a page. */
  nodeId(): string {
    return `${this.beside[0] ?? this.need.node() ?? ''}|`;
  }
  /** Whether what a level shows is still there to be asked. */
  has(id: string): boolean {
    const { source } = split(id);
    return id === this.need.root() || id === EXAMPLES || source === this.need.node() || this.need.sources().includes(source) || this.beside.includes(source) || this.quiet.has(source);
  }
  /** The way to a level from the first one: what is there to be looked at is in a place of its own. */
  wayTo(...ids: string[]): string[] {
    const first = split(ids[0] ?? '').source;
    return [this.need.root(), ...(this.need.examples() && ids[0] !== EXAMPLES && this.need.started(first) ? [EXAMPLES] : []), ...ids];
  }
  /**
   * With one map for all there is no level for a kind: whoever is sent to one comes to the map of the space, and there only things of that
   * kind are lit. A kind that hangs on nothing but itself has a place on the map, and one with a view of its own is that.
   */
  along(path: string[]): string[] {
    if (!this.need.one()) return path;
    return path.filter((id, i) => {
      const { source, address, from } = split(id);
      if (!address || path[i - 1] !== `${source}|` || this.asleep(source)) return true;
      const t = this.need.open(source, address, HEAD);
      if (t?.[0] !== 'GROUP' || this.need.showsBrought(id) || this.need.viewChosen(id) || this.need.onMap(source, id)) return true;
      if (i === path.length - 1 && !from && !address.includes(':')) this.wish = { level: `${source}|`, kind: textOf(t, 'OF') ?? address };
      return address.includes(':');
    });
  }
  /** The wish for this level, and then none. It is cleared either way. */
  takeWish(level: string | undefined): { level: string; kind: string } | undefined {
    const wish = this.wish && level === this.wish.level ? this.wish : undefined;
    this.wish = undefined;
    return wish;
  }
  /** A space nobody has been in for some minutes is a plain circle again, so that nothing asks it for its content. */
  leave(path: string[], after = 3 * 60_000): void {
    const here = new Set(path.map((id) => split(id).source));
    for (const source of this.entered) {
      if (here.has(source)) this.was.delete(source);
      else if (!this.was.has(source)) this.was.set(source, Date.now());
      else if (Date.now() - this.was.get(source)! >= after) {
        this.entered.delete(source);
        this.was.delete(source);
        this.watched.get(source)?.();
        this.watched.delete(source);
        this.need.changed();
      }
    }
  }
  /**
   * One is on the way to a place of a node: what its map needs is asked for already, and nothing is drawn of it. Without this the
   * questions began when the camera stood still, and what came first was a wait.
   */
  warm(source: string): void {
    if (!this.quiet.has(source) || this.entered.has(source) || this.warming.has(source)) return;
    const asked = new Set<string>();
    const ask = (): void => {
      if (this.entered.has(source)) return end();
      const t = this.need.open(source, '');
      // Its kinds are known: how many there are of each comes beside the first of them.
      if (!t || !part(t, 'SHAPES')) return;
      this.need.open(source, SPOTS);
      const { page: size, most } = this.need.read();
      for (const i of describe((a, ask) => this.need.open(source, a, ask), '')?.inside ?? []) {
        if (i.name.endsWith(':') || this.need.spoken(i) === true) continue;
        const all = Math.min(most, Number(part(this.need.open(source, i.name, HEAD) ?? HEAD, 'COUNT')?.[1] ?? 0));
        for (let from = 0; from === 0 || from < all; from += size) if (!asked.has(`${i.name} ${from}`)) asked.add(`${i.name} ${from}`), this.need.open(source, i.name, page(from, size));
      }
    };
    const stop = this.need.watch(source, ask);
    const late = setTimeout(() => end(), 10_000);
    const end = (): void => { stop(); clearTimeout(late); this.warming.delete(source); };
    this.warming.set(source, end);
    ask();
  }
  heading(id: string | undefined): void {
    if (id && !this.path.includes(id)) this.need.dropCache(id);
    this.ahead = id;
    if (id !== undefined) this.warm(split(id).source);
  }
  /** Somebody went in. False when it is not quiet, or they were already there. */
  enter(source: string): boolean {
    if (!this.quiet.has(source) || this.entered.has(source)) return false;
    this.entered.add(source);
    this.follow(source);
    return true;
  }
  /** SEAM(key-wait): the shared place one is in, and not every place on the land. */
  holdKeys(path: string[]): void {
    const watchKey = this.need.watchKey();
    if (!watchKey) return;
    const now = new Set<string>();
    for (const id of path) {
      const { source, address } = split(id);
      if (address || !source || id === this.need.root()) continue;
      const t = this.need.held(id, source);
      if (t?.[0] === 'NEIGHBOURHOOD') now.add(source);
    }
    for (const s of this.keyHeld) if (!now.has(s)) watchKey(s, false);
    for (const s of now) if (!this.keyHeld.has(s)) watchKey(s, true);
    this.keyHeld = now;
  }
}
