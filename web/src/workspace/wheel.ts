/**
 * A turn of the wheel, what it holds on the way in, and the crossing into the next level.
 * The plane holds one of these and asks it.
 * The gesture lives here.
 */
import type { Grip } from '../map/tilt';

interface Cam { x: number; y: number; k: number }

export class Wheel {
  private wheel = { dk: 1, dx: 0, dy: 0, x: 0, y: 0, idle: 0 as unknown as ReturnType<typeof setTimeout>, on: false };

  constructor(
    private host: HTMLElement,
    private world: {
      stays?(id: string): boolean;
      hasContent(id: string): boolean;
      extent?(id: string): { w: number; h: number; near: number } | undefined;
      crosses?(id: string, x: number, y: number, span: number): string | undefined;
      links(id: string): { child: string }[];
    },
    private need: {
      current(): string;
      /** The path array itself: a turn that stayed compares it. */
      path(): string[];
      moving(): boolean;
      page(): HTMLElement | undefined;
      cut(): void;
      dropAnim(): void;
      unstay(): void;
      stopMount(): void;
      setMoving(on: boolean): void;
      wheelMotion(): void;
      kick(): void;
      cam(): Cam;
      setCam(cam: Cam): void;
      fit(): Cam;
      seen(): Cam;
      holds(): boolean;
      grip(x: number, y: number): Grip | undefined;
      keep(grip: Grip, scale: number, oy: number): { x: number; y: number } | undefined;
      d(): number;
      vw(): number;
      vh(): number;
      nav(): number;
      place(path: string[]): { x: number; y: number; s: number };
      go(path: string[]): void;
      awayMoved(): void;
      endMotion(): void;
      plan(): void;
      reduced(): boolean;
    },
  ) {}

  turning(): boolean { return this.wheel.on; }
  clear(): void { clearTimeout(this.wheel.idle); }

  onWheel(e: WheelEvent): void {
    const pinch = e.ctrlKey || e.metaKey;
    // Also on the way into another level: the wheel does not stop one there.
    if (this.world.stays?.(this.need.current())) return e.preventDefault(), e.stopPropagation();
    // A plain wheel belongs to the entered frame where something under the pointer can use it.
    if (!pinch && !this.wheel.on && !this.crossing && this.usesWheel(e)) return;
    e.preventDefault();
    e.stopPropagation();
    // On the way through the edge of a thing the wheel is not heard, nor the rest of the turn that brought one there: else the same turn
    // would go on in the next one.
    if (this.spent(e)) return;
    // A page is left by Esc, by back and by the way at the top, and never by the wheel: also not at its end, and not by two fingers.
    if (!this.wheel.on && !this.need.moving() && this.world.hasContent(this.need.current())) return;
    const unit = e.deltaMode === 1 ? 16 : 1;
    const box = this.host.getBoundingClientRect();
    this.wheel.x = e.clientX - box.left;
    this.wheel.y = e.clientY - box.top;
    this.wheel.dk *= Math.exp(-Math.max(-150, Math.min(150, e.deltaY * unit)) * (pinch && Math.abs(e.deltaY) < 40 ? 0.01 : 0.0022));
    if (!this.wheel.on) {
      this.wheel.on = true;
      this.need.cut();
      this.need.dropAnim();
      this.need.unstay();
      this.need.stopMount();
      this.need.setMoving(true);
      this.need.wheelMotion();
    }
    clearTimeout(this.wheel.idle);
    this.wheel.idle = setTimeout(this.wheelEnd, 170);
    this.need.kick();
  }

  private usesWheel(e: WheelEvent): boolean {
    // A view at its place is not in the frame. The wheel over it is for it, also at its end.
    if (e.composedPath().some((n) => n instanceof HTMLElement && n.matches('.map-place .live'))) return true;
    // One is in a page: it goes with the wheel, whatever of it is under the pointer, and also from the edge below it.
    if (this.need.moving() || !this.world.hasContent(this.need.current())) return false;
    const rect = this.need.page();
    if (rect && !e.composedPath().includes(rect)) this.goes(rect)?.scrollBy({ top: e.deltaY * (e.deltaMode === 1 ? 16 : 1) });
    return true;
  }
  /** What goes up and down of a page: itself, or, where a view has one big box in it that does, that one. */
  private goes(rect: HTMLElement): Element | undefined {
    const can = (n: Element) => n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY);
    return can(rect) ? rect : [...rect.querySelectorAll('*')].filter((n) => n.clientHeight > rect.clientHeight / 2 && can(n)).sort((a, b) => b.clientWidth - a.clientWidth)[0];
  }
  /** The page one is in goes up and down with the keys too, before anything in it was pressed. After that Chrome does it itself. */
  turnPage(e: KeyboardEvent): boolean {
    const by = { ArrowDown: 60, ArrowUp: -60, PageDown: 0.9, ' ': e.shiftKey ? -0.9 : 0.9, PageUp: -0.9, End: Infinity, Home: -Infinity }[e.key];
    const rect = by !== undefined && !this.need.moving() && document.activeElement === document.body && !document.querySelector('dialog[open], :popover-open') && this.world.hasContent(this.need.current()) ? this.need.page() : undefined;
    const box = rect && this.goes(rect);
    if (!box) return false;
    const to = Math.abs(by!) === Infinity ? (by! > 0 ? box.scrollHeight : 0) : box.scrollTop + (Math.abs(by!) < 1 ? by! * box.clientHeight : by!);
    box.scrollTo({ top: to, behavior: this.need.reduced() ? 'auto' : 'smooth' });
    return true;
  }

  /** What the wheel holds, and where the pointer was: the same all the way in. */
  private held?: { grip: Grip; x: number; y: number; at: string };
  apply(): void {
    const { dk, x, y } = this.wheel;
    this.wheel.dk = 1;
    const px = x - this.need.vw() / 2;
    const py = y - this.need.nav() - (this.need.vh() - this.need.nav()) / 2;
    const k0 = this.need.cam().k;
    const rest = this.need.fit().k;
    const k = Math.max(this.need.holds() ? Math.min(k0, rest * 0.8) : this.need.path().length > 1 ? rest * 0.04 : rest * 0.5, Math.min(rest * this.most(), k0 * dk));
    const at = this.need.current();
    if (k <= k0 || !this.held || this.held.at !== at || Math.hypot(this.held.x - x, this.held.y - y) > 3) {
      const grip = this.need.grip(x, y);
      this.held = grip && { grip, x, y, at };
    }
    const cam = this.need.cam();
    this.need.setCam({ x: cam.x + px / k0 - px / k, y: cam.y + py / k0 - py / k, k });
    if (this.held) {
      const now = this.need.seen();
      const to = this.need.keep(this.held.grip, this.need.d() * now.k, now.y);
      if (to) { const cam = this.need.cam(); this.need.setCam({ x: cam.x - (to.x - now.x) / k, y: cam.y - (to.y - now.y) / k, k }); }
    }
    // Out to all of a map one comes to its middle, from wherever one was.
    if (k < k0 && k < rest * 2.2 && this.world.extent?.(this.need.current())) {
      const whole = this.need.fit();
      const by = Math.min(1, Math.max(0, (k0 - k) / Math.max(1e-9, k0 - rest)));
      const cam = this.need.cam();
      this.need.setCam({ x: cam.x + (whole.x - cam.x) * by, y: cam.y + (whole.y - cam.y) * by, k });
    }
    if (k < k0 || this.world.extent?.(this.need.current())) this.cross(k > k0, rest);
  }

  private crossing?: { last: number; until: number };
  /**
   * Whether a turn of the wheel is still the one that took somebody through the edge of a level: it does nothing more.
   * A pause is one of the wheel, by when it was turned: a slow picture between two of its events is none.
   */
  spent({ timeStamp: now }: WheelEvent): boolean {
    if (!this.crossing) return false;
    const quiet = now - this.crossing.last;
    this.crossing.last = now;
    // Where the camera stays there is nothing further to go to: the turn is over only when it stops.
    if (this.need.moving() || (quiet < 160 && (now < this.crossing.until || this.world.stays?.(this.need.current())))) return true;
    this.crossing = undefined;
    return false;
  }
  /** On a map one goes into what fills the window at once, and does not have to stop the wheel for it. Out of what gets small one goes from anywhere, one level for one turn. */
  private cross(nearer: boolean, rest: number): void {
    if (this.need.holds()) return;
    const into = nearer ? this.world.crosses?.(this.need.current(), this.need.cam().x / this.need.d(), this.need.cam().y / this.need.d(), this.need.d() * this.need.cam().k) : undefined;
    const out = !nearer && this.need.path().length > 1 && this.need.cam().k < rest * 0.72;
    if (!into && !out) return;
    clearTimeout(this.wheel.idle);
    this.wheel.on = false;
    this.wheel.dk = 1;
    this.held = undefined;
    const now = performance.now();
    this.crossing = { last: now, until: now + 1600 };
    void this.need.go(into ? [...this.need.path(), into] : this.need.path().slice(0, -1));
  }
  /** So near one may go: on a map until a single point of it fills the window. */
  most(): number { return Math.max(14, this.world.extent?.(this.need.current())?.near ?? 0); }
  /** The wheel stopped: enter what fills the screen, leave what has become small, or stay. */
  private wheelEnd = (): void => {
    this.wheel.on = false;
    this.held = undefined;
    const rest = this.need.fit().k;
    if (this.need.holds()) {
      this.need.awayMoved();
      this.need.endMotion();
      return this.need.plan();
    }
    if (this.need.cam().k < rest * 0.72 && this.need.path().length > 1) {
      void this.need.go(this.need.path().slice(0, -1));
      return;
    }
    const crossed = this.world.crosses?.(this.need.current(), this.need.cam().x / this.need.d(), this.need.cam().y / this.need.d(), this.need.d() * this.need.cam().k);
    let path = crossed ? [...this.need.path(), crossed] : this.need.path();
    for (; !crossed; ) {
      const next = this.world.links(path[path.length - 1]).find((l) => {
        const at = this.need.place([...path, l.child]);
        const r = (this.need.d() / 2) * at.s * this.need.cam().k;
        const far = Math.hypot(at.x - this.need.cam().x, at.y - this.need.cam().y) * this.need.cam().k;
        return r > Math.min(this.need.vw(), this.need.vh()) * 0.4 && far < r;
      });
      if (!next) break;
      path = [...path, next.child];
    }
    if (path !== this.need.path()) {
      void this.need.go(path);
      return;
    }
    if (this.world.hasContent(this.need.current())) {
      // A template is only used at scale 1.
      void this.need.go(this.need.path());
      return;
    }
    this.need.awayMoved();
    this.need.endMotion();
    this.need.plan();
  };

}
