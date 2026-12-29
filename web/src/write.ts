/**
 * Writing things with the keys. A box stands by what the new thing will hang on: Enter keeps it and opens the next beside it, Tab keeps
 * it and goes one deeper, Esc keeps what stands in the box and ends. What was just written may not be there yet when the next one is kept below it: then that one waits
 * for it. Which kind goes below which is said by the kinds themselves (`hang.ts`); nothing here knows one.
 */
import type { Ask } from './hands';
import type { BarKind, Hang } from './hang';
import { tintOf } from './look';

/** What a new thing hangs on: a thing that is there, or is on its way. */
export interface Up {
  /** Its id once it is there; empty when it did not come to be. */
  id: Promise<string>;
  /** The id, as soon as it is known. */
  known?: string;
  kind: string;
  name: string;
}
export interface Written extends Up { up?: Up }

export interface WriterHost {
  hang: Hang;
  /** Ask with the browser's own boxes, for what needs more than one line. */
  ask(ask: Ask, box: HTMLElement, over: () => void): void;
  /** Where on the screen a thing stands, and the part of the window where a box may stand. */
  place(id: string): { x: number; y: number; r: number } | undefined;
  room(): { left: number; top: number; right: number; bottom: number };
  /** Something new was made here: it can be taken back. */
  made(id: string, name: string): void;
  say(text: string): void;
  /** It is over. `last` is what was written last, when something was. */
  ended(last: Written | undefined, how: 'esc' | 'away'): void;
  phone(): boolean;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
/** So long a thing that is on its way is waited for. */
const WAIT = 20_000;

interface Spec {
  kind: BarKind;
  up?: Up;
  /** Where the box stands, when somebody pressed there. */
  at?: [number, number];
}

export class Writer {
  /** A box for writing (`edit`) only while it is open: else there is none. */
  readonly el = el('div', 'writer');
  readonly line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private spec?: Spec;
  private last?: Written;
  /** The one written just before, at the same place: an empty box goes below it with Tab. */
  private before?: Written;
  private field?: HTMLTextAreaElement;
  private drafts = new Map<string, string>();
  private spot?: [number, number];

  constructor(private host: WriterHost) {
    this.el.hidden = true;
    this.line.classList.add('writer-line');
    this.line.setAttribute('aria-hidden', 'true');
    this.line.append(document.createElementNS('http://www.w3.org/2000/svg', 'line'));
    addEventListener('pointerdown', (e) => {
      if (this.open && e.target instanceof Node && !this.el.contains(e.target)) this.end('away');
    }, true);
  }
  get open(): boolean {
    return !this.el.hidden;
  }

  /** Write a new thing of a kind, on `up` or on nothing. */
  begin(spec: Spec): void {
    if (this.open) this.end('away');
    this.last = this.before = undefined;
    this.spec = spec;
    this.spot = spec.at;
    this.draw();
  }

  /** Change the words of a thing: the browser's own box, where the thing is. */
  change(id: string, ask: Ask): void {
    if (this.open) this.end('away');
    this.spec = this.last = this.before = undefined;
    this.spot = undefined;
    this.el.replaceChildren();
    delete this.el.dataset.tint;
    this.show();
    this.line.style.display = 'none';
    this.position(id);
    this.asked(ask);
  }
  /** A box of its own each time: what the last one listened for goes with it. */
  private asked(ask: Ask): void {
    const box = el('div', 'asked');
    this.el.replaceChildren(box);
    this.host.ask(ask, box, () => this.shut());
  }

  private key(): string {
    const s = this.spec!;
    return `${s.up?.known ?? s.up?.name ?? ''}|${s.kind.key}`;
  }

  private draw(note = ''): void {
    const spec = this.spec!;
    const { kind, up } = spec;
    const ask = kind.ask();
    this.el.dataset.tint = tintOf(kind.hue);
    this.show();
    // More than one value, or not words: the browser asks for them one after the other, and that is one thing made.
    const one = ask.params.length === 1 && ask.params[0]!.type === 'string' && !ask.params[0]!.options.length && !ask.params[0]!.many && !ask.confirm;
    if (!one) {
      this.el.replaceChildren();
      this.position(up?.known);
      this.field = undefined;
      return this.asked(this.bound(spec, ask));
    }
    const p = ask.params[0]!;
    const head = el('span', 'what', up ? `${kind.label} below “${up.name}”` : `New ${kind.label.toLowerCase()}`);
    const field = el('textarea');
    field.rows = 1;
    field.name = p.name;
    field.autocomplete = 'off';
    field.placeholder = p.hint;
    field.setAttribute('aria-label', `${head.textContent}: ${p.hint || p.label}`);
    field.value = this.drafts.get(this.key()) ?? '';
    field.oninput = () => this.drafts.set(this.key(), field.value);
    field.onkeydown = (e) => this.typed(e);
    const keys = el('span', 'keys');
    const press = (kbd: string, words: string, phone: string, run: () => void, cls = '') => {
      const b = el('button', cls);
      b.type = 'button';
      b.dataset.key = kbd;
      b.append(el('kbd', '', kbd), el('span', 'on-desk', ` ${words}`), el('span', 'on-phone', phone));
      // The field keeps the focus, and with it the keys of the phone.
      b.onpointerdown = (e) => e.preventDefault();
      b.onclick = run;
      keys.append(b);
    };
    press('Enter', 'one more', 'Keep, one more', () => this.keep('beside'), 'go');
    press('Tab', 'below it', 'Below it', () => this.keep('below'));
    press('Esc', 'done', 'Done', () => this.done());
    const said = el('span', 'note', note);
    said.setAttribute('role', 'status');
    this.el.replaceChildren(head, field, keys, said);
    this.field = field;
    this.position(up?.known);
    field.focus({ preventScroll: true });
    if (up && !up.known) void up.id.then((id) => { if (id && this.spec?.up === up) this.position(id); });
  }

  /** The browser's own box, sending on the right thing. */
  private bound(spec: Spec, ask: Ask): Ask {
    return {
      ...ask,
      send: (values) => {
        const words = String(Object.values(values).find((v) => typeof v === 'string' && v) ?? spec.kind.label);
        this.last = this.make(spec, values, words);
        return undefined;
      },
    };
  }

  private typed(e: KeyboardEvent): void {
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      return this.done();
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      this.keep('beside');
    } else if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      this.keep('below');
    }
  }

  /** Keep what is written, and go on beside it or below it. */
  private keep(how: 'beside' | 'below'): void {
    const spec = this.spec!;
    const words = this.field!.value.trim();
    const ask = spec.kind.ask();
    if (!words && how === 'beside') return this.draw(`${ask.params[0]!.label} is needed`);
    // With nothing written, Tab takes the one that was just kept as what the next one hangs on.
    const under = words ? this.send() : this.before;
    if (how === 'below') {
      if (!under) return this.draw(`${ask.params[0]!.label} is needed`);
      const kind = this.host.hang.below(under.kind, under.known);
      if (!kind) return this.draw(`Nothing can be put below a ${this.host.hang.label(under.kind).toLowerCase()}`);
      this.spec = { kind, up: under };
      this.before = undefined;
      this.spot = undefined;
    } else {
      this.before = under;
      this.spec = { kind: spec.kind, up: spec.up };
    }
    this.draw();
  }

  /** Esc, and “done”: what stands in the box is kept. An empty box only ends. */
  private done(): void {
    if (this.field?.value.trim()) this.send();
    this.end('esc');
  }

  private send(): Written {
    const spec = this.spec!;
    const words = this.field!.value.trim();
    this.drafts.delete(this.key());
    this.field!.value = '';
    const name = spec.kind.ask().params[0]!.name;
    this.host.hang.used(spec.up?.kind, spec.kind.key);
    return (this.last = this.make(spec, { [name]: words }, words));
  }

  /** Send it. What it hangs on is waited for. */
  private make(spec: Spec, values: Record<string, unknown>, words: string): Written {
    let done!: (id: string) => void;
    const id = new Promise<string>((ok) => (done = ok));
    const it: Written = { id, kind: spec.kind.key, name: words, up: spec.up };
    const key = `${spec.up?.known ?? spec.up?.name ?? ''}|${spec.kind.key}`;
    const refused = (why: string) => {
      this.host.say(`“${words}”: ${why}`);
      // The words come back to where they were written.
      this.drafts.set(key, words);
      if (this.field && !this.field.value && this.key() === key) this.field.value = words;
      done('');
    };
    const made = (address: string) => {
      it.known = this.host.hang.idOf(address);
      done(it.known);
      this.host.made(it.known, words);
    };
    const up = spec.up;
    const go = (to: string): void => {
      const no = this.host.hang.send(to, spec.kind, values, made, refused);
      if (no) refused(no);
    };
    if (!up) go('');
    else if (up.known) go(up.known);
    else {
      const slow = setTimeout(() => refused(`“${up.name}” is not there yet`), WAIT);
      void up.id.then((to) => {
        clearTimeout(slow);
        if (to) go(to);
        else refused(`“${up.name}” was not kept`);
      });
    }
    return it;
  }

  /** By what it hangs on, or where somebody pressed; always inside the free part of the window. */
  private position(up: string | undefined): void {
    this.line.style.display = 'none';
    if (this.host.phone()) return void (this.el.style.cssText = '');
    const at = up ? this.host.place(up) : undefined;
    const r = this.host.room();
    const [w, h] = [this.el.offsetWidth || 320, this.el.offsetHeight || 130];
    // Beside what it hangs on, and never over it; by itself where somebody pressed, or low in the middle.
    let [x, y]: [number, number] = at ? [at.x + at.r + 40 + w / 2, at.y + at.r + 30] : this.spot ?? [(r.left + r.right) / 2, r.bottom - h / 2 - 20];
    // Where there is no room at the right of it, the box stands at its left.
    if (at && x + w / 2 > r.right - 8) x = at.x - at.r - 40 - w / 2;
    x = Math.max(r.left + w / 2 + 8, Math.min(r.right - w / 2 - 8, x));
    y = Math.max(r.top + h / 2 + 8, Math.min(r.bottom - h / 2 - 8, y));
    this.el.style.cssText = `left:${x}px;top:${y}px`;
    this.tie();
  }
  /** The line to what it hangs on goes with the map. */
  tie(): void {
    const up = this.open && !this.host.phone() ? this.spec?.up?.known : undefined;
    const at = up ? this.host.place(up) : undefined;
    const box = at && this.el.getBoundingClientRect();
    if (!at || !box) return void (this.line.style.display = 'none');
    const to = [Math.max(box.left, Math.min(box.right, at.x)), Math.max(box.top, Math.min(box.bottom, at.y))];
    const d = Math.hypot(to[0]! - at.x, to[1]! - at.y);
    if (d <= at.r + 4) return void (this.line.style.display = 'none');
    this.line.style.display = '';
    const l = this.line.firstElementChild!;
    const k = (at.r + 3) / d;
    for (const [n, v] of [['x1', at.x + (to[0]! - at.x) * k], ['y1', at.y + (to[1]! - at.y) * k], ['x2', to[0]!], ['y2', to[1]!]] as const) l.setAttribute(n, v.toFixed(1));
  }

  private show(): void {
    this.el.hidden = false;
    this.el.classList.add('edit');
  }
  private shut(): void {
    this.el.hidden = true;
    this.el.classList.remove('edit');
    this.el.replaceChildren();
    this.line.style.display = 'none';
    this.spec = undefined;
    this.field = undefined;
  }
  end(how: 'esc' | 'away'): void {
    if (!this.open) return;
    const last = this.last;
    this.shut();
    this.host.ended(last, how);
  }
}
