/**
 * The first line of a place, the one time it is read. The page holds one of these and asks it.
 * Who has been there, the line that is up, and the element, live here.
 */
import { el } from '../panels/panel';

const KNOWN = 'been-in';
/** The line takes this much room above the things of the level, until it is read. */
export const GREETING = 88;

export class Hello {
  private been = new Set(JSON.parse(localStorage.getItem(KNOWN) ?? '[]') as string[]);
  private greeted?: string;
  private hello = el('div', 'hello');

  constructor(private need: {
    phone(): boolean;
    /** The real world is showing, not an example scene. */
    live(): boolean;
    hasContent(id: string): boolean;
    intro(id: string): { key: string; text: string } | undefined;
    /** The name of the level one is at. */
    name(): string;
    tint(): string;
    here(): string;
    moving(): boolean;
    settle(): void;
  }) {
    this.hello.hidden = true;
  }

  /** Whether the line is up for this level, and so takes its room. */
  shows(id?: string): boolean {
    if (!id || this.need.phone() || !this.need.live() || this.need.hasContent(id)) return false;
    if (this.greeted === id) return true;
    const it = this.need.intro(id);
    return Boolean(it && !this.been.has(it.key));
  }

  /** Put the line on the page, where it was. */
  mount(): void { document.body.append(this.hello); }

  /** The level changed: the line hides until the place says what it is for. */
  left(): void {
    this.hello.hidden = true;
    if (this.greeted !== this.need.here()) this.greeted = undefined;
  }

  /** The first time somebody comes into a place: one line that says what it is for. */
  greet(): void {
    const it = this.need.live() ? this.need.intro(this.need.here()) : undefined;
    if (!it || this.been.has(it.key)) return;
    this.greeted = this.need.here();
    this.been.add(it.key);
    localStorage.setItem(KNOWN, JSON.stringify([...this.been].slice(-200)));
    this.hello.dataset.tint = this.need.tint();
    const got = el('button', '', 'Got it');
    got.type = 'button';
    got.onclick = () => { this.hello.hidden = true; this.greeted = undefined; if (!this.need.moving()) this.need.settle(); };
    this.hello.replaceChildren(el('b', '', this.need.name()), el('span', 'say', it.text), got);
    this.hello.hidden = false;
  }
}
