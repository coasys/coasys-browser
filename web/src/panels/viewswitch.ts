/**
 * How one looks at a level: one switch, in the middle under the bar. Map, Tree, Record, List, and then the other views there are at
 * this point. It is the only place where that is chosen. Where all of it has no room between what stands at the two sides, it is one
 * button that says how one looks now, and opens the rest; so it is on a phone.
 *
 * What there is comes from the page (`main.tsx`), and here is only how it stands there.
 */
import { icon } from '../appearance/icon';
import { el } from './panel';

export interface Way {
  /** `map`, `tree`, `list`, `raw`, or `view:` and the name of the view. */
  key: string;
  label: string;
  icon: string;
  on: boolean;
  /** Whose view it is, when it is not the browser's own. */
  from?: string;
  title?: string;
  go(): void;
}

/** So many stand side by side. Of more, the last are behind More. */
export const MOST = 5;
/** Those that stand there, and those behind More. The one that is on is never only behind it: then More says its name. */
export function stands(ways: Way[]): { shown: Way[]; more: Way[] } {
  return ways.length <= MOST ? { shown: ways, more: [] } : { shown: ways.slice(0, MOST - 1), more: ways.slice(MOST - 1) };
}

/**
 * Where it stands: in the middle, or as near to that as what is at the two sides lets it. Nothing where it does not fit.
 * `from` and `to`: the free part of its row. `mid`: the middle of the map.
 */
export function seat(wide: number, from: number, to: number, mid: number): number | undefined {
  return to - from < wide ? undefined : Math.round(Math.max(from, Math.min(to - wide, mid - wide / 2)));
}

const GAP = 8;

export class Ways {
  readonly el = el('div', 'viewswitch');
  private list = el('div', 'viewswitch-all');
  private ways: Way[] = [];
  private drawn = '';
  private folded = false;
  /** Which button the open list belongs to. */
  private by?: HTMLButtonElement;
  /** How wide it is with all of it side by side. */
  private wide = 0;

  /** `room`: the free part of the window, from the left and to the right, without what stands in the row itself. */
  constructor(private phone: () => boolean, private room: () => { left: number; right: number }) {
    this.el.setAttribute('role', 'group');
    this.el.setAttribute('aria-label', 'How to look at it');
    this.el.hidden = this.list.hidden = true;
    // A layer over the page: Esc is for it then, and for nothing under it.
    this.list.popover = 'manual';
    this.list.setAttribute('role', 'group');
    this.list.setAttribute('aria-label', 'Ways to look at it');
    const keys = (e: KeyboardEvent): void => {
      if (e.key === 'ArrowDown' && this.by === e.target && !this.list.hidden) this.list.querySelector('button')?.focus();
      else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && this.list.contains(e.target as Node)) {
        const all = [...this.list.querySelectorAll('button')];
        all[(all.indexOf(e.target as HTMLButtonElement) + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length]!.focus();
      } else return;
      e.preventDefault();
      e.stopPropagation();
    };
    addEventListener('keydown', (e) => { if (e.key !== 'Escape' || this.list.hidden) return; e.preventDefault(); e.stopImmediatePropagation(); this.shut(true); }, true);
    this.el.addEventListener('keydown', keys);
    this.list.addEventListener('keydown', keys);
    addEventListener('pointerdown', (e) => { if (!this.list.hidden && e.target instanceof Node && !this.list.contains(e.target) && !this.el.contains(e.target)) this.shut(); }, true);
    addEventListener('resize', () => this.lay());
    // What stands in the row beside it can come, go, or say something else at any time.
    this.beside = new ResizeObserver(() => this.lay());
  }
  private beside: ResizeObserver;
  mount(into: HTMLElement, ...beside: HTMLElement[]): void {
    into.append(this.el, this.list);
    for (const e of beside) this.beside.observe(e);
  }
  /** Whether there is something to choose here. */
  get there(): boolean { return this.ways.length > 1; }

  look(ways: Way[]): void {
    this.ways = ways;
    this.el.hidden = !this.there;
    if (this.el.hidden) return void this.shut();
    const now = JSON.stringify([ways.map((w) => [w.key, w.label, w.on, w.from]), this.phone()]);
    if (now !== this.drawn) {
      this.drawn = now;
      this.folded = false;
      this.draw();
      this.wide = this.el.offsetWidth;
    }
    this.lay();
  }

  /** What of it stands there, by what is at its sides now. */
  lay(): void {
    if (this.el.hidden) return;
    const { left, right } = this.room();
    const mine = this.el.getBoundingClientRect();
    let [from, to] = [left + GAP, right - GAP];
    const mid = (left + right) / 2;
    for (const e of document.querySelectorAll('.horizon b, .whohere, .sift .show')) {
      const q = e.getBoundingClientRect();
      if (!q.width || q.y >= mine.y + 34 || q.bottom <= mine.y || getComputedStyle(e).visibility === 'hidden') continue;
      if (q.x + q.width / 2 < mid) from = Math.max(from, q.right + GAP);
      else to = Math.min(to, q.x - GAP);
    }
    const all = this.phone() ? undefined : seat(this.wide, from, to, mid);
    if ((all === undefined) !== this.folded) (this.folded = all === undefined), this.draw();
    const x = all ?? seat(this.el.offsetWidth, from, to, mid) ?? Math.max(left + GAP, Math.round(mid - this.el.offsetWidth / 2));
    this.el.style.left = `${x}px`;
    if (!this.list.hidden) this.put();
  }

  private button(w: Way): HTMLButtonElement {
    const b = el('button');
    b.type = 'button';
    b.dataset.way = w.key;
    b.setAttribute('aria-pressed', String(w.on));
    if (w.title) b.title = w.title;
    b.append(icon(w.icon), el('span', '', w.label));
    // A view that somebody brought says whose it is as long as it is open.
    if (w.from) b.append(el('small', '', w.from));
    b.onclick = () => { this.shut(this.list.contains(document.activeElement)); w.go(); };
    return b;
  }
  private opener(key: string, now: Way | undefined, label: string, ways: Way[]): HTMLButtonElement {
    const b = el('button');
    b.type = 'button';
    b.dataset.way = key;
    b.setAttribute('aria-haspopup', 'true');
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-label', now ? `${label}: ${now.label}` : label);
    if (now) b.dataset.now = now.key;
    b.append(...(now ? [icon(now.icon)] : []), el('span', '', now?.label ?? 'More'), ...(now?.from ? [el('small', '', now.from)] : []), icon('caret-down', 'icon caret'));
    b.onclick = () => (this.by === b && !this.list.hidden ? this.shut() : this.open(b, ways));
    return b;
  }
  private draw(): void {
    const had = this.el.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.way : undefined;
    this.shut();
    this.el.toggleAttribute('data-folded', this.folded);
    const on = this.ways.find((w) => w.on);
    if (this.folded) this.el.replaceChildren(this.opener('all', on ?? this.ways[0], 'How to look at it', this.ways));
    else {
      const { shown, more } = stands(this.ways);
      const behind = more.find((w) => w.on);
      this.el.replaceChildren(...shown.map((w) => this.button(w)), ...(more.length ? [this.opener('more', behind, 'More ways to look at it', more)] : []));
      if (behind) this.el.lastElementChild!.setAttribute('data-on', '');
    }
    // The keys stay on what was pressed, or on the one button that is left.
    if (had) (this.el.querySelector<HTMLElement>(`[data-way="${CSS.escape(had)}"]`) ?? this.el.querySelector('button'))?.focus({ preventScroll: true });
  }

  private open(by: HTMLButtonElement, ways: Way[]): void {
    this.by = by;
    by.setAttribute('aria-expanded', 'true');
    this.list.replaceChildren(...ways.map((w) => this.button(w)));
    this.list.hidden = false;
    this.list.showPopover();
    this.put();
  }
  private put(): void {
    const q = this.by!.getBoundingClientRect();
    this.list.style.top = `${Math.round(this.el.getBoundingClientRect().bottom + 6)}px`;
    this.list.style.left = `${Math.round(Math.max(GAP, Math.min(innerWidth - this.list.offsetWidth - GAP, q.x + q.width / 2 - this.list.offsetWidth / 2)))}px`;
  }
  private shut(back = false): void {
    if (this.list.hidden) return;
    this.list.hidePopover();
    this.list.hidden = true;
    this.by?.setAttribute('aria-expanded', 'false');
    if (back) this.by?.focus({ preventScroll: true });
    this.by = undefined;
  }
}
