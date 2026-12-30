/**
 * Which way a level is shown: the one somebody chose, or the one its kind asks for.
 * The levels hold one of these and ask it. The choice lives here.
 */
import { part, textOf, type Tree } from '../engine/tree';
import { EXAMPLES, split } from './visit';

/** `data` is the canvas, `list` the same things as rows. */
export type Mode = 'view' | 'data' | 'list' | 'raw';

/** What I chose to show a level as, or what its kind says, as far as a list goes. */
type Shown = { show?: 'list' | 'canvas' };

export class Views {
  /** What somebody chose for a level. */
  private mode = new Map<string, Mode>();

  constructor(private heap: string, private need: {
    root(): string;
    /** The node one is connected to. */
    node(): string;
    /** The view a level was put here with. */
    startView(id: string): string | undefined;
    /** It is a space. */
    isSpace(id: string): boolean;
    tree(id: string): Tree | null;
    /** A source asks somebody else until one goes in. */
    quiet(source: string): boolean;
    /** Nobody has been in it. */
    asleep(source: string): boolean;
    forSpaces(): readonly string[];
    asks(view: string): string[];
    fits(what: string, source: string): string | undefined;
    /** There is a fragment for a kind. */
    hasCard(): boolean;
    card(kind: string, size: 'small' | 'large', source: string): string | undefined;
    others(kind: string, size: '' | 'large', source: string): string[] | undefined;
    /** Somebody may have brought a view for a kind. */
    hasBrought(): boolean;
    brought(what: string, source: string): boolean;
    /** One map for all of a space. */
    one(): boolean;
    /** What is put at the start stands in a place of its own. */
    examples(): boolean;
    /** The level is shown as a map. */
    mapped(id: string): boolean;
    /** There are things here that can stand in a list. */
    listed(id: string): boolean;
    /** The space of this source is on the way. */
    onPath(id: string): boolean;
    /** The thing stands on the map of its space. */
    onWhole(source: string, id: string): boolean;
    dropCache(id: string): void;
    keep(source: string, address: string, change: (m: Shown) => void): void;
    kept(source: string, address: string): Shown;
    /** Things of a kind are what is said in a talk. */
    speaks(source: string, address: string): boolean;
    /** As a list or a canvas, as the kind says. */
    arrangeShow(source: string, address: string): 'list' | 'canvas' | undefined;
  }) {}

  /** The choice itself, when somebody set one. */
  picked(id: string): Mode | undefined {
    return this.mode.get(id);
  }

  /** The view for a level: the one it was put here with, or the one that is FOR its shape or kind. */
  viewOf(id: string): string | undefined {
    const put = this.need.startView(id);
    if (put || id === this.need.root()) return put;
    const { source, address, field } = split(id);
    const t = this.need.tree(id);
    if (!t || field || split(id).make || split(id).word !== undefined) return undefined;
    if (this.need.quiet(source) && !address) {
      // A view that was written for another space fits where the shapes it asks for are.
      const names = part(t, 'SHAPES')?.[3].map((s) => String(s[1])) ?? [];
      return this.need.forSpaces().find((v) => this.need.asks(v).every((s) => names.includes(s)));
    }
    // A shape's view is for the whole group of it; one record gets the view for records.
    const fit = t[0] === 'GROUP' ? this.need.fits(textOf(t, 'OF') ?? '', source) : this.need.fits(t[0], source);
    // Whatever offers actions, or is a node, can be shown by the view for any record: fields, then what can be done.
    return fit ?? (part(t, 'CAN')?.[3].length ? 'record' : undefined);
  }

  /** What else shows a level, beside the view above: what somebody brought for its kind, and what is made to show one of them whole. */
  otherViews(id: string): { view: string; card: boolean }[] {
    const { source, address, field, make, word } = split(id);
    const t = !address || field || make || word !== undefined || this.need.asleep(source) ? undefined : this.need.tree(id);
    if (!t || !['GROUP', 'RECORD'].includes(t[0])) return [];
    const [kind, one] = [textOf(t, 'OF') ?? '', t[0] === 'RECORD'];
    const large = one ? this.need.card(kind, 'large', source) : undefined;
    return [...(large ? [{ view: large, card: true }] : []), ...(this.need.others(kind, one ? 'large' : '', source) ?? []).map((view) => ({ view, card: one }))];
  }
  /** Whether the things of a level stand on a map, round or as a tree, when it is not shown as something else. */
  standsOnMap(id: string): boolean {
    if (id === this.need.root() || id === EXAMPLES || id === this.need.node()) return false;
    if (this.modeOf(id) === 'data') return this.need.mapped(id);
    return this.need.one() && this.modes(id).includes('data') && (id === `${split(id).source}|` || this.holds(id));
  }

  /** The fragment a thing is drawn with, if there is one for its kind: by its size on the screen, and whether one is in it. */
  card(id: string, px: number, entered: boolean): string | undefined {
    const { field, make, word, source } = split(id);
    if (!this.need.hasCard() || id === this.need.root() || field || make || word !== undefined || this.need.asleep(source)) return undefined;
    const t = this.need.tree(id);
    if (t?.[0] !== 'RECORD' || (entered && this.modeOf(id) !== 'view')) return undefined;
    // A suggestion has its two buttons, and what a call spoke of has its number: a view knows of neither.
    if (!entered && (part(t, 'SUGGESTED') || part(t, 'SAID'))) return undefined;
    const kind = textOf(t, 'OF') ?? '';
    // On a level the browser draws the kind and the name, and the fragment what stands under them, when there is room for it.
    return entered ? this.need.card(kind, 'large', source) : px >= 170 ? this.need.card(kind, 'small', source) : undefined;
  }

  modes(id: string): Mode[] {
    if ((id === this.need.root() && this.need.examples()) || id === EXAMPLES) return ['data', 'list'];
    if (id === this.need.root() || split(id).field || split(id).make || split(id).word !== undefined) return [];
    const list: Mode[] = this.need.listed(id) ? ['list'] : [];
    const view = this.viewOf(id);
    // One way to look at it, and as a list. A view that was put at a place of its own stays there.
    if (this.need.one() && !(this.need.startView(id) && !this.need.isSpace(id)) && !this.showsBrought(id) && this.need.tree(id)?.[0] !== 'NODE') return ['data', ...list, 'raw'];
    // The view for any record says less of a space than the space itself does.
    return view && !(view === 'record' && ['PERSPECTIVE', 'NEIGHBOURHOOD'].includes(this.need.tree(id)?.[0] ?? '')) ? ['view', 'data', ...list, 'raw'] : ['data', ...list, 'raw'];
  }
  modeOf(id: string): Mode {
    const set = this.mode.get(id);
    if (set) return set;
    // A list because I chose it, or because the kind says so and nobody brought a view for it.
    if (this.shows(id) === 'list' && (this.shows(id, true) !== 'list' || !this.showsBrought(id))) return 'list';
    if (this.need.one() && (id === `${split(id).source}|` ? id !== this.need.node() : this.holds(id))) return 'data';
    return this.need.startView(id) || this.hasLarge(id) || this.showsBrought(id) ? 'view' : 'data';
  }
  /** Whether a thing is on the map of all of its space: then what one is in is a map too, with something on it or not. */
  holds(id: string): boolean {
    const { source, address, field, make, word } = split(id);
    if (!address || field || make || word !== undefined || this.need.asleep(source) || !this.need.onPath(`${source}|`)) return false;
    if (address === this.heap) return true;
    return this.need.onWhole(source, id);
  }
  /** A group with a view that somebody put there for it. */
  showsBrought(id: string): boolean {
    const { source, address, field, make, word } = split(id);
    if (!this.need.hasBrought() || !address || field || make || word !== undefined || this.need.asleep(source) || id === this.need.root() || id === EXAMPLES) return false;
    const t = this.need.tree(id);
    return t?.[0] === 'GROUP' && this.need.brought(textOf(t, 'OF') ?? '', source);
  }
  /** What is shown whole when one is in it: a kind with a fragment for that. */
  hasLarge(id: string): boolean {
    const { source, field, make, word } = split(id);
    if (!this.need.hasCard() || field || make || word !== undefined || this.need.asleep(source)) return false;
    const t = this.need.tree(id);
    return t?.[0] === 'RECORD' && Boolean(this.need.card(textOf(t, 'OF') ?? '', 'large', source));
  }
  setMode(id: string, mode: Mode): void {
    this.mode.set(id, mode);
    this.need.dropCache(id);
    if (mode !== 'data' && mode !== 'list') return;
    // Kept for me, by level. The canvas is what there is without a word about it.
    const { source, address } = split(id);
    const home = id === this.need.root() || id === EXAMPLES;
    this.need.keep(home ? '' : source, home ? (id === this.need.root() ? '' : id) : address, (m) => { if (mode === 'list') m.show = 'list'; else if (this.shows(id, true) === 'list') m.show = 'canvas'; else delete m.show; });
  }

  /** As a list or a canvas: as I chose, or else as the kind says. `said`: only what the kind says. */
  shows(id: string, said = false): 'list' | 'canvas' | undefined {
    const { source, address, field, make, word } = split(id);
    if (id === this.need.root() || id === EXAMPLES) return said ? undefined : this.need.kept('', id === this.need.root() ? '' : id).show;
    if (field || make || word !== undefined || this.need.asleep(source) || !source) return undefined;
    return (said ? undefined : this.need.kept(source, address).show) ?? (address && this.need.speaks(source, address) ? this.need.arrangeShow(source, address) : undefined);
  }
}
