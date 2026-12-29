/**
 * The outline: the things of a space as a tree, at the left. It has the rows of the list (`things.ts`) in a narrow form, on a board of
 * its own: what is unfolded or filtered here opens and hides nothing on the canvas. Press a row and the canvas goes to that thing,
 * press it twice and one is in it. It drops down from the bar, and a pin makes it a column.
 */
import { LINE, MESSAGE } from './ad4m/we';
import { leadsToPerson } from './ad4m/words';
import { ofTheChat } from './builtin';
import { icon } from './icon';
import { EXAMPLES, type Levels, split } from './levels';
import { tintOf } from './look';
import { titleOf } from './names';
import { el } from './panel';
import type { Plane } from './plane';
import { type Board, fits, isOn, type Line, NONE, type Section } from './things';
import type { Tree } from './tree';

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
 * The rows of the outline. Today every thing stands on one level: `by` is the parent the map uses
 * (`standing` chose it) and it is not read yet.
 */
export function rowsOf(things: readonly Spot[], _by: ArrayLike<number>, _opt: RowOpt = {}): TreeRow[] {
  const out: TreeRow[] = [];
  for (let i = 0; i < things.length; i++) {
    const t = things[i];
    if (!t || t.skip) continue;
    out.push({ i, id: t.id, name: t.name, deep: 0, up: -1, under: 0, open: false, apart: false });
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
interface Row { key: string; section: Section; line?: Line; id?: string }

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
    if (!on) return;
    const id = this.of;
    if (id !== this.id) {
      this.id = id;
      this.board = this.world.boardOf(id);
      this.field.value = '';
      this.cursor = undefined;
      this.box.scrollTop = 0;
      // Of a space with several kinds one sees the kinds first.
      if (id !== this.world.root && this.board.sections.length > 3) for (const s of this.board.sections) s.shut = true;
      const at = this.board.sections.find((s) => s.id && this.plane.currentPath.includes(s.id));
      if (at) at.shut = false;
    } else this.board!.again();
    this.draw();
  }
  focus(): void {
    this.field.focus({ preventScroll: true });
  }

  private level = (address: string): string => (this.id === this.world.root || this.id === EXAMPLES ? address : this.world.idOf(this.id, address));
  private name = (t: Tree): string => (this.id === this.world.root || this.id === EXAMPLES ? titleOf(t) : this.world.face(split(this.id).source, t).name);

  private draw(): void {
    if (!this.on || !this.board) return;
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
  private paint(): void {
    if (!this.on || !this.board) return;
    const sift = isOn(this.board.sift);
    const sections = this.board.sections.filter((s) => !sift || s.count() !== 0);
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
      this.one(e, row, shut(row.section));
      this.rows.push(row);
    }
  }
  private one(e: HTMLElement, row: Row, shut: boolean): void {
    const { line, section: s } = row;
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
    if (row.line) row.section.toggle(row.line.address);
    else row.section.shut = !row.section.shut;
    this.paint();
  }
  private into(row: Row): void {
    if (!row.id) return;
    if (this.id === this.world.root) return this.enter([this.world.root, row.id]);
    if (this.id === EXAMPLES) return this.enter([this.world.root, EXAMPLES, row.id]);
    const base = this.plane.currentPath.slice(0, this.plane.currentPath.indexOf(this.id) + 1);
    this.enter([...base, ...(row.section.id && row.section.id !== row.id ? [row.section.id] : []), row.id]);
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
    else if (row && e.key === 'ArrowRight') { if (row.line ? row.line.kids && !row.line.open : row.section.shut) this.fold(row); else this.step(1); }
    else if (row && e.key === 'ArrowLeft') { if (row.line ? row.line.open : !row.section.shut) this.fold(row); }
    else if (row && e.key === 'Enter') this.into(row);
    else if (row?.id && row.line && e.key === ' ') this.show(row.id);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
}
