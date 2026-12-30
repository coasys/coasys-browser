/**
 * What is on a level, as rows: the same for every level and every kind. A level has sections, one for each kind of thing in
 * it, and a section has rows. Which columns there are comes from the description of the kind, and which rows are there is
 * asked of the source as a question (WHERE, ORDER, TEXT, FROM, LIMIT). What a source says it did not answer is worked out here over
 * what came, and then it is said how much of it that was.
 *
 * No DOM here. `listing.ts` draws rows, `sift.ts` the field to filter with; the canvas takes from here what fits a filter.
 */
import type { Description, Field } from '../kinds/describe';
import { plainly, shown, TITLES, titleOf, words } from '../kinds/names';
import { HEAD, node, part, textOf, type Tree } from '../engine/tree';

/** What is needed of the levels, for one source. */
export interface Lens {
  /** Whose a thing is to do, for a filter. */
  whose?(source: string, t: Tree): string | undefined;
  open(source: string, address: string, ask?: Tree): Tree | null;
  person(source: string, did: string): string;
  idOf(source: string, address: string): string;
  /** What hangs on things of this kind, of whatever kind it is. */
  hangs?(source: string, d: Description): Rel[];
  /** Those of a group that are not of the place: suggested in a call and not kept. They stand in no list of it. */
  off?(source: string, address: string): Set<string>;
  /** What somebody put below another thing by a connection, and no field says it: by its address, what it stands below. */
  tied?(source: string): ReadonlyMap<string, { up: string }> | undefined;
}
/** So many rows are asked for at once, and so many at most when a part of the question is worked out here. */
export const PAGE = 60;
export const WHOLE = 1000;
/** Of each kind so many are taken into one list by time. */
export const NEWEST = 200;

/** What somebody filters by. Empty parts ask for nothing. */
export interface Sift { text: string; kind: string; by: string; state: string; fields: Record<string, string>; /** Whose it is to do: `mine`, or `nobody`. */ who?: string; /** Only these: what is new since one was here. `key` says which they are. */ since?: { key: string; ids: ReadonlySet<string> } }
/** Whose a thing is, as who filters asks: nothing for a kind that nobody can take. */
export type Whose = (t: Tree) => string | undefined;
export const NONE: Sift = { text: '', kind: '', by: '', state: '', fields: {} };
export const isOn = (s: Sift): boolean => Boolean(s.text.trim() || s.kind || s.by || s.state || s.who || s.since || Object.values(s.fields).some(Boolean));
/** By what a section is sorted: `name`, `at`, `state`, or a field. Without one it is as the source has it. */
export interface Sort { key: string; down: boolean }
export interface Column { key: string; label: string; type: string; field?: Field }

const isName = (d: Description): string | undefined => TITLES.map((t) => d.fields.find((f) => f.name === t && f.type === 'string')).find(Boolean)?.name ?? d.fields.find((f) => f.required && f.type === 'string')?.name ?? d.fields.find((f) => f.type === 'string' && !f.many)?.name;
/** The field a thing of this kind is called by. */
export const nameField = isName;
/**
 * Two or three fields of a kind, for a row. Those the kind itself puts in front (`COLUMN 1`) come first; then what a glance is for:
 * a choice, a time, a number, yes or no, what it is tied to; a long text last. In the order the kind has them.
 */
export function columnsOf(d: Description, most = 3): Column[] {
  const name = isName(d);
  const worth = (f: Field): number => (f.column ? f.column - 100 : f.options.length ? 0 : f.type === 'time' ? 1 : f.type === 'number' ? 2 : f.type === 'boolean' ? 3 : f.type === 'ref' ? 4 : f.required ? 5 : 6);
  const fields = d.fields.filter((f) => f.name !== name && !f.secret && !['lines', 'json'].includes(f.type) && !['NAME', 'DID', 'PICTURE'].includes(f.name));
  // What a row stands under says where it is already.
  const up = treeRel(d)?.field;
  const list = fields.filter((f) => f.name !== up || f.column).map((f, n) => ({ f, n })).sort((a, b) => worth(a.f) - worth(b.f) || a.n - b.n).slice(0, d.flows.length ? most - 1 : most);
  const said = list.sort((a, b) => (a.f.column ?? 50) - (b.f.column ?? 50) || a.n - b.n).map(({ f }): Column => ({ key: f.name, label: f.label, type: f.type, field: f }));
  const first = said.filter((c) => c.field!.column);
  return [...first, ...(d.flows.length ? [{ key: 'state', label: 'state', type: 'state' }] : []), ...said.filter((c) => !first.includes(c))];
}
/** What hangs on a thing of this kind and is of the same kind, or of another: it opens under it. */
export interface Rel { kind: string; field: string }
export function relsOf(d: Description): Rel[] {
  const said = (d.arrange.follow ?? []).map((f) => ({ kind: f.rel.slice(0, f.rel.lastIndexOf('.')), field: f.rel.slice(f.rel.lastIndexOf('.') + 1) }));
  if (said.length) return said;
  const own = d.fields.find((f) => f.type === 'ref' && !f.many && f.of === d.name);
  return own ? [{ kind: d.name, field: own.name }] : [];
}
/** The one that makes a tree of the kind itself: by a field that names things of the same kind, as far as it says so. */
export const treeRel = (d: Description): Rel | undefined => relsOf(d).find((r) => r.kind === d.name && [d.name, '', undefined].includes(d.fields.find((f) => f.name === r.field)?.of));

/**
 * What hangs on the things of a kind, and on that, by what the kinds themselves say. A kind that is followed by a field of its own
 * (`FOLLOW ( REL Task.part_of )`) stands under what that field names, and the field says of which kind that is. So a thing of another
 * kind stands under this one too. `is` gives a kind by its name, `all` are the names of those there are.
 */
export function hangsOn(d: Description, all: string[], is: (name: string) => Description | undefined): (Rel & { of: string })[] {
  const out = relsOf(d).map((r) => ({ ...r, of: d.name }));
  const reached = [d.name, ...out.map((r) => r.kind)];
  for (let i = 0; i < reached.length; i++) for (const name of all) {
    const k = is(name);
    for (const r of k ? relsOf(k) : []) {
      if (r.kind !== name || out.some((o) => o.kind === r.kind && o.field === r.field) || k!.fields.find((f) => f.name === r.field)?.of !== reached[i]) continue;
      out.push({ ...r, of: reached[i]! });
      if (!reached.includes(name)) reached.push(name);
    }
  }
  return out;
}

// ---- values ----

const field = (t: Tree, name: string): Tree | undefined => t[3].find((c) => c[0] === name || (c[0] === 'GROUP' && textOf(c, 'NAME') === name));
export const stateOf = (t: Tree): string => { const run = part(t, 'RUN'); return (run && textOf(run, 'STATE')) ?? ''; };
/** What a thing is sorted by. Nothing sorts last, either way. */
export function valueOf(t: Tree, key: string, named: (address: string) => string = (a) => a): string | number | undefined {
  if (key === 'name') return titleOf(t).toLocaleLowerCase();
  if (key === 'at') return textOf(t, 'AT');
  if (key === 'state') return stateOf(t) || undefined;
  const f = field(t, key);
  if (!f) return undefined;
  if (f[0] === 'GROUP') return Number(part(f, 'COUNT')?.[1] ?? f[3].filter((r) => r[0] === 'REF').length);
  if (f[2]) return named(String(f[1])).toLocaleLowerCase();
  if (typeof f[1] === 'number') return f[1];
  if (typeof f[1] === 'boolean') return f[1] ? 0 : 1;
  return shown(f).toLocaleLowerCase() || undefined;
}
export function compare(a: Tree, b: Tree, s: Sort, named?: (address: string) => string): number {
  const [x, y] = [valueOf(a, s.key, named), valueOf(b, s.key, named)];
  if (x === undefined || y === undefined) return x === y ? 0 : x === undefined ? 1 : -1;
  const n = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
  return s.down ? -n : n;
}
const NOT_TEXT = ['OF', 'BY', 'AT', 'CAN', 'LAST', 'REFUSAL', 'PENDING', 'SENDING', 'RUN', 'PLACES', 'PROOF', 'HERE', 'PICTURE', 'ALIKE', 'BOT_OF'];
/** Whether a thing fits, as far as it can be told from the thing itself. */
export function fits(t: Tree, s: Sift, whose?: Whose): boolean {
  if (s.who && whose?.(t) !== s.who) return false;
  if (s.since && !s.since.ids.has(String(t[1]))) return false;
  if (s.kind && textOf(t, 'OF') !== s.kind) return false;
  if (s.by && textOf(t, 'BY') !== s.by) return false;
  if (s.state && stateOf(t) !== s.state) return false;
  for (const [k, want] of Object.entries(s.fields)) if (want && String(field(t, k)?.[1] ?? (want === 'false' ? 'false' : '')) !== want) return false;
  const text = s.text.trim().toLowerCase();
  return !text || t[3].some((f) => !NOT_TEXT.includes(f[0]) && f[0] !== 'GROUP' && !f[2] && shown(f).toLowerCase().includes(text));
}

/** A question from a filter and an order. `state` is no field of a thing: nobody can be asked for it, it is worked out here. */
export function question(s: Sift, sort: Sort | undefined, d: Description | undefined, more: Tree[] = []): Tree[] {
  const n = node;
  const where = [
    ...(s.by ? [n('ENTRY', null, n('NAME', 'author'), n('VALUE', s.by))] : []),
    ...Object.entries(s.fields).filter(([, v]) => v).map(([k, v]) => n('ENTRY', null, n('NAME', k), n('VALUE', d?.fields.find((f) => f.name === k)?.type === 'boolean' ? v === 'true' : v))),
    // The source is asked for just these.
    ...(s.since ? [n('ENTRY', null, n('NAME', 'id'), n('LIST', null, ...[...s.since.ids].map((i) => n('VALUE', i))))] : []),
    ...more,
  ];
  const name = d && isName(d);
  const key = !sort || sort.key === 'state' ? undefined : sort.key === 'at' ? 'createdAt' : sort.key === 'name' ? name : sort.key;
  return [
    ...(where.length ? [n('WHERE', null, n('OBJECT', null, ...where))] : []),
    ...(key ? [n('ORDER', null, n('OBJECT', null, n('ENTRY', null, n('NAME', key), n('VALUE', sort!.down ? 'desc' : 'asc'))))] : []),
    ...(s.text.trim() ? [n('TEXT', s.text.trim())] : []),
  ];
}

const NOBODY: Set<string> = new Set();

// ---- a section ----

/** One row: what stands in it is drawn from its tree. `deep`: how far it is inside. */
export interface Line { address: string; tree?: Tree; deep: number; /** So many hang on it, when that is known. */ kids: number; open: boolean }
export interface Section {
  key: string;
  label: string;
  icon?: string;
  hue: number;
  /** The level of its own, when it has one. */
  id?: string;
  description?: Description;
  columns: Column[];
  sort?: Sort;
  shut: boolean;
  /** So many rows as it is now, and without a filter. Undefined while it is asked for. */
  count(): number | undefined;
  all(): number | undefined;
  /** How many lines are drawn: rows, and what is open under them. */
  lines(): number;
  line(i: number): Line | undefined;
  indexOf(address: string): number;
  toggle(address: string): void;
  /** Only so many of the newest were looked at: the source could not answer a part of the question itself. */
  within(): number | undefined;
  /** A row that is not here yet is asked for by looking at it. */
  sift(s: Sift): void;
  sortBy(s: Sort | undefined): void;
  /** What is known may be another now. */
  again(): void;
}

/** The things of one kind, by the address of their group. */
export class Group implements Section {
  readonly key: string;
  readonly columns: Column[];
  sort?: Sort;
  shut = false;
  private s: Sift = NONE;
  private pages = new Map<number, Tree[]>();
  private n?: number;
  private whole?: Tree[];
  private limited?: number;
  private opened = new Set<string>();
  private kids = new Map<string, Tree[]>();
  private asked = new Set<number>();
  private rels: Rel[];
  private tree?: Rel;

  constructor(private lens: Lens, readonly source: string, readonly address: string, readonly label: string, readonly hue: number, readonly icon: string | undefined, readonly description: Description | undefined, readonly id?: string) {
    this.key = `${source}|${address}`;
    this.columns = description ? columnsOf(description) : [];
    this.rels = description ? (lens.hangs?.(source, description) ?? relsOf(description)) : [];
    // Those tied to one thing are not looked through for what hangs on them.
    this.tree = description && address === description.name ? treeRel(description) : undefined;
  }
  /** Only what hangs on nothing stands at the top, as long as nobody filters. */
  private get rooted(): Rel | undefined {
    return isOn(this.s) ? undefined : this.tree;
  }
  sift(s: Sift): void {
    if (JSON.stringify(s) === JSON.stringify(this.s)) return;
    this.s = s;
    this.again();
  }
  sortBy(s: Sort | undefined): void {
    this.sort = s;
    this.again();
  }
  again(): void {
    this.pages.clear();
    this.kids.clear();
    this.asked.clear();
    this.n = this.whole = this.limited = this.every = undefined;
  }
  private whose = (t: Tree): string | undefined => this.lens.whose?.(this.source, t);
  /** The kind that is picked is this one, or none is. */
  private get out(): boolean {
    return Boolean(this.s.kind && this.s.kind !== (this.description?.name ?? this.address));
  }
  private named = (address: string): string => { const t = this.lens.open(this.source, address); return t ? titleOf(t) : address; };
  /** A thing with where it is in its flow: a list of records does not say it. */
  private withState = (t: Tree): Tree => (!this.description?.flows.length || part(t, 'RUN') ? t : ((r) => (r?.[0] === 'RECORD' && !part(r, 'PENDING') ? r : t))(this.lens.open(this.source, String(t[1]))));

  private page(no: number): Tree[] | undefined {
    if (this.whole) return this.whole.slice(no * PAGE, (no + 1) * PAGE);
    const had = this.pages.get(no);
    if (had) return had;
    const off = this.off;
    // Below another one of this list it stands there, and not at the top too.
    const tied = isOn(this.s) || this.address !== this.description?.name ? undefined : this.lens.tied?.(this.source);
    const here = !tied?.size && !this.s.state && !this.s.who && this.sort?.key !== 'state' && !off.size;
    const rooted = this.rooted;
    const parts = question(this.s, this.sort, this.description, rooted ? [node('ENTRY', null, node('NAME', rooted.field), node('OBJECT', null, node('ENTRY', null, node('NAME', 'exists'), node('VALUE', false))))] : []);
    const g = this.lens.open(this.source, this.address, node('ASK', null, ...parts, node('FROM', here ? no * PAGE : 0), node('LIMIT', here ? PAGE : WHOLE)));
    if (!g) return void (this.n = 0);
    const rows = g[3].filter((r) => r[0] === 'RECORD');
    const left = part(g, 'LEFT')?.[3].map((v) => String(v[1])) ?? [];
    const total = part(g, 'COUNT')?.[1] as number | undefined;
    if (part(g, 'PENDING') || (rows.length && rows.every((r) => part(r, 'PENDING')))) { if (total !== undefined && here && !left.length) this.n = total; return undefined; }
    if (here && !left.length) {
      this.n = total ?? rows.length;
      this.pages.set(no, rows);
      return rows;
    }
    // A part of it is worked out here, over what came.
    const up = rooted?.field;
    const ids = new Set(rows.map((r) => String(r[1])));
    let list = rows.map(this.s.state || this.sort?.key === 'state' ? this.withState : (t: Tree) => t).filter((t) => !off.has(String(t[1])) && fits(t, { ...this.s, kind: '' }, this.whose) && !(up && textOf(t, up) && ids.has(textOf(t, up)!)));
    if (tied?.size) list = list.filter((t) => { const up = tied.get(String(t[1]))?.up; return up === undefined || !ids.has(up); });
    if (this.sort) list = [...list].sort((a, b) => compare(a, b, this.sort!, this.named));
    const of = Number(part(g, 'PARTIAL')?.[1] ?? 0) || (total ?? 0);
    this.limited = of > rows.length ? rows.length : undefined;
    this.whole = list;
    this.n = list.length;
    return list.slice(no * PAGE, (no + 1) * PAGE);
  }
  count(): number | undefined {
    if (this.out) return 0;
    if (this.n === undefined) this.page(0);
    return this.n;
  }
  all(): number | undefined {
    if (this.every !== undefined) return this.every;
    const g = this.lens.open(this.source, this.address, HEAD);
    const n = g && part(g, 'COUNT')?.[1];
    return (this.every = n === undefined || n === null ? undefined : Math.max(0, Number(n) - this.off.size));
  }
  private every?: number;
  private get off(): Set<string> {
    return this.lens.off?.(this.source, this.address) ?? NOBODY;
  }
  within = (): number | undefined => (this.count(), this.limited);
  private at(i: number): Tree | undefined {
    return this.page(Math.floor(i / PAGE))?.[i % PAGE];
  }
  /** What hangs on the things of one page is asked for in one question for each relation. */
  private hang(no: number): void {
    if (this.asked.has(no) || (!this.rels.length && !this.lens.tied?.(this.source)?.size)) return;
    const rows = this.page(no);
    if (!rows?.length) return;
    this.look(rows.map((r) => String(r[1]))) && this.asked.add(no);
  }
  private look(ids: string[]): boolean {
    let done = true;
    const tied = this.lens.tied?.(this.source);
    for (const rel of this.rels) {
      const mine = new Set(ids);
      const g = this.lens.open(this.source, rel.kind, node('ASK', null, node('WHERE', null, node('OBJECT', null, node('ENTRY', null, node('NAME', rel.field), node('LIST', null, ...ids.map((i) => node('VALUE', i)))))), node('LIMIT', WHOLE)));
      if (!g || part(g, 'PENDING')) { done = false; continue; }
      const by = new Map<string, Tree[]>();
      for (const r of g[3]) if (r[0] === 'RECORD' && !(this.lens.off?.(this.source, rel.kind) ?? NOBODY).has(String(r[1]))) { const up = textOf(r, rel.field); if (up && mine.has(up) && (tied?.get(String(r[1]))?.up ?? up) === up) by.set(up, [...(by.get(up) ?? []), r]); }
      for (const [up, list] of by) {
        const had = (this.kids.get(up) ?? []).filter((x) => !list.some((y) => y[1] === x[1]));
        this.kids.set(up, [...had, ...list].sort(this.sort ? (a, b) => compare(a, b, this.sort!, this.named) : () => 0));
      }
      for (const i of ids) if (!this.kids.has(i)) this.kids.set(i, []);
    }
    if (tied?.size) {
      const mine = new Set(ids);
      for (const [child, { up }] of tied) {
        if (!mine.has(up) || this.kids.get(up)?.some((x) => x[1] === child)) continue;
        const t = this.lens.open(this.source, child);
        if (!t || part(t, 'PENDING')) { done = false; continue; }
        this.kids.set(up, [...(this.kids.get(up) ?? []), t]);
      }
      for (const i of ids) if (!this.kids.has(i)) this.kids.set(i, []);
    }
    return done;
  }
  /** What is drawn under an open row, as deep as somebody opened it. */
  private under(address: string, deep: number, seen: Set<string>): Line[] {
    if (!this.opened.has(address) || seen.has(address)) return [];
    const list = this.kids.get(address) ?? [];
    const unknown = list.map((r) => String(r[1])).filter((i) => !this.kids.has(i));
    if (unknown.length) this.look(unknown);
    const on = new Set([...seen, address]);
    return list.flatMap((r) => { const a = String(r[1]); return [{ address: a, tree: r, deep, kids: this.kids.get(a)?.length ?? 0, open: this.opened.has(a) }, ...this.under(a, deep + 1, on)]; });
  }
  /** The open rows of the top, where they are, with what stands under each. */
  private blocks(): { at: number; lines: Line[] }[] {
    if (!this.opened.size) return [];
    const out: { at: number; lines: Line[] }[] = [];
    const of = (no: number, rows: Tree[]) => rows.forEach((r, i) => { const a = String(r[1]); if (this.opened.has(a)) { this.hang(no); out.push({ at: no * PAGE + i, lines: this.under(a, 1, new Set()) }); } });
    if (this.whole) this.whole.forEach((_, i) => i % PAGE === 0 && of(i / PAGE, this.whole!.slice(i, i + PAGE)));
    else for (const [no, rows] of [...this.pages].sort(([a], [b]) => a - b)) of(no, rows);
    return out;
  }
  lines(): number {
    if (this.shut) return 0;
    return (this.count() ?? 0) + this.blocks().reduce((n, b) => n + b.lines.length, 0);
  }
  line(i: number): Line | undefined {
    let off = 0;
    for (const b of this.blocks()) {
      if (i <= b.at + off) break;
      if (i <= b.at + off + b.lines.length) return b.lines[i - b.at - off - 1];
      off += b.lines.length;
    }
    const at = i - off;
    const tree = this.at(at);
    if (!tree) return undefined;
    this.hang(Math.floor(at / PAGE));
    const address = String(tree[1]);
    return { address, tree, deep: 0, kids: this.kids.get(address)?.length ?? 0, open: this.opened.has(address) };
  }
  indexOf(address: string): number {
    const blocks = this.blocks();
    const over = (at: number): number => blocks.filter((b) => b.at < at).reduce((n, b) => n + b.lines.length, 0);
    for (const b of blocks) { const i = b.lines.findIndex((l) => l.address === address); if (i >= 0) return b.at + over(b.at) + 1 + i; }
    const seek = (rows: Tree[], from: number): number => { const i = rows.findIndex((r) => r[1] === address); return i < 0 ? -1 : from + i + over(from + i); };
    if (this.whole) return seek(this.whole, 0);
    for (const [no, rows] of this.pages) { const i = seek(rows, no * PAGE); if (i >= 0) return i; }
    return -1;
  }
  toggle(address: string): void {
    if (!this.opened.delete(address)) this.opened.add(address);
  }
}

/** All kinds of a level in one list, the newest first: so many of each, and said when there are more. */
export class ByTime implements Section {
  readonly key = 'by-time';
  readonly label = 'All, the newest first';
  readonly hue = 262;
  readonly columns: Column[] = [{ key: 'kind', label: 'kind', type: 'kind' }];
  sort?: Sort = { key: 'at', down: true };
  shut = false;
  private s: Sift = NONE;
  private list?: Tree[];
  constructor(private lens: Lens, private source: string, private groups: Group[]) {}
  sift(s: Sift): void { this.s = s; this.again(); }
  sortBy(s: Sort | undefined): void { this.sort = s ?? { key: 'at', down: true }; this.again(); }
  again(): void { this.list = undefined; }
  toggle(): void {}
  private read(): Tree[] | undefined {
    if (this.list) return this.list;
    const out: Tree[] = [];
    let waits = false;
    for (const g of this.groups) {
      const t = this.lens.open(this.source, g.address, node('ASK', null, ...question({ ...this.s, state: '', fields: {} }, { key: 'at', down: true }, g.description), node('FROM', 0), node('LIMIT', NEWEST)));
      if (!t || part(t, 'PENDING')) { waits ||= Boolean(t); continue; }
      const off = this.lens.off?.(this.source, g.address) ?? NOBODY;
      const rows = t[3].filter((r) => r[0] === 'RECORD' && !off.has(String(r[1])));
      const left = Boolean(part(t, 'LEFT'));
      const whose = (r: Tree): string | undefined => this.lens.whose?.(this.source, r);
      const all = left ? rows.filter((r) => fits(r, { ...this.s, state: '', fields: {} }, whose)).sort((a, b) => compare(a, b, { key: 'at', down: true })).slice(0, NEWEST) : rows;
      out.push(...all.map((r) => (this.s.state && g.description?.flows.length ? (this.lens.open(this.source, String(r[1])) ?? r) : r)).filter((r) => fits(r, this.s, whose)));
    }
    out.sort((a, b) => compare(a, b, this.sort!));
    if (!waits) this.list = out;
    return waits && !out.length ? undefined : out;
  }
  count = (): number | undefined => this.read()?.length;
  all = (): number | undefined => this.groups.reduce<number | undefined>((n, g) => { const a = g.all(); return n === undefined || a === undefined ? undefined : n + a; }, 0);
  lines = (): number => (this.shut ? 0 : (this.count() ?? 0));
  line(i: number): Line | undefined { const tree = this.read()?.[i]; return tree && { address: String(tree[1]), tree, deep: 0, kids: 0, open: false }; }
  indexOf = (address: string): number => this.read()?.findIndex((t) => t[1] === address) ?? -1;
  within = (): number | undefined => (this.groups.some((g) => (g.all() ?? 0) > NEWEST) ? NEWEST : undefined);
}

/** A fixed list of rows that are at hand, as the places of the home. Their trees are made by who gives them. */
export class Fixed implements Section {
  sort?: Sort;
  shut = false;
  private s: Sift = NONE;
  private list?: Tree[];
  constructor(readonly key: string, readonly label: string, readonly hue: number, readonly columns: Column[], private rows: () => Tree[], readonly icon?: string) {}
  sift(s: Sift): void { this.s = s; this.again(); }
  sortBy(s: Sort | undefined): void { this.sort = s; this.again(); }
  again(): void { this.list = undefined; }
  toggle(): void {}
  private read(): Tree[] {
    if (this.list) return this.list;
    const list = this.rows().filter((t) => fits(t, this.s));
    return (this.list = this.sort ? [...list].sort((a, b) => compare(a, b, this.sort!)) : list);
  }
  count = (): number => this.read().length;
  all = (): number => this.rows().length;
  lines = (): number => (this.shut ? 0 : this.count());
  line(i: number): Line | undefined { const tree = this.read()[i]; return tree && { address: String(tree[1]), tree, deep: 0, kids: 0, open: false }; }
  indexOf = (address: string): number => this.read().findIndex((t) => t[1] === address);
  within = (): undefined => undefined;
}

/** All that is on one level, with what somebody filters by. The list and the canvas of a level look at the same one. */
export class Board {
  sift: Sift = NONE;
  /** One list by time instead of a section for each kind. */
  time = false;
  readonly heard = new Set<() => void>();
  private parts: Section[] = [];
  private one?: ByTime;
  constructor(private make: () => Section[], private byTime: (groups: Group[]) => ByTime) {
    this.again();
  }
  /** What is there may be another now. A section that was there stays, with what is open in it and how it is sorted. */
  again(): void {
    const had = new Map(this.parts.map((p) => [p.key, p]));
    this.parts = this.make().map((p) => had.get(p.key) ?? p);
    for (const p of this.parts) p.again(), p.sift(this.sift);
    const groups = this.parts.filter((p): p is Group => p instanceof Group);
    this.one = groups.length > 1 ? this.byTime(groups) : undefined;
    this.one?.sift(this.sift);
  }
  /** What there is, whatever is shown of it. */
  get kinds(): Section[] {
    return this.parts;
  }
  get mixed(): boolean {
    return Boolean(this.one);
  }
  get sections(): Section[] {
    return this.time && this.one ? [this.one] : this.parts;
  }
  set(s: Sift): void {
    this.sift = s;
    for (const p of [...this.parts, ...(this.one ? [this.one] : [])]) p.sift(s);
    for (const f of this.heard) f();
  }
  tell(): void {
    for (const f of this.heard) f();
  }
  private sum = (of: (s: Section) => number | undefined): number | undefined => this.sections.reduce<number | undefined>((n, s) => { const a = of(s); return n === undefined || a === undefined ? undefined : n + a; }, 0);
  count = (): number | undefined => this.sum((s) => s.count());
  all = (): number | undefined => this.sum((s) => s.all());
  within = (): number | undefined => this.sections.map((s) => s.within()).find((n) => n !== undefined);
}

// ---- what one can filter by ----

export interface Facet { key: string; label: string; /** What the choice says when nothing is chosen, if not “Any …”. */ any?: string; options: { value: string; label: string }[] }
/** Kind, person, state, and the choices and yes-or-no fields of the kind one looks at: from the descriptions, and no code for any of them. */
export function facetsOf(sections: Section[], s: Sift, people: { value: string; label: string }[], /** Things here can be taken. */ taken = false): Facet[] {
  const out: Facet[] = [];
  const kinds = sections.filter((x): x is Section & { description: Description } => Boolean(x.description));
  if (kinds.length > 1) out.push({ key: 'kind', label: 'kind', options: kinds.map((k) => ({ value: k.description.name, label: k.label })) });
  if (taken) out.push({ key: 'who', label: 'who takes it', any: 'Whoever has it', options: [{ value: 'mine', label: 'Mine' }, { value: 'nobody', label: 'Nobody has it' }] });
  if (people.length > 1) out.push({ key: 'by', label: 'person', options: people });
  const one = kinds.length === 1 ? kinds : kinds.filter((k) => k.description.name === s.kind);
  const states = [...new Set((one.length ? one : kinds).flatMap((k) => k.description.flows.flatMap((f) => f.states.map((x) => x.name))))];
  if (states.length) out.push({ key: 'state', label: 'state', options: states.map((v) => ({ value: v, label: v })) });
  for (const f of one[0]?.description.fields ?? []) {
    if (f.secret || f.many) continue;
    if (f.options.length) out.push({ key: `.${f.name}`, label: f.label, options: f.options });
    else if (f.type === 'boolean') out.push({ key: `.${f.name}`, label: f.label, options: [{ value: 'true', label: `${f.label}: yes` }, { value: 'false', label: `${f.label}: no` }] });
  }
  return out;
}

/** A value of a row as somebody reads it. */
export function said(t: Tree, c: Column, named: (address: string) => string): string {
  if (c.type === 'state') return stateOf(t);
  if (c.type === 'kind') return words(textOf(t, 'OF') ?? '');
  const f = field(t, c.key);
  if (!f) return '';
  if (f[0] === 'GROUP') { const refs = f[3].filter((r) => r[0] === 'REF').map((r) => String(r[1])); return refs.length > 2 ? `${refs.length}` : refs.map(named).join(', '); }
  if (f[2]) return named(String(f[1]));
  if (typeof f[1] === 'boolean') return f[1] ? 'yes' : 'no';
  if (typeof f[1] === 'number') return f[1].toLocaleString('en-GB');
  return plainly(shown(f));
}
