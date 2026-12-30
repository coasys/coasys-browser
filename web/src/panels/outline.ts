/**
 * The outline: the things of a space as the tree the map has, at the left. What the map put below a thing (`by`, the parent
 * `standing` chose) stands below it here, and nowhere else. Levels 0, 1 and 2 are open; further down is folded, with how many
 * are inside. A kind, a person, and a message the browser brings are not rows. At home, and where the one map is off, it is
 * still the list (`things.ts`), on a board of its own: nothing here opens or hides on the canvas. Press a row and the canvas
 * goes to that thing, press it twice and one is in it. It drops down from the bar, and a pin makes it a column.
 */
import { LINE, MESSAGE } from '../ad4m/we';
import { leadsToPerson } from '../ad4m/words';
import { ofTheChat } from '../kinds/builtin';
import { icon } from '../appearance/icon';
import { EXAMPLES, type Drawing, type Levels, split } from '../workspace/levels';
import { tintOf } from '../appearance/look';
import { titleOf } from '../kinds/names';
import { el } from './panel';
import type { Plane } from '../workspace/plane';
import { type Board, fits, isOn, type Line, NONE, type Section } from './things';
import type { Tree } from '../engine/tree';

const HIGH = 32;

/** How far down is open at first. What is deeper than this is folded, and says how many are inside. */
export const OPEN_THROUGH = 2;

/** One thing the map already placed. `by` in {@link rowsOf} is the parent the map uses. */
export interface Spot { id: string; name: string; /** A kind, a person, or a message the browser brings: not a row. */ skip?: boolean }

/** One row of the outline. `i` and `up` are places in the map's list, the same numbers as `by`. */
export interface TreeRow { i: number; id: string; name: string; deep: number; /** The one it stands under, or -1. Never a second parent. */ up: number; /** How many kept things are inside it. */ under: number; open: boolean; apart: boolean }

export interface RowOpt { shut?: ReadonlySet<number>; opened?: ReadonlySet<number>; /** The chosen thing: what it stands under is opened so it can be seen. */ show?: string; /** When set, a thing is a row when it fits, or it is open under one that fits. */ fits?: (i: number) => boolean }

/**
 * Whether the outline leaves this out. A kind and the heap have no kind-name. A person is not a thing one made.
 * A message the browser brings (`MessageShape`, `we://TextBlock`, the chat's own kinds) is not either.
 * A task, and a call, stay.
 */
export function leftOut(thing: { id: string; kind: string }, of = '', about?: { at?: string; is?: { what?: string; field?: string }[] } | null): boolean {
  if (!thing.kind || thing.id.endsWith('|heap:')) return true;
  if (leadsToPerson(thing.kind) || leadsToPerson(of)) return true;
  if (!about) return false;
  if (ofTheChat(about) || about.at === LINE) return true;
  return Boolean(about.is?.some((x) => !x.field && (x.what === MESSAGE || x.what === LINE)));
}

/**
 * The rows of the outline, from the map's own parent array. `by[i]` is the parent the map uses: `standing` chose it,
 * and the map may have laid it again after that. This does not choose a parent. A thing stands under that one only.
 * What is left out is walked past, so what hung on a person or a kind stands where that one stood.
 * Levels 0, 1 and 2 are open. Deeper than that is folded, and `under` is how many kept things are inside.
 * `show` opens every ancestor of the chosen thing. A filter keeps a thing that fits, and what is open under it.
 */
export function rowsOf(things: readonly Spot[], by: ArrayLike<number>, opt: RowOpt = {}): TreeRow[] {
  const n = things.length;
  const keep = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (things[i] && !things[i]!.skip) keep[i] = 1;
  const up = new Int32Array(n);
  up.fill(-1);
  const stamp = new Int32Array(n);
  let mark = 1;
  for (let i = 0; i < n; i++) {
    if (!keep[i]) continue;
    let x = i < by.length ? by[i]! : -1;
    const start = ++mark;
    let guard = 0;
    while (x >= 0 && x < n && guard++ <= n) {
      if (stamp[x] === start || x === i) { x = -1; break; }
      stamp[x] = start;
      if (keep[x]) break;
      x = x < by.length ? by[x]! : -1;
    }
    up[i] = x >= 0 && x < n && keep[x] ? x : -1;
  }
  const kids: number[][] = new Array(n);
  const roots: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) kids[i] = [];
  for (let i = 0; i < n; i++) {
    if (!keep[i]) continue;
    const p = up[i]!;
    if (p < 0) roots.push(i);
    else kids[p]!.push(i);
  }
  const under = new Int32Array(n);
  {
    const stack: number[] = roots.slice();
    const seen = new Uint8Array(n);
    while (stack.length) {
      const i = stack[stack.length - 1]!;
      if (seen[i] === 2) { stack.pop(); continue; }
      if (seen[i] === 1) {
        seen[i] = 2;
        stack.pop();
        let c = 0;
        const list = kids[i]!;
        for (let k = 0; k < list.length; k++) c += 1 + under[list[k]!]!;
        under[i] = c;
      } else {
        seen[i] = 1;
        const list = kids[i]!;
        for (let k = list.length - 1; k >= 0; k--) stack.push(list[k]!);
      }
    }
  }
  const deep = new Int32Array(n);
  {
    const stack: { i: number; d: number }[] = [];
    for (let r = roots.length - 1; r >= 0; r--) stack.push({ i: roots[r]!, d: 0 });
    while (stack.length) {
      const cur = stack.pop()!;
      deep[cur.i] = cur.d;
      const list = kids[cur.i]!;
      for (let k = list.length - 1; k >= 0; k--) stack.push({ i: list[k]!, d: cur.d + 1 });
    }
  }
  const forced = new Uint8Array(n);
  if (opt.show) {
    let s = -1;
    for (let i = 0; i < n; i++) if (keep[i] && things[i]!.id === opt.show) { s = i; break; }
    let x = s >= 0 ? up[s]! : -1;
    let guard = 0;
    while (x >= 0 && guard++ <= n) (forced[x] = 1), (x = up[x]!);
  }
  const isOpen = (i: number): boolean => {
    if (!kids[i]?.length) return false;
    if (forced[i]) return true;
    if (opt.shut?.has(i)) return false;
    if (opt.opened?.has(i)) return true;
    return deep[i]! <= OPEN_THROUGH;
  };
  const hit = opt.fits ? new Uint8Array(n) : undefined;
  if (hit && opt.fits) for (let i = 0; i < n; i++) if (keep[i] && opt.fits(i)) hit[i] = 1;
  const chainOpen = (i: number): boolean => {
    let x = up[i]!;
    let guard = 0;
    while (x >= 0 && guard++ <= n) { if (!isOpen(x)) return false; x = up[x]!; }
    return true;
  };
  const include = (i: number): boolean => {
    if (!keep[i]) return false;
    if (!hit) return chainOpen(i);
    if (hit[i]) {
      let x = up[i]!;
      let guard = 0;
      while (x >= 0 && guard++ <= n) { if (hit[x] && !isOpen(x)) return false; x = up[x]!; }
      return true;
    }
    if (!chainOpen(i)) return false;
    let x = up[i]!;
    let guard = 0;
    while (x >= 0 && guard++ <= n) { if (hit[x]) return isOpen(x); x = up[x]!; }
    return false;
  };
  const out: TreeRow[] = [];
  const stack: { i: number; shownUp: number; shownDeep: number; next: number; entered: boolean }[] = [];
  for (let r = roots.length - 1; r >= 0; r--) stack.push({ i: roots[r]!, shownUp: -1, shownDeep: 0, next: 0, entered: false });
  while (stack.length) {
    const f = stack[stack.length - 1]!;
    if (!f.entered) {
      f.entered = true;
      if (!include(f.i)) {
        stack.pop();
        if (hit) { const list = kids[f.i]!; for (let k = list.length - 1; k >= 0; k--) stack.push({ i: list[k]!, shownUp: f.shownUp, shownDeep: f.shownDeep, next: 0, entered: false }); }
        continue;
      }
      const open = isOpen(f.i);
      out.push({ i: f.i, id: things[f.i]!.id, name: things[f.i]!.name, deep: f.shownDeep, up: f.shownUp, under: under[f.i]!, open, apart: Boolean(hit && !hit[f.i]) });
      if (!open) { stack.pop(); continue; }
    }
    const list = kids[f.i]!;
    if (f.next < list.length) stack.push({ i: list[f.next++]!, shownUp: f.i, shownDeep: f.shownDeep + 1, next: 0, entered: false });
    else stack.pop();
  }
  return out;
}

/** Which rows a window draws. A few past what is in sight, and never the whole list when the list is long. */
export function windowOf(count: number, top: number, view: number, high = HIGH, pad = 4): { first: number; last: number } {
  if (count <= 0) return { first: 0, last: -1 };
  const first = Math.max(0, Math.floor(top / high) - pad);
  const last = Math.min(count - 1, Math.ceil((top + Math.max(0, view)) / high) + pad);
  return { first, last };
}
interface Row { key: string; section?: Section; line?: Line; id?: string; tree?: TreeRow }
interface Mark { tint: number; icon?: string }

export class Outline {
  readonly el = el('div', 'outline');
  private field = el('input');
  private people = el('div', 'found');
  private box = el('div', 'rows');
  private body = el('div', 'body');
  private note = el('p', 'none');
  private board?: Board;
  private id = '';
  private on = false;
  private cursor?: string;
  private rows: Row[] = [];
  private drawn = new Map<string, HTMLElement>();
  private raf = 0;
  private watch = 0;
  private fresh = true;
  /** What one folded or opened, by the thing, so a new paint keeps it. */
  private shut = new Set<string>();
  private opened = new Set<string>();
  /** The chosen thing last brought into view. A later scroll is left alone. */
  private seen?: string;
  /** The chosen thing the last draw was for. The watch asks this, not `seen`: a thing with no row is never seen. */
  private drawnFor?: string;
  private lines: TreeRow[] = [];
  private spots: Spot[] = [];
  private mark: Mark[] = [];

  /** `show` brings a thing into view on the canvas, `enter` goes into it. */
  constructor(private world: Levels, private plane: Plane, private show: (id: string) => void, private enter: (path: string[]) => void) {
    this.field.type = 'text';
    this.field.placeholder = 'Find here: a word or a name';
    this.field.setAttribute('aria-label', 'Find in this space');
    this.field.autocomplete = 'off';
    this.field.oninput = () => { this.board?.set({ ...NONE, text: this.field.value }); this.draw(); };
    this.field.onkeydown = (e) => { if (e.key === 'ArrowDown') e.preventDefault(), this.step(1), this.box.focus({ preventScroll: true }); };
    this.box.tabIndex = 0;
    this.box.setAttribute('role', 'tree');
    this.box.setAttribute('aria-label', 'What is in this space');
    this.box.onscroll = () => { this.raf ||= requestAnimationFrame(() => { this.raf = 0; this.paint(); }); };
    this.box.onkeydown = this.key;
    this.box.append(this.body);
    this.el.append(this.field, this.people, this.box, this.note);
    new ResizeObserver(() => this.paint()).observe(this.box);
  }
  /** What it is of: the space one is in, or the level when that is in none. */
  private get of(): string {
    const id = this.plane.current;
    if (id === this.world.root || id === EXAMPLES || id === this.world.node) return id;
    return `${split(id).source}|`;
  }
  /** Whether there is one here. */
  get here(): boolean {
    return this.of !== this.world.node && this.world.boardOf(this.of).sections.length > 0;
  }
  look(on: boolean): void {
    this.on = on;
    if (!on) { if (this.watch) cancelAnimationFrame(this.watch), (this.watch = 0); return; }
    const id = this.of;
    if (id !== this.id) {
      this.id = id;
      this.board = this.world.boardOf(id);
      this.field.value = '';
      this.cursor = undefined;
      this.box.scrollTop = 0;
      this.shut.clear();
      this.opened.clear();
      this.seen = undefined;
      this.lines = [];
      // Of a space with several kinds one sees the kinds first. The map's tree has no kind to fold.
      if (!this.mapNow() && id !== this.world.root && this.board.sections.length > 3) for (const s of this.board.sections) s.shut = true;
      const at = !this.mapNow() && this.board.sections.find((s) => s.id && this.plane.currentPath.includes(s.id));
      if (at) at.shut = false;
    } else this.board!.again();
    this.fresh = true;
    this.draw();
    this.arm();
  }
  focus(): void {
    this.field.focus({ preventScroll: true });
  }

  private level = (address: string): string => (this.id === this.world.root || this.id === EXAMPLES ? address : this.world.idOf(this.id, address));
  private name = (t: Tree): string => (this.id === this.world.root || this.id === EXAMPLES ? titleOf(t) : this.world.face(split(this.id).source, t).name);

  private draw(): void {
    if (!this.on || !this.board) return;
    this.fresh = true;
    this.drawnFor = this.plane.chosen;
    // Whose they are is asked for by name more often than by anything else.
    const text = this.field.value.trim().toLowerCase();
    const who = text.length > 1 && !this.board.sift.by ? this.world.authors(this.id).filter((p) => p.label.toLowerCase().includes(text)).slice(0, 3) : [];
    const by = this.board.sift.by ? this.world.authors(this.id).find((p) => p.value === this.board!.sift.by)?.label : undefined;
    this.people.replaceChildren(...who.map((p) => {
      const b = el('button', '', `What ${p.label === 'You' ? 'you' : p.label} made`);
      b.type = 'button';
      b.dataset.by = p.value;
      b.onclick = () => { this.field.value = ''; this.board!.set({ ...NONE, by: p.value }); this.draw(); };
      return b;
    }), ...(by ? [(() => { const b = el('button', 'on', `Made by ${by === 'You' ? 'you' : by} ×`); b.type = 'button'; b.onclick = () => { this.board!.set(NONE); this.draw(); }; return b; })()] : []));
    this.paint();
  }
  /** The whole space, as the map has it. Home, the examples and the old ways stay on the list. */
  private mapNow(): Drawing | undefined {
    if (!this.id || this.id === this.world.root || this.id === EXAMPLES || this.id === this.world.node) return undefined;
    const { source, address } = split(this.id);
    if (address) return undefined;
    return this.world.allOf(source);
  }
  private arm(): void {
    if (this.watch) return;
    const loop = (): void => {
      this.watch = 0;
      if (!this.on) return;
      // A thing chosen on the map opens here too, without anyone painting the bar again.
      if (this.plane.chosen !== this.drawnFor) this.draw();
      this.watch = requestAnimationFrame(loop);
    };
    this.watch = requestAnimationFrame(loop);
  }
  private read(m: Drawing): void {
    const insides = this.world.about(split(this.id).source, '')?.inside ?? [];
    this.spots = [];
    this.mark = [];
    for (const t of m.things) {
      const about = insides.find((i) => i.label.toLowerCase() === t.kind.toLowerCase() || i.name.toLowerCase() === t.kind.toLowerCase());
      this.spots.push({ id: t.id, name: t.name, skip: leftOut({ id: t.id, kind: t.kind }, about?.name ?? '', about) });
      this.mark.push({ tint: t.tint, icon: about?.icon });
    }
  }
  /** Bring the chosen thing into the window once, when it changes. */
  private follow(): void {
    const id = this.plane.chosen;
    if (id === this.seen) return;
    const i = id ? this.lines.findIndex((r) => r.id === id) : -1;
    if (!id || i < 0) {
      if (!id || !this.spots.some((s) => s.id === id && !s.skip)) this.seen = id;
      return;
    }
    const view = this.box.clientHeight;
    if (!view) return;
    this.seen = id;
    const at = i * HIGH;
    const top = this.box.scrollTop;
    if (at < top || at + HIGH > top + view) this.box.scrollTop = Math.max(0, at - (view - HIGH) / 2);
  }
  private paint(): void {
    if (!this.on || !this.board) return;
    const again = this.fresh;
    this.fresh = false;
    const m = this.mapNow();
    if (m) return this.paintTree(m, again);
    this.seen = this.plane.chosen;
    this.paintList();
  }
  private paintTree(m: Drawing, again: boolean): void {
    if (again) {
      this.read(m);
      const shut = new Set<number>();
      const opened = new Set<number>();
      this.spots.forEach((s, i) => { if (this.shut.has(s.id)) shut.add(i); if (this.opened.has(s.id)) opened.add(i); });
      const source = split(this.id).source;
      const sift = isOn(this.board!.sift) ? this.board!.sift : undefined;
      const fitsAt = sift ? (i: number) => { const t = this.world.tree(this.spots[i]!.id); return Boolean(t && fits(t, sift, (r) => this.world.whose(source, r))); } : undefined;
      this.lines = rowsOf(this.spots, m.by, { shut, opened, show: this.plane.chosen, fits: fitsAt });
      this.follow();
    }
    const rows = this.lines;
    const win = windowOf(rows.length, this.box.scrollTop, this.box.clientHeight, HIGH, 4);
    this.body.style.height = `${rows.length * HIGH}px`;
    this.note.hidden = rows.length > 0;
    this.note.textContent = isOn(this.board!.sift) ? 'Nothing here fits.' : 'Nothing is here yet.';
    const keep = new Map<string, { row: TreeRow; at: number }>();
    for (let i = win.first; i <= win.last; i++) keep.set(rows[i]!.id, { row: rows[i]!, at: i });
    for (const [k, e] of this.drawn) if (!keep.has(k)) e.remove(), this.drawn.delete(k);
    this.rows = [];
    for (const [k, { row, at }] of [...keep].sort((a, b) => a[1].at - b[1].at)) {
      let e = this.drawn.get(k);
      if (!e) this.drawn.set(k, (e = el('div', 'o-row'))), this.body.append(e);
      e.style.transform = `translateY(${at * HIGH}px)`;
      this.oneTree(e, row);
      this.rows.push({ key: row.id, id: row.id, tree: row });
    }
  }
  private paintList(): void {
    const board = this.board!;
    const sift = isOn(board.sift);
    const sections = board.sections.filter((s) => !sift || s.count() !== 0);
    // One kind alone needs no head.
    const heads = sections.length > 1 || this.id === this.world.root;
    const shut = (s: Section): boolean => heads && s.shut && !sift;
    const sizes = sections.map((s) => { const was = s.shut; s.shut = false; const n = shut(s) ? 0 : s.lines(); s.shut = was; return n; });
    const top = this.box.scrollTop;
    const [first, last] = [Math.floor(top / HIGH) - 4, Math.ceil((top + this.box.clientHeight) / HIGH) + 4];
    this.rows = [];
    const keep = new Map<string, { row: Row; at: number }>();
    let at = 0;
    sections.forEach((s, n) => {
      if (heads) { if (at >= first && at <= last) keep.set(s.key, { row: { key: s.key, section: s, id: s.id }, at }); at++; }
      const was = s.shut;
      s.shut = false;
      for (let i = Math.max(0, first - at); i < Math.min(sizes[n], last - at + 1); i++) {
        const line = s.line(i);
        const key = `${s.key} ${line ? `${line.address} ${line.deep}` : `?${i}`}`;
        keep.set(keep.has(key) ? `${key} ${i}` : key, { row: { key, section: s, line, id: line && this.level(line.address) }, at: at + i });
      }
      s.shut = was;
      at += sizes[n];
    });
    this.body.style.height = `${at * HIGH}px`;
    this.note.hidden = at > 0;
    this.note.textContent = sift ? 'Nothing here fits.' : 'Nothing is here yet.';
    for (const [k, e] of this.drawn) if (!keep.has(k)) e.remove(), this.drawn.delete(k);
    for (const [k, { row, at: i }] of [...keep].sort(([, a], [, b]) => a.at - b.at)) {
      let e = this.drawn.get(k);
      if (!e) this.drawn.set(k, (e = el('div', 'o-row'))), this.body.append(e);
      e.style.transform = `translateY(${i * HIGH}px)`;
      this.one(e, row, shut(row.section!));
      this.rows.push(row);
    }
  }
  private oneTree(e: HTMLElement, row: TreeRow): void {
    const spot = this.mark[row.i] ?? { tint: 0 };
    const here = this.plane.currentPath.includes(row.id);
    const chosen = this.plane.chosen === row.id;
    const n = !row.open && row.under > 0 ? row.under : 0;
    const now = JSON.stringify([row.apart, row.name, n, row.deep, row.open, here, chosen, this.cursor === row.id, spot.icon, spot.tint]);
    if (e.dataset.now === now) return;
    e.dataset.now = now;
    e.className = `o-row${row.apart ? ' apart' : ''}${chosen ? ' chosen' : ''}${this.cursor === row.id ? ' cursor' : ''}`;
    e.dataset.key = row.id;
    e.dataset.id = row.id;
    e.dataset.tint = tintOf(spot.tint);
    e.setAttribute('role', 'treeitem');
    e.setAttribute('aria-level', String(row.deep + 1));
    here ? e.setAttribute('aria-current', 'location') : e.removeAttribute('aria-current');
    e.style.setProperty('--deep', String(row.deep));
    if (row.under > 0) e.setAttribute('aria-expanded', String(row.open)); else e.removeAttribute('aria-expanded');
    const arrow = el('button', 'arrow');
    arrow.type = 'button';
    arrow.tabIndex = -1;
    arrow.setAttribute('aria-label', `${row.open ? 'Fold' : 'Unfold'} ${row.name}`);
    arrow.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
    arrow.onclick = (ev) => { ev.stopPropagation(); this.fold({ key: row.id, id: row.id, tree: row }); };
    if (!row.under) arrow.style.visibility = 'hidden';
    const words = el('span', 'w', row.name);
    words.title = row.name;
    e.replaceChildren(arrow, icon(spot.icon), words, ...(n ? [el('small', '', n.toLocaleString('en-GB'))] : []));
    e.onclick = () => { this.cursor = row.id; this.show(row.id); this.paint(); };
    e.ondblclick = (ev) => { ev.preventDefault(); this.into({ key: row.id, id: row.id, tree: row }); };
  }
  private one(e: HTMLElement, row: Row, shut: boolean): void {
    const { line, section: s } = row;
    if (!s) return;
    const here = row.id !== undefined && this.plane.currentPath.includes(row.id);
    const places = this.id === this.world.root || this.id === EXAMPLES;
    const face = line?.tree && !places ? this.world.face(split(this.id).source, line.tree) : undefined;
    const name = !line ? s.label.replace(/^\p{Ll}/u, (c) => c.toUpperCase()) : line.tree ? this.name(line.tree) : '…';
    const n = !line ? s.count() : line.kids;
    // What is open under one that fits need not fit itself.
    const apart = Boolean(line?.tree && line.deep && isOn(this.board!.sift) && !fits(line.tree, this.board!.sift, (t) => this.world.whose(split(this.id).source, t)));
    const now = JSON.stringify([apart, name, n, line?.deep, line?.open, shut, here, this.cursor === row.key, this.plane.chosen === row.id && Boolean(row.id), face?.icon, face?.hue]);
    if (e.dataset.now === now) return;
    e.dataset.now = now;
    e.className = `o-row${line ? '' : ' o-head'}${apart ? ' apart' : ''}${this.plane.chosen === row.id && row.id ? ' chosen' : ''}${this.cursor === row.key ? ' cursor' : ''}`;
    e.dataset.key = row.key;
    if (row.id) e.dataset.id = row.id;
    e.dataset.tint = tintOf(face?.hue ?? s.hue);
    e.setAttribute('role', 'treeitem');
    e.setAttribute('aria-level', String(line ? line.deep + 2 : 1));
    here ? e.setAttribute('aria-current', 'location') : e.removeAttribute('aria-current');
    e.style.setProperty('--deep', String(line ? line.deep : 0));
    const opens = !line || line.kids > 0;
    const open = line ? line.open : !shut;
    if (opens) e.setAttribute('aria-expanded', String(open)); else e.removeAttribute('aria-expanded');
    const arrow = el('button', 'arrow');
    arrow.type = 'button';
    arrow.tabIndex = -1;
    arrow.setAttribute('aria-label', `${open ? 'Fold' : 'Unfold'} ${name}`);
    arrow.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
    arrow.onclick = (ev) => { ev.stopPropagation(); this.fold(row); };
    if (!opens) arrow.style.visibility = 'hidden';
    const words = el('span', 'w', name);
    words.title = name;
    e.replaceChildren(arrow, icon(line ? (places ? 'planet' : face?.icon) : s.icon), words, ...(n ? [el('small', '', n.toLocaleString('en-GB'))] : []));
    e.onclick = () => { this.cursor = row.key; if (row.id) line ? this.show(row.id) : this.fold(row); else this.fold(row); this.paint(); };
    e.ondblclick = (ev) => { ev.preventDefault(); this.into(row); };
  }
  private fold(row: Row): void {
    if (row.tree) {
      const id = row.tree.id;
      if (row.tree.open) this.shut.add(id), this.opened.delete(id);
      else this.opened.add(id), this.shut.delete(id);
      this.fresh = true;
      this.paint();
      return;
    }
    if (row.line) row.section!.toggle(row.line.address);
    else row.section!.shut = !row.section!.shut;
    this.paint();
  }
  private into(row: Row): void {
    if (!row.id) return;
    if (row.tree) {
      const at = this.plane.currentPath.indexOf(this.id);
      const base = at < 0 ? [this.id] : this.plane.currentPath.slice(0, at + 1);
      this.enter([...base, row.id]);
      return;
    }
    if (this.id === this.world.root) return this.enter([this.world.root, row.id]);
    if (this.id === EXAMPLES) return this.enter([this.world.root, EXAMPLES, row.id]);
    const base = this.plane.currentPath.slice(0, this.plane.currentPath.indexOf(this.id) + 1);
    this.enter([...base, ...(row.section?.id && row.section.id !== row.id ? [row.section.id] : []), row.id]);
  }
  private step(by: number): void {
    const i = this.rows.findIndex((r) => r.key === this.cursor);
    const row = this.rows[i < 0 ? 0 : Math.max(0, Math.min(this.rows.length - 1, i + by))];
    if (!row) return;
    this.cursor = row.key;
    const e = this.drawn.get(row.key);
    const at = e && Number(/translateY\((\d+)/.exec(e.style.transform)?.[1] ?? 0);
    if (at !== undefined) { if (at < this.box.scrollTop) this.box.scrollTop = at; else if (at + HIGH > this.box.scrollTop + this.box.clientHeight) this.box.scrollTop = at + HIGH - this.box.clientHeight; }
    this.paint();
  }
  private key = (e: KeyboardEvent): void => {
    const row = this.rows.find((r) => r.key === this.cursor);
    if (e.key === 'ArrowDown') this.step(1);
    else if (e.key === 'ArrowUp') this.step(-1);
    else if (row?.tree && e.key === 'ArrowRight') { if (row.tree.under && !row.tree.open) this.fold(row); else this.step(1); }
    else if (row?.tree && e.key === 'ArrowLeft') { if (row.tree.open) this.fold(row); }
    else if (row && !row.tree && e.key === 'ArrowRight') { if (row.line ? row.line.kids && !row.line.open : row.section!.shut) this.fold(row); else this.step(1); }
    else if (row && !row.tree && e.key === 'ArrowLeft') { if (row.line ? row.line.open : !row.section!.shut) this.fold(row); }
    else if (row && e.key === 'Enter') this.into(row);
    else if (row?.id && (row.tree || row.line) && e.key === ' ') this.show(row.id);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
}
