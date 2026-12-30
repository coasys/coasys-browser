/**
 * What I did and the node has not worked in yet, laid over what it did say. What it said is changed by nothing here: whoever looks gets a
 * tree with mine on top, in the order I did it, and marked (`SENDING`).
 *
 * When does one of mine go? Each reading has the turn at which it began, and so has the yes of the node. A reading that began before the yes
 * may be without what I did, so mine lies on it; one that began after it says how things are, also when somebody else changed them since.
 * So nothing is compared, and nothing goes away and comes back. On a no it goes at once. When the line broke nobody knows: it stays, marked
 * as that, until a reading that began after the line was back.
 */
import { held } from '../panels/undo';
import { part, textOf, type Tree } from '../engine/tree';
import type { Query } from './ask';

const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
/**
 * The mark at what is on its way. Its value is `late` when that takes long enough to be said, and `unsure` when the line broke before an
 * answer came. With a node that is near all is over before anybody could read a word about it.
 */
export const SENDING = 'SENDING';
export const LATE = 700;

export interface Deed {
  id: string;
  /** What it is called in the space. */
  kind: string;
  made?: { values: Record<string, unknown> };
  gone?: boolean;
  set?: Record<string, unknown>;
  add?: Record<string, unknown[]>;
  remove?: Record<string, unknown[]>;
  /** It only follows from another one, and is not marked: the list of a thing in which something was made. */
  quiet?: boolean;
}
export interface Lies extends Deed { at: string; /** When I did it, by the clock. */ begun: number; /** The turn of the yes. */ yes?: number; /** When that was, by the clock. */ since?: number; lost?: boolean }
export interface Hand { mine: Lies[] }

/** Each that lies on something longer than this after the yes is let go: what was not read again by then is read when somebody looks. */
const OVER = 10_000;

export class Sent {
  private list: Lies[] = [];
  private turn = 0;
  /** `row`: the fields of a thing as the source writes them into a tree. `order`: the names of the fields of a kind, as they follow each other. */
  constructor(private how: { me: string; row(kind: string, row: Record<string, unknown> & { id: string }): Tree | undefined; order(kind: string): string[] }) {}

  /** A reading begins now. */
  begins = (): number => ++this.turn;
  get any(): boolean { return this.list.length > 0; }
  /** Those that are still on their way, or were so a moment ago. */
  get all(): readonly Lies[] { return this.list; }

  begin(deeds: Deed[]): Hand {
    const at = new Date().toISOString();
    const mine = deeds.map((d): Lies => ({ ...d, at, begun: Date.now() }));
    this.list.push(...mine);
    return { mine };
  }
  yes({ mine }: Hand): void {
    const turn = this.begins();
    for (const d of mine) Object.assign(d, { yes: turn, since: Date.now(), lost: false });
  }
  no({ mine }: Hand): void {
    this.list = this.list.filter((d) => !mine.includes(d));
  }
  lost({ mine }: Hand): void {
    for (const d of mine) d.lost = true;
  }
  /** The line is back: what is read from now on says how it went. Those it is about. */
  back(): string[] {
    const open = this.list.filter((d) => d.lost && d.yes === undefined);
    const turn = this.begins();
    for (const d of open) Object.assign(d, { yes: turn, since: Date.now() });
    return open.map((d) => d.id);
  }
  /** Those whose yes is there and that may not be read again yet, by what `read` says of a record; and those that are over are let go. */
  tend(read: (id: string) => number): string[] {
    const now = Date.now();
    this.list = this.list.filter((d) => d.yes === undefined || read(d.id) < d.yes || now - d.since! < OVER);
    return this.list.filter((d) => d.yes !== undefined && read(d.id) < d.yes).map((d) => d.id);
  }
  clear(): void {
    this.list = [];
  }

  private lies = (d: Lies, read: number): boolean => d.yes === undefined || read < d.yes;
  /** Whether there is a thing here only because I made it. */
  makes = (id: string): boolean => this.list.some((d) => d.id === id && d.made && d.yes === undefined);

  /** A record with mine on top. `read`: when the reading of it began, 0 when there was none. */
  over(id: string, tree: Tree | null | undefined, read: number): Tree | null | undefined {
    let now = tree;
    let mark: 'yes' | 'late' | 'unsure' | undefined;
    for (const d of this.list) {
      if (d.id !== id || !this.lies(d, read)) continue;
      if (d.made && !now) now = this.how.row(d.kind, { ...d.made.values, id, author: this.how.me, createdAt: d.at });
      else if (d.gone) now = now === undefined ? undefined : null;
      if (now && !d.made && !d.gone) now = this.change(d, now);
      if (!d.quiet && d.yes === undefined) mark = d.lost ? 'unsure' : mark === 'unsure' ? mark : Date.now() - d.begun >= LATE ? 'late' : (mark ?? 'yes');
    }
    return now && mark ? [now[0], now[1], now[2], [...now[3], n(SENDING, mark === 'yes' ? null : mark)]] : now;
  }
  private change(d: Lies, tree: Tree): Tree {
    const now = { ...d.set };
    const of = (f: string): unknown[] => [now[f] ?? held(tree, f) ?? []].flat();
    for (const [f, v] of Object.entries(d.add ?? {})) now[f] = [...of(f), ...v.filter((x) => !of(f).includes(x))];
    for (const [f, v] of Object.entries(d.remove ?? {})) now[f] = of(f).filter((x) => !v.includes(x));
    const made = this.how.row(d.kind, { ...now, id: d.id });
    if (!made) return tree;
    const named = (c: Tree): string => (c[0] === 'GROUP' ? (textOf(c, 'NAME') ?? '') : c[0]);
    const order = new Map(this.how.order(d.kind).map((f, i) => [f, i]));
    const stands = (c: Tree): number => (c[0] === 'OF' ? -1 : (order.get(named(c)) ?? order.size));
    const all = [...tree[3].filter((c) => !(named(c) in now)), ...made[3].filter((c) => named(c) in now)];
    return [tree[0], tree[1], tree[2], all.map((c, i) => [c, i] as const).sort(([a, i], [b, j]) => stands(a) - stands(b) || i - j).map(([c]) => c)];
  }

  /**
   * The answer to a question with mine on top: which records, and how many. `read`: when it was last known of a record whether it is in it.
   * `shown`: a record as it is with mine on it.
   */
  answer(kind: string, query: Query, now: { ids: string[]; total?: number }, read: (id: string) => number, shown: (id: string) => Tree | null | undefined, before: (a: Tree, b: Tree, order: Query['order']) => boolean): { ids: string[]; total?: number } {
    let { ids, total } = now;
    const whole = now.total === undefined || now.ids.length === now.total;
    const { list } = query;
    const seen = new Set<string>();
    // In a list of a thing it is that thing that says who is in it.
    const lists = new Map<string, boolean>();
    if (list) for (const d of this.list) {
      if (d.id !== list.id) continue;
      for (const x of d.add?.[list.name] ?? []) if (this.lies(d, read(String(x)))) lists.set(String(x), true);
      for (const x of d.remove?.[list.name] ?? []) if (this.lies(d, read(String(x)))) lists.set(String(x), false);
    }
    for (const d of [...this.list, ...[...lists.keys()].map((id): Lies => ({ id, kind, at: '', begun: 0 }))]) {
      const { id } = d;
      if (seen.has(id) || d.kind !== kind || !(lists.has(id) || this.lies(d, read(id)))) continue;
      seen.add(id);
      const tree = shown(id);
      const had = ids.includes(id);
      const is = Boolean(tree) && (!list || (lists.get(id) ?? had)) && fits(tree!, query.where);
      if (!is && !had) continue;
      const rest = had ? ids.filter((x) => x !== id) : ids;
      if (!is) { ids = rest; if (total !== undefined) total--; continue; }
      // A page further on does not get it: it would stand on two.
      if (!had && query.from) continue;
      if (had && !Object.keys({ ...d.set, ...d.add, ...d.remove }).some((f) => query.sorts.has(f))) continue;
      const at = rest.findIndex((x) => { const t = shown(x); return t && before(tree!, t, query.order); });
      // Behind the last one that is known there may be others: then it is not here.
      if (at < 0 && !whole && !had) { if (d.made && total !== undefined) total++; continue; }
      ids = at < 0 ? [...rest, id] : [...rest.slice(0, at), id, ...rest.slice(at)];
      if (!had && total !== undefined) total++;
    }
    return { ids, total };
  }
  /** How many more there are of a kind than were counted when `read` was, as far as I made or deleted them. */
  more(kind: string, read: number): number {
    return this.list.reduce((s, d) => s + (d.kind === kind && this.lies(d, read) ? (d.made ? 1 : d.gone ? -1 : 0) : 0), 0);
  }
}

const VALUE: Record<string, (t: Tree) => unknown> = { id: (t) => t[1], author: (t) => part(t, 'BY')?.[1], createdAt: (t) => part(t, 'AT')?.[1], timestamp: (t) => part(t, 'AT')?.[1] };
/** Whether a record is what a `where` asks for, in the forms `ask.ts` writes, as the node would say it. */
export function fits(tree: Tree, where?: Record<string, unknown>): boolean {
  return Object.entries(where ?? {}).every(([key, want]): boolean => {
    if (key === 'NOT') return !fits(tree, want as Record<string, unknown>);
    if (key === 'AND') return (want as Record<string, unknown>[]).every((w) => fits(tree, w));
    if (key === 'OR') return (want as Record<string, unknown>[]).some((w) => fits(tree, w));
    const has = [VALUE[key] ? VALUE[key](tree) : (held(tree, key) ?? [])].flat().filter((v) => v !== undefined && v !== null);
    if (Array.isArray(want)) return has.some((v) => want.includes(v));
    if (want === null || typeof want !== 'object') return has.some((v) => v === want);
    const w = want as Record<string, unknown>;
    if ('contains' in w) return has.some((v) => String(v).toLowerCase().includes(String(w.contains).toLowerCase()));
    const time = key === 'createdAt' || key === 'timestamp';
    return has.some((v) => { const x = time ? Date.parse(String(v)) : Number(v); return Object.entries(w).every(([k, b]) => (k === 'lt' ? x < Number(b) : k === 'lte' ? x <= Number(b) : k === 'gt' ? x > Number(b) : k === 'gte' ? x >= Number(b) : false)); });
  });
}
