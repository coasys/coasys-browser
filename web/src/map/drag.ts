/**
 * Taking a thing on the map with the hand. Let go, it stays where it is, with all that hangs on it. Held over another one that can take it,
 * that one lights up, and it is asked whether it goes below: moving alone never changes what a thing belongs to. With a mouse one takes it
 * and goes; with a finger one presses for a moment first, for a finger that goes at once moves the map.
 */
import type { Ask, Hands } from '../workspace/hands';
import { icon } from '../appearance/icon';
import { type Held, type MapView } from './mapview';
import { el } from '../panels/panel';
import { split } from '../workspace/levels';
import type { Plane } from '../workspace/plane';
import type { Shown } from '../workspace/world';

/** So far a press may go and still be one, and so long a finger rests before it takes something. */
const [SLIP, REST] = [5, 380];
/** So near to a thing is over it. */
const OVER = 8;
export interface DragHost {
  world: Shown; plane: Plane; map: MapView; hands: Hands; stage: HTMLElement;
  say(text: string): void;
  /** The others see where it is in the hand: parts of the free window. Nothing: it is let go. */
  tell(id: string, at?: { x: number; y: number }): void;
}

/** The same without a hand: what a thing hangs on is chosen by its name, among all that can take it. For who uses only keys, and for what is far away. */
export function askBelow(world: Shown, id: string, say: (text: string) => void): Ask | undefined {
  const m = world.allOf(split(id).source);
  const i = m?.at.get(id);
  if (!m || i === undefined || i === m.heap) return undefined;
  const can = (words: string, most: number): { value: string; label: string }[] => {
    const out: { value: string; label: string }[] = [];
    for (const t of m.things) { if (out.length >= most) break; if (t.name.toLowerCase().includes(words) && world.goesBelow(id, t.id)) out.push({ value: t.id, label: t.name }); }
    return out;
  };
  // Off the one it hangs on, it stands by itself in the place.
  const alone = world.goesBelow(id) ? { value: `${split(id).source}|`, label: `${world.label(`${split(id).source}|`).name} (below nothing)` } : undefined;
  if (!alone && !can('', 1).length) return undefined;
  return {
    id: `${id}/!below`, title: 'Put it below', params: [{ name: 'up', label: 'Below what?', type: 'ref', required: true, many: false, secret: false, hint: '', of: 'thing', anchor: '', options: [] }], now: {},
    picks: (_, words) => { const list = [...(alone && alone.label.toLowerCase().includes(words) ? [alone] : []), ...can(words, 40)]; return { list, total: list.length }; },
    send: (values) => void world.putBelow(id, values.up === alone?.value ? undefined : String(values.up)).then((no) => { if (no) say(no); }),
  };
}

/** Beside a chosen thing that somebody put where it is: a pin, and one press lets it go back to where the map has it. */
export function pinPart(world: Shown, plane: Plane, say: (text: string) => void): { key: string; make(id: string): HTMLElement | undefined } {
  return {
    key: 'pin',
    make(id) {
      if (!world.byHand(plane.current, id)) return undefined;
      const can = world.places(plane.current);
      const b = el('button', 'pin');
      b.type = 'button';
      b.disabled = !can;
      b.append(icon('push-pin'), el('span', '', can ? 'Tidy up' : 'Put here'));
      b.title = can ? 'Somebody put it here by hand. Press to let it go back to where the map has it' : 'Somebody put it here by hand';
      b.onclick = () => { const no = world.letBack(plane.current, id); if (no) say(no); };
      const box = el('div', 'pinned');
      box.append(b);
      box.dataset.now = String(can);
      return box;
    },
  };
}

export class Drag {
  /** What one asks when a thing was let go over another, and the ring round that one. */
  readonly ask = el('div', 'below-ask');
  readonly lit = el('div', 'below-lit');
  /** In the tree: here it would stand. */
  private slot = el('div', 'below-slot');
  private tag = el('div', 'below-tag');
  private on?: { id: string; held: Held; own: Set<string>; onto?: string; /** What it is over now, and why it can not go below that. */ near?: string; no?: string; from: [number, number]; at: [number, number]; went: boolean; stop(): void };
  private waits?: { id: string; onto: string; held: Held };

  constructor(private host: DragHost) {
    this.ask.hidden = this.lit.hidden = this.tag.hidden = this.slot.hidden = true;
    this.ask.setAttribute('role', 'dialog');
    host.plane.grab = this.down;
    host.plane.listeners.camera.add(() => this.beside());
    host.plane.listeners.path.add(() => this.no());
    addEventListener('pointerdown', (e) => { if (this.waits && e.target instanceof Node && !this.ask.contains(e.target)) this.no(); }, true);
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && (this.on?.went || this.waits)) { e.preventDefault(); e.stopImmediatePropagation(); this.cancel(); this.no(); } }, true);
  }
  mount(into: HTMLElement): void { into.append(this.lit, this.slot, this.tag, this.ask); }
  get busy(): boolean { return Boolean(this.on?.went || this.waits); }

  /** What a press is on, when a hand may take it. */
  private under(e: PointerEvent): string | undefined {
    const { map, plane, world, stage } = this.host;
    if (!map.on || map.tipped || plane.moving || !(e.target instanceof Element) || e.target.closest('.over, .landed, .map-place, .map-strip, .map-doors, .map-side, .call-people, .call-node, .call-pile-list, .edit, .maybes')) return undefined;
    const box = stage.getBoundingClientRect();
    const id = e.target.closest<HTMLElement>('.map-near button')?.dataset.id ?? map.idAt(e.clientX - box.left, e.clientY - box.top);
    // One that nearly fills the window is the ground of what is in it.
    return id && !map.fills(id) && world.takesHand(plane.current, id) ? id : undefined;
  }
  /** True when the press is for a thing, and not for the map under it. */
  private down = (e: PointerEvent): boolean => {
    if (this.on || e.button !== 0) return false;
    const id = this.under(e);
    if (!id) return false;
    if (e.pointerType !== 'touch') return this.take(e, id), true;
    const rest = setTimeout(() => {
      quiet();
      if (this.host.plane.panning || this.host.plane.moving) return;
      this.host.plane.panning = true;
      this.take(e, id);
      this.lift();
      navigator.vibrate?.(12);
    }, REST);
    const quiet = () => { clearTimeout(rest); for (const n of ['pointerup', 'pointercancel'] as const) removeEventListener(n, quiet); };
    for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, quiet);
    return false;
  };
  private take(e: PointerEvent, id: string): void {
    const { map } = this.host;
    const move = (m: PointerEvent) => { if (m.pointerId === e.pointerId) this.move(m); };
    const up = (m: PointerEvent) => { if (m.pointerId !== e.pointerId) return; m.type === 'pointerup' ? this.up() : this.cancel(); };
    const still = (m: Event) => m.preventDefault();
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    addEventListener('contextmenu', still);
    const held = map.take(id);
    if (!held) return;
    this.on = { id, held, own: map.branchOf(id), from: [e.clientX, e.clientY], at: [e.clientX, e.clientY], went: false, stop: () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); setTimeout(() => removeEventListener('contextmenu', still)); } };
  }
  /** It is in the hand from now on, and the press is none on the thing. */
  private lift(): void {
    const { on } = this;
    if (!on || on.went) return;
    on.went = true;
    this.host.plane.dragged();
    this.host.map.hold(on.held);
    document.documentElement.toggleAttribute('data-dragging', true);
  }
  private move(m: PointerEvent): void {
    const on = this.on!;
    on.at = [m.clientX, m.clientY];
    if (!on.went && Math.hypot(on.at[0] - on.from[0], on.at[1] - on.from[1]) < SLIP) return;
    this.lift();
    const { map, plane, world, stage } = this.host;
    const by = plane.span * plane.seen(plane.currentPath).k;
    on.held.x = on.held.x0 + (on.at[0] - on.from[0]) / by;
    on.held.y = on.held.y0 + (on.at[1] - on.from[1]) / by;
    const box = stage.getBoundingClientRect();
    const near = map.idAt(on.at[0] - box.left, on.at[1] - box.top, OVER, on.own);
    if (near !== on.near) {
      on.near = near;
      const onto = near && world.goesBelow(on.id, near) ? near : undefined;
      on.no = near && !onto ? world.whyNotBelow(on.id, near) : '';
      if (onto !== on.onto) (on.onto = onto), (on.held.onto = onto);
    }
    this.light(on.onto);
    this.tag.hidden = !on.onto && !on.no;
    this.tag.toggleAttribute('data-no', !on.onto);
    if (!this.tag.hidden) this.tag.replaceChildren(...(on.onto ? [el('b', '', 'Put it below?'), el('span', '', world.label(on.onto).name)] : [el('b', '', 'Not below this one'), el('span', '', on.no)])), (this.tag.style.cssText = `left:${Math.min(innerWidth - 300, on.at[0] + 16)}px;top:${on.at[1] + 18}px`);
    map.soon();
    this.host.tell(on.id, { x: on.held.x / world.field.w, y: on.held.y / world.field.h });
  }
  private light(id: string | undefined): void {
    const at = id ? this.host.map.boxAt(id) : undefined;
    this.lit.hidden = !at;
    const it = this.on?.id ?? this.waits?.id;
    const to = id && it ? this.host.map.slotAt(it, id) : undefined;
    this.slot.hidden = !to;
    if (!at) return;
    const box = this.host.stage.getBoundingClientRect();
    this.lit.style.cssText = `left:${at.x + box.left}px;top:${at.y + box.top}px;width:${at.w + 14}px;height:${at.h + 14}px;border-radius:${at.round ? '50%' : '14px'}`;
    if (to) this.slot.style.cssText = `left:${to.x + box.left}px;top:${to.y + box.top}px;width:${to.w}px`;
  }
  private end(): NonNullable<Drag['on']> | undefined {
    const { on } = this;
    this.on = undefined;
    on?.stop();
    this.tag.hidden = true;
    document.documentElement.removeAttribute('data-dragging');
    return on;
  }
  private cancel(): void {
    const on = this.end();
    this.light(undefined);
    if (on?.went) this.host.map.letGo(on.held), this.host.tell(on.id);
  }
  private up(): void {
    const on = this.end();
    if (!on?.went) return;
    const { world, plane, map } = this.host;
    if (on.onto) return this.question(on.id, on.onto, on.held);
    this.light(undefined);
    // Taken up and put down again: nothing was moved.
    const far = Math.hypot(on.at[0] - on.from[0], on.at[1] - on.from[1]) >= SLIP;
    const no = far ? world.putThere(plane.current, on.id, on.held.x - on.held.x0, on.held.y - on.held.y0) : undefined;
    if (no) this.host.say(no);
    map.letGo(on.held);
    this.host.tell(on.id);
  }

  // ---- put it below? ----

  private question(id: string, onto: string, held: Held): void {
    const { world, hands } = this.host;
    this.waits = { id, onto, held };
    const press = (text: string, cls: string, run: () => void) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; };
    const line = el('p');
    line.append('Put ', el('b', '', world.label(id).name), ' below ', el('b', '', world.label(onto).name), '?');
    const row = el('div', 'picks');
    const yes = press('Put it below', 'go', () => void this.yes());
    row.append(yes, press('No', '', () => this.no()));
    this.ask.className = 'below-ask edit';
    this.ask.setAttribute('aria-label', 'Put it below?');
    this.ask.replaceChildren(line, row);
    hands.chrome?.(this.ask);
    this.ask.hidden = false;
    this.beside();
    yes.focus({ preventScroll: true });
  }
  /** The question stands beside the one it is about, always inside of the window. */
  private beside(): void {
    if (!this.waits) return;
    const { map, stage } = this.host;
    this.light(this.waits.onto);
    const at = map.boxAt(this.waits.onto);
    if (!at) return;
    const box = stage.getBoundingClientRect();
    const [w, h] = [this.ask.offsetWidth, this.ask.offsetHeight];
    const [x, y] = [at.x + box.left, at.y + box.top];
    const right = x + at.w / 2 + 18;
    const left = right + w < innerWidth - 8 ? right : Math.max(8, x - at.w / 2 - 18 - w);
    const over = left < x + at.w / 2 && left + w > x - at.w / 2;
    this.ask.style.cssText = `left:${left}px;top:${Math.max(70, Math.min(innerHeight - h - 90, over ? y + at.h / 2 + 16 : y - h / 2))}px`;
  }
  private no(): void {
    const { waits } = this;
    if (!waits) return;
    this.over();
    this.host.map.letGo(waits.held);
    this.host.tell(waits.id);
  }
  private over(): void {
    this.waits = undefined;
    this.ask.hidden = true;
    this.ask.className = 'below-ask';
    this.ask.replaceChildren();
    this.light(undefined);
  }
  private async yes(): Promise<void> {
    const { id, onto, held } = this.waits!;
    this.over();
    const no = await this.host.world.putBelow(id, onto);
    if (no) this.host.say(no);
    // It stays in the air until the map has it at its new place.
    this.host.map.letGo(held, no ? undefined : onto);
    this.host.tell(id);
  }
}
