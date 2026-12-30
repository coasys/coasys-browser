/**
 * What a person can do to a circle, drawn by the host and in the circle itself: write a field where it
 * stands, fill an empty circle, press an action on the rim. No form and no view is in between. What is
 * offered comes from the world, which has it from the `CAN` of the node; this file knows only the kinds
 * of value there are.
 */
import type { Param } from '../engine/can';
import type { Plane } from './plane';

/** Values asked for in one circle, one after the other, and where they go. */
export interface Ask {
  /** The circle it is asked in. */
  id: string;
  title: string;
  params: Param[];
  /** Start a new edit from the record, not from a cancelled or refused draft. */
  fresh?: boolean;
  /** What is there now, by field. */
  now: Record<string, unknown>;
  confirm?: string;
  /** Nothing is sent: this is there to be copied, and `hint` says what it is for. */
  copy?: string;
  hint?: string;
  secret?: boolean;
  /** What can be picked for a reference: `undefined` while it is on its way. */
  picks(param: Param, words: string): Picks | undefined;
  /** Sends it. The answer is a refusal that is known at once, or nothing. */
  send(values: Record<string, unknown>): string | undefined;
  /** It makes something new: when that is sent the camera goes back to where the new one will be. */
  makes?: boolean;
  /** It does something, and does not write a field: it is sent also with what was there from the start. */
  does?: boolean;
  /** What the button says that ends it, where “Keep” would be the wrong word. */
  go?: string;
  /** More to choose beside what is asked, over the button that ends it. It keeps what was chosen in it. */
  extra?: HTMLElement;
}
/** What can be picked, as far as it was asked for, and how many there are. */
export interface Picks { list: { value: string; label: string }[]; total: number }
export interface Rim { id: string; note: string; acts: (Ask & { danger: boolean })[] }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
/** How a file is chosen, set by who can: a program on this machine. The path is all that comes back. */
export const files: { pick?(how: 'open' | 'save', name: string): Promise<string> } = {};
/** A picture as it is kept: not larger than it is ever shown, so that everybody who meets the person can have it. */
async function small(file: File, most = 512): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const by = Math.min(1, most / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [Math.max(1, Math.round(bitmap.width * by)), Math.max(1, Math.round(bitmap.height * by))];
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.88);
}
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? '') === JSON.stringify(b ?? '');
/** Smaller circles are gone into first: there is no room to write in them. */
const ROOM = 130;
/** So long one reads that it is copied and what it does, then the box is gone. */
const COPIED = 3000;

export class Hands {
  private open?: { ask: Ask; box: HTMLElement; step: number; values: Record<string, unknown>; fill: () => void; over?: () => void };
  /** The one circle of the level that was pressed: what can be done with it stands under it. */
  private picked?: string;
  /** What was typed and not sent, by circle and field. A secret is never kept. */
  private drafts = new Map<string, unknown>();

  constructor(private plane: Plane, private world: { ask(path: string[]): Ask | undefined; rim(id: string): Rim | undefined; under?(level: string): Set<string>; kids?(level: string, id: string): { beside: boolean } | undefined; paper?(id: string): { x: number; y: number; w: number; h: number } | undefined }, private extra: (id: string) => HTMLElement | undefined = () => undefined) {
    plane.listeners.path.add(() => {
      this.shut();
      this.pick();
    });
    plane.listeners.states.add(() => this.rim());
  }

  /** A press on a circle: true when it was for writing. */
  press = (path: string[]): boolean => {
    const ask = this.world.ask(path);
    if (!ask) return this.choose(path);
    if (this.open?.ask.id === ask.id) return true;
    const here = path.length === this.plane.currentPath.length;
    if (!here && this.plane.sizeOf(path) < ROOM) void this.plane.go(path).then(() => this.edit(ask, path));
    else this.edit(ask, path);
    return true;
  };

  /** A press on a thing that is not written itself: it is the chosen one, until another is. */
  private choose(path: string[]): boolean {
    const id = path[path.length - 1];
    this.pick(path.length > this.plane.currentPath.length && id !== this.picked ? id : undefined);
    this.rim();
    return false;
  }
  /** Choose a thing without a press on it, or nothing. */
  choosing(id?: string): void {
    this.pick(id);
    this.rim();
  }
  get chosen(): string | undefined {
    return this.picked;
  }
  /** What is chosen says itself what can be done with it, somewhere else. */
  told: (id: string) => boolean = () => false;
  /** Another thing is chosen now, or none. */
  onPick?: (id?: string) => void;
  private pick(id?: string): void {
    const frame = (i: string) => this.plane.element([...this.plane.currentPath, i]);
    const was = this.picked;
    if (was) frame(was)?.classList.remove('picked');
    this.picked = id;
    this.plane.chosen = id;
    if (id) frame(id)?.classList.add('picked');
    if (id !== was) this.onPick?.(id);
  }
  /** Ask for something in a box that is not a circle: in the tray, or in a row beside the plane. */
  askIn(ask: Ask | undefined, box: HTMLElement, over: () => void): void {
    this.shut();
    if (!ask) return over();
    this.begin(ask, box, over);
  }

  private edit(ask: Ask, path: string[]): void {
    this.shut();
    const frame = this.plane.element(path);
    if (!frame) return;
    const box = el('div', 'edit');
    frame.append(box);
    frame.classList.add('editing');
    this.begin(ask, box);
  }
  /** When the last box closed because it was sent. Somebody who writes and presses Esc means the box, also when it is gone a moment before. */
  private shutAt = 0;
  /** Something else was done since: the next Esc is for that. */
  since(): void {
    this.shutAt = 0;
  }
  /** The browser's own questions keep the person's theme also inside a space that themes the window: this re-declares it on the box. */
  chrome?: (box: HTMLElement) => void;
  get justShut(): boolean {
    return Date.now() - this.shutAt < 1500;
  }
  private begin(ask: Ask, box: HTMLElement, over?: () => void): void {
    if (ask.fresh) for (const p of ask.params) this.drafts.delete(`${ask.id}>${p.name}`);
    this.chrome?.(box);
    const at = (this.open = { ask, box, step: 0, values: {}, fill: () => {}, over });
    box.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      this.leave();
    });
    if (ask.copy) this.copy();
    else if (ask.params.length) this.step();
    else if (ask.confirm) this.sure();
    else this.finish(at.values);
  }

  /** The next value, or all are there. */
  private step(): void {
    const at = this.open!;
    const p = at.ask.params[at.step];
    const key = `${at.ask.id}>${p.name}`;
    const had = this.drafts.get(key) ?? at.ask.now[p.name] ?? (p.many ? [] : '');
    const box = at.box;
    const count = at.ask.params.length > 1 ? ` · ${at.step + 1} of ${at.ask.params.length}` : '';
    const head = el('span', 'what', `${at.ask.makes ? `${at.ask.title}: ` : ''}${p.label}${count}`);
    const note = el('span', 'note', p.hint);
    const next = (value: unknown) => {
      if (p.required && (value === '' || (Array.isArray(value) && !value.length))) return void (note.textContent = `${p.label} is needed`);
      this.drafts.delete(key);
      at.values[p.name] = value;
      if (++at.step < at.ask.params.length) this.step();
      else if (at.ask.confirm) this.sure();
      else this.finish(at.values);
    };
    const keep = (value: unknown) => void (!p.secret && this.drafts.set(key, value));
    const choose = (list: { value: unknown; label: string }[]) => {
      const row = el('div', 'picks');
      for (const o of list) {
        const b = el('button', '', o.label);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(same(o.value, had)));
        b.onclick = () => next(o.value);
        row.append(b);
      }
      return row;
    };
    const none = p.required ? [] : [{ value: '', label: '–' }];
    at.fill = () => {};
    if (p.options.length && p.many) {
      const chosen = new Set([had].flat().filter((v) => v !== '').map(String));
      const row = el('div', 'picks');
      const go = el('button', 'go', at.step + 1 < at.ask.params.length ? 'Next' : at.ask.does ? at.ask.title : (at.ask.go ?? 'Keep'));
      go.type = 'button';
      go.onclick = () => next([...chosen]);
      for (const o of p.options) {
        const b = el('button', '', o.label);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(chosen.has(o.value)));
        b.onclick = () => (chosen.delete(o.value) || chosen.add(o.value), b.setAttribute('aria-pressed', String(chosen.has(o.value))));
        row.append(b);
      }
      box.replaceChildren(head, row, note, go);
    } else if (p.type === 'picture' || (p.type === 'file' && files.pick)) {
      const go = el('button', 'go', p.type === 'picture' ? 'Choose a picture' : p.file === 'open' ? 'Choose the file' : 'Choose where');
      go.type = 'button';
      if (p.type === 'picture') {
        const input = el('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.name = p.name;
        input.hidden = true;
        input.onchange = () => input.files?.[0] && void small(input.files[0]).then(next, () => (note.textContent = 'This file could not be read as a picture'));
        go.onclick = () => input.click();
        box.replaceChildren(head, note, input, go);
      } else {
        // One window at a time: a second press would answer the next question with this one's file.
        go.onclick = () => {
          if (go.disabled) return;
          go.disabled = true;
          void files.pick!(p.file === 'open' ? 'open' : 'save', p.file ?? '').then((path) => (path ? next(path) : (go.disabled = false)), () => (go.disabled = false));
        };
        box.replaceChildren(head, note, go);
      }
      // Among several values one goes on without choosing again.
      if (had && at.ask.params.length > 1) {
        const stay = el('button', '', 'Keep this one');
        stay.type = 'button';
        stay.onclick = () => next(had);
        box.append(stay);
      }
      if (!p.required) {
        const none = el('button', '', had ? 'Take it away' : 'None');
        none.type = 'button';
        none.onclick = () => next('');
        box.append(none);
      }
    } else if (p.options.length) box.replaceChildren(head, choose([...p.options, ...none]), note);
    else if (p.type === 'boolean') box.replaceChildren(head, choose([{ value: true, label: 'yes' }, { value: false, label: 'no' }, ...none]), note);
    else if (p.type === 'ref' && p.of) {
      // A reference is picked by name. A list is picked whole, then kept.
      let chosen = new Set<string>([had].flat().filter(Boolean).map(String));
      const find = el('input');
      find.placeholder = 'find';
      const row = el('div', 'picks');
      const done = el('button', 'go', 'Keep');
      done.type = 'button';
      done.onclick = () => next([...chosen]);
      at.fill = () => {
        const text = find.value.trim().toLowerCase();
        const got = at.ask.picks(p, text);
        const list = got?.list;
        const shown = (list ?? []).filter((o) => o.label.toLowerCase().includes(text)).slice(0, 12);
        row.replaceChildren(...[...shown, ...(p.many ? [] : none)].map((o) => {
          const b = el('button', '', o.label);
          b.type = 'button';
          b.setAttribute('aria-pressed', String(o.value !== '' && chosen.has(String(o.value))));
          b.onclick = () => {
            if (!p.many) return next(o.value);
            const v = String(o.value);
            if (!chosen.delete(v)) chosen.add(v);
            at.fill();
          };
          return b;
        }));
        const more = (got?.total ?? 0) - shown.length;
        note.textContent = !list ? 'loading' : more > 0 ? `${more} more: write to find them` : list.length ? '' : text ? 'none has these words' : 'there is none yet';
      };
      find.oninput = at.fill;
      // Enter takes the one that the words leave.
      find.onkeydown = (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        const left = [...row.querySelectorAll('button')].filter((b) => b.textContent !== '–');
        if (find.value.trim() && left.length === 1) left[0]!.click();
      };
      at.fill();
      box.replaceChildren(head, find, row, ...(p.many ? [done] : []), note);
      find.focus({ preventScroll: true });
      return;
    } else {
      const long = p.type === 'string' && !p.secret;
      const field = long ? el('textarea') : el('input');
      if (field instanceof HTMLInputElement) field.type = p.secret ? 'password' : p.type === 'time' ? 'datetime-local' : 'text';
      else field.rows = 1;
      if (p.type === 'number') field.inputMode = 'decimal';
      field.name = p.name;
      field.autocomplete = 'off';
      field.setAttribute('aria-label', p.label);
      const local = (v: unknown) => (p.type === 'time' && v ? new Date(new Date(String(v)).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : String(v));
      field.value = Array.isArray(had) ? had.join('\n') : local(had);
      const value = () => (p.many ? field.value.split('\n').map((s) => s.trim()).filter(Boolean) : p.type === 'time' && field.value ? new Date(field.value).toISOString() : p.secret ? field.value : field.value.trim());
      field.oninput = () => keep(value());
      field.onkeydown = (e) => {
        if (e.key !== 'Enter' || e.isComposing || ('shiftKey' in e && e.shiftKey)) return;
        e.preventDefault();
        next(value());
      };
      note.textContent = p.hint || (p.many ? 'one per line, Shift+Enter for the next' : '');
      const go = el('button', 'go', at.step + 1 < at.ask.params.length ? 'Next' : at.ask.does ? at.ask.title : (at.ask.go ?? 'Keep'));
      go.type = 'button';
      go.onclick = () => next(value());
      box.replaceChildren(head, field, note, ...(at.ask.extra && at.step + 1 === at.ask.params.length ? [at.ask.extra] : []), go);
      field.focus({ preventScroll: true });
      // A long text is written on with. An address, however long, is replaced by the next one that is pasted.
      if (!long || field.value.length < 60 || !/\s/.test(field.value)) field.select();
      return;
    }
    box.querySelector('button')?.focus({ preventScroll: true });
  }

  /** Something to give to somebody else: it is shown whole, so that one sees what one gives. */
  private copy(): void {
    const { ask, box } = this.open!;
    box.classList.add('copying');
    const field = el('input');
    field.readOnly = true;
    field.value = ask.copy!;
    field.name = 'copy';
    field.setAttribute('aria-label', ask.title);
    const note = el('span', 'note', ask.hint);
    const row = el('div', 'picks');
    const [go, shut] = [el('button', 'go', 'Copy'), el('button', '', 'Close')];
    go.type = shut.type = 'button';
    go.onclick = () => void navigator.clipboard.writeText(ask.copy!).then(() => { note.textContent = `Copied. ${ask.hint}`; setTimeout(() => this.open?.box === box && box.contains(note) && this.leave(), COPIED); }, () => (field.select(), (note.textContent = 'This page may not copy: it is selected, press Ctrl+C')));
    shut.onclick = () => this.leave();
    row.append(go, shut);
    box.replaceChildren(el('span', 'what', ask.title), field, note, row);
    go.focus({ preventScroll: true });
  }

  /** Asked by the host, in the place where the action was. */
  private sure(): void {
    const { ask, box, values } = this.open!;
    // The question names what was chosen, in the words it was chosen by. What is secret is never drawn: dots.
    const named = ask.confirm!.replace(/\{(\w+)\}/g, (all, k: string) => { const p = ask.params.find((x) => x.name === k); return p ? (p.secret ? '•••' : [values[k] ?? []].flat().filter(Boolean).map((v) => p.options.find((o) => o.value === v)?.label ?? String(v)).join(', ') || 'nothing else') : all; });
    const row = el('div', 'picks');
    const yes = el('button', 'danger', ask.title);
    const no = el('button', '', 'No');
    yes.type = no.type = 'button';
    yes.onclick = () => this.finish(this.open!.values);
    no.onclick = () => this.leave();
    row.append(yes, no);
    box.replaceChildren(el('span', 'ask', named), row);
    no.focus({ preventScroll: true });
  }

  private finish(values: Record<string, unknown>): void {
    const { ask, box } = this.open!;
    // Nothing changed: nothing is sent.
    if (ask.params.length && !ask.makes && !ask.does && !ask.confirm && !ask.secret && ask.params.every((p) => same(values[p.name], ask.now[p.name]))) return this.leave();
    const no = ask.send(values);
    if (no) {
      // Known at once: the values stay, and it is said where it was asked.
      for (const p of ask.params) if (!p.secret) this.drafts.set(`${ask.id}>${p.name}`, values[p.name]);
      if (!ask.params.length) return void box.replaceChildren(el('span', 'note', no));
      this.open!.step = 0;
      this.step();
      box.querySelector('.note')!.textContent = no;
      return;
    }
    this.leave(true);
  }
  /** What was sent and refused comes back to where it was typed. */
  keep(id: string, values: Record<string, unknown>, params: Param[]): void {
    for (const p of params) if (!p.secret) this.drafts.set(`${id}>${p.name}`, values[p.name]);
  }

  private leave(sent = false): void {
    const { ask, over } = this.open ?? {};
    if (sent) this.shutAt = Date.now();
    this.shut();
    this.rim();
    if (over) return over();
    // A circle one went into only to write in it is left again.
    if (ask && this.plane.current === ask.id && (sent || ask.makes || !this.plane.hasInside(ask.id))) void this.plane.out();
  }
  private shut(): void {
    this.open?.box.closest('.frame')?.classList.remove('editing');
    this.open?.box.remove();
    this.open = undefined;
  }
  /** The data is another: what can be picked may be there now, and the rim may offer something else. */
  look(): void {
    this.open?.fill();
    this.rim();
  }

  private shown = '';
  /** The actions of the circle one is in, on its lower rim. */
  private rim(): void {
    const id = this.plane.current;
    const here = this.picked && this.plane.where(this.picked);
    if (this.picked && !here) this.picked = undefined;
    if (here && this.told(this.picked!)) {
      if (!(this.open && this.plane.over.contains(this.open.box))) this.shown = '', this.plane.over.replaceChildren();
      return;
    }
    const chosen = here ? this.world.rim(this.picked!) : undefined;
    // Of the level itself "Invite" is in the bar, and not here too.
    const own = here ? undefined : this.world.rim(id);
    const acts = own?.acts.filter((a) => a.id !== `${id}/!invite`) ?? [];
    const rim = here ? chosen : own && (acts.length || own.note) ? { ...own, acts } : undefined;
    const over = this.plane.over;
    const corner = this.plane.corner();
    const now = JSON.stringify([corner, id, here, rim?.note, rim?.acts.map((a) => [a.title, a.confirm, a.copy])]);
    const more = here ? this.extra(this.picked!) : undefined;
    if (now === this.shown && !more && (!rim || over.firstChild)) return;
    // A question that is open there stays.
    if (this.open && over.contains(this.open.box)) return;
    this.shown = now;
    over.replaceChildren();
    if (!rim && !more) return;
    const row = el('div', here ? 'rim next' : 'rim');
    // Under the thing it is about; of the level itself, under the sheet or at the bottom.
    const under = (x: number, y: number) => `left:calc(var(--d) * ${x});top:calc(var(--d) * ${y})`;
    const sheet = here ? undefined : this.world.paper?.(id);
    // Over it, where something stands right under it.
    if (here && this.world.under?.(id).size && this.world.kids?.(id, this.picked!)?.beside) row.style.cssText = under(here.x, here.y - (here.d * (here.r ?? 1)) / 2), row.classList.add('above');
    else if (here) row.style.cssText = under(here.x, here.y + (here.d * (here.r ?? 1)) / 2);
    else if (sheet) row.style.cssText = under(sheet.x, sheet.y + sheet.h / 2), row.classList.add('of-sheet');
    else row.style.cssText = `--cx:${corner.x}px;--cy:${corner.y}px`;
    if (more) row.append(more);
    if (!rim) return void over.append(row);
    for (const act of rim.acts) {
      const b = el('button', act.danger ? 'danger' : '', act.title);
      b.type = 'button';
      b.dataset.act = act.title;
      b.onclick = () => {
        this.shut();
        const box = el('div', 'edit rim-ask');
        box.style.cssText = row.style.cssText;
        row.replaceWith(box);
        this.shown = '';
        this.begin(act, box);
      };
      row.append(b);
    }
    if (rim.note) row.append(el('span', 'note', rim.note));
    over.append(row);
  }
}
