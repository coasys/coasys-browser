/**
 * Connecting two things on the map. From the dot at the edge of the chosen one a line is pulled to another, or C is pressed and then the
 * two. What connects them is said by the kinds, as far as they have something for these two: where that is one, it is made at once; where it
 * is more, it is asked; where it is none, it is a line in one's own words. The link the map is built of is no such line, for it puts one below
 * the other: it is made when somebody says so, and never at once. A line can be pressed: its words are changed there, and it goes.
 * `connect.ts` knows what may be connected, `mapview.ts` draws it.
 */
import type { Connections, Tie, Way } from './connect';
import type { Hands } from '../workspace/hands';
import type { MapView } from './mapview';
import { clip } from '../kinds/names';
import { el } from '../panels/panel';
import type { Plane } from '../workspace/plane';
import type { Shown } from '../workspace/world';

const NS = 'http://www.w3.org/2000/svg';
/** So near to a thing is on it. */
const OVER = 10;
const SLIP = 4;

export interface JoinsHost {
  world: Shown; plane: Plane; map: MapView; hands: Hands; stage: HTMLElement;
  say(text: string): void;
  phone(): boolean;
  /** Brings the kind for lines in one's own words into the place, where one may: why not, or nothing. */
  bring(): (() => Promise<string>) | undefined;
}

export class Joins {
  readonly dot = el('button', 'map-dot');
  readonly box = el('div', 'line-ask');
  private line = document.createElementNS(NS, 'svg');
  private lit = el('div', 'join-lit');
  /** The first of two, or that the first is still to be pressed. */
  private from?: { id?: string; onto?: string };
  private asked?: { m: object; can: boolean };
  /** The line that is open. */
  private open_?: { key: string; at: [number, number] };

  constructor(private host: JoinsHost) {
    this.dot.type = 'button';
    this.dot.tabIndex = -1;
    this.dot.title = 'Pull it to another thing to connect them (C)';
    this.dot.setAttribute('aria-label', 'Connect it with another thing');
    this.line.classList.add('join-line');
    this.line.setAttribute('aria-hidden', 'true');
    this.line.append(document.createElementNS(NS, 'line'));
    this.box.hidden = this.lit.hidden = this.dot.hidden = true;
    this.box.setAttribute('role', 'dialog');
    this.line.style.display = 'none';
    this.dot.onpointerdown = (e) => this.pull(e);
    host.plane.listeners.path.add(() => this.shut());
    host.plane.listeners.camera.add(() => { if (this.open_) this.shut(); });
    host.stage.addEventListener('pointermove', (e) => { if (this.from) this.aim(e.clientX, e.clientY); });
    host.stage.addEventListener('click', this.press, true);
    addEventListener('keydown', this.key, true);
    addEventListener('pointerdown', (e) => { if (!this.box.hidden && e.target instanceof Node && !this.box.contains(e.target)) this.shut(); }, true);
  }
  mount(into: HTMLElement): void { into.append(this.line, this.lit, this.dot, this.box); }
  private get all(): Connections { return this.host.world.connections; }
  private get level(): string { return this.host.plane.current; }
  private name = (id: string): string => this.host.world.label(id).name;
  /** Whether anything can be connected here. */
  get can(): boolean {
    const m = this.host.world.map(this.level);
    // The same map: nothing is another since it was asked.
    if (m && this.asked?.m === m) return this.asked.can;
    const can = Boolean(m && m.things.length - Number(m.heap !== undefined) > 1 && this.host.world.canJoin(this.level, Boolean(this.host.bring())));
    this.asked = m && { m, can };
    return can;
  }

  /** After each picture: the dot stands at the edge of the chosen one. */
  drawn(): void {
    const { map, hands, stage } = this.host;
    const id = hands.chosen;
    const at = id && !this.from && this.box.hidden && !this.host.plane.moving && !map.inHand && map.on && !map.opened && this.joins(id) && this.can ? map.boxAt(id) : undefined;
    this.dot.hidden = !at;
    if (!at) return;
    const r = stage.getBoundingClientRect();
    const [x, y] = [at.x + at.w / 2 + (at.round ? 5 : 0) + r.left, at.y + r.top];
    if (x > innerWidth - 12 || x < 0 || y < 60) return void (this.dot.hidden = true);
    this.dot.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }
  /** Not the heap, and nothing that is no thing. */
  private joins = (id: string): boolean => { const m = this.host.world.map(this.level); const i = m?.at.get(id); return i !== undefined && i !== m!.heap; };
  private under(x: number, y: number): string | undefined {
    const r = this.host.stage.getBoundingClientRect();
    const id = this.host.map.idAt(x - r.left, y - r.top, OVER);
    return id && id !== this.from?.id && this.joins(id) ? id : undefined;
  }

  // ---- pulling, and pressing two ----

  private pull(e: PointerEvent): void {
    const id = this.host.hands.chosen;
    if (e.button || !id) return;
    e.preventDefault();
    e.stopPropagation();
    this.start(id);
    this.dot.hidden = true;
    const [x, y] = [e.clientX, e.clientY];
    const move = (m: PointerEvent) => this.aim(m.clientX, m.clientY);
    const up = (m: PointerEvent) => {
      for (const n of ['pointermove', 'pointerup', 'pointercancel'] as const) removeEventListener(n, n === 'pointermove' ? move : up);
      // Only pressed: the other one is pressed next.
      if (m.type === 'pointerup' && Math.hypot(m.clientX - x, m.clientY - y) < SLIP) return void this.host.say(`Press what “${clip(this.name(id), 40)}” is to be connected with. Esc leaves it.`);
      const to = m.type === 'pointerup' ? this.under(m.clientX, m.clientY) : undefined;
      this.shut();
      if (to) this.offer(id, to);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }
  /** C, or the button: with one chosen the next press is the other end. */
  begin(id = this.host.hands.chosen): void {
    if (this.from) return this.shut();
    if (!this.can) return;
    this.start(id && this.joins(id) ? id : undefined);
    this.host.say(this.from!.id ? `Press what “${clip(this.name(this.from!.id), 40)}” is to be connected with. Esc leaves it.` : 'Press the one the line begins at, and then the other one. Esc leaves it.');
  }
  get busy(): boolean { return Boolean(this.from); }
  private start(id?: string): void {
    this.shut();
    this.from = { ...(id ? { id } : {}) };
    document.documentElement.toggleAttribute('data-joining', true);
    this.host.map.soon();
  }
  private aim(x: number, y: number): void {
    const { from } = this;
    if (!from) return;
    const { map, stage } = this.host;
    from.onto = this.under(x, y);
    const r = stage.getBoundingClientRect();
    const [a, b] = [from.id ? map.boxAt(from.id) : undefined, from.onto ? map.boxAt(from.onto) : undefined];
    this.lit.hidden = !b;
    if (b) this.lit.style.cssText = `left:${b.x + r.left}px;top:${b.y + r.top}px;width:${b.w + 14}px;height:${b.h + 14}px;border-radius:${b.round ? '50%' : '14px'}`;
    this.line.style.display = a ? '' : 'none';
    if (!a) return;
    const l = this.line.firstElementChild!;
    for (const [n, v] of [['x1', a.x + r.left], ['y1', a.y + r.top], ['x2', b ? b.x + r.left : x], ['y2', b ? b.y + r.top : y]] as const) l.setAttribute(n, v.toFixed(1));
  }
  private take(id: string): void {
    if (!this.from!.id) {
      this.from!.id = id;
      return void this.host.say(`Now what “${clip(this.name(id), 40)}” is to be connected with.`);
    }
    const { id: from } = this.from!;
    this.shut();
    this.host.say('');
    if (from !== id) this.offer(from!, id);
  }
  private press = (e: MouseEvent): void => {
    if (!this.host.map.on || this.host.plane.moving || !(e.target instanceof Element) || e.target.closest('.edit, .map-strip, .map-side, .map-doors, .map-place, .maybes, .call-people, .call-node, .call-pile-list')) return;
    if (this.from) {
      const id = this.under(e.clientX, e.clientY);
      e.preventDefault();
      e.stopPropagation();
      if (id) this.take(id);
      return;
    }
    if (this.host.plane.wasDragged || e.target.closest('.map-near button')) return;
    const r = this.host.stage.getBoundingClientRect();
    const [x, y] = [e.clientX - r.left, e.clientY - r.top];
    const key = this.host.map.idAt(x, y) ? undefined : this.host.map.lineAt(x, y);
    if (key === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    this.show(key, [e.clientX, e.clientY]);
  };
  private key = (e: KeyboardEvent): void => {
    const typing = e.composedPath().some((n) => n instanceof HTMLElement && (/^(input|textarea|select)$/i.test(n.tagName) || n.isContentEditable || n.getAttribute('role') === 'tree'));
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (!e.key || typing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open], :popover-open')) return;
    if (e.key.toLowerCase() === 'c' && (this.from || this.can)) return stop(), this.begin();
    // With the keys alone: the arrows go to the other one, and Enter takes it.
    const on = document.activeElement;
    if (e.key === 'Enter' && this.from && !(on instanceof HTMLButtonElement && !this.host.stage.contains(on))) { const id = this.host.hands.chosen; stop(); if (id && id !== this.from.id && this.joins(id)) this.take(id); }
  };
  /** Esc: true when there was something of this to leave. */
  escape(): boolean {
    if (!this.from && this.box.hidden) return false;
    this.host.say('');
    this.shut();
    return true;
  }
  shut(): void {
    this.from = this.open_ = undefined;
    this.host.map.line = undefined;
    for (const a of ['data-joining', 'data-line']) document.documentElement.removeAttribute(a);
    this.line.style.display = 'none';
    this.lit.hidden = this.box.hidden = true;
    this.box.className = 'line-ask';
    this.box.replaceChildren();
    this.host.map.soon();
  }

  // ---- what connects these two ----

  /** By what the kinds say of the one it was pulled from; else of the other one. */
  private said(from: string, to: string): Way[] {
    const all = this.all.ways(this.level, from, to).filter((w) => !w.free);
    const mine = all.filter((w) => w.of === this.host.world.addressOf(from));
    return mine.length ? mine : all;
  }
  /** Whether the map puts one thing below another by it. */
  private builds = (w: Way): boolean => { const m = this.host.world.map(this.level); const field = w.key.slice(w.key.lastIndexOf('.') + 1); const kind = this.host.world.kindOf(this.host.world.idAt(this.level, w.of!)); return Boolean(m?.rels?.some((r) => r.kind === kind && r.field === field)); };
  private named = (from: string, to: string): string => `${clip(this.name(from), 32)} connected with ${clip(this.name(to), 32)}`;
  private offer(from: string, to: string): void {
    const said = this.said(from, to);
    // One: it is made, and what else it could be is asked beside it.
    if (said.length === 1 && !this.builds(said[0]!)) {
      const [w] = said;
      const no = this.all.as(this.named(from, to), () => w!.go());
      if (no) return this.host.say(no);
      const a = w!.of === this.host.world.addressOf(from) ? from : to;
      const b = a === from ? to : from;
      return this.ask(a, b, w!.words ?? '', this.owns(from, to) ? { hint: 'or in your own words', go: (words) => this.instead(w!, from, to, words) } : undefined);
    }
    const own = this.owns(from, to);
    if (!said.length && !own) return this.host.say(this.all.why(this.level) ?? 'These two can not be connected here.');
    const box = this.fresh();
    box.append(el('span', 'what', 'Connect'), this.sentence(from, '…', to));
    if (said.length) {
      const row = el('div', 'picks');
      for (const w of said) { const b = this.button(this.wordsOf(w), () => this.done(this.all.as(this.named(from, to), () => w.go()))); b.dataset.way = w.key; b.title = w.hint; row.append(b); }
      box.append(row);
    }
    if (own) this.words(box, said.length ? 'or in your own words' : 'what connects them: feeds, waits for …', '', 'Connect', own);
    this.stand(from, to);
  }
  /** What a field is called is said by the kind. Of the other one it says whose it is. */
  private wordsOf = (w: Way): string => { const { world } = this.host; return world.fieldOf(world.sourceOf(this.level), w.of!, w.key.slice(w.key.lastIndexOf('.') + 1)).label; };
  /** A line in one's own words, and before the first one the kind for it. */
  private owns(from: string, to: string): ((words: string) => Promise<string>) | undefined {
    const free = (): Way | undefined => this.all.ways(this.level, from, to).find((w) => w.free);
    const bring = free() ? undefined : this.host.bring();
    if (!free() && !bring) return undefined;
    return async (words) => {
      if (bring) {
        const no = await bring();
        if (no) return no;
        for (const until = Date.now() + 20_000; !free() && Date.now() < until; ) await new Promise((r) => setTimeout(r, 120));
      }
      const w = free();
      return w ? (this.all.as(this.named(from, to), () => w.go(words)) ?? '') : 'It is not ready here yet. Once more in a moment.';
    };
  }
  /** Not that one after all, but in one's own words: one step, with the going of the other. */
  private instead(w: Way, from: string, to: string, words: string): Promise<string> {
    const own = this.owns(from, to)!;
    const { world } = this.host;
    const field = w.key.slice(w.key.lastIndexOf('.') + 1);
    const a = world.idAt(this.level, w.of!);
    const tie: Tie = { key: `${a}.${field}>${a === from ? to : from}`, a, b: a === from ? to : from, words: w.words ?? '', by: 'said', field };
    return world.undo.together(this.named(from, to), world.sourceOf(this.level), async () => (await own(words)) || (this.all.remove(this.level, tie) ?? ''), undefined, true);
  }

  // ---- one that is there ----

  /** `at`: where it was pressed. From the panel it stands at the line itself. */
  show(key: string, at?: [number, number]): void {
    const t = this.all.onMap(this.level).find((x) => x.key === key);
    if (!t) return;
    this.shut();
    const { map } = this.host;
    const may = this.all.may(this.level, t);
    map.line = key;
    map.soon();
    const box = this.fresh();
    const by = t.by === 'drawn' ? `Drawn by ${t.who ? this.host.world.nameFor(this.level, t.who) : 'somebody'}` : 'Said by the thing itself';
    box.append(el('span', 'what', by), this.sentence(t.a, t.words || 'is connected with', t.b));
    if (may.write) this.words(box, 'what connects them', t.words, 'Keep', async (words) => (words === t.words ? '' : (this.all.as(`“${clip(words || t.words, 32)}” between ${clip(this.name(t.a), 24)} and ${clip(this.name(t.b), 24)}`, () => this.all.write(this.level, t, words)) ?? '')), t.words);
    if (may.remove) { const b = this.button(t.by === 'drawn' ? 'Delete' : 'Take away', () => this.done(this.all.as(`the line “${clip(t.words || '…', 40)}” deleted`, () => this.all.remove(this.level, t))), 'danger'); b.dataset.remove = 'yes'; (box.querySelector('.picks.last') ?? box).append(b); }
    if (!may.write && !may.remove) box.append(el('span', 'note', 'You can only read it.'));
    this.open_ = { key, at: at ?? [0, 0] };
    const mid = map.lineMiddle(key);
    const r = this.host.stage.getBoundingClientRect();
    this.put(at ?? (mid ? [mid[0] + r.left, mid[1] + r.top] : [innerWidth / 2, innerHeight / 2]));
    if (!this.host.phone()) box.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
  }
  /** What was made at once, with what else it could be. */
  private ask(a: string, b: string, words: string, other?: { hint: string; go: (words: string) => Promise<string> }): void {
    if (!other) return;
    const box = this.fresh();
    box.append(el('span', 'what', 'Connected'), this.sentence(a, words, b));
    this.words(box, other.hint, '', 'Say it so', other.go);
    this.stand(a, b, true);
  }

  // ---- the box ----

  private button(text: string, run: () => void, cls = ''): HTMLButtonElement { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; }
  private sentence(a: string, words: string, b: string): HTMLElement { const p = el('p', 'sentence'); p.append(el('b', '', this.name(a)), ` ${words} `, el('b', '', this.name(b))); return p; }
  private fresh(): HTMLElement {
    this.box.className = 'line-ask edit';
    this.box.setAttribute('aria-label', 'What connects them');
    this.box.replaceChildren();
    this.host.hands.chrome?.(this.box);
    this.box.hidden = false;
    this.dot.hidden = true;
    document.documentElement.toggleAttribute('data-line', true);
    return this.box;
  }
  private words(box: HTMLElement, hint: string, now: string, go: string, send: (words: string) => Promise<string>, but = ''): void {
    const field = el('input');
    field.name = 'words';
    field.value = now;
    field.placeholder = hint;
    field.autocomplete = 'off';
    field.setAttribute('aria-label', 'What connects them, in your own words');
    const note = el('span', 'note');
    note.setAttribute('role', 'status');
    const keep = (words = field.value.trim()): void => {
      if (!words) return void (note.textContent = 'Some words are needed');
      if (b.disabled) return;
      b.disabled = true;
      note.textContent = '';
      const mine = this.box.firstChild;
      void send(words).then((no) => { b.disabled = false; if (no) note.textContent = no; else if (this.box.firstChild === mine) this.shut(); });
    };
    field.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) e.preventDefault(), e.stopPropagation(), keep(); };
    const b = this.button(go, () => keep(), 'go');
    const usual = this.all.usual(this.level).filter((w) => w !== but);
    const row = el('div', 'picks usual');
    for (const w of usual) row.append(this.button(w, () => { field.value = w; keep(w); }));
    const last = el('div', 'picks last');
    last.append(b);
    box.append(field, ...(usual.length ? [row] : []), last, note);
  }
  private done(no: string | undefined): void { if (no) this.host.say(no); else this.shut(); }
  /** Between the two, and over neither, as far as there is room. */
  private stand(a: string, b: string, quiet = false): void {
    const { map, stage } = this.host;
    const r = stage.getBoundingClientRect();
    const [p, q] = [map.boxAt(a), map.boxAt(b)];
    const [w, h] = [this.box.offsetWidth, this.box.offsetHeight];
    const mid: [number, number] = p && q ? [(p.x + q.x) / 2 + r.left, (p.y + q.y) / 2 + r.top] : [innerWidth / 2, innerHeight / 2];
    const both = [p, q].filter((x) => x !== undefined).map((x) => ({ x: x.x + r.left, y: x.y + r.top, w: x.w, h: x.h }));
    const hits = ([x, y]: [number, number]): number => both.reduce((n, o) => n + Math.max(0, (o.w + w) / 2 + 8 - Math.abs(o.x - x)) * Math.max(0, (o.h + h) / 2 + 8 - Math.abs(o.y - y)), 0);
    const low = Math.max(...both.map((o) => o.y + o.h / 2), mid[1]);
    const high = Math.min(...both.map((o) => o.y - o.h / 2), mid[1]);
    const spots: [number, number][] = [mid, [mid[0], low + h / 2 + 16], [mid[0], high - h / 2 - 16], [mid[0] + w, mid[1]], [mid[0] - w, mid[1]]];
    const best = spots.map((s) => this.held(s)).map((s, k) => ({ s, cost: hits(s) + k })).sort((x, y) => x.cost - y.cost)[0]!.s;
    this.put(best);
    // What is made already asks for nothing: the keys stay with the map.
    if (!quiet && !this.host.phone()) this.box.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
  }
  private held([x, y]: [number, number]): [number, number] {
    const [w, h] = [this.box.offsetWidth, this.box.offsetHeight];
    const css = getComputedStyle(document.documentElement);
    const px = (n: string) => parseFloat(css.getPropertyValue(n)) || 0;
    const [left, right, low] = [px('--west') + (this.host.phone() ? 8 : 96), innerWidth - px('--east') - 8, innerHeight - (this.host.phone() ? 90 : 12)];
    return [Math.max(left + w / 2, Math.min(right - w / 2, x)), Math.max(70 + h / 2, Math.min(low - h / 2, y))];
  }
  private put(at: [number, number]): void {
    const [x, y] = this.held(at);
    this.box.style.cssText = `left:${Math.round(x - this.box.offsetWidth / 2)}px;top:${Math.round(y - this.box.offsetHeight / 2)}px`;
  }
}
export type { Tie };
