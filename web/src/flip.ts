/**
 * The other side of a space: what it is made of. The whole ground, with the map on it, turns about its upright axis, and on its back is
 * the DNA page. It is no place on the map: the camera stays where it was, so turned back the map is as one left it. Everything that is
 * not of the map stands still meanwhile: the bar, a call, the talk, who is here.
 *
 * What turns is a picture that stands still: nothing is drawn on the map from the press until it is over, and the browser turns what it
 * had drawn already (`still`). On the back the map is not to be seen and is not drawn either.
 */
import './flip.css';
import { aim } from './dna-page';
import { split } from './levels';
import { el } from './panel';
import type { Content } from './plane';

/** Where one is on the back: at a word of it (a kind, a view, or nothing for all of it), and which thing one came from. */
export interface Aim { word: string; of?: string }
export interface FlipHost {
  /** What turns with the map: each of them as large as the window. */
  front: HTMLElement[];
  mount(source: string, el: HTMLElement): Content;
  /** What is drawn on the front stands still from here on, or goes on. */
  still(on: boolean): void;
  /** Before another side, or another word, is shown; when it is said, and the turn begins; and when that is over. `step`: somebody asked for it, and back leads to where they were. */
  before(): void;
  changed(step: boolean): void;
  over(): void;
  /** What takes Esc before the back does. */
  escape(): boolean;
  /** Copies a link to this side, where there can be one. */
  link(source: string, word: string): (() => void) | undefined;
  /** The button of the bar: there the keys are when what had them is gone. */
  button(): HTMLElement | null;
  /** The room beside what stands still. */
  room(): { left: number; top: number };
}

const MS = 520;
const FADE = 180;
const STEPS = 12;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const button = (cls: string, text: string, run: () => void): HTMLButtonElement => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; };
/** One turn, a little away from who looks, so that the near edge does not come out of the window. */
const turning = (from: number): Keyframe[] => Array.from({ length: STEPS + 1 }, (_, i) => {
  const a = (i / STEPS) * Math.PI;
  return { transform: `perspective(1800px) translateZ(${(-0.32 * innerWidth * Math.sin(a)).toFixed(1)}px) rotateY(${(from + (i / STEPS) * 180).toFixed(2)}deg)` };
});

export class Flip {
  readonly el = el('section', 'flipside');
  private page = el('div', 'page');
  private acts = el('div', 'acts');
  /** What the back shows. Nothing: the map is up. */
  at?: Aim & { source: string };
  /** The map is not to be seen: from the end of one turn to the end of the next. */
  away = false;
  private content?: Content;
  private run?: { all: Animation[]; done: Promise<void> };
  private had?: HTMLElement;
  /** When the last turn was asked for, and when it began. */
  readonly took = { asked: 0, began: 0 };

  /** This turns with the map too. */
  with(e: HTMLElement): void {
    this.host.front.push(e);
  }
  constructor(private host: FlipHost) {
    this.el.hidden = true;
    this.el.append(this.page);
    this.page.tabIndex = -1;
    aim.go = (word, of) => { if (this.at) this.open(this.at.source, { word, of }); };
    // The wheel is for the page, and two fingers make nothing bigger here.
    this.el.addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) e.preventDefault(); }, { passive: false });
    addEventListener('keydown', this.key, true);
  }
  get turning(): boolean {
    return Boolean(this.run);
  }

  /** The back, at a word of it. */
  open(source: string, { word, of }: Aim = { word: '' }, quiet = false): Promise<void> {
    const { at } = this;
    if (at?.source === source && at.word === word && at.of === of) return this.run?.done ?? Promise.resolve();
    if (!quiet) this.host.before();
    this.at = { source, word, ...(of ? { of } : {}) };
    aim.show({ word, of });
    this.offer();
    if (at?.source === source) {
      this.page.scrollTop = 0;
      this.host.changed(!quiet);
      return this.run?.done ?? Promise.resolve();
    }
    this.took.asked = performance.now();
    if (!at) this.had = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : undefined;
    if (this.content && !at) this.content.dispose(), (this.content = undefined);
    this.fill(source);
    const done = this.turn(true);
    this.host.changed(!quiet);
    return done;
  }
  /** The map again, as it was left. */
  close(quiet = false): Promise<void> {
    if (!this.at) return this.run?.done ?? Promise.resolve();
    if (!quiet) this.host.before();
    this.at = undefined;
    this.took.asked = performance.now();
    const done = this.turn(false);
    this.host.changed(!quiet);
    return done;
  }

  private fill(source: string): void {
    this.content?.dispose();
    const box = el('div', 'dna-host');
    this.page.replaceChildren(this.acts, box);
    this.content = this.host.mount(source, box);
    this.look();
  }
  /** What one can do with this side as a whole. On a phone the bar has no button for it. */
  private offer(): void {
    const copy = this.at && this.host.link(this.at.source, this.at.word);
    const link = copy && button('copy', 'Copy link', copy);
    this.acts.replaceChildren(...(link ? [link] : []), button('front', 'Back to the map', () => void this.close()));
  }
  /** What stands beside it takes its room. */
  look(): void {
    if (!this.at) return;
    const { left, top } = this.host.room();
    for (const [name, v] of [['--from-left', left], ['--from-top', top]] as const) if (this.el.style.getPropertyValue(name) !== `${v}px`) this.el.style.setProperty(name, `${v}px`);
  }

  private turn(back: boolean): Promise<void> {
    // Pressed on the way it goes back the way it came.
    if (this.run) {
      for (const a of this.run.all) a.reverse();
      this.side();
      return this.run.done;
    }
    const { front } = this.host;
    // What came while the map was not to be seen is on it when it comes round.
    if (!back) this.host.still(false);
    this.host.still(true);
    this.el.hidden = false;
    document.body.classList.add('flip-turns');
    document.body.classList.remove('flip-rest');
    this.side();
    for (const e of [...front, this.el]) e.inert = true;
    const soft = calm.matches;
    const how: KeyframeAnimationOptions = { duration: soft ? FADE : MS, easing: soft ? 'linear' : 'cubic-bezier(0.45, 0.05, 0.35, 1)', fill: 'both', direction: back ? 'normal' : 'reverse' };
    const all = soft ? [this.el.animate([{ opacity: 0 }, { opacity: 1 }], how)] : [...front.map((e) => e.animate(turning(0), how)), this.el.animate(turning(-180), how)];
    this.run = { all, done: Promise.all(all.map((a) => a.finished)).then(() => this.over(all)) };
    void all[0]!.ready.then(() => (this.took.began = performance.now()));
    return this.run.done;
  }
  /** Said on the body: on the root the map would take it for another theme and draw itself anew. */
  private side(): void {
    document.body.classList.toggle('flip-back', Boolean(this.at));
  }
  private over(all: Animation[]): void {
    const back = Boolean(this.at);
    document.body.classList.toggle('flip-rest', back);
    document.body.classList.remove('flip-turns');
    this.el.hidden = !back;
    for (const e of this.host.front) e.inert = back;
    this.el.inert = false;
    for (const a of all) a.cancel();
    this.run = undefined;
    if (!back) this.content?.dispose(), (this.content = undefined), this.page.replaceChildren();
    this.away = back;
    this.host.still(back);
    this.focus(back);
    this.host.over();
  }
  /** The keys are at the head of the back, and turned back where they were. */
  private focus(back: boolean): void {
    if (document.querySelector('dialog[open]')) return;
    const { had } = this;
    const head = this.page.querySelector<HTMLElement>('h1');
    if (head) head.tabIndex = -1;
    const now = document.activeElement;
    // Whoever went on meanwhile, to write something, is left there.
    if (now && now !== document.body && now !== had && now !== this.host.button()) return;
    if (back) return (head ?? this.page).focus({ preventScroll: true });
    this.had = undefined;
    const to = had?.isConnected && had.checkVisibility({ visibilityProperty: true }) ? had : this.host.button();
    to?.focus({ preventScroll: true });
  }

  private key = (e: KeyboardEvent): void => {
    if (!this.at || !e.key || e.altKey || e.ctrlKey || e.metaKey) return;
    const path = e.composedPath();
    if (document.querySelector('dialog[open], :popover-open') || path.some((n) => n instanceof HTMLElement && (/^(input|textarea|select)$/i.test(n.tagName) || n.isContentEditable))) return;
    // A press on a button is the button's; every other key is one of the map, which is not there.
    if (e.key === 'Tab' || ((e.key === 'Enter' || e.key === ' ') && path.some((n) => n instanceof HTMLElement && /^(button|a|summary)$/i.test(n.tagName)))) return;
    if (e.key === 'Escape') {
      if (path.some((n) => n instanceof Element && n.getAttribute('aria-expanded') === 'true' && !this.el.contains(n)) || this.host.escape()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      return void this.close();
    }
    if (path.some((n) => n instanceof Element && n.matches('.west, .call, .bar'))) return;
    e.stopImmediatePropagation();
    const by = { ArrowDown: 60, ArrowUp: -60, PageDown: 0.9, ' ': e.shiftKey ? -0.9 : 0.9, PageUp: -0.9, End: Infinity, Home: -Infinity }[e.key];
    if (by === undefined) return;
    e.preventDefault();
    const top = Math.abs(by) === Infinity ? (by > 0 ? this.page.scrollHeight : 0) : this.page.scrollTop + (Math.abs(by) < 1 ? by * this.page.clientHeight : by);
    this.page.scrollTo({ top, behavior: calm.matches ? 'auto' : 'smooth' });
  };
}

/** The level a word belongs to, and the word: such an address is one of the back, and none of the map. */
export function asideOf(path: string[]): { path: string[]; source: string; aim: Aim } | undefined {
  const last = path[path.length - 1];
  const { source, address, word } = split(last ?? '');
  if (word === undefined) return undefined;
  return { path: path.filter((id) => split(id).word === undefined), source, aim: { word, ...(address ? { of: address } : {}) } };
}
