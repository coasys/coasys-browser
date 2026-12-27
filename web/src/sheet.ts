/**
 * A place as a page: what is in it on the left, by section, and on the right what was picked, with its own fields, what is
 * in it and what can be done. Made from the description and the CAN of the place and from nothing else, so a field or a
 * list that is new there is here. The node behind the gear is drawn with it. A list may have a view of its own, a tree;
 * then that is drawn first, and the plain page is one press away.
 */
import type { Inside } from './describe';
import type { Ask } from './hands';
import type { About, Levels } from './levels';
import { Lines } from './lines';
import { clip, titleOf, waiting } from './names';
import { el, rows } from './panel';
import { part, textOf, type Tree } from './tree';

export interface SheetHost {
  open(source: string, address: string): Tree | null;
  /** Draw a question into a box. */
  ask(ask: Ask | undefined, box: HTMLElement, over: () => void): void;
  /** The view for a kind of thing, and a way to draw it over one thing. */
  view(kind: string): string | undefined;
  mount(view: string, source: string, address: string, el: HTMLElement): { look(): void; dispose(): void };
}
/** Asked again this often while it is looked at, for what grows. */
const AGAIN = 1500;

export class Sheet {
  private nav = el('nav');
  private main = el('main');
  private at: { source: string; name: string };
  private plain = new Set<string>();
  private lines = new Map<string, Lines>();
  private drawn = '';
  private view?: { key: string; el: HTMLElement; it: { look(): void; dispose(): void } };
  private timer = 0;
  private words = '';

  /** `sources` are drawn below each other in the list: the place itself, and what belongs to it but is another source. */
  constructor(private world: Levels, private host: SheetHost, private sources: string[], el_: HTMLElement) {
    this.at = { source: sources[0], name: '' };
    const box = el('div', 'sheet');
    box.append(this.nav, this.main);
    el_.append(box);
    this.look();
    world.heard.add(this.look);
  }
  setLive(on: boolean): void {
    clearInterval(this.timer);
    if (!on) return;
    this.look();
    this.timer = window.setInterval(() => this.lines.size && this.look(), AGAIN);
  }
  dispose(): void {
    clearInterval(this.timer);
    this.world.heard.delete(this.look);
    this.view?.it.dispose();
  }
  /** Somebody chose something on the left. */
  go(source: string, name: string): void {
    this.at = { source, name };
    this.drawn = this.words = '';
    this.lines.clear();
    this.look();
    this.main.scrollTop = 0;
  }

  look = (): void => {
    this.list();
    // What somebody writes in stays until that is over.
    if (this.main.querySelector('.edit')) return;
    const { source, name } = this.at;
    const d = this.world.about(source, name);
    const tree = this.host.open(source, name);
    if (!d || !tree) return;
    const now = JSON.stringify([name, tree, [...this.plain], this.words]);
    // Only the lines are others: nothing else is drawn again.
    if (now !== this.drawn) {
      const growing = JSON.stringify([name, strip(tree), [...this.plain], this.words]);
      if (growing !== this.last) this.draw(source, name, tree);
      this.last = growing;
      this.drawn = now;
    }
    for (const [key, l] of this.lines) {
      const [a, f] = key.split('|');
      const t = this.host.open(source, a);
      const v = t && part(t, f);
      if (v) l.set(v[3].map((x) => String(x[1])));
    }
    this.view?.it.look();
  };
  private last = '';

  private list(): void {
    const parts: Node[] = [];
    for (const source of this.sources) {
      const d = this.world.about(source, '');
      if (!d) continue;
      const item = (name: string, label: string, note = '') => {
        const b = el('button', '', label);
        b.type = 'button';
        b.dataset.go = `${source}|${name}`;
        if (this.at.source === source && this.at.name === name) b.setAttribute('aria-current', 'true');
        if (note) b.append(el('span', '', note));
        b.onclick = () => this.go(source, name);
        return b;
      };
      parts.push(item('', d.name));
      const by = new Map<string, Inside[]>();
      for (const i of d.inside) by.set(i.section, [...(by.get(i.section) ?? []), i]);
      const home = this.host.open(source, '');
      const count = (i: Inside) => { const g = i.one ? undefined : home?.[3].find((x) => x[0] === 'GROUP' && textOf(x, 'NAME') === i.name); return g && part(g, 'COUNT') ? String(part(g, 'COUNT')![1]) : ''; };
      for (const [section, list] of by) {
        if (section) parts.push(el('span', 'what', section));
        for (const i of list) parts.push(item(i.name, i.label, count(i)));
      }
    }
    const now = parts.map((p) => (p as HTMLElement).outerHTML).join('');
    if (now === this.listed) return;
    this.listed = now;
    this.nav.replaceChildren(...parts);
  }
  private listed = '';

  private draw(source: string, name: string, tree: Tree): void {
    const d = this.world.about(source, name)!;
    const top = this.main.scrollTop;
    this.lines.clear();
    this.view?.it.dispose();
    this.view = undefined;
    const out: Node[] = [el('h1', '', d.kind === 'GROUP' ? d.label : d.name)];
    if (d.whatFor) out.push(el('p', '', `${d.whatFor}.`.replace(/\.\.$/, '.')));
    // The views for things of a node are those that came with this browser, and only for one's own node.
    const foreign = this.world.foreign(source);
    if (foreign) out.push(el('p', 'note', 'This is not your node: it can only be read here.'));
    const why = waiting(tree);
    const view = name && !foreign ? this.host.view(name) : undefined;
    const records = tree[3].filter((r) => r[0] === 'RECORD');
    if (view && records.length) {
      const b = el('button', 'link', this.plain.has(name) ? 'As its own view' : 'As a plain list');
      b.type = 'button';
      b.dataset.plain = name;
      b.onclick = () => (this.plain.has(name) ? this.plain.delete(name) : this.plain.add(name), this.look());
      out.push(b);
    }
    if (why) out.push(el('p', why === 'loading' ? 'for' : 'note', why === 'loading' ? 'loading' : `${why}.`));
    if (view && records.length && !this.plain.has(name)) {
      const box = el('div', 'own');
      out.push(box, this.deeds(`${source}|${coded(String(records[0][1]))}`));
      this.main.replaceChildren(...out);
      this.view = { key: name, el: box, it: this.host.mount(view, source, String(records[0][1]), box) };
      return;
    }
    const one = this.world.about(source, '')?.inside.find((i) => i.name === name)?.one;
    if (d.kind !== 'GROUP') out.push(...this.thing(`${source}|${coded(name)}`));
    else if (one) for (const r of records) out.push(...this.thing(`${source}|${coded(String(r[1]))}`));
    else {
      out.push(this.deeds(`${source}|${coded(name)}`));
      for (const r of records) {
        const box = el('details', 'thing');
        box.append(el('summary', '', clip(titleOf(r), 120)));
        // Drawn when somebody opens it: a list may be long.
        box.addEventListener('toggle', () => box.open && box.childElementCount === 1 && box.append(...this.thing(`${source}|${coded(String(r[1]))}`)));
        out.push(box);
      }
      if (!records.length && !why) out.push(el('p', 'for', 'There is none.'));
    }
    if (d.kept) out.push(el('p', 'for', `The rules are kept by ${this.world.panel(`${source}|`)?.kept?.who ?? d.kept.by}. ${d.kept.what}`));
    const missing = (d.each ?? d).missing;
    if (missing.length) out.push(el('p', 'for', `Not said here: ${missing.join('; ')}.`));
    this.main.replaceChildren(...out);
    this.main.scrollTop = top;
  }

  /** One thing: its fields by section, then what can be done with it. */
  private thing(id: string): Node[] {
    const p = this.world.panel(id);
    if (!p) return [];
    const address = this.world.at(id)?.address ?? '';
    const by = new Map<string, About['fields']>();
    const out: Node[] = [];
    const many = p.fields.length > 12;
    const w = this.words.toLowerCase();
    if (many) {
      const find = el('input', 'find');
      find.placeholder = 'Find a setting';
      find.value = this.words;
      find.setAttribute('aria-label', 'Find');
      find.oninput = () => { this.words = find.value; this.look(); this.main.querySelector<HTMLInputElement>('.find')?.focus(); };
      out.push(find);
    }
    for (const f of p.fields) if (!w || `${f.label} ${f.whatFor} ${f.section}`.toLowerCase().includes(w)) by.set(f.section, [...(by.get(f.section) ?? []), f]);
    for (const [section, fields] of [...by].sort(([a], [b]) => a.localeCompare(b))) {
      if (section) out.push(el('h2', '', section));
      const lines = fields.filter((f) => f.type === 'lines');
      out.push(rows(fields.filter((f) => f.type !== 'lines'), (field, row) => {
        const box = el('div', 'edit');
        row.append(box);
        row.classList.add('writing');
        this.host.ask(this.world.ask([field]), box, () => (box.remove(), row.classList.remove('writing'), (this.last = this.drawn = ''), this.look()));
      }));
      for (const f of lines) {
        const l = new Lines();
        this.lines.set(`${address}|${f.name}`, l);
        out.push(el('span', 'what', f.label), l.el);
      }
    }
    return [...out, this.deeds(id)];
  }
  /** Every action as a button. What it needs is asked for under it, and what it says it wants to be asked. */
  private deeds(id: string): HTMLElement {
    const row = el('div', 'deeds');
    for (const act of this.world.deeds(id)) {
      const b = el('button', act.danger ? 'danger' : '', act.title);
      b.type = 'button';
      b.dataset.act = act.title;
      b.onclick = () => {
        const box = el('div', 'edit');
        row.after(box);
        this.host.ask(act, box, () => (box.remove(), (this.last = this.drawn = ''), this.look()));
      };
      row.append(b);
    }
    const note = this.world.noteOf(id);
    if (note) row.append(el('span', 'note', note));
    return row;
  }
}
const coded = (a: string): string => a.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
/** A tree without its long lists of text: they are drawn by themselves. */
const strip = (t: Tree): Tree => [t[0], t[1], t[2], t[3].length > 20 && t[3].every((c) => c[0] === 'VALUE') ? [] : t[3].map(strip)];
