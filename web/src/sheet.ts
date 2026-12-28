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
  mount(view: string, source: string, address: string, el: HTMLElement, go: (name: string) => void): { look(): void; dispose(): void };
}
/** Asked again this often while it is looked at, for what grows. */
const AGAIN = 1500;

export class Sheet {
  private head = el('header');
  private box: HTMLElement;
  private nav = el('nav');
  private main = el('main');
  private at: { source: string; name: string };
  private plain = new Set<string>();
  private lines = new Map<string, Lines>();
  /** What somebody has open in a list: it stays so when the list is drawn again. */
  private opened = new Set<string>();
  private met = new Set<string>();
  private drawn = '';
  private view?: { key: string; el: HTMLElement; it: { look(): void; dispose(): void } };
  private timer = 0;
  private words = '';

  /** The page somebody was on, for a moment after it went: the node may only have started again. */
  private static left = new Map<string, { at: { source: string; name: string }; when: number }>();

  /** Somebody wants to come to one thing of a place: whichever page of it is drawn next goes there. */
  static wish?: { source: string; name: string };

  /** `sources` are drawn below each other in the list: the place itself, and what belongs to it but is another source. */
  constructor(private world: Levels, private host: SheetHost, private sources: string[], el_: HTMLElement) {
    const was = Sheet.left.get(sources.join());
    this.at = was && Date.now() - was.when < 10_000 ? was.at : { source: sources[0], name: '' };
    const box = el('div', 'sheet');
    const cols = el('div', 'cols');
    cols.append(this.nav, this.main);
    box.append(this.head, cols);
    this.box = box;
    el_.append(box);
    this.look();
    world.heard.add(this.look);
  }
  setLive(on: boolean): void {
    clearInterval(this.timer);
    if (!on) return;
    this.look();
    this.timer = window.setInterval(() => (this.lines.size || this.view) && this.look(), AGAIN);
  }
  dispose(): void {
    Sheet.left.set(this.sources.join(), { at: this.at, when: Date.now() });
    clearInterval(this.timer);
    this.world.heard.delete(this.look);
    this.view?.it.dispose();
  }
  /** Somebody chose something on the left. */
  go(source: string, name: string): void {
    this.at = { source, name };
    this.drawn = this.words = '';
    this.lines.clear();
    this.opened.clear();
    this.look();
    this.box.scrollTop = 0;
  }

  look = (): void => {
    const { wish } = Sheet;
    if (wish && this.sources.includes(wish.source) && this.world.about(wish.source, wish.name)) return (Sheet.wish = undefined), this.go(wish.source, wish.name);
    this.list();
    // What somebody writes in stays until that is over.
    if (this.main.querySelector('.edit')) return;
    const { source, name } = this.at;
    const d = this.world.about(source, name);
    const tree = this.host.open(source, name);
    if (!d || !tree) return;
    const now = JSON.stringify([name, tree, [...this.plain], this.words, this.world.pending]);
    // Only the lines are others: nothing else is drawn again.
    if (now !== this.drawn) {
      // A view of its own follows by itself: only what can be done under it, and how that went, is drawn again.
      const growing = JSON.stringify([name, this.view?.key === name ? tree[3].map((r) => (r[0] === 'RECORD' ? [part(r, 'CAN'), part(r, 'LAST')] : 0)) : strip(tree), [...this.plain], this.words, this.world.pending]);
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

  /** What stands together on a page of its own, when somebody is on it. */
  private page(): { name: string; inside: Inside[] } | undefined {
    const all = this.world.about(this.at.source, '')?.inside ?? [];
    const name = all.find((i) => i.name === this.at.name)?.page;
    return name ? { name, inside: all.filter((i) => i.page === name) } : undefined;
  }
  private list(): void {
    const parts: Node[] = [];
    // What belongs together stands together, whichever of them has it.
    const by = new Map<string, Node[]>();
    const homes: Node[][] = [];
    const page = this.page();
    for (const source of page ? [this.at.source] : this.sources) {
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
      const home = this.host.open(source, '');
      const count = (i: Inside) => { const g = i.one ? undefined : home?.[3].find((x) => x[0] === 'GROUP' && textOf(x, 'NAME') === i.name); return g && part(g, 'COUNT') ? String(part(g, 'COUNT')![1]) : ''; };
      const own: Node[] = [item('', page ? `‹ ${d.name}` : d.name)];
      homes.push(own);
      for (const i of page?.inside ?? d.inside.filter((i) => !i.page)) {
        const b = item(i.name, i.label, count(i));
        if (i.section) by.set(i.section, [...(by.get(i.section) ?? []), b]);
        else own.push(b);
      }
      // A page of its own is one row here, and leads to the first of it.
      if (!page) for (const i of d.inside) if (i.page && d.inside.find((x) => x.page === i.page) === i) own.push(item(i.name, `${i.page} ›`));
    }
    parts.push(...(homes.shift() ?? []));
    for (const [section, list] of by) parts.push(el('span', 'what', section), ...list);
    parts.push(...homes.flat());
    const now = parts.map((p) => (p as HTMLElement).outerHTML).join('');
    if (now === this.listed) return;
    this.listed = now;
    this.nav.replaceChildren(...parts);
  }
  private listed = '';

  private draw(source: string, name: string, tree: Tree): void {
    const d = this.world.about(source, name)!;
    this.lines.clear();
    this.view?.it.dispose();
    this.view = undefined;
    this.top(source);
    if (!name && source === this.sources[0]) return this.overview(source, d.inside);
    const out: Node[] = [el('h2', '', d.kind === 'GROUP' ? d.label : d.name)];
    if (d.whatFor) out.push(el('p', 'lead', `${d.whatFor}.`.replace(/\.\.$/, '.')));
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
      out.push(box, this.deeds(`${source}|${coded(String(records[0][1]))}`), ...this.said(records[0]));
      this.show(out);
      this.view = { key: name, el: box, it: this.host.mount(view, source, String(records[0][1]), box, (to) => this.go(source, to)) };
      this.last = '';
      return;
    }
    const one = this.world.about(source, '')?.inside.find((i) => i.name === name)?.one;
    if (d.kind !== 'GROUP') out.push(...this.thing(`${source}|${coded(name)}`));
    else if (one) for (const r of records) out.push(...this.thing(`${source}|${coded(String(r[1]))}`));
    else {
      out.push(this.deeds(`${source}|${coded(name)}`), ...this.said(tree));
      // The only one there is stands open, until somebody shuts it.
      const only = records.length === 1 ? String(records[0][1]) : '';
      if (only && !this.met.has(only)) this.met.add(only), this.opened.add(only);
      for (const r of records) {
        const box = el('details', 'thing');
        box.append(el('summary', '', clip(titleOf(r), 120)));
        // Drawn when somebody opens it: a list may be long.
        box.open = this.opened.has(String(r[1]));
        box.addEventListener('toggle', () => (box.open ? this.opened.add(String(r[1])) : box.isConnected && this.opened.delete(String(r[1])), box.open && box.childElementCount === 1) && box.append(...this.thing(`${source}|${coded(String(r[1]))}`)));
        out.push(box);
      }
      if (!records.length && !why) out.push(el('p', 'for', 'There is none.'));
    }
    if (d.kept) out.push(el('p', 'for', `The rules are kept by ${this.world.panel(`${source}|`)?.kept?.who ?? d.kept.by}. ${d.kept.what}`));
    const missing = (d.each ?? d).missing;
    if (missing.length) out.push(el('p', 'for', `Not said here: ${missing.join('; ')}.`));
    this.show(out);
  }
  private show(out: Node[]): void {
    const box = el('section', 'sec');
    box.append(...out);
    this.main.replaceChildren(box);
  }
  /** What it is, above everything: its name, what it is for, and who keeps the rules. */
  private top(source: string): void {
    const d = this.world.about(source, '')!;
    const own = this.world.about(this.sources[0], '') ?? d;
    const kept = own.kept;
    const page = this.page();
    const [name, whatFor] = page ? [page.name, page.inside[0].whatFor] : [own.name, own.whatFor];
    const now = JSON.stringify([name, whatFor, kept]);
    if (now === this.headed) return;
    this.headed = now;
    const row = el('div', 'head');
    const mach = el('span', 'mach');
    mach.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 10h.01M7 14h.01M11 10h6M11 14h6"/></svg>';
    const words = el('div');
    words.append(el('h1', '', name), el('span', 'for', `${whatFor}.`.replace(/\.\.$/, '.')));
    row.append(mach, words);
    this.head.replaceChildren(row, page ? el('span') : el('p', 'lead', `Everything on this page comes from what the node says about itself. A new setting in the node appears here by itself.${kept ? ` The rules are kept by ${this.world.panel(`${this.sources[0]}|`)?.kept?.who ?? kept.by}. ${kept.what}` : ''}`));
  }
  private headed = '';
  /** All it has, a card each: the first few of it, as far as that is here already. Nothing is asked for that costs the node something. */
  private overview(source: string, inside: Inside[]): void {
    const home = this.host.open(source, '');
    const grid = el('div', 'grid');
    if (this.world.foreign(source)) grid.append(el('p', 'note', 'This is not your node: it can only be read here.'));
    for (const i of inside.filter((i) => !i.page || inside.find((x) => x.page === i.page) === i)) {
      const card = el('section', 'sec');
      card.dataset.card = i.name;
      card.append(el('h2', '', i.page || i.label), el('p', 'lead', `${i.whatFor}.`.replace(/\.\.$/, '.')));
      const head = home?.[3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === i.name);
      const known = head && part(head, 'COUNT') ? this.host.open(source, i.name) : null;
      const records = known?.[3].filter((r) => r[0] === 'RECORD') ?? [];
      const why = head && waiting(head);
      if (i.one && records.length) {
        const p = this.world.panel(`${source}|${coded(String(records[0][1]))}`);
        const some = (p?.fields ?? []).filter((f) => !['lines', 'json'].includes(f.type) && (f.value || f.write));
        // What one can change comes first.
        const list = [...some.filter((f) => f.write), ...some.filter((f) => !f.write)].slice(0, 4);
        // Of what grows, the last lines.
        for (const f of (p?.fields ?? []).filter((f) => f.type === 'lines').slice(0, 1)) {
          const l = part(records[0], f.name)?.[3].map((x) => String(x[1])) ?? [];
          if (l.length) card.append(el('pre', 'tail', l.slice(-5).join('\n')));
        }
        if (list.length) card.append(rows(list.map((f) => ({ ...f, whatFor: clip(f.whatFor, 90) })), (field, row) => this.write(field, row)));
        const deeds = this.world.deeds(`${source}|${coded(String(records[0][1]))}`);
        if (deeds.length) card.append(el('p', 'offer', `Offered: ${deeds.map((x) => x.title).join(', ')}. The browser asks each time, in its own words.`));
      } else if (records.length) {
        const list = el('div', 'rows');
        for (const r of records.slice(0, 3)) { const row = el('div', 'row'); row.append(el('span', 'what', clip(titleOf(r), 60))); list.append(row); }
        card.append(list);
        if (records.length > 3) card.append(el('p', 'for', `and ${records.length - 3} more`));
      } else card.append(el('p', 'for', why ? `${why}.` : known ? 'There is none.' : 'Open it to see it: the node is asked then.'));
      // The whole card leads to it, and what is on it can be used where it stands.
      card.onclick = (e) => !(e.target as Element).closest('button, .edit') && this.go(source, i.name);
      grid.append(card);
    }
    this.main.replaceChildren(grid);
  }
  private write(field: string, row: HTMLElement): void {
    const box = el('div', 'edit');
    row.append(box);
    row.classList.add('writing');
    this.host.ask(this.world.ask([field]), box, () => (box.remove(), row.classList.remove('writing'), (this.last = this.drawn = ''), this.look()));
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
      if (section) out.push(el('h3', '', section));
      const lines = fields.filter((f) => f.type === 'lines');
      out.push(rows(fields.filter((f) => f.type !== 'lines'), (field, row) => this.write(field, row)));
      for (const f of lines) {
        const l = new Lines();
        this.lines.set(`${address}|${f.name}`, l);
        out.push(el('span', 'what', f.label), l.el);
      }
    }
    const it = this.world.at(id)?.tree;
    return [...out, this.deeds(id), ...(it ? this.said(it) : [])];
  }
  /** What came of the last thing that was done here, when it has words. */
  private said(t: Tree): Node[] {
    const result = part(t, 'LAST') && textOf(part(t, 'LAST')!, 'RESULT');
    if (!result) return [];
    const p = el('p', 'result', result);
    p.setAttribute('role', 'status');
    // A link in it is there to be given away.
    const link = /\bhttps?:\/\/\S+/.exec(result)?.[0];
    if (!link) return [p];
    const copy = el('button', 'link', 'Copy the link');
    copy.type = 'button';
    copy.dataset.copy = link;
    copy.onclick = () => void navigator.clipboard?.writeText(link).then(() => (copy.textContent = 'Copied'));
    const open = el('button', 'link', 'Open it');
    open.type = 'button';
    open.dataset.open = link;
    open.onclick = () => void window.open(link, '_blank', 'noopener');
    return [p, copy, open];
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
