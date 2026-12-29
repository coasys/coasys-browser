/**
 * What a model suggests from what is said in a call, on the map: dashed and see-through at the place where it would stand, with a card
 * beside it that says the sentence, who probably said it, and has Keep, Change and Skip. The tree does not move for it. In the list and on
 * a phone the same stands in a group at the top. And the round: one after the other, each at its place.
 *
 * Nothing here makes a thing true, and nothing of it interrupts: no sound, no jump. What there is, and in which order, is in `suggest.ts`.
 */
import './maybes.css';
import type { Calls } from './call';
import { type Ghost, ghosts } from './ghosts';
import { icon } from './icon';
import type { Shown } from './world';
import { split } from './levels';
import { clip } from './names';
import type { MapView } from './mapview';
import { el } from './panel';
import type { Plane } from './plane';
import { type Box, boxAt, clearAt, freeAt, type Seat, seatFor, type Solid, standAt } from './seats';
import { asked, MOST, type Suggest, type Suggestion } from './suggest';

export interface Host {
  world: Shown; plane: Plane; map: MapView; calls: Calls; suggest: Suggest; stage: HTMLElement;
  phone(): boolean;
  say(text: string): void;
  /** To the whole of a place, as a map. */
  to(source: string): Promise<void>;
  /** The sheet of the talk gives way on a phone. */
  clear(): void;
  /** The cards on the map stand elsewhere than before: what stands around them may move out of their way. */
  stood(): void;
}
interface Round { source: string; call: string; total: number; kept: number; skipped: number; later: Set<string>; now?: string }
interface Piece { key: string; ghost: HTMLButtonElement; card: HTMLElement; line: HTMLElement; tie: HTMLElement; seat?: Seat; far?: [number, number] }
/** So long a thing is lit that was spoken of once more, or was kept just now. */
const LIT = 4500;
/** So long after the map came to rest a card may look for another spot. */
const QUIET = 140;
/** So far from its thing a card stands at most to lie on no words. */
const FAR = 420;
const meet = (a: Box, b: Box): boolean => Math.min(a[2], b[2]) > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) > Math.max(a[1], b[1]);
/** What was decided here is out of sight at once; so long the node may take to say so too. */
const LATE = 12_000;

const button = (cls: string, text: string, run: () => void): HTMLButtonElement => { const b = el('button', cls, text) as HTMLButtonElement; b.type = 'button'; b.onclick = run; return b; };

export class Maybes {
  private box = el('div', 'maybes');
  private more = button('maybe-more', '', () => this.begin());
  readonly group = el('section', 'maybe-group');
  readonly over = el('section', 'maybe-round');
  private pieces = new Map<string, Piece>();
  private list: Suggestion[] = [];
  private gone = new Map<string, number>();
  private busy = new Set<string>();
  private wrong = new Map<string, string>();
  private round?: Round;
  /** The one whose words or place somebody is changing here. */
  private edit?: { id: string; text: string; up?: string; pick?: boolean };
  private open = false;
  private rest?: ReturnType<typeof setTimeout>;
  private lights = new Map<string, { e: HTMLElement; until: number }>();
  private again?: { call: string; at: Map<string, string> };
  private spots?: { map: object; key: string; at: Ghost[] };

  constructor(private host: Host) {
    this.box.append(this.more);
    host.stage.append(this.box);
    document.body.append(this.group, this.over);
    this.more.hidden = this.group.hidden = this.over.hidden = true;
    this.group.setAttribute('aria-label', 'Suggested in this call');
    this.over.setAttribute('role', 'dialog');
    this.over.tabIndex = -1;
    this.over.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented) e.preventDefault(), e.stopPropagation(), this.edit ? this.change() : this.end(); });
    for (const e of ['pointerdown', 'click', 'dblclick', 'wheel', 'keydown'] as const) this.box.addEventListener(e, (x) => { if (x.target !== this.box) x.stopPropagation(); }, { passive: true });
    new ResizeObserver(() => document.documentElement.style.setProperty('--maybe', this.group.hidden ? '0px' : `${this.group.offsetHeight + 10}px`)).observe(this.group);
    document.fonts?.ready.then(() => this.look());
  }

  /** The call these belong to: the one whose round it is, or the one I am in. */
  private get scope(): { source: string; call: string } | undefined {
    if (this.round) return this.round;
    const at = this.host.calls.where;
    return at && { source: at.source, call: at.id };
  }
  /** What waits in a call, as it is known now. */
  waiting = (source: string, call: string): Suggestion[] => this.host.suggest.list(source, call).filter((s) => !this.gone.has(s.id));
  private me = (source: string): string | undefined => this.host.world.me(source);
  /** What stands on the map now, for who looks from elsewhere. */
  get shown(): Suggestion[] {
    if (this.round) return this.list.filter((s) => s.id === this.round!.now);
    const first = this.list.slice(0, MOST);
    const held = this.edit && !first.some((s) => s.id === this.edit!.id) && this.list.find((s) => s.id === this.edit!.id);
    return held ? [...first.slice(0, MOST - 1), held] : first;
  }

  /** Something is another now. */
  look(): void {
    const { scope } = this;
    for (const [id, until] of this.gone) if (until < Date.now() && !this.busy.has(id)) this.gone.delete(id);
    this.list = scope ? this.waiting(scope.source, scope.call) : [];
    if (this.edit && !this.list.some((s) => s.id === this.edit!.id)) this.edit = undefined;
    if (scope) this.spoken(scope); else this.again = undefined;
    // The place itself is gone, as when somebody logs out: there is nobody to ask.
    if (this.round && !this.host.world.has(`${this.round.source}|`)) (this.round = undefined), (this.over.hidden = true);
    if (this.round) this.next();
    this.draw();
  }

  // ---- on the map ----

  private here(): boolean {
    const { plane, map, world } = this.host;
    return Boolean(this.scope && map.on && !map.opened && split(plane.current).source === this.scope.source && world.modeOf(plane.current) === 'data');
  }
  private draw(): void {
    const on = this.here();
    // On a phone there is no room for a card on the map: there it is in the group, and here its place.
    const phone = this.host.phone();
    const shown = on ? this.shown : [];
    for (const [id, p] of this.pieces) if (!shown.some((s) => s.id === id)) p.ghost.remove(), p.card.remove(), p.line.remove(), p.tie.remove(), this.pieces.delete(id);
    for (const s of shown) {
      let p = this.pieces.get(s.id);
      if (!p) {
        p = { key: '', ghost: button('maybe-ghost', '', () => this.front(s.id)), card: el('article', 'maybe-card'), line: el('i', 'maybe-line'), tie: el('i', 'maybe-line') };
        p.card.dataset.maybe = p.ghost.dataset.ghost = s.id;
        this.pieces.set(s.id, p);
        this.box.append(p.line, p.tie, p.ghost, p.card);
      }
      p.ghost.setAttribute('aria-label', `Suggested${s.up ? ` under ${s.up.name}` : ''}: ${s.name}`);
      p.card.hidden = Boolean(this.round) || phone;
      if (!p.card.hidden) p.key = this.fill(p.card, s, p.key);
    }
    const wait = this.round || !on || phone ? 0 : this.list.length - shown.length;
    this.more.hidden = !wait;
    this.more.textContent = `${wait} more wait${wait === 1 ? 's' : ''}`;
    this.grouped();
    this.place(true);
  }
  private front(id: string): void {
    if (this.host.phone()) return void ((this.open = true), this.look());
    for (const [k, p] of this.pieces) p.card.toggleAttribute('data-front', k === id);
    this.pieces.get(id)?.card.querySelector('button')?.focus({ preventScroll: true });
  }
  /** The map was drawn: these go along with it. */
  drawn(): void {
    if (!this.pieces.size && !this.lights.size) return;
    this.place(false);
    clearTimeout(this.rest);
    this.rest = setTimeout(() => this.place(true), QUIET);
  }
  private stands = '';
  private place(settled: boolean): void {
    this.glow();
    if (!this.pieces.size) return;
    const { map, plane, world } = this.host;
    const at = map.spots();
    const all = this.shown;
    if (!at || !this.here()) { for (const p of this.pieces.values()) for (const e of [p.ghost, p.card, p.line, p.tie]) e.style.visibility = 'hidden'; this.more.style.visibility = 'hidden'; return; }
    const { m } = at;
    // Those that hang on something of this map, each with its spot there.
    const there = all.flatMap((s) => { const up = s.up && m.at.get(s.up.id); return up === undefined ? [] : [{ s, up }]; });
    const key = there.map(({ s, up }) => `${s.change ? '=' : ''}${up}`).join();
    if (this.spots?.map !== m || this.spots.key !== key) {
      const o = there[0]?.up;
      const k = o === undefined ? 1 : at.r[o]! / m.r[o]!;
      const words = o === undefined ? [] : [...map.said.values()].map((q) => [(q[0] - at.x[o]!) / k + m.x[o]!, (q[1] - at.y[o]!) / k + m.y[o]!, (q[2] - at.x[o]!) / k + m.x[o]!, (q[3] - at.y[o]!) / k + m.y[o]!] as const);
      this.spots = { map: m, key, at: ghosts(m, there.filter(({ s }) => !s.change).map((t) => t.up), world.field, words) };
    }
    const rest = settled && !plane.moving;
    const [fl, ft, fr, fb] = map.ground().free();
    // Over them is room for the one line under the row of the call.
    const free: Box = [fl, ft + 26, fr, fb];
    // What one of these lies on can not be read: rather it stands further off.
    const solids: Solid[] = rest ? map.ground().solids('.maybe-card').map((s) => ({ ...s, heavy: s.heavy * 3 })) : [];
    for (const s of rest ? all : []) { const up = s.up && m.at.get(s.up.id); if (up !== undefined) solids.push({ box: boxAt(at.x[up]!, at.y[up]!, [at.r[up]! * 2, at.r[up]! * 2]), heavy: 30 }); }
    const taken: Solid[] = [];
    const show = (e: HTMLElement, on: boolean): void => { e.style.visibility = on ? '' : 'hidden'; };
    let no = 0;
    for (const s of all) {
      const p = this.pieces.get(s.id);
      if (!p) continue;
      const it = there.find((t) => t.s === s);
      const size = [p.card.offsetWidth, p.card.offsetHeight] as const;
      if (!it) {
        // With a place that is not on this map it waits in the row of the call. Without one it stands at the edge.
        show(p.ghost, false); show(p.line, false); show(p.tie, false);
        show(p.card, !s.up);
        if (!s.up && !p.card.hidden && (rest || !p.seat)) {
          const [x, y] = [free[2] - size[0] / 2 - 4, free[3] - size[1] / 2 - 4];
          const to = freeAt(free, { x, y }, size, [...solids.filter((q) => q.heavy >= 18), ...taken].map((q) => q.box), solids.filter((q) => q.heavy >= 9 && q.heavy < 18).map((q) => q.box));
          p.seat = { side: 0, ring: 0 };
          p.card.style.transform = `translate(${Math.round(to.x - size[0] / 2)}px, ${Math.round(to.y - size[1] / 2)}px)`;
          taken.push({ box: boxAt(to.x, to.y, size), heavy: 9 });
        }
        continue;
      }
      const g = s.change ? { dx: 0, dy: 0, r: m.r[it.up]! } : this.spots.at[no++]!;
      const k = at.r[it.up]! / m.r[it.up]!;
      const [ux, uy] = [at.x[it.up]!, at.y[it.up]!];
      const [x, y] = [ux + g.dx * k, uy + g.dy * k];
      const [w, h] = [Math.max(14, (g.w ?? g.r * 2) * k), Math.max(14, (g.h ?? g.r * 2) * k)];
      const seen = at.a[it.up]! > 0.3 && x > free[0] - 20 && x < free[2] + 20 && y > free[1] - 40 && y < free[3] + 30;
      show(p.ghost, seen && !s.change); show(p.card, seen); show(p.line, seen); show(p.tie, seen && !s.change);
      if (!seen) continue;
      p.ghost.toggleAttribute('data-box', g.w !== undefined);
      Object.assign(p.ghost.style, { width: `${w}px`, height: `${h}px`, transform: `translate(${(x - w / 2).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px)` });
      p.tie.toggleAttribute('data-elbow', Boolean(g.from));
      if (g.from) {
        const [fx, fy] = [ux + g.from.dx * k, uy + g.from.dy * k];
        Object.assign(p.tie.style, { width: `${Math.max(0, x - w / 2 - fx)}px`, height: `${Math.max(0, y - fy)}px`, transform: `translate(${fx.toFixed(1)}px, ${fy.toFixed(1)}px)` });
      } else {
        p.tie.style.height = '';
        this.stretch(p.tie, ux, uy, x, y, g.w === undefined ? at.r[it.up]! : (m.box!.w[it.up]! * k) / 2, (g.w === undefined ? Math.min(w, h) : w) / 2);
      }
      if (p.card.hidden) { show(p.line, false); continue; }
      const body: Box = boxAt(x, y, [w, h]);
      if (rest || !p.seat) {
        const all_ = [...solids, ...taken];
        p.seat = seatFor(body, size, all_, free, p.seat);
        // Beside it every seat lies on words: a little further off one may be free.
        const words = all_.filter((q) => q.heavy >= 9).map((q) => q.box);
        p.far = words.some((q) => meet(boxAt(...standAt(body, p!.seat!, size, free), size), q)) ? clearAt(free, body, size, [...words, body], FAR) : undefined;
      }
      const [cx, cy] = p.far ?? standAt(body, p.seat, size, free);
      p.card.style.transform = `translate(${Math.round(cx - size[0] / 2)}px, ${Math.round(cy - size[1] / 2)}px)`;
      taken.push({ box: boxAt(cx, cy, [size[0] + 10, size[1] + 10]), heavy: 9 });
      const [tx, ty] = [Math.max(cx - size[0] / 2, Math.min(cx + size[0] / 2, x)), Math.max(cy - size[1] / 2, Math.min(cy + size[1] / 2, y))];
      // To the edge of it: a box is wider than high.
      const [ex, ey] = g.w === undefined ? [x, y] : [Math.max(x - w / 2, Math.min(x + w / 2, tx)), Math.max(y - h / 2, Math.min(y + h / 2, ty))];
      this.stretch(p.line, tx, ty, ex, ey, 0, g.w === undefined ? Math.min(w, h) / 2 : 0);
      p.line.toggleAttribute('data-long', Math.hypot(ex - tx, ey - ty) > 180);
    }
    show(this.more, true);
    this.more.style.left = `${(free[0] + free[2]) / 2}px`;
    if (!rest) return;
    const now = [...this.pieces.values()].map((p) => (p.card.hidden || p.card.style.visibility ? '' : p.card.style.transform)).join();
    if (now !== this.stands) (this.stands = now), this.host.stood();
  }
  /** A dashed line from one to the other, without what is in them. */
  private stretch(e: HTMLElement, x: number, y: number, tx: number, ty: number, a: number, b: number): void {
    const [dx, dy] = [tx - x, ty - y];
    const long = Math.max(0, Math.hypot(dx, dy) - a - b);
    const turn = Math.atan2(dy, dx);
    e.style.width = `${long.toFixed(1)}px`;
    e.style.transform = `translate(${(x + Math.cos(turn) * a).toFixed(1)}px, ${(y + Math.sin(turn) * a).toFixed(1)}px) rotate(${turn.toFixed(4)}rad)`;
  }

  // ---- a thing that is there lights up for a moment ----

  light(id: string): void {
    const had = this.lights.get(id);
    const e = had?.e ?? el('i', 'maybe-lit');
    if (!had) this.box.prepend(e);
    e.dataset.lit = id;
    this.lights.set(id, { e, until: Date.now() + LIT });
    setTimeout(() => this.glow(), LIT + 60);
    this.glow();
  }
  private glow(): void {
    const at = this.lights.size ? this.host.map.spots() : undefined;
    for (const [id, l] of this.lights) {
      if (l.until < Date.now()) { l.e.remove(); this.lights.delete(id); continue; }
      const i = this.host.map.on ? at?.m.at.get(id) : undefined;
      l.e.style.visibility = i === undefined || at!.a[i]! < 0.3 ? 'hidden' : '';
      if (i === undefined) continue;
      const box = at!.m.box?.w[i] ? at!.m.box : undefined;
      const k = at!.r[i]! / at!.m.r[i]!;
      const [w, h] = box ? [box.w[i]! * k + 14, box.h[i]! * k + 14] : [Math.max(34, at!.r[i]! * 2 + 18), Math.max(34, at!.r[i]! * 2 + 18)];
      l.e.toggleAttribute('data-box', Boolean(box));
      Object.assign(l.e.style, { width: `${w}px`, height: `${h}px`, left: `${at!.x[i]! - w / 2}px`, top: `${at!.y[i]! - h / 2}px` });
    }
  }
  /** What was only said again: the thing is there already, and nobody is asked. */
  private spoken({ source, call }: { source: string; call: string }): void {
    const { world, suggest } = this.host;
    const at = suggest.again(source, call);
    if (!at) return;
    const had = this.again?.call === call ? this.again.at : undefined;
    this.again = { call, at };
    if (had && !this.round) for (const [id, when] of at) if ((had.get(id) ?? '') < when && world.has(id)) this.light(id);
  }

  // ---- one of them, in words ----

  private who(s: Suggestion): string {
    if (!s.by) return 'from this call';
    const d = new Date(s.said);
    const when = Number.isNaN(d.getTime()) ? '' : `, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    return `probably ${s.by === this.me(s.source) ? 'you' : this.host.world.nameFor(`${s.source}|`, s.by)}${when}`;
  }
  /** Drawn anew only when it says something else: whoever is about to press or writes in it is not disturbed. */
  private fill(e: HTMLElement, s: Suggestion, had: string, more: { head?: string; later?: boolean; under?: boolean } = {}): string {
    const mine = !s.by || s.by === this.me(s.source);
    const edit = this.edit?.id === s.id ? this.edit : undefined;
    const no = this.wrong.get(s.id) ?? '';
    const places = s.up || !s.hangs || edit ? [] : this.host.suggest.places(s);
    const key = JSON.stringify([s.name, s.change, this.who(s), s.up?.name, places, mine, edit && [edit.up, edit.pick], this.busy.has(s.id), no, more]);
    if (key === had) return had;
    e.toggleAttribute('data-pale', !mine);
    e.setAttribute('aria-busy', String(this.busy.has(s.id)));
    const head = el('p', 'maybe-head');
    head.append(el('b', '', more.head ?? (s.change ? 'Suggested change' : s.up || !s.hangs ? 'Suggested' : 'No place yet')), el('span', '', this.who(s)));
    if (s.line) head.title = `“${s.line}”`;
    const acts = el('div', 'maybe-acts');
    const act = (cls: string, text: string, what: string, run: () => void) => { const b = button(cls, text, run); b.dataset.judge = what; b.disabled = this.busy.has(s.id); acts.append(b); return b; };
    const note = no ? [((p) => (p.setAttribute('role', 'alert'), p))(el('p', 'maybe-no', no))] : [];
    if (edit) {
      const text = el('textarea') as HTMLTextAreaElement;
      text.value = edit.text;
      text.rows = 3;
      text.setAttribute('aria-label', 'The words');
      text.oninput = () => (edit.text = text.value);
      text.onkeydown = (x) => { if (x.key === 'Enter' && !x.shiftKey && !x.isComposing) x.preventDefault(), this.save(s); if (x.key === 'Escape') x.preventDefault(), x.stopPropagation(), this.change(); };
      act('yes', 'Keep', 'keep', () => this.save(s));
      act('', 'Back', 'back', () => this.change());
      e.replaceChildren(head, text, ...(s.hangs ? [this.choose(s, edit)] : []), ...note, acts);
      requestAnimationFrame(() => { if (!e.contains(document.activeElement)) text.focus({ preventScroll: true }); });
      return key;
    }
    act('yes', 'Keep', 'keep', () => void this.keep(s));
    if (!s.change) act('', 'Change', 'change', () => this.change(s));
    act('', 'Skip', 'skip', () => void this.skip(s));
    if (more.later) act('later', 'Later', 'later', () => this.later(s));
    const under = more.under && (s.up || s.hangs) ? [el('p', 'maybe-under', s.up ? `${s.change ? 'At' : 'Under'} “${s.up.name}”` : 'No place yet')] : [];
    const press = places.map((p) => { const b = button('maybe-place', `Under “${clip(p.name, 46)}”`, () => void this.does(s, () => this.host.suggest.place(s, p.id))); b.title = p.name; b.disabled = this.busy.has(s.id); return b; });
    e.replaceChildren(head, el('p', 'maybe-say', s.change ? `“${s.name}” becomes “${s.change}”` : s.name), ...under, ...press, ...note, acts);
    return key;
  }
  /** Another place: by its name, or by a press on it. */
  private choose(s: Suggestion, edit: NonNullable<Maybes['edit']>): HTMLElement {
    const row = el('label', 'maybe-where');
    const list = el('select') as HTMLSelectElement;
    const all = this.host.suggest.places(s, 300);
    const now = edit.up ?? s.up?.id ?? '';
    if (!now) list.append(new Option('No place yet', ''));
    for (const p of now && !all.some((x) => x.id === now) ? [{ id: now, name: this.host.world.label(now).name }, ...all] : all) list.append(new Option(clip(p.name, 70), p.id, false, p.id === now));
    list.value = now;
    list.onchange = () => (edit.up = list.value || undefined);
    row.append(el('span', '', 'Under'), list);
    if (!this.here()) return row;
    const pick = button('maybe-pick', edit.pick ? 'Now press it on the map' : 'Press it on the map', () => { edit.pick = !edit.pick; this.look(); });
    pick.setAttribute('aria-pressed', String(Boolean(edit.pick)));
    const both = el('div', 'maybe-wheres');
    both.append(row, pick);
    return both;
  }
  /** A thing of the map was pressed while a place is chosen: it is that, and nothing else happens. */
  pressed(id: string): boolean {
    const s = this.edit?.pick && this.list.find((x) => x.id === this.edit!.id);
    if (!s) return false;
    if (this.host.suggest.places(s, 100_000).some((p) => p.id === id)) (this.edit!.up = id), (this.edit!.pick = false), this.wrong.delete(s.id);
    else this.wrong.set(s.id, `It can not stand under “${this.host.world.label(id).name}”`);
    this.look();
    return true;
  }

  // ---- what one does with it ----

  private change(s?: Suggestion): void {
    this.edit = s && { id: s.id, text: s.name };
    this.wrong.clear();
    this.look();
  }
  /** Whether it was done. What was not is said at the thing itself. */
  private async does(s: Suggestion, run: () => Promise<string>): Promise<boolean> {
    if (this.busy.has(s.id)) return false;
    this.busy.add(s.id);
    this.wrong.delete(s.id);
    this.look();
    const no = await run().catch((e: unknown) => String((e as Error)?.message ?? e));
    this.busy.delete(s.id);
    if (no) this.wrong.set(s.id, no);
    this.look();
    return !no;
  }
  private over_(s: Suggestion): void {
    this.gone.set(s.id, Date.now() + LATE);
    if (this.edit?.id === s.id) this.edit = undefined;
  }
  /** Decided: it is out of sight at once, and counted. When it could not be done it is back, with the reason and with what was typed. */
  private async decide(s: Suggestion, as: 'kept' | 'skipped', run: () => Promise<string>): Promise<void> {
    if (this.busy.has(s.id)) return;
    const { round } = this;
    const edit = this.edit?.id === s.id ? this.edit : undefined;
    if (round) round[as]++;
    this.over_(s);
    this.look();
    if (as === 'kept' && !s.change) this.light(s.id);
    if (await this.does(s, run)) {
      this.gone.set(s.id, Date.now() + LATE);
      if (as === 'kept' && !round && !s.change) this.host.world.onKept?.(s.id);
      return this.look();
    }
    if (round) round[as]--;
    this.gone.delete(s.id);
    if (edit && !this.edit) this.edit = edit;
    this.look();
    // Where its card is not to be seen now, as when one has left the call, it is said all the same.
    if (!this.shown.some((x) => x.id === s.id)) this.host.say(`“${clip(s.name, 60)}” is not ${as}: ${this.wrong.get(s.id) ?? 'no answer'}`);
  }
  keep(s: Suggestion, first: () => Promise<string> = () => Promise.resolve('')): Promise<void> {
    return this.decide(s, 'kept', () => this.host.world.undo.together(`${clip(s.name, 48)} kept`, s.source, async () => (await first()) || this.host.suggest.keep(s), (way) => { if (way === 'undo') this.gone.delete(s.id); this.look(); }));
  }
  skip = (s: Suggestion): Promise<void> => this.decide(s, 'skipped', () => this.host.suggest.skip(s));
  private save(s: Suggestion): void {
    const { text, up } = this.edit!;
    const words = text.trim();
    if (!words) return void (this.wrong.set(s.id, 'It needs some words'), this.look());
    void this.keep(s, async () => {
      if (up && up !== s.up?.id) { const no = await this.host.suggest.place(s, up); if (no) return no; }
      return words === s.name ? '' : this.host.suggest.word(s, words);
    });
  }

  // ---- in the list, and on a phone ----

  private grouped(): void {
    const { world, plane } = this.host;
    const at = plane.current;
    const phone = this.host.phone();
    const on = Boolean(this.list.length && !this.round && this.scope && split(at).source === this.scope.source && (world.modeOf(at) === 'list' || (phone && this.here())));
    const was = this.group.hidden;
    this.group.hidden = !on;
    this.group.toggleAttribute('data-list', world.modeOf(at) === 'list');
    if (!on) { if (!was) document.documentElement.style.setProperty('--maybe', '0px'); this.group.replaceChildren(); return; }
    const open = phone ? this.open : true;
    const n = this.list.length;
    let head = this.group.querySelector<HTMLButtonElement>(':scope > .maybe-title');
    if (!head) this.group.prepend((head = button('maybe-title', '', () => { this.open = !this.open; this.look(); })));
    head.replaceChildren(icon('sparkle'), el('b', '', 'Suggested'), el('span', '', String(n)));
    head.setAttribute('aria-expanded', String(open));
    head.disabled = !phone;
    const shown = open ? this.shown : [];
    const had = new Map([...this.group.querySelectorAll<HTMLElement>('.maybe-card')].map((e) => [e.dataset.maybe!, e]));
    for (const [id, e] of had) if (!shown.some((s) => s.id === id)) e.remove();
    let before: HTMLElement = head;
    for (const s of shown) {
      const e = had.get(s.id) ?? el('article', 'maybe-card');
      e.dataset.maybe = s.id;
      e.dataset.key = this.fill(e, s, e.dataset.key ?? '', { under: true });
      if (before.nextElementSibling !== e) before.after(e);
      before = e;
    }
    this.group.querySelector('.maybe-rest')?.remove();
    if (open && n > shown.length) this.group.append(button('maybe-rest', `${n - shown.length} more wait${n - shown.length === 1 ? 's' : ''}`, () => this.begin()));
  }

  // ---- the round: one after the other, each at its place ----

  /** Through what is left of a call: of the one I am in, or of one that is over. */
  begin(source = this.scope?.source, call = this.scope?.call): void {
    if (!source || !call) return;
    const all = this.waiting(source, call);
    if (!all.length) return this.host.say('No suggestion waits any more.');
    this.edit = undefined;
    this.host.clear();
    this.round = { source, call, total: all.length, kept: 0, skipped: 0, later: new Set() };
    this.look();
    this.over.focus({ preventScroll: true });
  }
  get going(): boolean {
    return Boolean(this.round);
  }
  /** What there is to decide next. What others decided meanwhile is not asked any more. */
  private next(): void {
    const r = this.round!;
    if (!this.list.some((s) => s.id === r.now) || r.later.has(r.now!)) {
      const to = asked(this.list, this.me(r.source)).find((s) => !r.later.has(s.id));
      if (!to) return this.end();
      r.now = to.id;
      this.over.dataset.key = '';
      void this.fly(to);
    }
    const s = this.list.find((x) => x.id === r.now)!;
    r.total = Math.max(r.total, r.kept + r.skipped + r.later.size + 1);
    this.over.hidden = false;
    this.over.setAttribute('aria-label', 'What was suggested in the call');
    this.over.dataset.maybe = s.id;
    this.over.dataset.key = this.fill(this.over, s, this.over.dataset.key ?? '', { head: `The round · ${Math.min(r.total, r.kept + r.skipped + r.later.size + 1)} of ${r.total}`, later: true, under: true });
    if (!this.over.querySelector('.x')) {
      const x = button('x', '×', () => this.end());
      x.setAttribute('aria-label', 'Leave the rest for later');
      this.over.append(x);
    }
  }
  private async fly(s: Suggestion): Promise<void> {
    const { map, plane, world } = this.host;
    const at = plane.current;
    if (split(at).source !== s.source || !map.on || map.opened || (s.up && !world.map(at)?.at.has(s.up.id))) await this.host.to(s.source);
    while (plane.moving) await new Promise((r) => requestAnimationFrame(r));
    if (this.round?.now !== s.id || !map.on) return;
    if (s.up) map.show(s.up.id);
    else await plane.look(undefined);
    this.look();
  }
  private later(s: Suggestion): void {
    this.round!.later.add(s.id);
    this.edit = undefined;
    this.look();
  }
  end(): void {
    const r = this.round;
    if (!r) return;
    const left = this.waiting(r.source, r.call).length;
    this.round = this.edit = undefined;
    this.over.hidden = true;
    this.over.replaceChildren();
    const done = [r.kept ? `${r.kept} kept` : '', r.skipped ? `${r.skipped} skipped` : ''].filter(Boolean).join(', ');
    this.host.say(left ? `${done ? `${done}. ` : ''}${left} ${left === 1 ? 'suggestion waits' : 'suggestions wait'} at the call in the chat.` : `${done || 'All decided'}. Nothing is left.`);
    this.look();
  }
}
