/**
 * Which view shows a kind, when others than the browser bring some: mine first, then the space's, then the browser's
 * own. A view that somebody put into a space is a text of theirs. It is read and checked here before the engine draws
 * it, it is never trusted (`trust.ts`, `guard.rs`), and one that does not work is left out: the level has its generic
 * look then, and says why.
 *
 * Mine are kept on this device, by the kind they are for and the address of the space. No DOM here.
 */
import { keptIn, type Kept, MOST, type Version, VIEWS } from '../dna/dna';
import { textOf, type Tree } from '../engine/tree';

/** What the engine does with a text: gives it as a tree, takes it as a view under a name, and says for what it is. */
export interface Reads {
  tree(text: string): Tree;
  add(name: string, text: string): void;
  fits(name: string): string[];
}
/** So many nodes may a view have. */
export const NODES = 4000;
/** Kinds of place: a view for these would stand over a whole space, and only the browser's own may. */
const PLACES = ['*', 'PERSPECTIVE', 'NEIGHBOURHOOD', 'NODE', 'GROUP', 'RECORD', 'BAR', 'DESCRIPTION', 'person', 'view'];

export interface Checked { errors: string[]; name: string; whatFor: string; fits: string[]; /** Of a fragment. */ size: '' | 'small' | 'large'; tree?: Tree }
const count = (t: Tree): number => t[3].reduce((s, c) => s + count(c), 1);

/** Whether a text can be a view here. What is wrong with it is said so that whoever wrote it can put it right. */
export function check(text: string, reads: Reads): Checked {
  const none = { name: '', whatFor: '', fits: [], size: '' as const };
  if (text.length > MOST.text) return { ...none, errors: [`It is ${text.length} letters long. ${MOST.text} is the most`] };
  let tree: Tree;
  try {
    tree = reads.tree(text);
  } catch (e) {
    return { ...none, errors: [e instanceof Error ? e.message : String(e)] };
  }
  const errors: string[] = [];
  if (!['VIEW', 'FRAGMENT'].includes(tree[0])) errors.push(`It has to begin with VIEW or FRAGMENT, and begins with ${tree[0]}`);
  const fits = tree[3].filter((c) => c[0] === 'FOR').map((c) => String(c[1] ?? ''));
  const size = textOf(tree, 'SIZE') ?? '';
  if (!fits.length) errors.push('It has no FOR: the kind it shows');
  for (const f of fits) if (PLACES.includes(f)) errors.push(`FOR ${f}: only a kind of thing can have a view from outside the browser`);
  if (tree[0] === 'FRAGMENT' && !['small', 'large'].includes(size)) errors.push('A FRAGMENT has the SIZE small or large');
  if (count(tree) > NODES) errors.push(`It has ${count(tree)} nodes. ${NODES} is the most`);
  const it: Checked = { errors, name: textOf(tree, 'NAME') ?? '', whatFor: textOf(tree, 'WHAT_FOR') ?? textOf(tree, 'HINT') ?? '', fits, size: tree[0] === 'FRAGMENT' ? (size as 'small' | 'large') : '', tree };
  if (!errors.length) {
    try {
      reads.add('checked', text);
    } catch (e) {
      errors.push((e instanceof Error ? e.message : String(e)).replace(/^checked: /, ''));
    }
  }
  return it;
}

export interface Mine { space: string; name: string; body: string; at: string; madeWith?: string }
/** One view that is not the browser's own, as it stands now. */
export interface Brought { /** What the engine knows it by. */ id: string; from: 'mine' | 'space'; name: string; fits: string[]; size: '' | 'small' | 'large'; version?: Version; /** Why it is not drawn. */ bad: string; body: string }
const KEEP = 'my-views';

export class Views {
  private bySource = new Map<string, Brought[]>();
  private known = new Map<string, Checked>();
  /** Those that were read well and then could not be drawn. */
  private broken = new Map<string, string>();
  /**
   * `space` is the address a space is known by, whatever it is called on this page. `own` are the browser's views by what they
   * are for, `Kind` for a level and `Kind small` for a card.
   */
  constructor(private reads: Reads, private open: (source: string, address: string) => Tree | null, private space: (source: string) => string, private own: { view(what: string): string | undefined; card(what: string): string | undefined }, private store?: Pick<Storage, 'getItem' | 'setItem'>) {}

  /** Something changed: they are read again when somebody asks. */
  forget = (): void => this.bySource.clear();
  /** One that could not be drawn. It is not tried again until its text is another one. */
  broke(id: string, why: string): void {
    this.broken.set(id, why);
    this.forget();
  }
  kept = (source: string): Kept[] => keptIn(this.open(source, VIEWS));

  mine(): Mine[] {
    try {
      const list = JSON.parse(this.store?.getItem(KEEP) ?? '[]') as Mine[];
      return Array.isArray(list) ? list.filter((m) => typeof m?.body === 'string' && typeof m.space === 'string') : [];
    } catch {
      return [];
    }
  }
  /** Keep one for me alone. It takes the place of the one I had for the same kind and size there. */
  keep(source: string, body: string, madeWith = ''): string {
    const it = check(body, this.reads);
    if (it.errors.length) return it.errors.join('. ');
    const space = this.space(source);
    const same = (m: Mine) => { const c = this.look(m.body); return m.space === space && c.size === it.size && c.fits.some((f) => it.fits.includes(f)); };
    this.store?.setItem(KEEP, JSON.stringify([...this.mine().filter((m) => !same(m)), { space, name: it.name, body, at: new Date().toISOString(), madeWith }]));
    this.forget();
    return '';
  }
  drop(source: string, name: string): void {
    const space = this.space(source);
    this.store?.setItem(KEEP, JSON.stringify(this.mine().filter((m) => !(m.space === space && m.name === name))));
    this.forget();
  }
  /** All of mine, as they were: for an undo. */
  putBack(list: Mine[]): void {
    this.store?.setItem(KEEP, JSON.stringify(list));
    this.forget();
  }

  private look(text: string): Checked {
    let c = this.known.get(text);
    if (!c) {
      if (this.known.size > 300) this.known.clear();
      this.known.set(text, (c = check(text, this.reads)));
    }
    return c;
  }
  /** What one of these is made of. */
  treeOf = (b: Brought): Tree | undefined => this.look(b.body).tree;
  /** All that somebody brought to a source, in the order they count. */
  list(source: string): Brought[] {
    let list = this.bySource.get(source);
    if (list) return list;
    list = [];
    const space = this.space(source);
    const put = (from: Brought['from'], id: string, name: string, body: string, version?: Version): void => {
      const c = this.look(body);
      let bad = c.errors.join('. ') || this.broken.get(id) || '';
      if (!bad) {
        try {
          this.reads.add(id, body);
        } catch (e) {
          bad = e instanceof Error ? e.message : String(e);
        }
      }
      // Of a text that can not be read nobody knows what it is for.
      list!.push({ id, from, name: name || c.name || 'A view', fits: c.fits, size: c.size, version, bad, body });
    };
    for (const m of this.mine()) if (m.space === space) put('mine', `“${m.name}” (mine ${hash(m.body)})`, m.name, m.body);
    for (const { now } of this.kept(source)) if (!now.gone && now.body !== undefined) put('space', `“${now.name}” ${now.version} (${source} ${now.id} ${hash(now.body)})`, now.name, now.body, now);
    this.bySource.set(source, list);
    return list;
  }
  private find = (source: string, what: string, size: Brought['size']): Brought | undefined => this.list(source).find((b) => !b.bad && b.size === size && b.fits.includes(what));
  /** The view for a level with things of one kind. */
  view = (what: string, source: string): string | undefined => this.find(source, what, '')?.id ?? this.own.view(what);
  /** The view for one thing. */
  card = (what: string, size: 'small' | 'large', source: string): string | undefined => this.find(source, what, size)?.id ?? this.own.card(`${what} ${size}`);
  /** The names of all that fit: beside the one that counts there can be others, mine and those of the space. */
  all = (what: string, size: Brought['size'], source: string): string[] => this.list(source).filter((b) => !b.bad && b.size === size && b.fits.includes(what)).map((b) => b.id);
  brought = (what: string, source: string): boolean => Boolean(this.find(source, what, ''));
  /** Whether a name of the engine's is one of these, and which. */
  which = (source: string, id: string): Brought | undefined => this.list(source).find((b) => b.id === id);
  /** Why a kind is shown without the view somebody brought for it. */
  problem = (what: string, source: string): string => this.list(source).filter((b) => b.bad && b.fits.includes(what)).map((b) => `The view “${b.name}” does not work, so this is shown without it: ${b.bad}`)[0] ?? '';
}
/** Enough to tell two texts apart in a name. What counts for trust is the whole text (`trust.ts`). */
function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
