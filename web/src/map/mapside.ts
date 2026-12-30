/**
 * What the colours of a map say, how many there are of each, and what the ground can do: a column at the left, under the tools and as
 * wide as they are, so that it takes nothing more from the map. Where the window is lower its words go first, and then all of it but
 * one button. That button opens it wide beside the column, with everything it has to say, for as long as somebody wants to read it.
 */
import { icon } from '../appearance/icon';
import { el } from '../panels/panel';

export type How = 'words' | 'dots' | 'fold';
/** How much of it stands there: the first that has room. `high` is what each would take. */
export const fitting = (high: Record<'words' | 'dots', number>, room: number, phone: boolean): How => (phone ? 'fold' : high.words <= room ? 'words' : high.dots <= room ? 'dots' : 'fold');

const GAP = 8;

export class MapSide {
  readonly el = el('div', 'map-side');
  /** Where the legend and the tilt stand. */
  readonly body = el('div', 'side-in');
  private key = el('button', 'side-key');
  /** What is not given here, with the reason: to be read without a press. */
  private said = el('p', 'side-said');
  private had = '';
  private now = '';
  private opened = false;

  constructor(host: HTMLElement, private changed: () => void) {
    this.key.type = 'button';
    this.key.setAttribute('aria-expanded', 'false');
    this.key.onclick = () => this.open(!this.opened);
    this.el.hidden = this.said.hidden = true;
    this.el.dataset.how = 'words';
    this.el.append(this.key, this.body, this.said);
    host.append(this.el);
    // A press here is none on the map under it, and the wheel is for what is written here.
    for (const e of ['pointerdown', 'click', 'dblclick'] as const) this.el.addEventListener(e, (x) => x.stopPropagation());
    addEventListener('wheel', (e) => { if (e.target instanceof Node && this.body.contains(e.target)) e.stopImmediatePropagation(); }, { capture: true });
    addEventListener('pointerdown', (e) => { if (this.opened && e.target instanceof Node && !this.el.contains(e.target)) this.open(false); }, true);
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !this.opened) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const back = this.body.contains(document.activeElement);
      this.open(false);
      if (back) this.key.focus({ preventScroll: true });
    }, true);
    this.watch = new ResizeObserver(() => changed());
  }
  private watch: ResizeObserver;
  /** What it stands under, and over: when that changes it finds its room again. */
  between(...all: HTMLElement[]): void {
    for (const e of all) this.watch.observe(e);
  }
  get isOpen(): boolean { return this.opened; }
  open(on: boolean): void {
    if (on === this.opened) return;
    this.opened = on;
    this.el.toggleAttribute('data-open', on);
    this.key.setAttribute('aria-expanded', String(on));
    this.now = '';
    this.changed();
  }
  hide(): void {
    if (this.el.hidden) return;
    this.el.hidden = true;
    this.open(false);
    // What made room for it has that room again.
    this.changed();
  }
  /** Its name, the colours it speaks of, and what is not given here. */
  look(name: string, colours: string[], said: string): void {
    this.el.hidden = false;
    // Something is offered in it: a point at the button says so, as at whatever has something new.
    const offers = Boolean(this.body.querySelector('[data-say]'));
    this.key.toggleAttribute('data-offers', offers);
    this.key.setAttribute('aria-label', `${name}${offers ? ', and something to do' : ''}`);
    const had = JSON.stringify([name, colours, said]);
    if (had === this.had) return;
    this.had = had;
    this.now = '';
    const dots = el('span', 'dots');
    dots.append(...colours.slice(0, 4).map((c) => { const i = el('i'); i.style.background = c; return i; }));
    this.key.title = `${name}: what the colours say`;
    this.key.replaceChildren(dots, el('span', 'w', name), icon('caret-right', 'icon caret'));
    this.said.textContent = said;
    this.said.hidden = !said;
  }
  /** Finds its room, when that or what stands in it is another than before. `low`: what the line at the bottom takes. */
  lay(low: number, phone: boolean): void {
    if (this.el.hidden) return;
    const { el: e, body } = this;
    const box = (q: string) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && r.width ? r : undefined; };
    const [tools, call] = [box('.tools'), box(".call[data-size='middle']")];
    const now = JSON.stringify([innerWidth, innerHeight, low, phone, tools && [tools.x, tools.y, tools.bottom], call && [call.right, call.y], body.textContent, body.querySelector('.map-tilt')?.hasAttribute('hidden'), this.opened, getComputedStyle(e).top]);
    if (now === this.now) return;
    this.now = now;
    e.removeAttribute('data-beside');
    body.style.top = body.style.maxHeight = '';
    const at = e.getBoundingClientRect();
    const ends = Math.min(innerHeight - low, call && call.x < at.right ? call.y : Infinity) - GAP;
    const high = (how: How): number => { e.dataset.how = how; return e.offsetHeight; };
    if (!this.opened) {
      const how = phone ? 'fold' : fitting({ words: high('words'), dots: high('dots') }, ends - at.y, false);
      e.dataset.how = how;
    }
    // Not even the button has room under the tools: it stands beside them.
    if (!phone && this.key.offsetHeight > ends - at.y) e.setAttribute('data-beside', '');
    if (!this.opened) return;
    const from = e.getBoundingClientRect().y;
    const floor = innerHeight - low - GAP;
    const top = phone ? from + this.key.offsetHeight + 6 : Math.max(tools?.y ?? 0, 60 + GAP, Math.min(from, floor - body.scrollHeight - 2));
    body.style.top = `${Math.round(top - from)}px`;
    body.style.maxHeight = `${Math.round(floor - top)}px`;
  }
}
