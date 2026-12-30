/**
 * The first time: a person is led through what makes the program theirs, one thing on the screen at a time. Which steps
 * there are, what each is about and when it is over is a tree (`GUIDE`), and what is on a step is a place like any other:
 * its actions as doors, or its fields as a form, or the view it has of its own. Nothing here knows what a step is about.
 */
import './guide.css';

import { offered } from '../engine/can';
import { coded, type Levels } from '../workspace/levels';
import { el, rows } from '../panels/panel';
import type { SheetHost } from '../panels/sheet';
import { part, textOf, type Tree } from '../engine/tree';

const KEEP = 'guide';

export class Guide {
  readonly el = el('div', 'guide');
  private now = 0;
  private drawn = '';
  private view?: { step: string; el: HTMLElement; it: { look(): void; dispose(): void } };
  private over: boolean;

  /** `node` is the source a step without one is about, once there is one. */
  constructor(private world: Levels, private host: SheetHost, private from: [string, string], private node: () => string | undefined, private gone: () => void) {
    // A question can open below the edge of the window, and grows with each answer.
    new MutationObserver(() => this.el.querySelector('.edit')?.scrollIntoView({ block: 'nearest' })).observe(this.el, { childList: true, subtree: true });
    this.over = localStorage.getItem(KEEP) === 'over';
    this.now = Number(localStorage.getItem(KEEP)) || 0;
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Setting up');
    this.world.heard.add(this.look);
  }
  get open(): boolean {
    return !this.el.hidden;
  }
  /** Once more, from the first step. */
  again = (): void => {
    this.over = false;
    this.go(0);
  };
  private go(to: number): void {
    this.now = to;
    this.drawn = '';
    localStorage.setItem(KEEP, String(to));
    this.look();
    this.el.querySelector<HTMLElement>('h1')?.focus();
  }
  private end(): void {
    this.over = true;
    localStorage.setItem(KEEP, 'over');
    this.look();
    this.gone();
  }

  look = (): void => {
    const steps = this.over ? [] : (this.host.open(...this.from)?.[3] ?? []).filter((s) => s[0] === 'STEP');
    const node = this.node();
    this.el.hidden = !steps.length || !node;
    if (this.el.hidden) {
      this.view?.it.dispose();
      this.view = undefined;
      this.el.replaceChildren();
      this.drawn = '';
      return;
    }
    // Somebody writes: it is drawn again when that is over.
    if (this.el.querySelector('.edit')) return;
    const step = steps[Math.min(this.now, steps.length - 1)];
    const name = textOf(step, 'NAME')!;
    const [source, address] = textOf(step, 'AT')!.split('|');
    const at = source || node!;
    // Asked for by its group: that is what reads it.
    this.host.open(at, address.split('/')[0]);
    const thing = this.host.open(at, address);
    const id = `${at}|${coded(address)}`;
    const view = this.host.view(address.split('/')[0]);
    const more = this.follows(step, thing, node!);
    const seen = JSON.stringify([name, steps.length, more && this.host.open(more.source, more.address), thing && (view ? [part(thing, 'CAN'), part(thing, 'LAST'), this.isDone(step, thing)] : thing), this.world.pending]);
    if (seen !== this.drawn) this.draw(steps, step, thing, at, address, id, view), (this.drawn = seen);
    this.view?.it.look();
  };
  /** What is asked for on the same page, once the step itself is over. */
  private follows(step: Tree, thing: Tree | null, node: string): { source: string; address: string; id: string } | undefined {
    const then = part(step, 'THEN');
    if (!then || !thing || !this.isDone(step, thing)) return undefined;
    const [source, address] = String(then[1]).split('|');
    const at = source || node;
    this.host.open(at, address.split('/')[0]);
    return { source: at, address, id: `${at}|${coded(address)}` };
  }
  private isDone(step: Tree, thing: Tree | null): boolean {
    const done = part(step, 'DONE')!;
    const value = thing ? textOf(thing, String(done[1])) : undefined;
    return done[3].length ? done[3].some((v) => String(v[1]) === value) : Boolean(value);
  }
  private draw(steps: Tree[], step: Tree, thing: Tree | null, source: string, address: string, id: string, view?: string): void {
    const n = steps.indexOf(step);
    const last = n === steps.length - 1;
    const head = el('div', 'steps', `${n + 1} of ${steps.length}`);
    for (const s of steps) { const dot = el('i'); dot.dataset.on = String(steps.indexOf(s) <= n); head.append(dot); }
    const title = el('h1', '', textOf(step, 'LABEL'));
    title.tabIndex = -1;
    const box = el('section', 'step');
    box.dataset.step = textOf(step, 'NAME')!;
    box.append(head, title, el('p', 'lead', textOf(step, 'WHAT_FOR')));
    const said = part(thing ?? step, 'REFUSAL');
    const ready = thing && !part(thing, 'PENDING') && !said;
    const done = Boolean(ready && this.isDone(step, thing));
    if (!ready) box.append(el('p', 'for', said ? `${textOf(said, 'WHAT')}.` : 'One moment…'));
    if (ready && view) {
      if (this.view?.step !== id) {
        this.view?.it.dispose();
        const own = el('div', 'own');
        this.view = { step: id, el: own, it: this.host.mount(view, source, address, own, () => {}) };
      }
      box.append(this.view.el);
    } else {
      this.view?.it.dispose();
      this.view = undefined;
    }
    if (ready) {
      const wanted = step[3].filter((d) => d[0] === 'DEED').map((d) => String(d[1]));
      const p = this.world.panel(id);
      if (!view && p) {
        const list = p.fields.filter((f) => (wanted.length ? f.value : f.write));
        const none = wanted.length > 0 && !done && offered(thing!).some((a) => wanted.includes(a.name));
        if (list.length && !none) box.append(rows(list, (field, row) => this.write(field, row)));
      }
      if (wanted.length) box.append(this.doors(id, thing!, wanted, Boolean(view)));
      const last = part(thing!, 'LAST');
      const result = last && textOf(last, 'RESULT');
      if (result) box.append(el('p', 'result', result));
      const note = this.world.noteOf(id);
      if (note) { const p = el('p', 'note', note); p.setAttribute('role', 'alert'); box.append(p); }
    }
    const then = this.follows(step, thing, this.node()!);
    const it = then && this.host.open(then.source, then.address);
    const about = then && it && !part(it, 'PENDING') ? this.world.panel(then.id) : undefined;
    if (about) {
      const known = textOf(it!, String(part(part(step, 'THEN')!, 'DONE')![1]));
      box.append(el('h2', '', about.name), el('p', 'lead', known ? 'This is how others know you.' : `${about.whatFor}. There is no name yet: write one now, or later.`), rows(about.fields.filter((f) => f.write), (field, row) => this.write(field, row)));
    }
    const foot = el('div', 'foot');
    const next = el('button', done ? 'pri' : '', done ? (last ? 'Done' : 'Go on') : textOf(step, 'SKIP'));
    next.type = 'button';
    next.dataset.guide = 'next';
    // What was asked for on this page already is not asked again.
    const skip = then && steps[n + 1] && textOf(steps[n + 1], 'AT') === String(part(step, 'THEN')![1]) ? 2 : 1;
    next.onclick = () => (last ? this.end() : this.go(n + skip));
    foot.append(next);
    if (n) {
      const back = el('button', 'link', 'Back');
      back.type = 'button';
      back.onclick = () => this.go(n - 1);
      foot.prepend(back);
    }
    box.append(foot);
    this.el.replaceChildren(box);
  }
  /** What can be done, large, with what each is for. */
  private doors(id: string, thing: Tree, wanted: string[], small: boolean): HTMLElement {
    const list = el('div', small ? 'deeds' : 'doors');
    const can = offered(thing);
    const asks = new Map(this.world.deeds(id).map((d) => [d.title, d]));
    for (const w of wanted) {
      const a = can.find((x) => x.name === w);
      const ask = a && asks.get(a.label);
      if (!a || !ask) continue;
      const b = el('button', '', small ? a.label : '');
      b.type = 'button';
      b.dataset.act = a.label;
      if (!small) b.append(el('b', '', a.label), el('span', '', a.hint));
      b.onclick = () => {
        const box = el('div', 'edit');
        list.after(box);
        this.host.ask(ask, box, () => (box.remove(), (this.drawn = ''), this.look()));
      };
      list.append(b);
    }
    return list;
  }
  private write(field: string, row: HTMLElement): void {
    const box = el('div', 'edit');
    row.append(box);
    row.classList.add('writing');
    this.host.ask(this.world.ask([field]), box, () => (box.remove(), row.classList.remove('writing'), (this.drawn = ''), this.look()));
  }
}
