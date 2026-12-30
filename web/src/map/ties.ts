/**
 * The connections of a level, drawn: a quiet line for what a shape declares, and one with its words and an arrow for what somebody drew.
 * Press one to read it, to write its words or to take it away. Pull the dot of a card to another card, or press Connect and
 * then the other card, to make one. They lie under the cards, and their words where no card is.
 */
import type { Connections, Tie, Way } from './connect';
import { el } from '../panels/panel';
import type { Link, Plane } from '../workspace/plane';

const SVG = 'http://www.w3.org/2000/svg';
interface Box { x: number; y: number; w: number; h: number }
const boxOf = (l: Link): Box => ({ x: l.x, y: l.y, w: l.d, h: l.d * (l.r ?? 1) });
/** Where the line from the middle of a box to a point leaves it, and a bit more. */
function edge(b: Box, to: { x: number; y: number }, gap: number): { x: number; y: number } {
  const [dx, dy] = [to.x - b.x, to.y - b.y];
  const k = Math.min(dx ? (b.w / 2 + gap) / Math.abs(dx) : Infinity, dy ? (b.h / 2 + gap) / Math.abs(dy) : Infinity, 1);
  return { x: b.x + dx * k, y: b.y + dy * k };
}

export class Ties {
  private svg = document.createElementNS(SVG, 'svg');
  private words = el('div', 'tie-words');
  /** What is asked: over the cards. */
  private box = el('div', 'over tie-over');
  private picked?: string;
  /** The card whose Connect was pressed: the next one is the other end. */
  private from?: string;
  private shown = '';

  constructor(private plane: Plane, private all: Connections, private name: (id: string) => string, private person: (did: string) => string, private say: (text: string) => void) {
    this.svg.classList.add('ties');
    this.svg.setAttribute('viewBox', '-0.5 -0.5 1 1');
    plane.el.append(this.svg, this.words, this.box);
    plane.listeners.drawn.add(() => this.draw());
    plane.listeners.path.add(() => this.shut());
    plane.el.addEventListener('pointerdown', this.pull, true);
    plane.el.addEventListener('click', this.press, true);
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || (!this.from && !this.box.childElementCount)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.shut();
    }, true);
    addEventListener('pointerdown', (e) => { if (this.box.childElementCount && !(e.target instanceof Element && e.target.closest('.tie-over, [data-tie]'))) this.shut(); });
  }
  private get at(): Map<string, Box> {
    return new Map(this.plane.placed().map((l) => [l.child, boxOf(l)]));
  }

  // ---- drawing ----

  draw(): void {
    const level = this.plane.current;
    const list = this.all.list(level).filter((t) => !t.main);
    const at = this.at;
    const d = this.plane.span;
    const px = 1 / (d * this.plane.rest);
    const now = JSON.stringify([level, d, this.plane.rest, this.picked, list.map((t) => { const [a, b] = [at.get(t.a), at.get(t.b)]; return [t.key, t.words, a && [a.x, a.y, a.w, a.h], b && [b.x, b.y, b.w, b.h]]; })]);
    this.plane.el.toggleAttribute('data-connects', this.all.can(level));
    if (now === this.shown) return;
    this.shown = now;
    const z = String(this.plane.under);
    this.svg.style.zIndex = this.words.style.zIndex = z;
    const spots = [...at.values()];
    const taken: Box[] = [];
    const lines: string[] = [];
    const words: HTMLElement[] = [];
    const n = (v: number) => v.toFixed(4);
    const pairs = new Map<string, number>();
    for (const t of list) {
      const [a, b] = [at.get(t.a), at.get(t.b)];
      if (!a || !b) continue;
      // Two between the same things lie beside each other.
      const pair = [t.a, t.b].sort().join();
      const nth = pairs.get(pair) ?? 0;
      pairs.set(pair, nth + 1);
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const far = Math.hypot(dx, dy) || 1;
      const wide = Math.min(190, 18 + t.words.length * 6.8);
      const h = 22 * px;
      const hit = (p: Box, o: Box) => Math.abs(p.x - o.x) < (p.w + o.w) / 2 && Math.abs(p.y - o.y) < (p.h + o.h) / 2;
      const curve = (bend: number, wide: number) => {
        const w = wide * px;
        const c = { x: (a.x + b.x) / 2 - (dy / far) * bend, y: (a.y + b.y) / 2 + (dx / far) * bend };
        const [s, e] = [edge(a, c, 2 * px), edge(b, c, 7 * px)];
        const on = (q: number) => ({ x: (1 - q) ** 2 * s.x + 2 * q * (1 - q) * c.x + q * q * e.x, y: (1 - q) ** 2 * s.y + 2 * q * (1 - q) * c.y + q * q * e.y, w, h });
        // Half of the line has to be seen beside its words, and its tip: else nobody sees what they are on.
        const all = Array.from({ length: 41 }, (_, i) => on(i / 40));
        const others = [...at].filter(([k]) => k !== t.a && k !== t.b).map(([, o]) => o);
        const beside = (spot: Box) => {
          let [long, free] = [0, 0];
          for (let i = 1; i < all.length; i++) {
            const [p, q] = [all[i - 1]!, all[i]!];
            const far = Math.hypot(q.x - p.x, q.y - p.y);
            long += far;
            const [x, y] = [(p.x + q.x) / 2, (p.y + q.y) / 2];
            if (![spot, ...others].some((o) => Math.abs(x - o.x) < o.w / 2 && Math.abs(y - o.y) < o.h / 2)) free += far;
          }
          const tip = Math.abs(e.x - spot.x) > w / 2 + 6 * px || Math.abs(e.y - spot.y) > h / 2 + 6 * px;
          return long > 40 * px ? (free / long) * (tip ? 1 : 0.6) : 0;
        };
        const free = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74].map(on).filter((p) => ![...spots, ...taken].some((o) => hit(p, o))).map((spot) => ({ spot, seen: beside(spot) }));
        const best = free.find((f) => f.seen > 0.55) ?? free.sort((p, q) => q.seen - p.seen)[0];
        return { c, s, e, on, wide, spot: best?.spot, seen: best?.seen ?? -1 };
      };
      // A little bent; so much more that its words have a place, when the two stand close together.
      const first = (nth % 2 ? -1 : 1) * Math.ceil(nth / 2) * 34 * px + Math.min(26 * px, far * 0.12);
      const tries = t.by === 'drawn' ? [first, ...[60, -60, 90, -90, 130, -130, 170, -170, 250, -250].map((v) => v * px)] : [first];
      // Where it is that narrow, its words are cut short: they are whole when one points at them, and in the list.
      const all = [wide, ...(t.by === 'drawn' && wide > 96 ? [96] : [])].flatMap((v) => tries.map((b) => curve(b, v)));
      const { c, s, e, on, wide: got, spot: free } = all.find((x) => x.seen > 0.55) ?? all.reduce((p, q) => (q.seen > p.seen ? q : p));
      const spot = free ?? on(0.5);
      const path = `M${n(s.x)} ${n(s.y)}Q${n(c.x)} ${n(c.y)} ${n(e.x)} ${n(e.y)}`;
      const [ux, uy] = [(e.x - c.x), (e.y - c.y)];
      const u = Math.hypot(ux, uy) || 1;
      const tip = (q: number, side: number) => `${n(e.x - (ux / u) * q * px + (-uy / u) * side * px)} ${n(e.y - (uy / u) * q * px + (ux / u) * side * px)}`;
      const cls = `${t.by}${this.picked === t.key ? ' picked' : ''}`;
      const key = t.key.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      lines.push(`<g class="${cls}" data-tie="${key}"><path class="hit" d="${path}"/><path class="line" d="${path}"/><path class="tip" d="M${tip(8, 4)}L${n(e.x)} ${n(e.y)}L${tip(8, -4)}"/></g>`);
      // Its words where neither a card nor other words are; those of a shape only when it is picked, or under the pointer.
      if (t.by === 'drawn') taken.push(spot);
      const b0 = el('button', cls, t.words || '…');
      b0.type = 'button';
      b0.dataset.tie = t.key;
      b0.title = `${this.name(t.a)} · ${t.words || 'connected with'} · ${this.name(t.b)}`;
      b0.style.cssText = `left:${spot.x * d}px;top:${spot.y * d}px${got < wide ? `;max-width:${got}px` : ''}`;
      words.push(b0);
    }
    this.svg.style.setProperty('--px', String(px));
    this.svg.innerHTML = lines.join('');
    this.words.replaceChildren(...words);
  }

  // ---- pressing one ----

  private press = (e: MouseEvent): void => {
    if (!(e.target instanceof Element) || this.plane.moving) return;
    if (e.target.closest('.tie-over')) return;
    const key = e.target.closest<HTMLElement>('[data-tie]')?.dataset.tie;
    if (key !== undefined) {
      e.stopPropagation();
      return this.open(key, e);
    }
    if (!this.from) return;
    const to = this.under(e.clientX, e.clientY);
    const from = this.from;
    this.shut();
    if (!to) return;
    e.stopPropagation();
    if (to !== from) this.offer(from, to);
  };
  private open(key: string, e: MouseEvent): void {
    const level = this.plane.current;
    const t = this.all.list(level).find((x) => x.key === key);
    if (!t) return;
    this.shut();
    this.picked = key;
    this.draw();
    const may = this.all.may(level, t);
    const box = this.card();
    void e;
    box.append(el('span', 'what', t.by === 'drawn' ? `Drawn by ${t.who ? this.person(t.who) : 'somebody'}` : 'Said by the thing itself'));
    const line = el('p', 'sentence');
    line.append(el('b', '', this.name(t.a)), ` ${t.words || 'is connected with'} `, el('b', '', this.name(t.b)));
    box.append(line);
    const note = el('span', 'note');
    const row = el('div', 'picks');
    if (may.write) {
      const field = el('input');
      field.name = 'words';
      field.value = t.words;
      field.placeholder = 'what connects them';
      field.setAttribute('aria-label', 'What connects them');
      const keep = () => { const no = field.value.trim() === t.words ? undefined : this.all.write(level, t, field.value.trim()); if (no) note.textContent = no; else this.shut(); };
      field.onkeydown = (k) => { if (k.key === 'Enter' && !k.isComposing) k.preventDefault(), keep(); };
      const b = el('button', 'go', 'Keep');
      b.type = 'button';
      b.onclick = keep;
      const others = el('div', 'picks usual');
      for (const w of this.all.usual(level)) if (w !== t.words) { const o = el('button', '', w); o.type = 'button'; o.onclick = () => { field.value = w; keep(); }; others.append(o); }
      box.append(field, ...(others.childElementCount ? [others] : []));
      row.append(b);
    }
    if (may.remove) {
      const b = el('button', 'danger', t.by === 'drawn' ? 'Delete' : 'Take away');
      b.type = 'button';
      b.dataset.remove = 'yes';
      b.onclick = () => { const no = this.all.remove(level, t); if (no) note.textContent = no; else this.shut(); };
      row.append(b);
    }
    if (!may.write && !may.remove) note.textContent = 'You can only read it.';
    box.append(...(row.childElementCount ? [row] : []), note);
    const [a, b] = [this.at.get(t.a), this.at.get(t.b)];
    if (a && b) this.lay(box, a, b);
    box.querySelector('input')?.focus({ preventScroll: true });
  }
  /**
   * A small card over the level. It covers neither of the two it is about, as long as there is room beside them, and as few of the
   * others as can be. It is put there when it is known how big it is (`lay`).
   */
  private card(): HTMLElement {
    const box = el('div', 'edit tie-ask');
    this.box.replaceChildren(box);
    return box;
  }
  private lay(box: HTMLElement, a: Box, b: Box): void {
    const d = this.plane.span;
    const unit = 1 / (d * this.plane.rest);
    const [w, h, g] = [box.offsetWidth * unit, box.offsetHeight * unit, 14 * unit];
    const room = this.plane.room();
    const [x0, x1] = [Math.min(a.x - a.w / 2, b.x - b.w / 2), Math.max(a.x + a.w / 2, b.x + b.w / 2)];
    const [y0, y1] = [Math.min(a.y - a.h / 2, b.y - b.h / 2), Math.max(a.y + a.h / 2, b.y + b.h / 2)];
    const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    const hold = (v: number, from: number, to: number) => (to < from ? (from + to) / 2 : Math.max(from, Math.min(to, v)));
    const over = (p: Box, o: Box) => Math.max(0, Math.min(p.x + p.w / 2, o.x + o.w / 2) - Math.max(p.x - p.w / 2, o.x - o.w / 2)) * Math.max(0, Math.min(p.y + p.h / 2, o.y + o.h / 2) - Math.max(p.y - p.h / 2, o.y - o.h / 2));
    const all = [...this.at.values()];
    const under = (o: Box) => [o.x, o.y + o.h / 2 + g + h / 2];
    const above = (o: Box) => [o.x, o.y - o.h / 2 - g - h / 2];
    const tries = [[mx, y1 + g + h / 2], [mx, y0 - g - h / 2], [x1 + g + w / 2, my], [x0 - g - w / 2, my], [mx, my], under(a), under(b), above(a), above(b), [room.x0 + w / 2, room.y1 - h / 2], [room.x1 - w / 2, room.y1 - h / 2], [room.x0 + w / 2, room.y0 + h / 2], [room.x1 - w / 2, room.y0 + h / 2]];
    const cost = (p: Box) => (over(p, a) + over(p, b)) * 100 + all.reduce((n, o) => n + over(p, o), 0) + Math.hypot(p.x - mx, p.y - my) * 1e-3;
    const best = tries.map(([x, y]): Box => ({ x: hold(x, room.x0 + w / 2, room.x1 - w / 2), y: hold(y, room.y0 + h / 2, room.y1 - h / 2), w, h })).sort((p, q) => cost(p) - cost(q))[0];
    box.style.left = `${best.x * d}px`;
    box.style.top = `${(best.y - h / 2) * d}px`;
  }
  shut(): void {
    const had = this.picked || this.from;
    if (this.from) this.say('');
    this.from = this.picked = undefined;
    this.box.replaceChildren();
    this.plane.el.classList.remove('connecting');
    for (const f of this.plane.el.querySelectorAll('.tie-from')) f.classList.remove('tie-from');
    if (had) this.draw();
  }

  // ---- making one ----

  /** From the button under a chosen thing. */
  begin(from: string): void {
    this.shut();
    this.from = from;
    this.plane.el.classList.add('connecting');
    this.plane.element([...this.plane.currentPath, from])?.classList.add('tie-from');
    this.say('Press the thing to connect it with. Esc leaves it.');
  }
  get can(): boolean {
    return this.plane.el.hasAttribute('data-connects');
  }
  private under(x: number, y: number): string | undefined {
    const f = document.elementsFromPoint(x, y).map((n) => n.closest<HTMLElement>('.frame.near')).find(Boolean);
    const id = f?.dataset.path?.split('/').slice(this.plane.currentPath.join('/').split('/').length).join('/');
    return id && this.at.has(id) ? id : undefined;
  }
  /** The dot at the edge of a card: a line follows the hand until it is let go over another one. */
  private pull = (e: PointerEvent): void => {
    if (e.button || !(e.target instanceof Element) || !e.target.closest('.tie-dot') || this.plane.moving) return;
    e.stopPropagation();
    e.preventDefault();
    this.shut();
    const from = this.under(e.clientX, e.clientY) ?? this.plane.idAt(e.target);
    const a = from && this.at.get(from);
    if (!a) return;
    const d = this.plane.span;
    const line = document.createElementNS(SVG, 'path');
    line.setAttribute('class', 'pulled');
    this.svg.append(line);
    let over: Element | undefined;
    let last: string | undefined;
    const move = (m: PointerEvent) => {
      const p = this.plane.spot(m.clientX, m.clientY);
      if (!p) return;
      last = this.under(m.clientX, m.clientY);
      if (last === from) last = undefined;
      const s = edge(a, { x: p[0], y: p[1] }, 0);
      line.setAttribute('d', `M${s.x} ${s.y}L${p[0]} ${p[1]}`);
      const el = last ? this.plane.element([...this.plane.currentPath, last]) : undefined;
      if (el !== over) over?.classList.remove('tie-to'), (over = el), el?.classList.add('tie-to');
    };
    const up = (m: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      line.remove();
      over?.classList.remove('tie-to');
      if (m.type === 'pointerup' && last) this.offer(from!, last);
      void d;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  /** What connects these two: a relation their shapes have, or words. */
  private offer(from: string, to: string): void {
    const level = this.plane.current;
    const ways = this.all.ways(level, from, to);
    if (!ways.length) return this.say(this.all.why(level) ?? 'These two can not be connected here.');
    const at = this.at;
    const [a, b] = [at.get(from)!, at.get(to)!];
    const box = this.card();
    box.append(el('span', 'what', 'Connect'));
    const line = el('p', 'sentence');
    line.append(el('b', '', this.name(from)), ' … ', el('b', '', this.name(to)));
    box.append(line);
    const note = el('span', 'note');
    const go = (w: Way, words?: string) => { const no = w.go(words); if (no) note.textContent = no; else this.shut(); };
    const said = ways.filter((w) => !w.free);
    const free = ways.find((w) => w.free);
    if (said.length) {
      const row = el('div', 'picks');
      for (const w of said) {
        const b = el('button', '', w.label);
        b.type = 'button';
        b.title = w.hint;
        b.dataset.way = w.key;
        b.onclick = () => go(w);
        row.append(b);
      }
      box.append(row);
    }
    if (free) {
      const field = el('input');
      field.name = 'words';
      field.placeholder = said.length ? 'or in your own words' : 'in your own words: leads to, needs …';
      field.setAttribute('aria-label', 'What connects them, in your own words');
      const keep = () => (field.value.trim() ? go(free, field.value.trim()) : void (note.textContent = 'Some words are needed'));
      field.onkeydown = (k) => { if (k.key === 'Enter' && !k.isComposing) k.preventDefault(), keep(); };
      const b = el('button', 'go', 'Connect');
      b.type = 'button';
      b.onclick = keep;
      box.append(field, b);
    } else note.textContent = this.all.why(level) ?? '';
    box.append(note);
    this.lay(box, a, b);
    box.querySelector<HTMLElement>('input')?.focus({ preventScroll: true });
  }
}
