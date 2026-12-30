/**
 * The window of a call: the people, the row of controls under them, what is behind “more”, and what was said beside it. It is
 * drawn as We draws it, from `callbar.tree`; which devices are on, which way the sound goes and all else about the call itself
 * is in `call.ts`. Three sizes: `small` is only the row, under the bar of the browser; `middle` a window; `large` the whole stage.
 */
import './callwin.css';
import { mountView } from '../engine/engine';
import type { Connection } from './ice';
import { lend } from '../components/around';
import { Tiles } from './tiles';

export type Size = 'small' | 'middle' | 'large';
export interface Around {
  /** Whether the others see where I look, and to change it. */
  seen(): boolean;
  see(on: boolean): void;
  /** The place of the call is not the one I am at: the way back there. */
  back(): (() => void) | undefined;
}
type Runs = Record<string, (...args: any[]) => unknown>;
const el = (cls: string): HTMLElement => { const e = document.createElement('div'); e.className = cls; return e; };
/** Below this We's row puts sharing the screen away behind “more”. */
const ROOMY = 640;
const SAID = 'call-said';

export class CallWindow {
  readonly el = el('call');
  private frame = el('call-frame');
  private said = el('call-said');
  readonly tiles: Tiles;
  size: Size = 'small';
  /** The big one somebody had last: one press leads back to it. */
  private last: Size = 'middle';
  private pictures = true;
  private sheet = false;
  private values: Record<string, unknown> = {};
  private views: ReturnType<typeof mountView>[] = [];

  constructor(private ice: Connection, private around: Around, private does: { size(to: Size): void; again(): void }) {
    this.tiles = new Tiles({ again: () => does.again() });
    this.tiles.changed.add(() => this.look());
    this.el.hidden = true;
    this.el.append(this.frame, this.said, this.tiles.sounds);
    lend('CallMedia', 'callbar', () => this.tiles.el);
    lend('CallConnection', 'callbar', () => this.ice.el);
    addEventListener('resize', () => this.lay());
    new ResizeObserver(() => this.look()).observe(this.el);
  }

  /** The views of one call. What they are given goes to both. */
  mount(source: string, runs: Runs) {
    const all: Runs = {
      ...runs,
      'win.smaller': () => this.does.size(this.size === 'middle' ? 'small' : this.size === 'large' ? 'middle' : this.last),
      'win.larger': () => this.does.size('large'),
      'win.pictures': () => ((this.pictures = !this.pictures), this.lay()),
      'win.solo': () => ((this.tiles.solo = !this.tiles.solo), this.tiles.stand(), this.look()),
      'win.said': () => this.open(!this.el.hasAttribute('data-more')),
      'win.devices': () => this.settings(true),
      'win.done': () => this.settings(false),
      'win.seen': () => (this.around.see(!this.around.seen()), this.look()),
      'win.back': () => this.around.back()?.(),
    };
    this.pictures = true;
    this.sheet = false;
    this.views = [mountView(this.frame, 'callbar', source, '', '', all), mountView(this.said, 'call', source, '', '', runs)];
    const { views } = this;
    return {
      session: {
        provide: (name: string, value: Record<string, unknown>) => { if (name === 'call') this.values = value; for (const v of views) v.session.provide(name, value); },
        flush: () => { this.look(); views[1]!.session.flush(); },
      },
      setLive: (on: boolean) => views.forEach((v) => v.setLive(on)),
      dispose: () => { this.views = []; this.sheet = false; views.forEach((v) => v.dispose()); },
    };
  }

  sized(size: Size): void {
    if (this.size !== 'small') this.last = this.size;
    if (size !== 'small') this.last = size;
    this.size = size;
    this.el.dataset.size = size;
    // What was said is wide open only where there is room for it.
    if (size === 'small') this.el.toggleAttribute('data-more', false);
    this.lay();
  }
  /** What was said and found: open, or not. In a window it stays as somebody left it. */
  open(on: boolean): void {
    if (this.size !== 'small') localStorage.setItem(SAID, on ? 'yes' : 'no');
    this.el.toggleAttribute('data-more', on);
    this.lay();
  }
  /** Closes the settings, and says whether they were open. */
  shut(): boolean {
    const was = this.sheet;
    if (was) this.settings(false);
    return was;
  }
  /** What is set once: devices, the way of the sound, one's own servers. */
  settings(on: boolean): void {
    this.sheet = on;
    this.look();
  }

  private lay(): void {
    const { el: e, size } = this;
    if (size !== 'small') {
      const kept = localStorage.getItem(SAID);
      e.toggleAttribute('data-more', kept ? kept === 'yes' : Boolean(this.values.writing || this.values.finding));
    }
    e.toggleAttribute('data-blind', !this.pictures && size !== 'small');
    // A window is as high as its pictures, and leaves room for its row and for the things of the browser over and under it.
    const more = e.hasAttribute('data-more') ? 0.42 : 1;
    this.tiles.lay(size === 'small' ? 'row' : size === 'large' ? 'fill' : 'flow', Math.max(120, (innerHeight - 60 - 74 - 170) * more));
    this.look();
  }
  /**
   * The window stops under the tool bar, however high that is. Its pictures take what is left there beside its name and its row:
   * else these stand below the screen, and nobody can leave.
   */
  private fit(): void {
    if (this.size !== 'middle' || !this.tiles.el.offsetHeight) return;
    const stops = parseFloat(getComputedStyle(this.el).maxHeight);
    const room = stops - (this.frame.offsetHeight - this.tiles.el.offsetHeight) - 2;
    const more = this.el.hasAttribute('data-more') ? 0.42 : 1;
    if (room > 0) this.tiles.lay('flow', Math.max(80, Math.min((innerHeight - 60 - 74 - 170) * more, room)));
  }
  private look(): void {
    const [bar] = this.views;
    if (!bar) return;
    if (this.size !== 'small' && localStorage.getItem(SAID) === null && Boolean(this.values.writing || this.values.finding) !== this.el.hasAttribute('data-more')) return this.lay();
    bar.session.provide('win', {
      wide: (this.size === 'small' ? innerWidth : this.size === 'large' ? this.el.clientWidth : 0) >= ROOMY,
      pictures: this.pictures, front: Boolean(this.tiles.front), solo: this.tiles.solo, sheet: this.sheet,
      said: this.el.hasAttribute('data-more'), seen: this.around.seen(), away: Boolean(this.around.back()),
    });
    bar.session.flush();
    // A switch turns itself. It shows what is so.
    const show = (what: string, is: unknown) => { const s = this.frame.querySelector<HTMLElement & { checked: boolean }>(`we-switch[data-do=${what}]`); if (s && s.checked !== Boolean(is)) s.checked = Boolean(is); };
    show('via', this.values.via);
    show('seen', this.around.seen());
    this.fit();
  }
}
