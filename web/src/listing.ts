/**
 * A level as a list: one row for each thing, in sections by kind. Everything in it is made from the description of the kind
 * and from the trees of the things (`things.ts`); no kind is known here. Only the rows that can be seen are drawn, and what is
 * not here yet is asked for by looking at it.
 *
 * What comes from others while somebody looks goes where it belongs, and the row under the pointer stays where it is.
 */
import type { Ask, Rim } from './hands';
import { icon } from './icon';
import { coded, EXAMPLES, type Levels, split, type Standing } from './levels';
import { SIGNS, sigil } from './home';
import { tintOf } from './look';
import { titleOf } from './names';
import { SELF } from './shapes';
import { el } from './panel';
import type { Content } from './plane';
import { choiceOf } from './stand';
import { type Board, type Column, isOn, type Line, nameField, NONE, type Section, said, stateOf, treeRel } from './things';
import { textOf, type Tree } from './tree';

export interface ListHost {
  world: Levels;
  current(): string;
  /** Goes into a thing, out of its row. */
  enter(id: string, row: DOMRect): void;
  out(): void;
  ask(ask: Ask, box: HTMLElement, over: () => void): void;
  watch(source: string, look: () => void): () => void;
  /** A letter was typed: it is for the filter. */
  type(letter: string): void;
  /** A place was pulled into the other section. */
  over(id: string): void;
  /** The ways to have one more place. */
  make(name: string, by: HTMLElement): void;
  say(text: string): void;
  /** How many there are may be another number now. */
  counted(): void;
}
const button = (cls: string, label: string, run: (e: MouseEvent) => void): HTMLButtonElement => {
  const b = el('button', cls);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.onclick = run;
  return b;
};
/** How a thing stands, as a point of its colour, or as a ring of those below it. */
function lamp({ parts, worked }: Standing): HTMLElement {
  const e = el('i', worked ? 'lamp ring' : 'lamp');
  const all = parts.reduce((n, p) => n + p.n, 0);
  let from = 0;
  e.style.background = worked ? `conic-gradient(${parts.map((p) => { const a = from; from += (360 * p.n) / all; return `${p.css} ${a}deg ${from}deg`; }).join(', ')})` : parts[0]!.css;
  e.setAttribute('aria-hidden', 'true');
  return e;
}
interface Row { line: Line; id: string; section: Section; at: number }
let next = 0;

export class Listing implements Content {
  private root = el('div', 'listing');
  private foot = el('div', 'list-foot');
  private acts = el('div', 'list-acts');
  private parts = new Map<string, { el: HTMLElement; head: HTMLElement; cols: HTMLElement; body: HTMLElement; said: string; rows: Map<string, HTMLElement> }>();
  private board: Board;
  private live = false;
  private raf = 0;
  private stops: (() => void)[] = [];
  private chosen = new Map<string, Row>();
  private cursor?: { key: string; address: string };
  private anchor?: { key: string; address: string };
  private pointer?: number;
  private acting = false;
  private no = ++next;
  private width = 1200;

  constructor(private id: string, private box: HTMLElement, private host: ListHost) {
    this.board = host.world.board(id);
    // It may have been asked for before the kinds of the place had come: then only its people were in it.
    this.board.again();
    this.root.tabIndex = 0;
    this.root.setAttribute('role', 'treegrid');
    this.root.setAttribute('aria-multiselectable', 'true');
    this.root.setAttribute('aria-label', `${host.world.label(id).name}, as a list`);
    this.root.append(this.foot);
    this.acts.hidden = true;
    box.classList.add('list-box');
    box.append(this.root, this.acts);
    this.root.addEventListener('scroll', () => this.soon(), { passive: true });
    this.root.addEventListener('keydown', this.key);
    this.root.addEventListener('pointermove', (e) => { this.pointer = e.clientY; });
    this.root.addEventListener('pointerleave', () => { this.pointer = undefined; this.foot.style.height = ''; });
    this.root.addEventListener('pointerdown', (e) => this.pull(e));
    const redo = (): void => { this.host.world.board(this.id) === this.board ? this.again() : undefined; };
    const { source } = split(id);
    if (id === host.world.root || id === EXAMPLES) { host.world.heard.add(redo); this.stops.push(() => host.world.heard.delete(redo)); } else this.stops.push(host.watch(source, redo));
    const seen = (): void => { this.root.scrollTop = 0; this.pick(undefined); this.draw(); };
    this.board.heard.add(seen);
    this.stops.push(() => this.board.heard.delete(seen));
    const size = new ResizeObserver(() => this.soon());
    size.observe(this.root);
    this.stops.push(() => size.disconnect());
    this.draw();
  }
  setLive(live: boolean): void {
    this.live = live;
    if (!live) return;
    this.draw();
    if (this.host.current() === this.id && (!document.activeElement || document.activeElement === document.body)) this.root.focus({ preventScroll: true });
  }
  dispose(): void {
    cancelAnimationFrame(this.raf);
    for (const f of this.stops) f();
  }
  /** The rows that can be seen, by the level each is: for the way from the canvas and back. */
  static rects(box: HTMLElement | undefined): Map<string, DOMRect> {
    const out = new Map<string, DOMRect>();
    const all = box?.querySelector('.listing')?.getBoundingClientRect();
    if (box && all) for (const r of box.querySelectorAll<HTMLElement>('.list-row[data-id]')) { const b = r.querySelector('.name')!.getBoundingClientRect(); if (b.bottom > all.top + 60 && b.top < all.bottom) out.set(r.dataset.id!, b); }
    return out;
  }

  private get high(): number {
    return this.narrow ? 54 : 38;
  }
  private get narrow(): boolean {
    return this.width < 700;
  }
  private columns(s: Section): Column[] {
    return this.narrow ? [] : s.columns.slice(0, this.width < 1000 ? 2 : 4);
  }
  private soon(): void {
    this.raf ||= requestAnimationFrame(() => { this.raf = 0; this.draw(); });
  }
  private idOf(s: Section, address: string): string {
    const { source } = split(this.id);
    return this.id === this.host.world.root || this.id === EXAMPLES ? address : this.host.world.idOf(this.id, address) || `${source}|${coded(address)}` || s.key;
  }

  // ---- what is there is another now ----

  /** The row that must not move: the one under the pointer, or else the first one that is seen when somebody has scrolled. */
  private hold(): { key: string; address: string; top: number } | undefined {
    const top = this.root.getBoundingClientRect().top;
    const from = this.pointer ?? (this.root.scrollTop > 4 ? top + 110 : undefined);
    if (from === undefined) return undefined;
    for (const [key, p] of this.parts) for (const r of p.rows.values()) {
      const b = r.getBoundingClientRect();
      if (r.dataset.address && b.top <= from && b.bottom > from) return { key, address: r.dataset.address, top: b.top };
    }
    return undefined;
  }
  private again(): void {
    const held = this.hold();
    this.board.again();
    this.draw();
    this.host.counted();
    if (!held) return;
    const s = this.board.sections.find((x) => x.key === held.key);
    const p = this.parts.get(held.key);
    const i = s && !s.shut ? s.indexOf(held.address) : -1;
    if (!p || i < 0) return;
    const by = p.body.getBoundingClientRect().top + i * this.high - held.top;
    if (Math.abs(by) < 1) return;
    const want = this.root.scrollTop + by;
    // A short list has nothing to scroll by: it gets some room at its end until the pointer goes.
    const most = this.root.scrollHeight - this.root.clientHeight;
    if (want > most) this.foot.style.height = `${this.foot.offsetHeight + want - most + Math.max(0, this.root.clientHeight - this.foot.offsetTop - this.foot.offsetHeight)}px`;
    this.root.scrollTop = want;
    this.draw();
  }

  // ---- drawing ----

  private draw(): void {
    const sections = this.board.sections;
    const keys = new Set(sections.map((s) => s.key));
    for (const [key, p] of this.parts) if (!keys.has(key)) p.el.remove(), this.parts.delete(key);
    // Read once and before anything is written: each time it is asked for after a change the page is laid out again.
    const { scrollTop, clientHeight, clientWidth } = this.root;
    this.width = clientWidth;
    let count = 0;
    // Where a section begins is known without asking: its head and the heads of its columns are always as high.
    let above = this.narrow ? 86 : 60;
    let before: Element | undefined;
    for (const s of sections) {
      let p = this.parts.get(s.key);
      if (!p) {
        p = { el: el('section', 'list-part'), head: el('div', 'list-head'), cols: el('div', 'list-cols'), body: el('div', 'list-body'), said: '', rows: new Map() };
        p.el.dataset.section = s.key;
        p.el.dataset.tint = tintOf(s.hue);
        p.el.setAttribute('role', 'rowgroup');
        p.el.setAttribute('aria-label', s.label);
        p.cols.setAttribute('role', 'row');
        p.el.append(p.head, p.cols, p.body);
        this.parts.set(s.key, p);
      }
      if (before ? before.nextElementSibling !== p.el : this.root.firstElementChild !== p.el) before ? before.after(p.el) : this.root.prepend(p.el);
      before = p.el;
      this.top(s, p);
      const lines = s.lines();
      count += lines;
      p.body.style.height = `${lines * this.high}px`;
      const at = above + (this.narrow ? 44 : 72);
      above += (s.shut ? 44 : (this.narrow ? 44 : 72) + lines * this.high) + 26;
      const first = Math.max(0, Math.floor((scrollTop - at) / this.high) - 4);
      const last = Math.min(lines - 1, Math.ceil((scrollTop + clientHeight - at) / this.high) + 4);
      const cols = this.columns(s);
      const keep = new Set<string>();
      const seen = new Map<string, number>();
      for (let i = first; i <= last; i++) {
        const line = s.line(i);
        // The same thing can hang on two others: each is a row of its own.
        const n = line ? (seen.get(line.address) ?? 0) : 0;
        if (line) seen.set(line.address, n + 1);
        const key = line ? `${line.address}${n ? ` ${n}` : ''}` : `?${i}`;
        keep.add(key);
        let r = p.rows.get(key);
        if (!r) {
          r = el('div', 'list-row');
          r.setAttribute('role', 'row');
          r.id = `row-${this.no}-${++next}`;
          p.rows.set(key, r);
          p.body.append(r);
        }
        r.style.transform = `translateY(${i * this.high}px)`;
        r.setAttribute('aria-rowindex', String(count - lines + i + 1));
        if (line) this.row(r, s, line, i, cols);
        else if (!r.childElementCount) r.append(el('span', 'waits', ' '));
      }
      // Rows that can not be seen go, but one somebody writes in.
      for (const [key, r] of p.rows) if (!keep.has(key) && !r.querySelector('.edit')) r.remove(), p.rows.delete(key);
      p.el.toggleAttribute('data-shut', s.shut);
    }
    this.root.setAttribute('aria-rowcount', String(count));
    this.root.toggleAttribute('data-narrow', this.narrow);
    this.root.toggleAttribute('data-many', sections.length > 1);
    const none = isOn(this.board.sift) && this.board.count() === 0;
    let say = this.root.querySelector<HTMLElement>('.list-none');
    if (none || !sections.length) {
      say ??= el('p', 'list-none');
      say.textContent = none ? 'Nothing here fits the filter.' : 'Nothing is here yet.';
      this.foot.before(say);
    } else say?.remove();
    const cur = this.cursor && this.rowAt(this.cursor);
    this.root.toggleAttribute('data-cursor', Boolean(cur));
    if (cur) this.root.setAttribute('aria-activedescendant', cur.id);
    else this.root.removeAttribute('aria-activedescendant');
  }
  private rowAt = (c: { key: string; address: string }): HTMLElement | undefined => this.parts.get(c.key)?.rows.get(c.address);

  /** The head of a section, and of its columns. */
  private top(s: Section, p: { head: HTMLElement; cols: HTMLElement; el: HTMLElement; said: string }): void {
    const { world } = this.host;
    const cols = this.columns(s);
    const [n, all] = [s.count(), s.all()];
    const home = this.id === world.root;
    const makes = home ? world.makes().filter((m) => m.side === (s.key === 'mine' ? 'mine' : 'out')) : [];
    const on = isOn(this.board.sift);
    const rooted = !on && s.description && treeRel(s.description) && all !== undefined && n !== undefined && n < all;
    const count = n === undefined ? '…' : on ? `${n.toLocaleString('en-GB')} of ${all?.toLocaleString('en-GB') ?? '…'}` : rooted ? `${n.toLocaleString('en-GB')} at the top, ${all.toLocaleString('en-GB')} in all` : n.toLocaleString('en-GB');
    const now = JSON.stringify([s.label, s.icon, count, s.sort, s.shut, cols.map((c) => c.key), this.narrow, makes.map((m) => m.label), s.within()]);
    if (now === p.said) return;
    p.said = now;
    p.el.style.setProperty('--grid', `minmax(${cols.length > 2 ? 230 : 180}px, 3fr) ${cols.map((c) => (c.key === 'state' || ['number', 'boolean', 'time', 'kind'].includes(c.type) ? 'minmax(84px, 0.8fr)' : 'minmax(110px, 1.4fr)')).join(' ')}${home || this.id === EXAMPLES ? '' : ' 150px 96px'} 34px`);
    const label = s.label.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
    const arrow = button('arrow', s.shut ? `Open ${label}` : `Shut ${label}`, () => { s.shut = !s.shut; this.draw(); });
    arrow.innerHTML = CARET;
    arrow.setAttribute('aria-expanded', String(!s.shut));
    const name = s.id ? button('into', `Go into ${label}`, () => this.host.enter(s.id!, p.head.getBoundingClientRect())) : el('span', 'into');
    name.append(label);
    const kids: HTMLElement[] = [arrow, ...(s.icon ? [icon(s.icon)] : []), name, el('span', 'n', count)];
    if (s.within()) kids.push(el('span', 'within', `in the ${s.within()!.toLocaleString('en-GB')} newest`));
    if (makes.length) {
      const row = el('span', 'makes');
      for (const m of makes) { const b = button('pill', m.label, () => this.host.make(m.name, b)); b.dataset.make = m.name; b.innerHTML = m.link ? SIGNS.link : SIGNS.plus; b.append(el('span', '', m.label)); row.append(b); }
      kids.push(row);
    }
    p.head.replaceChildren(...kids);
    const place = home || this.id === EXAMPLES;
    const head = (key: string, text: string, sorts = true): HTMLElement => {
      const h = el('span', `head ${key === 'name' ? 'name' : ''}`);
      h.setAttribute('role', 'columnheader');
      const by = s.sort?.key === key ? s.sort : undefined;
      h.setAttribute('aria-sort', by ? (by.down ? 'descending' : 'ascending') : 'none');
      if (!sorts) return h.append(text), h;
      const b = button('', `Sort by ${text}`, () => { s.sortBy(!by ? { key, down: key === 'at' } : by.down === (key === 'at') ? { key, down: !by.down } : undefined); this.root.scrollTop = Math.min(this.root.scrollTop, p.el.offsetTop); this.draw(); });
      b.append(text, ...(by ? [el('i', '', by.down ? '↓' : '↑')] : []));
      h.append(b);
      return h;
    };
    p.cols.replaceChildren(head('name', 'name'), ...cols.map((c) => head(c.key, c.label, c.type !== 'kind')), ...(place || this.narrow ? [] : [head('by', 'who', false), head('at', 'when')]), el('span', 'head'));
  }

  private row(r: HTMLElement, s: Section, line: Line, at: number, cols: Column[]): void {
    const { world } = this.host;
    const { source } = split(this.id);
    const id = this.idOf(s, line.address);
    // Where it is in its flow a list does not say: the thing itself does.
    const flows = s.columns.some((c) => c.type === 'state');
    const tree: Tree = flows && !stateOf(line.tree!) ? this.whole(source, line.address, line.tree!) : line.tree!;
    const place = this.id === world.root || this.id === EXAMPLES;
    const f = place ? undefined : world.face(source, tree);
    const named = (a: string): string => (a.startsWith('did:') ? world.at(this.id)?.person(a) : undefined) ?? this.title(source, a);
    // How it stands is said as on the map: in the same words and colours, and of what is below it where that says so.
    const choice = choiceOf(s.description)?.name;
    const stand = place || !(choice || flows) ? undefined : world.standing(id);
    const tells = (c: Column): boolean => Boolean(stand && (c.key === choice || c.type === 'state'));
    const cells = cols.map((c) => (tells(c) ? stand!.say : c.type === 'kind' ? world.kindName(source, tree) : said(tree, c, named)));
    const picked = this.chosen.has(id);
    const cursor = this.cursor?.key === s.key && this.cursor.address === line.address;
    const p = place && this.id === world.root ? world.seen(line.address) : undefined;
    const name = f?.name ?? titleOf(tree);
    const on = isOn(this.board.sift);
    const rel = s.description && treeRel(s.description);
    const up = on && rel ? textOf(tree, rel.field) : undefined;
    const below = up ? this.title(source, up) : '';
    const rest = this.narrow ? [...s.columns.map((c) => (tells(c) ? stand!.say : said(tree, c, named))).filter(Boolean).slice(0, 2), f?.by?.name, f?.when].filter(Boolean).join(' · ') : '';
    const now = JSON.stringify([name, f, cells, stand?.parts, line.deep, line.kids, line.open, picked, cursor, p?.picture?.length, p?.hue, rest, below]);
    r.dataset.at = String(at);
    if (r.dataset.now === now || r.querySelector('.edit')) return;
    r.dataset.now = now;
    r.dataset.address = line.address;
    r.dataset.id = id;
    r.dataset.tint = tintOf(p?.hue ?? f?.hue ?? s.hue);
    r.classList.toggle('picked', picked);
    r.classList.toggle('cursor', cursor);
    r.setAttribute('aria-level', String(line.deep + 1));
    r.setAttribute('aria-selected', String(picked));
    if (line.kids) r.setAttribute('aria-expanded', String(line.open));
    else r.removeAttribute('aria-expanded');
    r.style.setProperty('--deep', String(line.deep));
    const cell = (cls: string, ...kids: (Node | string)[]): HTMLElement => { const e = el('span', cls); e.setAttribute('role', 'gridcell'); e.append(...kids); return e; };
    const first = cell('name');
    if (line.kids) {
      const b = button('arrow', `${line.kids} inside ${name}`, (e) => { e.stopPropagation(); this.open(s, line.address); });
      b.innerHTML = CARET;
      b.tabIndex = -1;
      first.append(b);
    } else if (!place) first.append(el('i', 'arrow'));
    if (p) { const o = el('span', 'orb'); o.dataset.kind = p.kind; if (p.picture) o.style.backgroundImage = `url(${JSON.stringify(p.picture)})`; else o.innerHTML = sigil(p.name); first.append(o); } else first.append(icon(place ? 'planet' : f?.icon));
    const words = el('span', 'w');
    const b = el('b', '', name);
    b.title = name;
    words.append(b, ...(line.kids && !line.open ? [el('small', '', String(line.kids))] : []), ...(below ? [el('small', '', `in ${below}`)] : []), ...(rest ? [el('em', '', rest)] : []));
    first.append(words);
    first.dataset.col = s.description ? (nameField(s.description) ?? '') : '';
    const list = [first, ...cols.map((c, i) => { const e = tells(c) ? cell('state', lamp(stand!), el('span', 'st', cells[i])) : cell(c.type === 'state' && cells[i] ? 'state' : 'v', ...(c.type === 'state' && cells[i] ? [el('span', 'st', cells[i])] : [cells[i]])); e.title = cells[i]; if (c.field) e.dataset.col = c.key; return e; })];
    if (!place && !this.narrow) {
      const who = cell('who');
      if (f?.by) { const d = el('span', 'dot', f.by.picture ? '' : ([...f.by.name.replace(/^did:\w+:/, '')][0] ?? '?').toUpperCase()); d.dataset.tint = tintOf(f.by.hue); if (f.by.picture) d.style.backgroundImage = `url(${JSON.stringify(f.by.picture)})`; who.append(d, el('span', '', f.by.name)); }
      list.push(who, cell('when', f?.when ?? ''));
    }
    const into = button('go', `Go into ${name}`, (e) => { e.stopPropagation(); this.enter(r); });
    into.innerHTML = GO;
    into.tabIndex = -1;
    list.push(cell('last', into));
    r.replaceChildren(...list);
    r.onclick = (e) => this.press(e, r, s, line);
    r.ondblclick = (e) => { e.stopPropagation(); e.preventDefault(); clearTimeout(this.wait); this.enter(r); };
  }
  private whole(source: string, address: string, t: Tree): Tree {
    const own = this.host.world.at(this.id) && this.host.world.tree(this.host.world.idOf(this.id, address));
    return own?.[0] === 'RECORD' && own[3].length >= t[3].length - 1 && source ? own : t;
  }
  private title = (source: string, address: string): string => { if (address === SELF) return this.host.world.label(`${source}|`).name; const t = this.host.world.tree(`${source}|${coded(address)}`); return t ? titleOf(t) : address; };

  // ---- hands ----

  private wait: ReturnType<typeof setTimeout> | undefined;
  private enter(r: HTMLElement): void {
    this.host.enter(r.dataset.id!, r.querySelector('.name')!.getBoundingClientRect());
  }
  private open(s: Section, address: string): void {
    s.toggle(address);
    this.draw();
  }
  private press(e: MouseEvent, r: HTMLElement, s: Section, line: Line): void {
    if (this.dragged || (e.target instanceof Element && e.target.closest('.edit'))) return;
    const id = r.dataset.id!;
    const alone = this.chosen.size === 1 && this.chosen.has(id);
    clearTimeout(this.wait);
    // Pressed again where it is chosen: that value is written, unless it was the first half of a double press.
    if (alone && e.detail === 1 && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      const col = (e.target as Element).closest<HTMLElement>('[data-col]')?.dataset.col;
      if (col) this.wait = setTimeout(() => this.edit(r, col), 280);
      return;
    }
    if (e.detail > 1) return;
    const row: Row = { line, id, section: s, at: Number(r.dataset.at) };
    if (e.shiftKey && this.anchor?.key === s.key) this.range(s, this.anchor.address, line.address);
    else if (e.ctrlKey || e.metaKey) this.chosen.has(id) ? this.chosen.delete(id) : this.chosen.set(id, row), (this.anchor = { key: s.key, address: line.address });
    else this.chosen = new Map([[id, row]]), (this.anchor = { key: s.key, address: line.address });
    this.cursor = { key: s.key, address: line.address };
    this.root.focus({ preventScroll: true });
    this.draw();
    this.act();
  }
  private range(s: Section, a: string, b: string): void {
    const [i, j] = [s.indexOf(a), s.indexOf(b)].sort((x, y) => x - y);
    if (i < 0) return;
    this.chosen = new Map();
    for (let k = i; k <= Math.min(j, i + 500); k++) { const line = s.line(k); if (line) { const id = this.idOf(s, line.address); this.chosen.set(id, { line, id, section: s, at: k }); } }
  }
  private pick(row: Row | undefined): void {
    this.chosen = new Map(row ? [[row.id, row]] : []);
    this.cursor = row && { key: row.section.key, address: row.line.address };
    this.anchor = this.cursor;
    this.act();
  }
  /** A value is written where it stands, as on the sheet of the thing. */
  private edit(r: HTMLElement, col?: string): void {
    const field = col ?? r.querySelector<HTMLElement>('[data-col]')?.dataset.col;
    const cell = field && [...r.querySelectorAll<HTMLElement>('[data-col]')].find((e) => e.dataset.col === field);
    const ask = cell && this.host.world.ask([`${r.dataset.id}/.${coded(field)}`]);
    if (!ask) return;
    const box = el('div', 'edit in-row');
    box.addEventListener('click', (e) => e.stopPropagation());
    box.addEventListener('dblclick', (e) => e.stopPropagation());
    r.append(box);
    r.classList.add('writing');
    const [a, b] = [cell.getBoundingClientRect(), r.getBoundingClientRect()];
    box.style.left = `${Math.max(0, Math.min(a.left - b.left, b.width - 310))}px`;
    this.host.ask(ask, box, () => { box.remove(); r.classList.remove('writing'); delete r.dataset.now; this.draw(); this.root.focus({ preventScroll: true }); });
  }

  /** What can be done with what is chosen: of one thing all it offers, of several what each of them offers and needs nothing for. */
  private act(): void {
    if (this.acting) return;
    const { world } = this.host;
    const all = [...this.chosen.values()];
    this.acts.hidden = !all.length || this.id === EXAMPLES || (this.id === world.root);
    if (this.acts.hidden) return;
    const rims = all.map((x) => world.rim(x.id)).filter((x): x is Rim => Boolean(x));
    const kids: HTMLElement[] = [el('span', 'n', all.length === 1 ? '1 chosen' : `${all.length} chosen`)];
    const go = (ask: Ask): void => {
      const box = el('div', 'edit list-ask');
      this.acting = true;
      this.acts.replaceChildren(box);
      this.host.ask(ask, box, () => { this.acting = false; this.act(); });
    };
    const label = (text: string, danger: boolean, run: () => void): void => { const b = button(danger ? 'danger' : '', text, run); b.textContent = text; b.dataset.act = text; kids.push(b); };
    if (all.length === 1) {
      const r = [...(this.parts.get(all[0].section.key)?.rows.values() ?? [])].find((x) => x.dataset.id === all[0].id);
      if (r) label('Open', false, () => this.enter(r));
      const name = all[0].section.description && nameField(all[0].section.description);
      if (r && name && world.ask([`${all[0].id}/.${coded(name)}`])) label('Rename', false, () => this.edit(r, name));
      for (const a of rims[0]?.acts ?? []) label(a.title, a.danger, () => go(a));
    } else if (rims.length === all.length) for (const a of rims[0].acts) {
      const same = rims.map((x) => x.acts.find((b) => b.title === a.title));
      if (a.params.length || a.copy || same.includes(undefined)) continue;
      const each = same as Ask[];
      label(a.title, a.danger, () => go({ ...a, title: `${a.title} ${each.length}`, confirm: a.confirm ? `${a.title} ${each.length} things? Everybody in this space loses them.` : undefined, send: () => { const no = each.map((x) => x.send({})).filter(Boolean); if (no.length) this.host.say(`${no.length} of ${each.length} were refused: ${no[0]}`); this.pick(undefined); return undefined; } }));
    }
    const shut = button('x', 'Choose nothing', () => { this.pick(undefined); this.draw(); });
    shut.textContent = '×';
    this.acts.replaceChildren(...kids, shut);
    const note = all.length === 1 ? rims[0]?.note : '';
    if (note) this.acts.append(el('span', 'note', note));
  }

  // ---- keys ----

  private step(by: number): void {
    const sections = this.board.sections.filter((s) => s.lines() > 0);
    if (!sections.length) return;
    let k = sections.findIndex((s) => s.key === this.cursor?.key);
    let i = k < 0 ? -1 : sections[k].indexOf(this.cursor!.address);
    if (k < 0) (k = by < 0 ? sections.length - 1 : 0), (i = by < 0 ? sections[k].lines() : -1);
    i += by;
    while (i < 0 && k > 0) i += sections[--k].lines();
    while (i >= sections[k].lines() && k < sections.length - 1) i -= sections[k++].lines();
    this.goto(sections[k], Math.max(0, Math.min(sections[k].lines() - 1, i)));
  }
  private goto(s: Section, i: number, extend = this.shift): void {
    const p = this.parts.get(s.key);
    const line = s.line(i);
    if (!p) return;
    const [top, head] = [p.el.offsetTop + p.body.offsetTop + i * this.high, 104];
    if (top < this.root.scrollTop + head) this.root.scrollTop = top - head;
    else if (top + this.high > this.root.scrollTop + this.root.clientHeight - 90) this.root.scrollTop = top + this.high - this.root.clientHeight + 90;
    if (!line) return this.draw();
    const id = this.idOf(s, line.address);
    if (extend && this.anchor?.key === s.key) this.range(s, this.anchor.address, line.address), (this.cursor = { key: s.key, address: line.address });
    else this.pick({ line, id, section: s, at: i });
    this.draw();
    this.act();
  }
  private shift = false;
  private key = (e: KeyboardEvent): void => {
    if (e.target !== this.root || e.ctrlKey || e.metaKey || e.altKey) return;
    this.shift = e.shiftKey;
    const s = this.board.sections.find((x) => x.key === this.cursor?.key);
    const r = this.cursor && this.rowAt(this.cursor);
    const i = s ? s.indexOf(this.cursor!.address) : -1;
    const line = i >= 0 ? s!.line(i) : undefined;
    const page = Math.max(1, Math.floor(this.root.clientHeight / this.high) - 4);
    const far = { ArrowDown: 1, ArrowUp: -1, PageDown: page, PageUp: -page, Home: -1e9, End: 1e9 }[e.key];
    if (far) this.step(far);
    else if (e.key === 'ArrowRight' && line) { if (line.kids && !line.open) this.open(s!, line.address); else if (line.open) this.goto(s!, i + 1); }
    else if (e.key === 'ArrowLeft' && line) { if (line.open) this.open(s!, line.address); else for (let k = i - 1; k >= 0 && line.deep; k--) if ((s!.line(k)?.deep ?? 0) < line.deep) { this.goto(s!, k); break; } }
    else if (e.key === 'Enter' && r) this.enter(r);
    else if (e.key === 'F2' && r) this.edit(r);
    else if (e.key === ' ' && line) { const id = this.idOf(s!, line.address); this.chosen.has(id) ? this.chosen.delete(id) : this.chosen.set(id, { line, id, section: s!, at: i }); this.draw(); this.act(); }
    else if (e.key === 'Escape') { if (isOn(this.board.sift)) this.board.set(NONE); else if (this.chosen.size) this.pick(undefined), this.draw(); else return; }
    else if (e.key.length === 1 && e.key !== ' ') this.host.type(e.key === '/' ? '' : e.key);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  // ---- a place into the other section ----

  private dragged = false;
  private pull(e: PointerEvent): void {
    this.dragged = false;
    if (this.id !== this.host.world.root || e.button || e.pointerType === 'touch' || !(e.target instanceof Element) || e.target.closest('button')) return;
    const r = e.target.closest<HTMLElement>('.list-row[data-id]');
    const from = r?.closest<HTMLElement>('.list-part');
    if (!r || !from) return;
    let ghost: HTMLElement | undefined;
    let to: HTMLElement | undefined;
    const move = (m: PointerEvent): void => {
      if (!ghost && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 7) return;
      if (!ghost) {
        this.dragged = true;
        ghost = el('div', 'list-ghost');
        ghost.append(el('b', '', r.querySelector('b')!.textContent!), el('span'));
        document.body.append(ghost);
        r.classList.add('gone');
      }
      ghost.style.transform = `translate(${m.clientX + 12}px, ${m.clientY + 8}px)`;
      const at = document.elementFromPoint(m.clientX, m.clientY)?.closest<HTMLElement>('.list-part');
      to = at && at !== from ? at : undefined;
      ghost.querySelector('span')!.textContent = !to ? '' : to.dataset.section === 'out' ? 'Let go: the browser asks before anything is shared' : 'Let go to see what this can do';
      for (const p of this.parts.values()) p.el.classList.toggle('takes', p.el === to);
    };
    const end = (m: PointerEvent): void => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      ghost?.remove();
      r.classList.remove('gone');
      for (const p of this.parts.values()) p.el.classList.remove('takes');
      if (to && m.type === 'pointerup') this.host.over(r.dataset.id!);
      setTimeout(() => (this.dragged = false));
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  }
}
const CARET = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="m7 5 4 4-4 4"/></svg>';
const GO = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 9h10M10 5l4 4-4 4"/></svg>';

/**
 * From one way to look at a level to the other: each thing goes from where it was to where it is. With many it would be a
 * swarm, so then the one fades into the other.
 */
export function turn(from: Map<string, DOMRect>, to: Map<string, DOMRect>, name: (id: string) => { name: string; hue: number }, all: number): Promise<void> {
  const both = [...from].filter(([id]) => to.has(id));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || all > 60 || !both.length) return Promise.resolve();
  const layer = el('div', 'turning');
  document.body.append(layer);
  document.documentElement.classList.add('is-turning');
  const runs = both.map(([id, a]) => {
    const b = to.get(id)!;
    const { name: text, hue } = name(id);
    const g = el('div', '', text);
    g.dataset.tint = tintOf(hue);
    layer.append(g);
    return g.animate([{ transform: `translate(${a.x}px, ${a.y + a.height / 2 - 16}px)`, opacity: 0.4 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { transform: `translate(${b.x}px, ${b.y + b.height / 2 - 16}px)`, opacity: 0.2 }], { duration: 420, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'both' }).finished;
  });
  return Promise.allSettled(runs).then(() => { layer.remove(); document.documentElement.classList.remove('is-turning'); });
}
