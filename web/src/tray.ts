/**
 * At the bottom of a place: the kinds of things one may make here now, each in its colour. Press one, or drag it to
 * where it should stand. What is in it comes from the CAN of the place; an empty one says that one can only read.
 */
import type { Ask } from './hands';
import { ICONS } from './chrome';
import type { Kind, Tray as Offer } from './levels';
import { icon } from './icon';
import { tintOf } from './look';

export class Tray {
  readonly el = document.createElement('div');
  private row = document.createElement('div');
  /** Beside the kinds: the way to where more can be brought in, for who may. */
  private more = document.createElement('button');
  /** Whether there is such a way here now, and where it leads. */
  others: () => (() => void) | undefined = () => undefined;
  private box?: HTMLElement;
  private shown = '';

  /**
   * `ask` draws the question for what is needed into a box and calls back when it is over. `drop` says where on the
   * level a point of the screen is, and `made` that something new is there, with that point.
   */
  constructor(private word: () => string, private offer: () => Offer | undefined, private ask: (ask: Ask, box: HTMLElement, over: () => void) => void, private drop: (x: number, y: number) => [number, number] | undefined, private made: (id: string, at?: [number, number]) => void) {
    this.el.className = 'tray';
    this.row.className = 'kinds';
    this.more.type = 'button';
    this.more.className = 'more';
    this.more.title = 'What can be made here, and more to bring in';
    this.more.append(icon('plus'), Object.assign(document.createElement('span'), { textContent: 'More kinds' }));
    this.more.onclick = () => this.others()?.();
    this.el.append(this.row, this.more);
    this.look();
  }
  /** How much of the bottom it takes. */
  readonly height = 76;

  look(): void {
    const offer = this.offer();
    this.more.hidden = !offer?.make.length || !this.others();
    // An empty place that one may fill says so in the middle.
    this.el.hidden = !offer || (!offer.make.length && !offer.note && Boolean(this.others()));
    const now = JSON.stringify(offer?.make.map((m) => [m.key, m.label, m.hue, m.icon]) ?? null) + (offer?.say ?? '') + (offer?.note ?? '') + this.word();
    if (now === this.shown) return;
    this.shown = now;
    this.shut();
    this.row.replaceChildren();
    if (offer && !offer.make.length) {
      const say = document.createElement('span');
      say.className = 'say';
      say.innerHTML = ICONS.read;
      say.append(offer.say);
      this.row.append(say);
    }
    if (offer?.note) {
      const note = document.createElement('span');
      note.className = 'note';
      note.setAttribute('role', 'status');
      note.textContent = offer.note;
      this.row.append(note);
    } else if (offer?.make.length) {
      const lab = document.createElement('span');
      lab.className = 'lab';
      lab.textContent = this.word();
      this.row.append(lab);
    }
    for (const kind of offer?.make ?? []) this.row.append(this.chip(kind));
  }
  private chip(kind: Kind): HTMLElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.kind = kind.key;
    b.dataset.tint = tintOf(kind.hue);
    b.title = kind.whatFor;
    b.append(icon(kind.icon), kind.label.replace(/^\p{Ll}/u, (c) => c.toUpperCase()));
    b.onpointerdown = (e) => {
      if (e.button) return;
      let ghost: HTMLElement | undefined;
      const move = (m: PointerEvent) => {
        if (!ghost && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 6) return;
        if (!ghost) {
          ghost = b.cloneNode(true) as HTMLElement;
          ghost.classList.add('ghost');
          this.el.append(ghost);
        }
        ghost.style.left = `${m.clientX}px`;
        ghost.style.top = `${m.clientY}px`;
      };
      const up = (m: PointerEvent) => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        ghost?.remove();
        if (!ghost) return;
        // The press that ends a drag is not one on the button.
        b.addEventListener('click', (c) => c.stopImmediatePropagation(), { once: true, capture: true });
        setTimeout(() => b.replaceWith(this.chip(kind)));
        const at = this.drop(m.clientX, m.clientY);
        if (at) this.begin(kind, at, [m.clientX, m.clientY]);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    };
    b.onclick = () => this.begin(kind);
    return b;
  }
  /** Ask for what it needs, where it was let go or over the tray. */
  private begin(kind: Kind, at?: [number, number], screen?: [number, number]): void {
    this.shut();
    const box = (this.box = document.createElement('div'));
    box.className = 'edit asking';
    box.dataset.tint = tintOf(kind.hue);
    if (screen) box.style.cssText += `;left:${Math.max(170, Math.min(innerWidth - 170, screen[0]))}px;top:${Math.max(90, Math.min(innerHeight - 220, screen[1]))}px;bottom:auto`;
    this.el.append(box);
    this.ask(kind.ask((id) => this.made(id, at)), box, () => this.shut());
  }
  /** Somebody wants to make one of a kind, from elsewhere on the page. */
  start(kind: string): void {
    const it = this.offer()?.make.find((m) => m.key === kind);
    if (it) this.begin(it);
  }
  private shut(): void {
    this.box?.remove();
    this.box = undefined;
  }
}
