/**
 * What somebody wants beside a level. The page holds one of these and asks it.
 * Which panels are open, whether the outline lies over the canvas, and the pin, live here.
 */
const PIN = 'ask-pin';

export type Left = 'outline' | 'talk' | 'agent';

export class Asked {
  /** At the right the place itself (`about`), at the left the outline. `talk` is what was said. Shut at first, and kept. */
  private asked = new Set((localStorage.getItem('dock') ?? '').split(',').filter(Boolean).map((w) => (w === 'agent' ? 'talk' : w)));
  /** The outline dropped down over the canvas, until one has found something. With a pin it is a column. */
  private down = false;

  constructor(private need: {
    phone(): boolean;
    /** The choice was kept: the page lays the panels out again. */
    kept(): void;
    /** The outline was dropped over the canvas: it takes the key. */
    focus(): void;
    /** Talk or the agent was opened. */
    choose(tab: 'agent' | 'chat'): void;
  }) {}

  has(which: string): boolean { return this.asked.has(which); }
  /** The outline lies over the canvas. */
  dropped(): boolean { return this.down; }
  /** The talk and the agent stand at the left instead of over the line at the bottom. A phone has no room for that. */
  pinned(): boolean { return !this.need.phone() && localStorage.getItem(PIN) === 'yes'; }

  private keep(): void {
    localStorage.setItem('dock', [...this.asked].join());
    this.need.kept();
  }

  /** The talk stands at the left, or over the line. */
  stick(on: boolean): void {
    localStorage.setItem(PIN, on ? 'yes' : 'no');
    this.raise();
  }

  /** Put it over the line at the bottom. */
  loosen(): void {
    localStorage.setItem(PIN, 'no');
    this.keep();
  }

  /** A phone has room for the call, and the sheets give way. */
  yield(): void {
    if (this.need.phone() && this.asked.size) this.asked.clear(), this.keep();
  }

  /** The outline no longer lies over the canvas. Nothing else is kept. */
  lower(): void { this.down = false; }

  /** On a phone a chosen thing takes the sheet the talk had. The store is written; the page lays out after. */
  forgetTalk(): boolean {
    if (!(this.need.phone() && this.asked.delete('talk'))) return false;
    localStorage.setItem('dock', [...this.asked].join());
    return true;
  }

  /** The outline pin: it lies over the canvas, or it is kept as a column. */
  pinOutline(): void {
    if (this.asked.has('outline')) this.asked.delete('outline'), (this.down = true), this.keep();
    else this.open('outline');
  }

  /** One of them is opened; nothing shuts all of them. On a phone there is room for one. */
  open(which: '' | 'about' | Left): void {
    if (which === 'agent' || which === 'talk') return void (this.raise(), this.need.choose(which === 'agent' ? 'agent' : 'chat'));
    if (!which || this.need.phone()) this.asked.clear();
    if (which === 'outline' && this.pinned()) this.asked.delete('talk');
    if (which) this.asked.add(which);
    this.down = false;
    this.keep();
  }

  /** What was said comes up, that of the people or that of the agent: whichever one writes to here. */
  raise(): void {
    // On a phone one sheet at a time: what is beside the chosen thing waits, and it stays the chosen one.
    if (this.need.phone()) this.asked.clear();
    if (this.pinned()) this.asked.delete('outline');
    this.asked.add('talk');
    this.down = false;
    this.keep();
  }

  shut(which: 'about' | Left): void {
    this.asked.delete(which === 'agent' ? 'talk' : which);
    if (which === 'outline') this.down = false;
    this.keep();
  }

  /** The outline, over the canvas. */
  drop(on: boolean): void {
    if (!on && this.asked.has('outline')) return this.shut('outline');
    this.down = on;
    this.need.kept();
    if (on) this.need.focus();
  }
}
