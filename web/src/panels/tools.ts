/**
 * The tools of a place, at its left: the kinds one may make here, more, what can be taken back; at the lower right how near
 * one looks. A kind is chosen and then the ground or a thing is pressed: the new one hangs on what lights up, for the map puts things
 * in order by itself. With the keys it is written at once, under what is chosen. On a phone the same stands in a row at the bottom.
 * `write.ts` is the writing, `hang.ts` what can hang on what.
 */
import type { Hands } from '../workspace/hands';
import { type BarKind, type Hang, shownOf } from '../kinds/hang';
import { icon } from '../appearance/icon';
import { tintOf } from '../appearance/look';
import type { MapView } from '../map/mapview';
import type { Plane } from '../workspace/plane';
import type { Step } from './undo';
import type { Shown } from '../workspace/world';
import { Writer, type Written } from '../map/write';

export interface ToolsHost {
  world: Shown;
  plane: Plane;
  hands: Hands;
  map: MapView;
  hang: Hang;
  stage: HTMLElement;
  /** Whether the levels on the screen are those of the world. */
  shown(): boolean;
  phone(): boolean;
  /** The height of the bar at the top. */
  nav(): number;
  say(text: string, ...acts: { label: string; run: () => void }[]): void;
  /** Whether two things can be connected here, whether that is going on, and to begin. */
  joins(): { can: boolean; on: boolean; begin(): void };
  /** To the page where kinds are made and taken. */
  kinds(): (() => void) | undefined;
}

/** So many stand in the bar, and two on a phone; the rest are behind More. */
const MOST = 5;
const MOST_PHONE = 2;
/** So near to a thing, on the screen, is for that thing. */
const NEAR = 110;
/** So far a press may move and still be a press. */
const SLIP = 6;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const typing = (e: Event): boolean => e.composedPath().some((n) => n instanceof HTMLElement && (/^(input|textarea|select)$/i.test(n.tagName) || n.isContentEditable || n.getAttribute('role') === 'tree'));

export class Tools {
  readonly el = el('aside', 'tools');
  readonly zoom = el('div', 'zoomer');
  /** Why there is no bar, or how it went with what was made last. */
  readonly line = el('div', 'tools-note');
  readonly writer: Writer;
  private more = el('div', 'kinds-all');
  /** Over the canvas while a kind is in the hand. */
  private aim = el('div', 'aim');
  private lit = el('div', 'aim-lit');
  private tag = el('div', 'aim-tag');
  private held?: BarKind;
  private over?: string;
  private shown = '';
  /** Tab writes below what is chosen. After Esc it goes from button to button again, until a thing is chosen anew. */
  private armed = false;

  constructor(private host: ToolsHost) {
    this.el.setAttribute('aria-label', 'Tools');
    this.zoom.setAttribute('role', 'group');
    this.zoom.setAttribute('aria-label', 'How near');
    this.line.setAttribute('role', 'status');
    this.more.setAttribute('role', 'dialog');
    this.more.setAttribute('aria-label', 'All kinds');
    // What stands in the bar does not move while a hand is at it. When the hand is gone it is looked at again.
    host.hang.seats = { most: () => (host.phone() ? MOST_PHONE : MOST), still: () => Boolean(this.held) || !this.more.hidden || (!host.phone() && this.el.matches(':hover')) };
    this.el.onpointerleave = () => this.look();
    this.more.hidden = this.aim.hidden = this.lit.hidden = this.tag.hidden = this.el.hidden = this.zoom.hidden = this.line.hidden = true;
    this.writer = new Writer({
      hang: host.hang,
      ask: (ask, box, over) => host.hands.askIn(ask, box, over),
      place: (id) => this.place(id),
      room: () => this.room(),
      say: host.say,
      phone: host.phone,
      ended: (last, how) => this.ended(last, how),
    });
    const button = (label: string, text: string, run: () => void, kbd = '') => {
      const b = el('button', '', text);
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.title = label;
      if (kbd) b.append(el('kbd', '', kbd));
      b.onclick = run;
      this.zoom.append(b);
    };
    button('Further away', '−', () => host.plane.zoomBy(1 / 1.6));
    button('Nearer', '+', () => host.plane.zoomBy(1.6));
    button('All of it', 'All of it', () => void host.plane.look(undefined), '0');

    this.aim.append(this.tag);
    let from: [number, number] | undefined;
    this.aim.onpointermove = (e) => this.aimed(e.clientX, e.clientY);
    this.aim.onpointerdown = (e) => { if (e.button === 0) from = [e.clientX, e.clientY]; };
    this.aim.onpointerup = (e) => {
      if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < SLIP) this.drop(e.clientX, e.clientY);
      from = undefined;
    };
    this.aim.oncontextmenu = (e) => { e.preventDefault(); this.put(); };
    addEventListener('keydown', this.first, true);
    addEventListener('keydown', this.key);
    addEventListener('keydown', this.backwards);
    host.world.onUndo = () => queueMicrotask(() => this.look());
    // Somebody is at a button or a field: the keys are for that.
    addEventListener('focusin', (e) => { if (e.target instanceof Element && !host.stage.contains(e.target) && e.target !== document.body) this.armed = false; });
    addEventListener('pointerdown', (e) => { if (!this.more.hidden && e.target instanceof Node && !this.more.contains(e.target) && !this.el.contains(e.target)) this.shut(); }, true);
    host.plane.onGround = (e) => this.double(e);
    host.plane.listeners.path.add(() => { this.put(); this.writer.end('away'); this.shut(); });
    host.plane.listeners.camera.add(() => this.writer.tie());
    host.plane.listeners.drawn.add(() => this.writer.tie());
  }
  /** Somebody wants to make one of a kind, from elsewhere on the page. */
  start(kind: string): void {
    const it = this.host.hang.bar()?.kinds.find((k) => k.key === kind);
    if (it) this.write(it, this.chosen());
  }
  /** Where all of it goes on the page. */
  mount(into: HTMLElement): void {
    into.append(this.aim, this.lit, this.writer.line, this.el, this.zoom, this.line, this.more, this.writer.el);
  }
  /** For the row of a phone (`ask.ts`): whether something can be made here, and what can be taken back. */
  get makes(): boolean { return !this.el.hidden; }
  get undo(): (() => void) | undefined { return this.makes && this.host.world.undo.top(this.host.hang.source) ? () => void this.back('undo') : undefined; }
  /** Another thing is chosen, or none. */
  picked(id?: string): void {
    this.armed = Boolean(id);
  }

  // ---- what stands there ----

  look(): void {
    const on = this.host.shown() && !this.host.plane.moving;
    const bar = this.host.shown() ? this.host.hang.bar() : undefined;
    const map = this.host.shown() && Boolean(this.host.world.map(this.host.plane.current));
    this.zoom.hidden = !map;
    const kinds = bar?.kinds ?? [];
    this.el.hidden = !kinds.length;
    // An empty place that one may fill says so in the middle (`place.ts`), and not here.
    const said = !bar ? '' : bar.note || (kinds.length || this.host.kinds() ? '' : bar.say);
    this.line.hidden = !said;
    if (said) this.line.dataset.why = bar && !kinds.length ? 'read' : 'note';
    else delete this.line.dataset.why;
    if (this.line.textContent !== said) this.line.textContent = said;
    const root = document.documentElement;
    root.toggleAttribute('data-tools', kinds.length > 0);
    if (!on) return;
    const undo = this.host.world.undo.top(this.host.hang.source)?.title;
    const phone = this.host.phone();
    // A kind makes its things at the level it was offered at: at another level the buttons are others.
    const now = JSON.stringify([this.host.plane.current, kinds.map((k) => [k.key, k.label, k.hue, k.icon]), undo, phone, this.held?.key, this.host.joins().can, this.host.joins().on]);
    if (now !== this.shown) {
      this.shown = now;
      const had = this.el.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.tool : undefined;
      this.el.replaceChildren(...this.rows(kinds, phone, undo));
      if (had) this.el.querySelector<HTMLElement>(`[data-tool="${CSS.escape(had)}"]`)?.focus({ preventScroll: true });
      if (this.held && !kinds.some((k) => k.key === this.held!.key)) this.put();
    }
    if (kinds.length) root.style.setProperty('--tools-h', `${this.el.offsetHeight}px`);
  }
  private rows(kinds: BarKind[], phone: boolean, undo: string | undefined): HTMLElement[] {
    const tool = (name: string, label: string, glyph: string, kbd: string, run: (e: MouseEvent) => void) => {
      const b = el('button');
      b.type = 'button';
      b.dataset.tool = name;
      b.title = label;
      b.append(icon(glyph), el('span', 'w', label));
      if (kbd) b.append(el('kbd', '', kbd));
      b.onclick = run;
      return b;
    };
    const shown = shownOf(kinds, phone ? MOST_PHONE : MOST);
    const out: HTMLElement[] = shown.map((k, i) => {
      const b = tool(`kind:${k.key}`, k.label, k.icon, phone ? '' : String(i + 1), (e) => this.choose(k, e.detail === 0));
      b.dataset.kind = k.key;
      b.dataset.tint = tintOf(k.hue);
      b.title = k.whatFor ? `${k.label}: ${k.whatFor}` : k.label;
      b.setAttribute('aria-pressed', String(this.held?.key === k.key));
      if (phone) b.querySelector('.w')!.textContent = `+ ${k.label}`;
      this.draggable(b, k);
      return b;
    });
    out.push(tool('more', 'More', 'plus', '', () => this.all(kinds)));
    const { can, on, begin } = this.host.joins();
    // On a phone it stands at the chosen thing: the row has no room for it.
    if (can && !phone) { const b = tool('connect', 'Connect', 'arrows-left-right', 'C', () => { this.put(); begin(); }); b.title = 'Connect two things (C)'; b.setAttribute('aria-pressed', String(on)); out.push(b); }
    // On a phone it is in the row at the bottom.
    if (undo !== undefined && !phone) { const b = tool('undo', 'Undo', 'arrow-counter-clockwise', '', () => void this.back('undo')); b.title = `Undo: ${undo}`; b.setAttribute('aria-label', b.title); out.push(el('hr'), b); }
    return out;
  }
  private all(kinds: BarKind[]): void {
    if (!this.more.hidden) return this.shut();
    const find = el('input');
    find.placeholder = 'find a kind';
    find.setAttribute('aria-label', 'Find a kind');
    const list = el('div', 'list');
    const fill = () => {
      const text = find.value.trim().toLowerCase();
      list.replaceChildren(...kinds.filter((k) => k.label.toLowerCase().includes(text)).map((k) => {
        const b = el('button');
        b.type = 'button';
        b.dataset.kind = k.key;
        b.dataset.tint = tintOf(k.hue);
        b.title = k.whatFor;
        b.append(icon(k.icon), el('span', 'w', k.label));
        b.onclick = (e) => { this.shut(); this.choose(k, e.detail === 0); };
        return b;
      }));
    };
    find.oninput = fill;
    this.more.onkeydown = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.shut(); this.el.querySelector<HTMLElement>('[data-tool="more"]')?.focus(); }
      else if (e.key === 'Enter' && e.target === find) { e.preventDefault(); e.stopPropagation(); list.querySelector<HTMLButtonElement>('button')?.click(); }
    };
    fill();
    const to = this.host.kinds();
    const further = el('button', 'further', 'More kinds …');
    further.type = 'button';
    further.onclick = () => { this.shut(); to?.(); };
    this.more.replaceChildren(find, list, ...(to ? [further] : []));
    this.more.hidden = false;
    find.focus({ preventScroll: true });
  }

  private shut(): void {
    if (this.more.hidden) return;
    this.more.hidden = true;
    queueMicrotask(() => this.look());
  }

  // ---- a kind in the hand ----

  private onMap(): boolean {
    return Boolean(this.host.world.map(this.host.plane.current));
  }
  /** A tool was pressed. With the keys, with a thing chosen that can take one, or where there is no ground to press, the writing begins at once. */
  private choose(kind: BarKind, keys: boolean): void {
    document.documentElement.removeAttribute('data-plus');
    if (this.held?.key === kind.key) return this.put();
    const on = this.chosen();
    // On a map with nothing on it there is nothing to choose between.
    const bare = !this.host.world.map(this.host.plane.current)?.things.length;
    if (keys || this.host.phone() || bare || (on && this.host.hang.takes(on, kind.key))) return this.write(kind, on);
    this.held = kind;
    this.writer.end('away');
    this.aim.hidden = this.tag.hidden = false;
    this.tag.replaceChildren(el('b', '', kind.label), el('span', '', 'press the ground or a thing'));
    this.tag.dataset.tint = tintOf(kind.hue);
    this.tag.style.cssText = 'left:-999px';
    this.look();
  }
  private put(): void {
    if (!this.held) return;
    this.held = undefined;
    this.over = undefined;
    this.aim.hidden = this.lit.hidden = true;
    this.shown = '';
    this.look();
  }
  private chosen(): string | undefined {
    const { plane } = this.host;
    const id = plane.chosen ?? this.host.hands.chosen;
    return id && plane.current !== id && this.host.world.map(plane.current)?.at.has(id) ? id : this.host.hands.chosen;
  }
  /** What the new one would hang on at a point: the nearest thing that can take it, else the thing one is in. */
  private under(x: number, y: number, kind: BarKind): string | undefined {
    const box = this.host.stage.getBoundingClientRect();
    const near = this.host.map.idAt(x - box.left, y - box.top, NEAR);
    if (near && this.host.hang.takes(near, kind.key)) return near;
    const level = this.host.plane.current;
    return level !== `${this.host.hang.source}|` && this.host.hang.takes(level, kind.key) ? level : undefined;
  }
  private aimed(x: number, y: number): void {
    const kind = this.held;
    if (!kind) return;
    this.over = this.under(x, y, kind);
    this.light(this.over);
    this.tag.style.cssText = `left:${x + 14}px;top:${y + 16}px`;
    this.tag.lastElementChild!.textContent = this.over ? `below “${this.host.world.label(this.over).name}”` : 'on its own';
  }
  private light(id: string | undefined): void {
    const at = id ? this.place(id) : undefined;
    this.lit.hidden = !at;
    if (at) this.lit.style.cssText = `left:${at.x}px;top:${at.y}px;width:${at.r * 2 + 16}px;height:${at.r * 2 + 16}px`;
  }
  /** The kind in the hand is let go at a point of the window. */
  private drop(x: number, y: number): void {
    const kind = this.held;
    if (!kind) return;
    const to = this.under(x, y, kind);
    this.put();
    if (this.onMap()) return this.write(kind, to, [x, y]);
    // Where things are put by hand it stands where it was let go.
    const at = this.host.plane.spot(x, y);
    if (at) this.free(kind, at, [x, y]);
  }
  private draggable(b: HTMLButtonElement, kind: BarKind): void {
    b.onpointerdown = (e) => {
      if (e.button || this.host.phone()) return;
      let dragging = false;
      const move = (m: PointerEvent) => {
        if (!dragging && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < SLIP) return;
        if (!dragging) {
          dragging = true;
          if (this.held?.key !== kind.key) this.put(), (this.held = kind);
          this.tag.replaceChildren(el('b', '', kind.label), el('span'));
          this.tag.dataset.tint = tintOf(kind.hue);
          this.aim.hidden = this.tag.hidden = false;
        }
        if (this.onMap()) this.aimed(m.clientX, m.clientY);
        else this.tag.style.cssText = `left:${m.clientX + 14}px;top:${m.clientY + 16}px`;
      };
      const up = (m: PointerEvent) => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        if (!dragging) return;
        // The press that ends a drag is not one on the button.
        b.addEventListener('click', (c) => c.stopImmediatePropagation(), { once: true, capture: true });
        const target = document.elementFromPoint(m.clientX, m.clientY);
        if (target && (this.aim.contains(target) || this.host.stage.contains(target))) this.drop(m.clientX, m.clientY);
        else this.put();
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    };
  }
  /** Where there is no map and nothing hangs on anything by where it is pressed: ask, and put it where it was let go. */
  private free(kind: BarKind, at: [number, number], screen: [number, number]): void {
    const { world, plane } = this.host;
    this.writer.change('', kind.ask((address) => world.modeOf(plane.current) === 'data' && plane.ease(() => world.move(plane.current, this.host.hang.idOf(address), at))));
    this.writer.el.dataset.tint = tintOf(kind.hue);
    this.writer.el.style.cssText = `left:${Math.max(170, Math.min(innerWidth - 170, screen[0]))}px;top:${Math.max(150, Math.min(innerHeight - 150, screen[1]))}px`;
  }
  private double(e: MouseEvent): void {
    if (!this.onMap() || this.host.plane.moving || !(e.target instanceof Element) || e.target.closest('button, .edit, .map-side, .map-place')) return;
    const kind = this.host.hang.bar()?.kinds[0];
    if (!kind) return;
    this.write(kind, this.under(e.clientX, e.clientY, kind), [e.clientX, e.clientY]);
  }

  // ---- writing ----

  /** A new thing of a kind, on a thing that can take it, or by itself. */
  write(kind: BarKind, on?: string, at?: [number, number]): void {
    const { world, hands } = this.host;
    const up = on && this.host.hang.takes(on, kind.key) ? on : undefined;
    const came = up ? { id: Promise.resolve(up), known: up, kind: this.host.hang.kindOf(up) ?? '', name: world.label(up).name } : undefined;
    this.was = hands.chosen;
    // What is beside a thing is put away while one writes: the canvas has the room.
    if (hands.chosen) hands.choosing();
    this.writer.begin({ kind, up: came, at });
  }
  private was?: string;
  private ended(last: Written | undefined, how: 'esc' | 'away'): void {
    const was = this.was;
    this.was = undefined;
    this.look();
    if (how !== 'esc') return;
    this.armed = false;
    // The keys go on from the map. Where there are none, nothing is marked as theirs.
    if (!this.host.phone()) this.toMap();
    // What was written last is the chosen one, also when it takes a moment to arrive. Unless something else was done by then.
    let other = false;
    const note = () => { other = true; };
    for (const e of ['keydown', 'pointerdown'] as const) addEventListener(e, note, { capture: true, once: true });
    void (last?.id ?? Promise.resolve('')).then((id) => this.settle(id || was, 0, () => other || this.writer.open));
  }
  /** The first thing of a place was made: it is the chosen one, and Tab writes below it. */
  goOn(id: string): void {
    const level = this.host.plane.current;
    if (!this.host.phone()) this.toMap();
    this.settle(id, 0, () => this.writer.open || this.host.plane.current !== level || Boolean(this.host.hands.chosen), true);
  }
  private settle(id: string | undefined, tries: number, gone: () => boolean, armed = false): void {
    if (!id || gone()) return;
    if (this.host.plane.where(id) && !this.host.plane.moving) {
      this.host.hands.choosing(id);
      // Chosen by the writing, and not by the person: Tab still goes from button to button.
      this.armed = armed;
    } else if (tries < 30) setTimeout(() => this.settle(id, tries + 1, gone, armed), 100);
  }
  private toMap(): void {
    (this.host.stage.querySelector<HTMLElement>('.map-near:not([hidden])') ?? this.host.stage).focus({ preventScroll: true });
  }

  /** On a phone a chosen thing has one field at the top of its sheet: what is written there goes below it. */
  field(id: string): HTMLElement | undefined {
    const kind = this.host.phone() ? this.host.hang.kindOf(id) : undefined;
    const below = kind ? this.host.hang.below(kind, id) : undefined;
    if (!below) return undefined;
    const input = el('input', 'quick');
    input.placeholder = `Write one ${below.label.toLowerCase()} below it`;
    input.setAttribute('aria-label', input.placeholder);
    // The writing sheet takes the focus at once, so that the keys of the phone stay.
    input.onfocus = () => this.write(below, id);
    return input;
  }

  // ---- the keys ----

  /** Before the canvas hears them: Tab, Shift+Enter and F2 with a chosen thing, and Esc for a kind in the hand. */
  private first = (e: KeyboardEvent): void => {
    if (!e.key || e.ctrlKey || e.metaKey || e.altKey || typing(e) || !this.host.shown()) return;
    if (document.querySelector('dialog[open], :popover-open')) return;
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (this.held) {
      if (e.key === 'Escape') stop(), this.put();
      else if (e.key === 'Enter') { const kind = this.held; stop(); this.put(); this.write(kind); }
      return;
    }
    const on = document.activeElement;
    if (on && on !== document.body && !this.host.stage.contains(on)) return;
    const { plane, world, hang } = this.host;
    const m = world.map(plane.current);
    const id = this.host.hands.chosen ?? plane.chosen;
    if (!m || !id || !m.at.has(id) || plane.moving) return;
    const kind = hang.kindOf(id);
    if (!kind) return;
    if (e.key === 'Tab' && !e.shiftKey && this.armed) {
      const below = hang.below(kind, id);
      if (!below) return;
      stop();
      this.write(below, id);
    } else if (e.key === 'Enter' && e.shiftKey) {
      const same = hang.bar()?.kinds.find((k) => k.key === kind);
      if (!same) return;
      stop();
      const up = m.by[m.at.get(id)!]!;
      const above = up >= 0 ? m.things[up]!.id : undefined;
      this.write(same, above);
    } else if (e.key === 'F2') {
      const ask = hang.words(id);
      if (!ask) return;
      stop();
      this.writer.change(id, ask);
    }
  };
  /** 1 to 5 are the kinds of the bar, 0 is all of it. */
  private key = (e: KeyboardEvent): void => {
    if (!e.key || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing(e) || !this.host.shown() || document.querySelector('dialog[open], :popover-open')) return;
    if (e.key === '0' && !this.zoom.hidden) return void (e.preventDefault(), void this.host.plane.look(undefined));
    if (this.el.hidden || this.host.plane.moving) return;
    const kinds = this.host.hang.bar()?.kinds ?? [];
    const n = /^[1-9]$/.test(e.key) ? Number(e.key) : 0;
    const kind = n ? shownOf(kinds, MOST)[n - 1] : undefined;
    if (kind) e.preventDefault(), this.put(), this.write(kind, this.chosen());
  };

  // ---- taking back ----

  /** Ctrl+Z takes back what I did last here, and with Shift it is done again. Where somebody writes the keys are for the text. */
  private backwards = (e: KeyboardEvent): void => {
    const key = e.key?.toLowerCase();
    if (!(e.ctrlKey || e.metaKey) || e.altKey || (key !== 'z' && key !== 'y') || typing(e) || !this.host.shown() || document.querySelector('dialog[open], :popover-open')) return;
    const { source } = this.host.hang;
    if (!this.host.world.undo.top(source) && !this.host.world.undo.next(source)) return;
    e.preventDefault();
    void this.back(key === 'y' || e.shiftKey ? 'redo' : 'undo');
  };
  async back(way: 'undo' | 'redo', step?: Step): Promise<void> {
    const { world, say, hang } = this.host;
    const { source } = hang;
    const how = await (way === 'undo' ? world.undo.undo(source, step) : world.undo.redo(source));
    if (!how) return;
    if (how.no) say(`${how.title}: ${how.no}`);
    else if (way === 'undo') say(`Taken back: ${how.title}.`, { label: 'Do it again', run: () => void this.back('redo') });
    else say(`Done again: ${how.title}.`, { label: 'Undo', run: () => void this.back('undo') });
  }
  /** Where a thing stands in the window. */
  private place(id: string): { x: number; y: number; r: number } | undefined {
    const at = this.host.map.placeOf(id);
    if (!at) return undefined;
    const box = this.host.stage.getBoundingClientRect();
    return { x: at.x + box.left, y: at.y + box.top, r: Math.min(at.r, 80) };
  }
  private room(): { left: number; top: number; right: number; bottom: number } {
    const css = getComputedStyle(document.documentElement);
    const px = (n: string) => parseFloat(css.getPropertyValue(n)) || 0;
    const bar = this.el.hidden || this.host.phone() ? 0 : this.el.getBoundingClientRect().right;
    return { left: Math.max(px('--west'), bar), top: this.host.nav() + 50, right: innerWidth - px('--east'), bottom: innerHeight - 10 };
  }
}
