/**
 * The node behind the gear, the way WE's Settings has it: nine areas — Overview, Account,
 * Appearance, Notifications, Spaces & data, Library & modules, AI & connections, Devices,
 * Advanced — in WE's order and words, as WE's cards of rows, drawn from the description and the
 * CAN of the node and from nothing else, so a field or a list that is new there is here. What the
 * node cannot answer keeps WE's words and a "Coming soon" badge. A noun no area holds, or a source
 * that is not the node, stands as a page of its own below, as before; a page of a noun's own leads
 * from its area.
 */
import type { Inside } from './describe';
import { display } from './display';
import type { Ask } from './hands';
import { icon, iconName } from './icon';
import { type About, type Levels, split } from './levels';
import { Lines } from './lines';
import { clip, titleOf, waiting } from './names';
import { el } from './panel';
import { part, textOf, type Tree } from './tree';

export interface SheetHost {
  open(source: string, address: string): Tree | null;
  /** Draw a question into a box. */
  ask(ask: Ask | undefined, box: HTMLElement, over: () => void): void;
  /** The view for a kind of thing, and a way to draw it over one thing. */
  view(kind: string): string | undefined;
  mount(view: string, source: string, address: string, el: HTMLElement, go: (name: string) => void): { look(): void; dispose(): void };
  /** The browser's own light-or-dark, when the page can offer it. */
  mode?: { chosen(): string; choose(id: string): void };
  /** The themes this browser has, for the choice in Appearance. */
  themes?: { list: { id: string; label: string }[]; chosen(): string; choose(id: string): void };
  /** Sign out of the session this page is on: set only where there is one to leave. */
  leave?(): void;
  /** The door: where one signs in again, or at another node. */
  door?(): void;
}
/** Asked again this often while it is looked at, for what grows. */
const AGAIN = 1500;

// ─── WE's areas, in WE's order and words ───────────────────────────────────────
interface Area {
  key: string;
  label: string;
  icon: string;
  sum: string;
}
const AREAS: Area[] = [
  { key: '', label: 'Overview', icon: 'house', sum: 'You, your theme, every area' },
  { key: 'account', label: 'Account', icon: 'user-circle', sum: 'Profile, sign-in, plan' },
  { key: 'appearance', label: 'Appearance', icon: 'palette', sum: 'Light or dark, your theme, reading' },
  { key: 'notifications', label: 'Notifications', icon: 'bell', sum: 'Mentions and replies' },
  { key: 'spaces', label: 'Spaces & data', icon: 'database', sum: 'Every space you are in' },
  { key: 'library', label: 'Library & modules', icon: 'puzzle-piece', sum: 'Apps, templates and modules' },
  { key: 'ai', label: 'AI & connections', icon: 'sparkle', sum: 'Models and connected apps' },
  { key: 'devices', label: 'Devices', icon: 'devices', sum: 'Where you are signed in' },
  { key: 'advanced', label: 'Advanced', icon: 'wrench', sum: 'Hosting, camera, developer' },
];
const AREA_KEYS = new Set(AREAS.map((a) => a.key).filter(Boolean));
/** Where a noun of the node or the machine goes when it has a home in an area. */
const AREA_OF: Record<string, string> = {
  Profile: 'account', Agent: 'account', Session: 'account',
  Perspective: 'spaces', Data: 'spaces',
  App: 'ai', Standard: 'ai', Model: 'ai', Endpoint: 'ai', LocalAi: 'ai', Task: 'ai',
  Person: 'devices', Identity: 'devices', Device: 'devices', Request: 'devices', Copy: 'devices',
  Settings: 'advanced', Runtime: 'advanced', Network: 'advanced', Log: 'advanced', Trusted: 'advanced', Relay: 'advanced', Language: 'advanced', Sound: 'advanced',
};

type Noun = { source: string; name: string; inside: Inside };

export class Sheet {
  private head = el('header');
  private box: HTMLElement;
  private nav = el('nav');
  private main = el('main');
  private at: { source: string; name: string };
  /** A noun inside an area somebody asked for by name: its card stands in view. */
  private focus = '';
  private plain = new Set<string>();
  private lines = new Map<string, Lines>();
  /** What somebody has open in a list: it stays so when the list is drawn again. */
  private opened = new Set<string>();
  private met = new Set<string>();
  private drawn = '';
  private view?: { key: string; el: HTMLElement; it: { look(): void; dispose(): void } };
  private timer = 0;
  private words = '';
  private held = false;
  /** What was refused of what was sent from here, by what it was for: it stands until that is taken, or one goes elsewhere. */
  private refused = new Map<string, { title: string; no: string }>();
  private up = (): void => {
    this.held = false;
    setTimeout(() => this.look());
  };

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
    // While a finger or the mouse is down nothing may be drawn away under it, or the press is lost: what came in is drawn when it lets go.
    box.addEventListener('pointerdown', () => (this.held = true));
    el_.ownerDocument.addEventListener('pointerup', this.up);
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
    this.box.ownerDocument.removeEventListener('pointerup', this.up);
    this.view?.it.dispose();
  }
  /** Somebody chose something on the left. A noun that lives in an area opens its area, its card in view. */
  go(source: string, name: string): void {
    if (name === 'notifications' && !this.notify()) name = '';
    const area = AREA_OF[name] ?? (AREA_KEYS.has(name) ? name : undefined);
    this.at = area ? { source: this.sources[0], name: area } : { source, name };
    this.focus = area && !AREA_KEYS.has(name) ? name : '';
    this.drawn = this.words = '';
    this.lines.clear();
    this.opened.clear();
    this.refused.clear();
    this.look();
    this.box.scrollTop = 0;
  }

  look = (): void => {
    if (this.held) return;
    const { wish } = Sheet;
    if (wish && this.sources.includes(wish.source) && (AREA_KEYS.has(wish.name) || this.world.about(wish.source, wish.name))) return (Sheet.wish = undefined), this.go(wish.source, wish.name);
    this.list();
    // What somebody writes in stays until that is over.
    if (this.main.querySelector('.edit')) return;
    const { source, name } = this.at;
    const page = this.page();
    const area = !page && (name ? AREA_KEYS.has(name) : source === this.sources[0]);
    // What the page draws: an area's nouns, or the one noun a page of its own is for. The overview says who one is.
    const marks = area ? (name ? this.nouns(name) : [this.noun('Profile')].filter((n) => n !== undefined)).map((n) => ({ source: n.source, name: n.name })) : [{ source, name }];
    const trees = marks.map((m) => this.host.open(m.source, m.name));
    const d = area ? this.world.about(this.sources[0], '') : this.world.about(source, name);
    if (!d || (!area && !trees[0])) return;
    const now = JSON.stringify([name, trees, [...this.plain], this.words, this.world.pending, this.host.mode?.chosen()]);
    // Only the lines are others: nothing else is drawn again.
    if (now !== this.drawn) {
      // A view of its own follows by itself: only what can be done under it, and how that went, is drawn again.
      const flat = (tree: Tree | null) => (tree && this.view?.key === name ? tree[3].map((r) => (r[0] === 'RECORD' ? [part(r, 'CAN'), part(r, 'LAST')] : 0)) : tree && strip(tree));
      const growing = JSON.stringify([name, trees.map(flat), [...this.plain], this.words, this.world.pending, this.host.mode?.chosen()]);
      if (growing !== this.last) this.draw(source, name, trees), this.unsaid();
      this.last = growing;
      this.drawn = now;
    }
    for (const [key, l] of this.lines) {
      const [a, f] = key.split('/.');
      const { source: s, address } = split(a);
      const t = this.host.open(s, address);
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
  /** A noun by name, on whichever source says it. */
  private noun(name: string): Noun | undefined {
    for (const source of this.sources) {
      const i = this.world.about(source, '')?.inside.find((x) => x.name === name);
      if (i) return { source, name, inside: i };
    }
  }
  /** The nouns an area holds, as the sources say them. */
  private nouns(area: string): Noun[] {
    return this.sources.flatMap((source) =>
      (this.world.about(source, '')?.inside ?? [])
        .filter((i) => !i.page && AREA_OF[i.name] === area)
        .map((i) => ({ source, name: i.name, inside: i })),
    );
  }
  /** Nouns of a source that no area holds and that stand on no page: a row each, at the end. */
  private extra(source: string): Inside[] {
    return (this.world.about(source, '')?.inside ?? []).filter((i) => !i.page && !AREA_OF[i.name]);
  }
  /**
   * Whether anything can be heard about: WE draws the Notifications area only while its activity
   * store answers (`when: 'weApp.activity.available'`). Nothing of the node or the machine offers
   * notifications here yet — a noun named for it would open the area by itself.
   */
  private notify(): boolean {
    return this.sources.some((s) => (this.world.about(s, '')?.inside ?? []).some((i) => /notif|activit/i.test(i.name)));
  }
  /** The records a group has said already. */
  private records(source: string, name: string): Tree[] {
    this.host.open(source, name.split('/')[0]);
    return this.host.open(source, name)?.[3].filter((r) => r[0] === 'RECORD') ?? [];
  }
  /** The id of a noun's only or first record, or of the noun itself for a source's own ''. */
  private idOf(source: string, name: string): string {
    const one = this.records(source, name)[0];
    return `${source}|${coded(String(one?.[1] ?? name))}`;
  }
  private panelOf(name: string): About | undefined {
    const n = this.noun(name);
    return n && this.world.panel(this.idOf(n.source, name));
  }
  /** The actions of a group's head and of its records, in one list. */
  private deedsOf(source: string, name: string): (Ask & { danger: boolean })[] {
    const ofGroup = this.world.deeds(`${source}|${coded(name)}`);
    const ofRecords = this.records(source, name).flatMap((r) => this.world.deeds(`${source}|${coded(String(r[1]))}`));
    return [...ofGroup, ...ofRecords];
  }

  private list(): void {
    const parts: Node[] = [];
    const page = this.page();
    if (page) {
      // On a page of its own the areas are one step back.
      const back = this.row(this.sources[0], '', `‹ ${this.world.about(this.sources[0], '')?.name ?? 'Settings'}`);
      parts.push(back);
      for (const i of page.inside) parts.push(this.row(this.at.source, i.name, i.label, i.icon));
    } else {
      // The areas of the node, as WE lists them: a tile, the name and the line under it.
      for (const a of AREAS) {
        if (a.key === 'notifications' && !this.notify()) continue;
        const b = this.row(this.sources[0], a.key, a.label, a.icon, '', a.sum);
        b.classList.add('arearow');
        b.dataset.holds = this.nouns(a.key).map((n) => n.name).join(' ');
        parts.push(b);
      }
      // What no area holds, and what belongs to another source, keep a row each.
      const count = (source: string, i: Inside) => {
        if (i.one) return '';
        const g = this.host.open(source, '')?.[3].find((x) => x[0] === 'GROUP' && textOf(x, 'NAME') === i.name);
        return g && part(g, 'COUNT') ? String(part(g, 'COUNT')![1]) : '';
      };
      for (const source of this.sources) {
        const d = this.world.about(source, '');
        if (!d) continue;
        const own: Node[] = [];
        for (const i of this.extra(source)) own.push(this.row(source, i.name, i.label, i.icon, count(source, i)));
        // A page of its own is one row here, and leads to the first of it.
        for (const i of d.inside) if (i.page && d.inside.find((x) => x.page === i.page) === i) own.push(this.row(source, i.name, `${i.page} ›`, i.icon));
        if (source !== this.sources[0]) own.unshift(this.row(source, '', d.name));
        parts.push(...own);
      }
    }
    const now = parts.map((p) => (p as HTMLElement).outerHTML).join('');
    if (now === this.listed) return;
    this.listed = now;
    this.nav.replaceChildren(...parts);
  }
  private listed = '';
  /** A row of the nav: the noun's tile, its name, and how many it holds or what it sums to. */
  private row(source: string, name: string, label: string, ic = '', note = '', sub = ''): HTMLButtonElement {
    const b = el('button');
    b.type = 'button';
    b.dataset.go = `${source}|${name}`;
    if (ic) b.prepend(icon(ic, 'nic'));
    const text = el('span', 'btext');
    text.append(el('span', 'blabel', label));
    if (sub) text.append(el('span', 'sum', sub));
    b.append(text);
    if (this.at.source === source && this.at.name === name) b.setAttribute('aria-current', 'true');
    if (note) b.append(el('span', 'num', note));
    b.onclick = () => this.go(source, name);
    return b;
  }

  private draw(source: string, name: string, trees: (Tree | null)[]): void {
    this.lines.clear();
    this.view?.it.dispose();
    this.view = undefined;
    this.top();
    if (this.page() || name || source !== this.sources[0]) {
      if (this.page() || !AREA_KEYS.has(name)) return this.nounPage(source, name, trees[0]!);
      return this.area(name);
    }
    return this.overview();
  }
  /** What it is, above everything: its name and what it is for. */
  private top(): void {
    const own = this.world.about(this.at.source, '')!;
    const kept = own.kept;
    const page = this.page();
    // The areas belong to the node: a page of another source (the machine) is named by itself.
    const area = this.at.source === this.sources[0] ? AREAS.find((a) => a.key === this.at.name) : undefined;
    const [name, whatFor] = page ? [page.name, page.inside[0].whatFor] : area ? [area.label, area.sum] : [own.name, own.whatFor];
    const now = JSON.stringify([name, whatFor, kept]);
    if (now === this.headed) return;
    this.headed = now;
    const row = el('div', 'head');
    const mach = el('span', 'mach');
    mach.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 10h.01M7 14h.01M11 10h6M11 14h6"/></svg>';
    const words = el('div');
    words.append(el('h1', '', name), el('span', 'for', `${whatFor}.`.replace(/\.\.$/, '.')));
    row.append(mach, words);
    this.head.replaceChildren(row, page ? el('span') : el('p', 'lead', `Everything on this page comes from what it says about itself. A new setting there appears here by itself.${kept ? ` The rules are kept by ${this.world.panel(`${this.at.source}|`)?.kept?.who ?? kept.by}. ${kept.what}` : ''}`));
  }
  private headed = '';

  // ─── WE's pieces, in the browser's DOM ─────────────────────────────────────
  /** A card of an area: on the surface, bordered, with its head when it has a title. */
  private card(opts: { name?: string; title?: string; sub?: string; action?: Node; tag?: Node; children?: Node[] }): HTMLElement {
    const card = el('section', 'card');
    if (opts.name) card.dataset.card = opts.name;
    if (opts.title !== undefined || opts.action || opts.tag) {
      const head = el('div', 'chead');
      const words = el('div', 'cwords');
      const top = el('div', 'ctitle');
      if (opts.title) top.append(el('h3', '', opts.title));
      if (opts.tag) top.append(opts.tag);
      words.append(top);
      if (opts.sub) words.append(el('p', 'csub', opts.sub));
      head.append(words);
      if (opts.action) head.append(opts.action);
      card.append(head);
    }
    card.append(...(opts.children ?? []));
    return card;
  }
  /** A small heading over a group of cards: "PROFILE", "SECURITY". */
  private ghead(label: string): HTMLElement {
    return el('h3', 'ghead', label);
  }
  /** A small badge in its tone: "Coming soon", "Ready", "Admin". */
  private pill(label: string, opts: { icon?: string; tone?: string } = {}): HTMLElement {
    const b = document.createElement('we-badge');
    b.setAttribute('size', 'xs');
    if (opts.tone) b.setAttribute('tone', opts.tone);
    if (opts.icon) b.append(icon(opts.icon, ''));
    b.append(document.createTextNode(label));
    return b;
  }
  private soon = (): HTMLElement => this.pill('Coming soon');
  /** A glyph on a soft square, leading a row. */
  private tile(name: string, tone = '', size = 'sm'): HTMLElement {
    const t = document.createElement('we-icon-tile');
    t.setAttribute('name', iconName(name));
    t.setAttribute('size', size);
    if (tone) t.setAttribute('tone', tone);
    return t;
  }
  /** A small button for a row or a card's head: outlined unless variant says otherwise. */
  private sbtn(label: string, onClick: () => void, opts: { icon?: string; variant?: string; tone?: string } = {}): HTMLElement {
    const b = document.createElement('we-button');
    b.setAttribute('variant', opts.variant ?? 'outline');
    b.setAttribute('size', 'sm');
    if (opts.tone) b.setAttribute('tone', opts.tone);
    if (opts.icon) b.append(icon(opts.icon, ''));
    b.append(document.createTextNode(label));
    b.addEventListener('click', onClick);
    return b;
  }
  /** A ghost button holding only a glyph, named for whoever cannot see it. */
  private iconBtn(glyph: string, label: string, onClick: () => void): HTMLElement {
    const b = document.createElement('we-button');
    b.setAttribute('variant', 'ghost');
    b.setAttribute('size', 'sm');
    b.setAttribute('label', label);
    b.append(icon(glyph, ''));
    b.addEventListener('click', onClick);
    return b;
  }
  /** A switch of a row's end: what the field is now, sent when it moves. */
  private switchEl(on: boolean, send: (value: boolean) => void, label = '', off = false): HTMLElement {
    const s = document.createElement('we-switch');
    (s as HTMLElement & { checked: boolean }).checked = on;
    if (off) s.setAttribute('disabled', '');
    if (label) s.setAttribute('label', label);
    s.addEventListener('change', (e) => send((e as CustomEvent).detail === true));
    return s;
  }
  /** A pick of a row's end: the field's own options, sent when one is chosen. */
  private selectEl(options: { value: string; label: string }[], value: string, send: (value: string) => void, label = ''): HTMLElement {
    const s = document.createElement('we-select') as HTMLElement & { options: { value: string; label: string }[] };
    s.setAttribute('size', 'sm');
    if (label) s.setAttribute('label', label);
    s.options = options;
    s.setAttribute('value', value);
    s.addEventListener('change', (e) => send(String((e as CustomEvent).detail)));
    return s;
  }
  /** Send a field write or a deed straight, no form. The page is drawn again, so that a control shows what holds; a refusal is drawn with it. */
  private send(ask: Ask, values: Record<string, unknown>, _by?: HTMLElement): void {
    const no = ask.send(values);
    if (no) this.refused.set(ask.id, { title: ask.title, no });
    else this.refused.delete(ask.id);
    this.last = this.drawn = '';
    this.look();
  }
  /** A refusal of what has no row that says it, a deed's, stands above everything. */
  private unsaid(): void {
    const said = new Set([...this.main.querySelectorAll<HTMLElement>('[data-refused]')].map((e) => e.dataset.refused));
    for (const [id, { title, no }] of this.refused) if (!said.has(id)) this.main.prepend(this.refusal(id, `${title}: ${no}`));
  }
  private refusal(id: string, text: string): HTMLElement {
    const e = el('span', 'note refused', text);
    e.dataset.refused = id;
    e.setAttribute('role', 'alert');
    return e;
  }
  /** A button that asks once inside its own row's end before it does the thing. */
  private sureBtn(label: string, run: () => void, opts: { icon?: string; tone?: string; confirm?: string } = {}): HTMLElement {
    const b = this.sbtn(label, () => {
      const end = b.parentElement;
      if (!end) return;
      const yes = this.sbtn(label, run, { tone: 'danger' });
      const stay = this.sbtn('Stay', () => end.replaceChildren(b));
      end.replaceChildren(el('span', 'note', opts.confirm ?? `${label}?`), yes, stay);
    }, opts);
    return b;
  }
  /** A row of a settings card: its tile, its name and the line under it, and what ends it. */
  private srow(name: string, opts: { icon?: string; sub?: string; end?: Node[]; divided?: boolean } = {}): HTMLElement {
    const row = el('div', 'srow');
    if (opts.divided !== false) row.classList.add('divided');
    if (opts.icon) row.append(this.tile(opts.icon));
    const body = el('div', 'sbody');
    body.append(el('span', 'sname', name));
    if (opts.sub) body.append(el('span', 'ssub', opts.sub));
    row.append(body);
    const end = el('div', 'send');
    if (opts.end?.length) end.append(...opts.end);
    row.append(end);
    return row;
  }
  /** A field as a row: its name and what it is for, and its value or control at the end. */
  private fieldRow(f: About['fields'][0]): Node {
    const row = el('div', 'srow');
    row.classList.add('divided');
    const body = el('div', 'sbody');
    const head = el('div', 'stop');
    head.append(el('span', 'sname', f.label));
    if (f.restart) head.append(el('span', 'tag', 'needs restart'));
    if (f.secret) head.append(el('span', 'tag', 'asks each time'));
    body.append(head);
    if (f.whatFor) body.append(el('span', 'ssub', f.whatFor));
    if (f.note) body.append(el('span', 'note', f.note));
    const no = this.refused.get(f.id);
    if (no) body.append(this.refusal(f.id, no.no));
    row.append(body);
    const end = el('div', 'send');
    if (f.write) {
      const ask = this.world.ask([f.id]);
      const p = ask?.params[0];
      const now = ask?.now[f.name];
      if (ask && p?.type === 'boolean') {
        end.append(this.switchEl(now === true || now === 'true' || now === 'yes', (v) => this.send(ask, { [f.name]: v }, end), p.label));
      } else if (ask && p?.options?.length) {
        end.append(this.selectEl(p.options, String(now ?? ''), (v) => this.send(ask, { [f.name]: v }, end), p.label));
      } else {
        const b = el('button', 'value', f.value || 'not set');
        if (!f.value) b.classList.add('none');
        if (f.type === 'picture' && /^data:image\//i.test(f.value)) {
          const img = el('img', 'pic');
          img.src = f.value;
          img.alt = f.label;
          b.replaceChildren(img);
        }
        b.type = 'button';
        b.title = 'Change it';
        b.onclick = () => this.write(f.id, row);
        end.append(b);
      }
    } else {
      const v = el('span', 'value', f.value || 'not set');
      if (!f.value) v.classList.add('none');
      if (f.type === 'picture' && /^data:image\//i.test(f.value)) {
        const img = el('img', 'pic');
        img.src = f.value;
        img.alt = f.label;
        v.replaceChildren(img);
      }
      end.append(v);
    }
    row.append(end);
    return row;
  }
  /** A noun's fields as rows, its lines fields as log boxes. `words` filters when somebody asked. */
  private fields(id: string, skip: string[] = [], words = ''): Node[] {
    const p = this.world.panel(id);
    if (!p) return [];
    const out: Node[] = [];
    const w = words.toLowerCase();
    for (const f of p.fields) {
      if (skip.includes(f.name) || (w && !`${f.label} ${f.whatFor} ${f.section}`.toLowerCase().includes(w))) continue;
      if (f.type === 'lines') {
        const l = new Lines();
        this.lines.set(`${id}/.${f.name}`, l);
        out.push(el('span', 'sname', f.label), l.el);
      } else out.push(this.fieldRow(f));
    }
    return out;
  }
  /** What the description says it does not say. */
  private missing(name: string): Node[] {
    const d = this.noun(name) && this.world.about(this.noun(name)!.source, name);
    const missing = d ? (d.each ?? d).missing : [];
    return missing.length ? [el('p', 'for', `Not said here: ${missing.join('; ')}.`)] : [];
  }
  /** What can be done with a thing, as small outlined buttons; what it needs is asked under the box. */
  private deedButtons(id: string, opts: { keep?: (a: Ask) => boolean } = {}): Node[] {
    const row = el('div', 'deeds');
    for (const act of this.world.deeds(id)) {
      if (opts.keep && !opts.keep(act)) continue;
      const b = this.sbtn(act.title, () => {
        const box = el('div', 'edit');
        row.after(box);
        this.host.ask(act, box, () => (box.remove(), (this.last = this.drawn = ''), this.look()));
      }, { tone: act.danger ? 'danger' : undefined });
      row.append(b);
    }
    const note = this.world.noteOf(id);
    if (note) row.append(el('span', 'note', note));
    return row.childElementCount ? [row] : [];
  }
  /** A noun as a card: its fields, or the records it lists, each folded open on press. */
  private nounCard(name: string, opts: { title?: string; sub?: string; action?: Node; skip?: string[]; children?: Node[] } = {}): Node {
    const n = this.noun(name);
    if (!n) return el('span');
    const tree = this.host.open(n.source, name);
    const records = tree?.[3].filter((r) => r[0] === 'RECORD') ?? [];
    const children: Node[] = [];
    const why = tree && waiting(tree);
    if (n.inside.one) {
      const id = this.idOf(n.source, name);
      children.push(...this.fields(id, opts.skip ?? []), ...this.deedButtons(id));
      if (records[0]) children.push(...this.said(records[0]));
    } else if (records.length) {
      for (const r of records) children.push(this.recordRow(n.source, r));
      const make = this.deedsOf(n.source, name).find((d) => d.makes);
      if (make) children.push(this.askBtn(`New ${n.inside.label.toLowerCase()}`, make, { icon: 'plus' }));
    } else children.push(el('p', 'for', why ? `${why}.` : 'There is none.'));
    children.push(...this.missing(name));
    children.push(...(opts.children ?? []));
    return this.card({ name, title: opts.title ?? n.inside.label, sub: opts.sub ?? `${n.inside.whatFor}.`.replace(/\.\.$/, '.'), action: opts.action, children });
  }
  /** A record of a group, folded open on press: its fields and what can be done with it. */
  private recordRow(source: string, r: Tree): HTMLElement {
    const box = el('details', 'thing');
    box.append(el('summary', '', clip(titleOf(r), 120)));
    box.open = this.opened.has(String(r[1]));
    box.addEventListener('toggle', () => (box.open ? this.opened.add(String(r[1])) : box.isConnected && this.opened.delete(String(r[1])), box.open && box.childElementCount === 1) && box.append(...this.thing(`${source}|${coded(String(r[1]))}`)));
    return box;
  }
  /** Open an action's question under the node given. */
  private ask(act: Ask, near: HTMLElement): void {
    const box = el('div', 'edit');
    near.after(box);
    this.host.ask(act, box, () => (box.remove(), (this.last = this.drawn = ''), this.look()));
  }
  /** A small button that opens an action's question right under itself. */
  private askBtn(label: string, act: Ask, opts: { icon?: string; variant?: string; tone?: string } = {}): HTMLElement {
    const b = this.sbtn(label, () => this.ask(act, b), opts);
    return b;
  }

  // ─── The areas ─────────────────────────────────────────────────────────────
  private area(key: string): void {
    // A hidden area somebody still came to (an old choice, a link) lands on the overview, as in WE.
    if (key === 'notifications' && !this.notify()) return this.overview();
    const out: Node[] = (
      {
        account: () => this.account(),
        appearance: () => this.appearance(),
        notifications: () => this.notifications(),
        spaces: () => this.spacesArea(),
        library: () => this.library(),
        ai: () => this.ai(),
        devices: () => this.devices(),
        advanced: () => this.advanced(),
      } as Record<string, () => Node[]>
    )[key]?.() ?? [];
    this.main.replaceChildren(...out);
    if (this.focus) {
      this.main.querySelector(`[data-card="${this.focus}"]`)?.scrollIntoView({ block: 'nearest' });
      this.focus = '';
    }
  }

  /** Overview: you, your theme, and a tile to every area, as WE's first page has them. */
  private overview(): void {
    const out: Node[] = [];
    const profile = this.panelOf('Profile');
    // You, as other people see you: your picture, your name and what you say.
    const card = el('section', 'card youcard');
    const who = el('div', 'yrow');
    const av = document.createElement('we-avatar');
    const picture = profile?.fields.find((f) => f.name === 'picture')?.value;
    if (picture && picture !== '—') av.setAttribute('image', picture);
    av.setAttribute('initials', profile?.fields.find((f) => f.name === 'name')?.value || 'You');
    const did = profile?.fields.find((f) => f.name === 'did')?.value;
    if (did && did !== '—') av.setAttribute('hash', did);
    av.setAttribute('size', 'lg');
    who.append(av);
    const w = el('div', 'ywords');
    w.append(el('span', 'yname', profile?.fields.find((f) => f.name === 'name')?.value || 'You'));
    const handle = profile?.fields.find((f) => f.name === 'handle')?.value;
    w.append(el('span', 'ysub', handle && handle !== '—' ? `@${handle}` : 'Your settings, in every space'));
    who.append(w);
    const acts = el('div', 'yacts');
    // Its card in Account, or that with its editor open. Where nobody says who one is there is only the way to Account.
    if (profile) acts.append(this.sbtn('View profile', () => this.go(this.sources[0], 'Profile'), { icon: 'eye' }));
    else acts.append(this.sbtn('Account', () => this.go(this.sources[0], 'account'), { icon: 'user-circle' }));
    if (profile?.fields.some((f) => f.write)) acts.append(this.sbtn('Edit', () => (this.go(this.sources[0], 'Profile'), this.editProfile()), { icon: 'pencil-simple' }));
    who.append(acts);
    card.append(who);
    const about = profile?.fields.find((f) => f.name === 'about')?.value;
    if (about && about !== '—') card.append(el('p', 'for', about));
    out.push(card);
    // Your theme, small: its name, a way to change it, and light or dark.
    out.push(this.themeCard());
    // A tile to every other area: the glyph over the name and the line under it, as WE's hub has it.
    const grid = el('div', 'tiles');
    for (const a of AREAS.slice(1)) {
      if (a.key === 'notifications' && !this.notify()) continue;
      const t = el('button', 'atile');
      t.type = 'button';
      t.dataset.go = `${this.sources[0]}|${a.key}`;
      const body = el('div', 'atbody');
      body.append(el('span', 'sname', a.label), el('span', 'ssub', a.sum));
      t.append(this.tile(a.icon, 'accent', 'md'), body);
      t.onclick = () => this.go(this.sources[0], a.key);
      grid.append(t);
    }
    out.push(grid);
    this.main.replaceChildren(...out);
  }
  /** Your theme and the choice of light or dark, shared by the overview and the appearance area. */
  private themeCard(): HTMLElement {
    const { themes } = this.host;
    const now = themes?.list.find((t) => t.id === themes.chosen())?.label ?? 'Coasys Glow';
    const card = this.card({ children: [] });
    card.append(
      this.srow(now, {
        icon: 'palette',
        divided: false,
        sub: 'Your theme, in every space that sets none',
        end: [this.sbtn('Change', () => this.go(this.sources[0], 'appearance'))],
      }),
      this.srow('Light or dark', { end: [this.segments()] }),
    );
    return card;
  }
  /** Light, dark or the system's, as three segments — WE's themeModeSegments on the browser's Look. */
  private segments(): HTMLElement {
    const row = el('div', 'segments');
    const now = this.host.mode?.chosen() ?? 'glow-dark';
    for (const [id, label, glyph] of [
      ['glow-light', 'Light', 'sun'],
      ['glow-dark', 'Dark', 'moon'],
      ['system', 'System', 'circle-half'],
    ] as const) {
      const b = document.createElement('we-button');
      b.setAttribute('size', 'sm');
      b.setAttribute('variant', now === id ? 'soft' : 'ghost');
      b.setAttribute('aria-pressed', String(now === id));
      b.append(icon(glyph, ''));
      b.append(document.createTextNode(label));
      b.addEventListener('click', () => {
        this.host.mode?.choose(id);
        this.last = this.drawn = '';
        this.look();
      });
      row.append(b);
    }
    return row;
  }

  /** The editor of the profile, under its card in Account. */
  private editProfile(): void {
    const field = this.panelOf('Profile')?.fields.find((f) => f.write);
    const card = this.main.querySelector<HTMLElement>('[data-card="Profile"]');
    if (field && card) this.write(field.id, card);
  }

  /** Account: your profile, signing in and recovery, and your plan. */
  private account(): Node[] {
    const out: Node[] = [];
    // PROFILE
    out.push(this.ghead('Profile'));
    const p = this.panelOf('Profile');
    const n = this.noun('Profile');
    const name = p?.fields.find((f) => f.name === 'name')?.value || 'You';
    const handle = p?.fields.find((f) => f.name === 'handle')?.value;
    const did = p?.fields.find((f) => f.name === 'did')?.value;
    const card = this.card({ name: 'Profile', children: [] });
    const head = el('div', 'yrow');
    const av = document.createElement('we-avatar');
    const picture = p?.fields.find((f) => f.name === 'picture')?.value;
    if (picture && picture !== '—') av.setAttribute('image', picture);
    av.setAttribute('initials', name);
    av.setAttribute('size', 'lg');
    if (did && did !== '—') av.setAttribute('hash', did);
    head.append(av);
    const w = el('div', 'ywords');
    w.append(el('span', 'yname', name), el('span', 'ysub', handle && handle !== '—' ? `@${handle}` : ''));
    head.append(w);
    const acts = el('div', 'yacts');
    if (p?.fields.some((f) => f.write)) acts.append(this.sbtn('Edit profile', () => this.editProfile(), { icon: 'pencil-simple' }));
    head.append(acts);
    card.append(head);
    const bio = p?.fields.find((f) => f.name === 'about')?.value;
    if (bio && bio !== '—') card.append(el('p', 'for', bio));
    if (p && n) card.append(...this.fields(this.idOf(n.source, 'Profile'), ['picture', 'did']));
    out.push(card);
    // SECURITY
    out.push(this.ghead('Security'));
    const agent = this.noun('Agent');
    const ap = agent && this.world.panel(this.idOf(agent.source, 'Agent'));
    const agentDid = ap?.fields.find((f) => f.name === 'did')?.value ?? did;
    const persons = this.noun('Person');
    const many = persons ? this.records(persons.source, 'Person').length > 1 : false;
    const unlocked = ap?.fields.find((f) => f.name === 'isUnlocked')?.value;
    // The master key and the recovery phrase are the machine's deeds over the identity it holds:
    // its Identity says them, by name ('Replace the master key', 'Bring one back').
    const identity = this.noun('Identity');
    const ideeds = identity ? this.deedsOf(identity.source, 'Identity') : [];
    const rotate = ideeds.find((d) => /replace the master key/i.test(d.title));
    const restore = ideeds.find((d) => /bring one back/i.test(d.title));
    const lock = agent ? this.deedButtons(this.idOf(agent.source, 'Agent'), { keep: (a) => /lock|unlock/i.test(a.title) }) : [];
    const security = this.card({
      title: 'Sign-in and recovery',
      sub: 'Nobody can reset your key for you. Keep your recovery phrase somewhere safe.',
      children: [
        this.srow('Sign-in key', {
          icon: 'key',
          divided: false,
          sub: `${many ? 'The same on all your devices' : 'This computer’s identifier'}. Spaces use it to identify you.`,
          end: [agentDid && agentDid !== '—' ? this.sbtn('Copy', () => void navigator.clipboard?.writeText(agentDid), { icon: 'copy' }) : el('span')],
        }),
        agentDid && agentDid !== '—' ? el('div', 'didline', agentDid) : el('span'),
        this.srow('Master key', {
          icon: 'shield-check',
          sub: 'Links and removes your devices. Keep it on a device you trust.',
          end: [rotate ? this.askBtn('Replace master key', rotate) : this.soon()],
        }),
        // WE's unlock row stands where the device holds the master key; here the node's own lock
        // and unlock say whether the keys it holds are open, so the row stands where they are.
        ...(lock.length
          ? [
              this.srow(unlocked === 'yes' ? 'Unlocked on this computer' : 'Unlock on this computer', {
                icon: 'fingerprint',
                sub: unlocked === 'yes' ? 'The key is open while the node runs.' : 'With this computer’s own sign-in prompt',
                end: lock,
              }),
            ]
          : []),
        this.srow('Recovery phrase', {
          icon: 'lock-key',
          sub: 'Shown once when you made your identity. Use it to restore your identity on a new device or replace your master key.',
          end: [restore ? this.askBtn('Restore with recovery phrase', restore) : this.soon()],
        }),
        ...(agent && ap ? this.fields(this.idOf(agent.source, 'Agent'), ['did']) : []),
      ],
    });
    out.push(security);
    // PLAN & USAGE
    out.push(this.ghead('Plan & usage'));
    // A guest's own account on the host, where the session says there is one.
    const hosting = this.noun('Hosting');
    const userInfo = hosting && this.world.panel(this.idOf(hosting.source, 'Hosting'))?.fields.find((f) => f.name === 'userInfo')?.value;
    const guest = Boolean(userInfo && userInfo !== '—');
    out.push(
      this.card({
        children: [
          this.srow('Usage', { icon: 'chart-bar', divided: false, sub: 'How much AI your account has used this month, and by which of your bots.', end: [this.soon()] }),
          this.srow('Plans & billing', { icon: 'credit-card', sub: 'More AI, more devices, a hosted device of your own.', end: [this.soon()] }),
          ...(guest
            ? [this.srow('Your host account', { icon: 'lightning', sub: 'Your balance and what this host charges.', end: [this.sbtn('Open', () => this.go(hosting!.source, 'Hosting'), { icon: 'caret-right' })] })]
            : []),
        ],
      }),
    );
    // What the foot of Settings' nav holds: moving to another host, and logging out. Both are over a session, so they
    // stand only where there is one. On the machine there is none to leave: the app opens its own node by itself. To take
    // this computer out of the identity is a different thing, and stands under that name in Devices.
    const foot: Node[] = [];
    if (this.host.leave && this.host.door)
      foot.push(
        this.srow('Change host', {
          icon: 'arrows-left-right',
          divided: false,
          sub: 'Signs you out of this host. Then pick another, or add one by its address. Your spaces stay on this host.',
          end: [this.sureBtn('Change host', () => (this.host.leave!(), this.host.door!()), { confirm: 'Change host? You are signed out of this host — your spaces stay on it.' })],
        }),
      );
    if (this.host.leave)
      foot.push(
        this.srow('Log out', {
          icon: 'sign-out',
          divided: foot.length > 0,
          sub: 'Signs you out of this session. Your key stays on this computer.',
          end: [this.sureBtn('Log out', () => this.host.leave!(), { tone: 'danger', confirm: 'Log out of this session? Your key stays on this computer.' })],
        }),
      );
    if (foot.length) out.push(this.card({ children: foot }));
    if (this.noun('Session')) out.push(this.nounCard('Session'));
    return out;
  }

  /**
   * Appearance: light or dark, your theme, whose theme a space shows, and what you need to read
   * comfortably. WE's words and order; the display axes are WE's own displayPreferences over the
   * same @we code — everything a theme is applied to follows a change by itself.
   */
  private appearance(): Node[] {
    const { themes } = this.host;
    const prefs = display.get();
    /** A display choice is kept, then the page is drawn again. */
    const keep = (): void => {
      this.last = this.drawn = '';
      this.look();
    };
    const displayRow = (
      label: string,
      icon: string,
      hint: string,
      options: { value: string; label: string }[],
      now: string,
      send: (v: string) => void,
      divided: boolean,
    ) =>
      this.srow(label, {
        icon,
        divided,
        sub: hint,
        end: [this.selectEl(options, now, (v) => (send(v), keep()), label)],
      });
    return [
      this.card({
        children: [this.srow('Light or dark', { divided: false, sub: 'For every theme that has both sides. A theme with one side always shows it.', end: [this.segments()] })],
      }),
      this.card({
        children: [
          this.srow('Your theme', {
            icon: 'palette',
            divided: false,
            sub: 'Yours in every space that sets none.',
            end: themes
              ? [
                  this.selectEl(
                    themes.list.map((t) => ({ value: t.id, label: t.label })),
                    themes.chosen(),
                    (v) => {
                      themes.choose(v);
                      keep();
                    },
                    'Your theme',
                  ),
                ]
              : [this.pill('Built in')],
          }),
          this.srow('Manage themes', { icon: 'swatches', sub: 'Installed themes, and the marketplace of themes others make.', end: [this.soon()] }),
        ],
      }),
      this.card({
        title: 'Space themes',
        children: [
          this.srow('Let spaces theme the whole window', {
            icon: 'planet',
            divided: false,
            sub: 'Off, a space themes its own content and the shell keeps your theme. On, entering a space restyles everything, including these settings.',
            end: [this.switchEl(display.themeScopeGlobal(), (v) => (display.setThemeScopeGlobal(v), keep()), 'Let spaces theme the whole window')],
          }),
          this.srow('Let templates bring their own theme', {
            icon: 'swatches',
            sub: 'On, switching to a template designed for a particular theme switches the look with it, and switching back restores what you had. Off, only you and the space decide the theme. A theme you pick for a space always wins either way.',
            end: [this.switchEl(display.useTemplateTheme(), (v) => (display.setUseTemplateTheme(v), keep()), 'Let templates bring their own theme')],
          }),
        ],
      }),
      this.card({
        title: 'Display',
        sub: 'What you need to read comfortably. These apply in every space, whatever its theme.',
        children: [
          displayRow(
            'Contrast',
            'circle-half',
            'More separates text, borders and controls from what is behind them.',
            [
              { label: 'Follow system', value: 'system' },
              { label: 'Standard', value: 'standard' },
              { label: 'More', value: 'more' },
            ],
            String(prefs.contrast ?? 'system'),
            (v) => display.set('contrast', v as 'standard' | 'more' | 'system'),
            false,
          ),
          this.srow('Recommended accessibility', {
            icon: 'person-simple',
            sub: 'Hold every theme to the recommended contrast, and underline links in running text, even in a theme designed otherwise.',
            end: [
              this.switchEl(
                prefs.recommendedAccessibility === true || prefs.contrast === 'more',
                (v) => (display.set('recommendedAccessibility', v), keep()),
                'Recommended accessibility',
                prefs.contrast === 'more',
              ),
            ],
          }),
          displayRow(
            'Text size',
            'text-aa',
            'Larger or smaller than the theme sets it.',
            [
              { label: '90%', value: '0.9' },
              { label: '100%', value: '1' },
              { label: '115%', value: '1.15' },
              { label: '130%', value: '1.3' },
              { label: '150%', value: '1.5' },
            ],
            String(prefs.textSize ?? '1'),
            (v) => display.set('textSize', Number(v)),
            true,
          ),
          displayRow(
            'Density',
            'rows',
            'How much room things take.',
            [
              { label: 'Compact', value: 'compact' },
              { label: 'Normal', value: 'normal' },
              { label: 'Roomy', value: 'roomy' },
            ],
            String(prefs.density ?? 'normal'),
            (v) => display.set('density', v as 'compact' | 'normal' | 'roomy'),
            true,
          ),
          displayRow(
            'Motion',
            'wind',
            'Reduced stops transitions and animations.',
            [
              { label: 'Follow system', value: 'system' },
              { label: 'Full', value: 'full' },
              { label: 'Reduced', value: 'reduced' },
            ],
            String(prefs.motion ?? 'system'),
            (v) => display.set('motion', v as 'full' | 'reduced' | 'system'),
            true,
          ),
        ],
      }),
    ];
  }

  /** Notifications: what you hear about, across every space — the preferences live in WE's own store, not in the node, so each row keeps WE's words and says "Coming soon". */
  private notifications(): Node[] {
    const kinds: [string, string][] = [
      ['Messages', 'Someone writes to you'],
      ['Waiting on you', 'A step needs your advice, approval or answer'],
      ['Given to you', 'You’re assigned something, or asked to review it'],
      ['Mentions', 'Someone names you'],
      ['Replies', 'Someone answers what you wrote'],
      ['Events you started', 'People say they’re coming'],
      ['Reactions', 'Likes and the like, grouped'],
    ];
    return [
      this.card({
        title: 'What you hear about',
        children: kinds.map(([label, says], i) => this.srow(label, { divided: i !== 0, sub: says, end: [this.soon()] })),
      }),
      this.card({
        title: 'How',
        children: [
          this.srow('When the browser is closed', { icon: 'desktop', divided: false, sub: 'Keep it in the tray so messages still arrive.', end: [this.soon()] }),
          this.srow('On your phone', { icon: 'device-mobile', sub: 'Needs your node to be reachable when this computer sleeps.', end: [this.pill('Later', { tone: 'purple' })] }),
        ],
      }),
      this.card({
        title: 'Quiet hours',
        sub: 'Nothing pops up 22:00 – 07:30. It all waits in Activity.',
        children: [this.srow('Quiet hours', { divided: false, end: [this.soon()] })],
      }),
      this.card({
        title: 'Who can reach you',
        children: [
          this.srow('Who can message you', { icon: 'envelope-simple', divided: false, sub: 'Anyone. People you don’t share a space with go to Requests until you accept.', end: [this.soon()] }),
          this.srow('Blocked', { icon: 'prohibit', sub: 'Nobody. Blocking someone hides what they write, everywhere.', end: [this.soon()] }),
        ],
      }),
    ];
  }

  /** Spaces & data: every space you are in, and a backup of everything. */
  private spacesArea(): Node[] {
    const out: Node[] = [];
    const n = this.noun('Perspective');
    // The two ways a space gets into the list, and a way to find one.
    const toolbar = el('div', 'toolbar');
    const find = el('input', 'find');
    find.placeholder = 'Find a space';
    find.value = this.words;
    find.setAttribute('aria-label', 'Find a space');
    find.oninput = () => { this.words = find.value; this.last = this.drawn = ''; this.look(); this.main.querySelector<HTMLInputElement>('.find')?.focus(); };
    toolbar.append(find);
    const makes = n ? this.deedsOf(n.source, 'Perspective').filter((d) => d.makes) : [];
    const join = makes.find((d) => /join|shared/i.test(d.title));
    const create = makes.find((d) => /creat|new|add|personal/i.test(d.title)) ?? makes[0];
    if (join) toolbar.append(this.sbtn('Join', () => this.ask(join, toolbar), { icon: 'sign-in' }));
    if (create) toolbar.append(this.sbtn('Create space', () => this.ask(create, toolbar), { icon: 'plus', variant: 'solid' }));
    out.push(toolbar);
    // Your spaces.
    const records = n ? this.records(n.source, 'Perspective').filter((r) => titleOf(r).toLowerCase().includes(this.words.toLowerCase())) : [];
    out.push(
      this.card({
        name: 'Perspective',
        title: 'Your spaces',
        sub: `${records.length === 1 ? '1 space' : `${records.length} spaces`}`,
        children: records.length ? records.map((r) => this.spaceRow(n!.source, r)) : [el('p', 'for', this.words ? 'No space matches.' : 'No spaces yet.')],
      }),
    );
    // Backup: two different files, each named for what it holds. The data layer writes your data and
    // nothing else — no keys, no recovery phrase; the machine writes a sealed copy of everything,
    // keys and all, for a restore or a move. Its deeds are found by name, so the row can not bind
    // to a file that holds more than it says.
    const data = this.noun('Data');
    const ddeeds = data ? this.deedsOf(data.source, 'Data') : [];
    const copies = this.noun('Copy');
    const cdeeds = copies ? this.deedsOf(copies.source, 'Copy') : [];
    const exportDeed = ddeeds.find((d) => d.id.endsWith('/!export'));
    const importDeed = ddeeds.find((d) => d.id.endsWith('/!import'));
    const saveCopy = cdeeds.find((d) => d.id.endsWith('/!save'));
    const bringCopy = cdeeds.find((d) => d.id.endsWith('/!bring'));
    out.push(
      this.card({
        name: 'Data',
        title: 'Backup',
        sub: 'Two different files, written only when you ask for them.',
        children: [
          this.srow('Your data as a file', {
            icon: 'archive',
            divided: false,
            sub: 'The data layer writes what it holds into one file, as text another node can read. It does not hold your keys or your recovery phrase.',
            end: [exportDeed ? this.askBtn('Export…', exportDeed, { icon: 'export' }) : this.soon()],
          }),
          this.srow('Read a data file back in', {
            icon: 'upload-simple',
            sub: 'What is in the file comes beside what is here. Only take a file you wrote yourself.',
            end: [importDeed ? this.askBtn('Choose file…', importDeed) : this.soon()],
          }),
          this.srow('A sealed copy of everything', {
            icon: 'key',
            sub: 'Written by the machine: your agent with its keys, your spaces and your settings, in one file sealed with a password you give it. The only way to have this agent on another computer, or again after the disk broke.',
            end: [saveCopy ? this.askBtn('Save a copy…', saveCopy, { icon: 'export' }) : this.soon()],
          }),
          this.srow('Put a sealed copy back', {
            icon: 'upload-simple',
            sub: 'The copy takes the place of what is here now; what is here now is kept in a folder beside.',
            end: [bringCopy ? this.askBtn('Choose file…', bringCopy) : this.soon()],
          }),
        ],
      }),
    );
    return out;
  }
  /** One space held: its tile, name and what it is, opening to its fields and deeds. */
  private spaceRow(source: string, r: Tree): HTMLElement {
    const box = el('details', 'thing');
    const sum = el('summary');
    const name = clip(titleOf(r), 80);
    const av = document.createElement('we-avatar');
    av.setAttribute('initials', name);
    av.setAttribute('hash', String(r[1]));
    av.setAttribute('size', '800');
    av.setAttribute('shape', 'tile');
    sum.append(av, el('span', 'sname', name));
    const shared = String(part(r, 'shared')?.[1] ?? part(r, 'type')?.[1] ?? '');
    if (shared) sum.append(el('span', 'ssub', /shared|neighbour|true/i.test(shared) ? 'Shared' : 'Personal'));
    sum.append(icon('caret-right', 'caret'));
    box.append(sum);
    box.open = this.opened.has(String(r[1]));
    box.addEventListener('toggle', () => (box.open ? this.opened.add(String(r[1])) : box.isConnected && this.opened.delete(String(r[1])), box.open && box.childElementCount === 1) && box.append(...this.thing(`${source}|${coded(String(r[1]))}`)));
    return box;
  }

  /** Library & modules: the app, its templates, and what is installed. */
  private library(): Node[] {
    return [
      this.card({
        title: 'The app around every space',
        sub: 'The rail, inbox and search you see in every space. Spaces choose their own template inside it.',
        children: [
          this.srow('The app you are in', {
            icon: 'squares-four',
            divided: false,
            sub: 'Coasys Browser · Built in · yours alone, the same in every space',
            end: [this.pill('Built in')],
          }),
        ],
      }),
      this.card({
        title: 'Templates',
        sub: 'What your spaces are built from. A new space starts from the default.',
        tag: this.soon(),
        children: [],
      }),
      this.card({
        title: 'Installed apps',
        sub: 'A whole interface as data: its chrome, templates, theme and kinds of record. It cannot bring code.',
        tag: this.soon(),
        children: [el('p', 'for', 'No apps installed yet.')],
      }),
      this.card({
        title: 'Modules',
        sub: 'Features that work everywhere. Turn one off and it leaves every space, for you only. A community still decides which panels run in its own space.',
        tag: this.soon(),
        children: [],
      }),
    ];
  }

  /** AI & connections: the models this node's apps use, where they run, and the apps that act as you. */
  private ai(): Node[] {
    const out: Node[] = [];
    const models = this.noun('Model');
    const modelRecords = models ? this.records(models.source, 'Model') : [];
    const standard = this.panelOf('Standard');
    const current = standard?.fields.find((f) => f.name === 'llm')?.value;
    const llms = modelRecords.filter((r) => /llm|language/i.test(String(part(r, 'modelType')?.[1] ?? part(r, 'kind')?.[1] ?? '')));
    const chat = llms.length ? llms : modelRecords;
    // The model every app gets unless it asks for another, chosen from the list.
    const newModel = models && this.deedsOf(models.source, 'Model').find((d) => d.makes || /add|new|creat/i.test(d.title));
    const children: Node[] = [];
    if (modelRecords.length) {
      children.push(
        this.srow('Default for writing and search', {
          divided: false,
          sub: 'The chat model an app gets when it asks for one.',
          end: [
            this.selectEl(
              chat.map((r) => ({ value: String(r[1]), label: titleOf(r) })),
              String(chat.find((r) => titleOf(r) === current || String(r[1]) === current)?.[1] ?? ''),
              (v) => {
                const deed = this.world.deeds(`${models!.source}|${coded(v)}`).find((d) => /standard|default/i.test(d.title));
                if (deed) this.send(deed, {});
              },
              'Default model',
            ),
          ],
        }),
      );
      for (const r of modelRecords) children.push(this.modelRow(models!.source, r, String(r[1]) === current || titleOf(r) === current));
    } else children.push(el('p', 'for', 'No models are set up, so apps that ask for one have nothing to use. Set up where models run below, then add one.'));
    out.push(
      this.card({
        name: 'Model',
        title: 'Models',
        sub: 'The models your apps use, and the server each runs on. Change the default and every app that asks follows.',
        action: newModel ? this.askBtn('Add a model', newModel, { icon: 'plus' }) : undefined,
        children,
      }),
    );
    // Where models run: this computer's own server, or others by their address or key.
    const where: Node[] = [];
    for (const name of ['LocalAi', 'Endpoint']) {
      const nn = this.noun(name);
      if (!nn) continue;
      where.push(el('h4', 'subhead', nn.inside.label));
      if (nn.inside.one) {
        const id = this.idOf(nn.source, name);
        where.push(...this.fields(id), ...this.deedButtons(id));
      } else {
        const rs = this.records(nn.source, name);
        if (rs.length) for (const r of rs) where.push(this.recordRow(nn.source, r));
        else where.push(el('p', 'for', 'There is none.'));
      }
      const make = this.deedsOf(nn.source, name).find((d) => d.makes || /add|new|creat/i.test(d.title));
      if (make) where.push(this.askBtn(`New ${nn.inside.label.toLowerCase()}`, make, { icon: 'plus' }));
    }
    out.push(
      this.card({
        name: 'LocalAi',
        title: 'Where models run',
        sub: 'A server on this computer keeps your words here. A server elsewhere, or a service with your own key, is the fallback when a model cannot run here.',
        children: where.length ? where : [el('p', 'for', 'Setting up your own server lands here.')],
      }),
    );
    // The prompts apps have registered against the models.
    if (this.noun('Task')) out.push(this.nounCard('Task', { title: 'Prompts apps use', sub: 'What each app asks the model to do.' }));
    // Apps and agents that do things in your name.
    const apps = this.noun('App');
    if (apps) {
      const rs = this.records(apps.source, 'App');
      out.push(
        this.card({
          name: 'App',
          title: 'Connected apps',
          sub: 'Apps and agents that do things in your name. Each can do only what you allowed, and you can cut it off at any time.',
          children: rs.length ? rs.map((r) => this.appRow(apps.source, r)) : [el('p', 'for', 'No apps have been given access to your account.')],
        }),
      );
    }
    return out;
  }
  /** One model: its name, the server serving it, and where it stands. */
  private modelRow(source: string, r: Tree, isDefault: boolean): HTMLElement {
    const row = el('div', 'srow');
    row.classList.add('divided');
    const kind = String(part(r, 'modelType')?.[1] ?? part(r, 'kind')?.[1] ?? '');
    row.append(this.tile(/transcription|speech/.test(kind) ? 'waveform' : /embedding/.test(kind) ? 'magnifying-glass' : 'sparkle'));
    const body = el('div', 'sbody');
    const top = el('div', 'stop');
    top.append(el('span', 'sname', titleOf(r)));
    if (isDefault) top.append(this.pill('Default', { tone: 'accent' }));
    body.append(top);
    const bits = [part(r, 'modelType')?.[1] ?? part(r, 'kind')?.[1], part(r, 'endpointId')?.[1] ?? part(r, 'endpoint')?.[1], part(r, 'remoteModel')?.[1]].filter(Boolean).map(String);
    if (bits.length) body.append(el('span', 'ssub', bits.join(' · ')));
    row.append(body);
    const end = el('div', 'send');
    const status = String(part(r, 'status')?.[1] ?? '');
    if (!status || /ready|true/i.test(status)) end.append(this.pill('Ready', { tone: 'success' }));
    else end.append(el('span', 'ssub', status));
    const deeds = this.world.deeds(`${source}|${coded(String(r[1]))}`);
    const edit = deeds.find((d) => /edit|rename/i.test(d.title));
    const std = deeds.find((d) => /standard|default/i.test(d.title));
    const remove = deeds.find((d) => /remove|delete|trash/i.test(d.title));
    if (edit) end.append(this.iconBtn('pencil-simple', 'Edit this model', () => this.ask(edit, row)));
    if (!isDefault && std) end.append(this.sbtn('Make default', () => this.send(std, {}, end)));
    if (remove) end.append(this.iconBtn('trash', 'Remove this model', () => this.ask(remove, row)));
    row.append(end);
    return row;
  }
  /** One app holding credentials as you: who it is and cutting it off. */
  private appRow(source: string, r: Tree): HTMLElement {
    const row = el('div', 'srow');
    row.classList.add('divided');
    row.append(this.tile('plugs-connected', 'purple'));
    const body = el('div', 'sbody');
    const top = el('div', 'stop');
    top.append(el('span', 'sname', titleOf(r)));
    if (/revoked|revoke/i.test(String(part(r, 'revoked')?.[1] ?? ''))) top.append(this.pill('Revoked', { tone: 'danger' }));
    body.append(top);
    const sub = [part(r, 'description')?.[1], part(r, 'url')?.[1]].filter(Boolean).map(String).join(' · ');
    if (sub) body.append(el('span', 'ssub', sub));
    row.append(body);
    const end = el('div', 'send');
    for (const d of this.world.deeds(`${source}|${coded(String(r[1]))}`)) {
      if (/revoke|access/i.test(d.title)) end.append(this.sbtn(d.title, () => this.ask(d, row), { tone: 'danger' }));
      else end.append(this.iconBtn('trash', d.title, () => this.ask(d, row)));
    }
    row.append(end);
    return row;
  }

  /** Devices: this computer, and the other devices that act as you. */
  private devices(): Node[] {
    const out: Node[] = [];
    // This computer, as WE's "This device" card.
    const machine = this.sources.find((s) => s !== this.sources[0]);
    const md = machine ? this.world.about(machine, '') : undefined;
    const mp = machine ? this.world.panel(`${machine}|`) : undefined;
    const running = mp?.fields.find((f) => f.name === 'running')?.value;
    const card = this.card({ children: [] });
    const head = el('div', 'yrow');
    head.append(this.tile('laptop', 'accent', 'lg'));
    const w = el('div', 'ywords');
    w.append(el('span', 'ghead', 'This computer'), el('span', 'yname', md?.name ?? 'This computer'));
    const version = mp?.fields.find((f) => f.name === 'version')?.value;
    if (version && version !== '—') w.append(el('span', 'ysub', version));
    head.append(w, running ? this.pill(running === 'yes' ? 'Running' : 'Off', { tone: running === 'yes' ? 'success' : '' }) : el('span'));
    card.append(head);
    card.append(
      this.srow('Advanced', {
        sub: 'Hosting, network, languages and logs, for when something’s wrong',
        end: [this.sbtn('Open', () => this.go(this.sources[0], 'advanced'), { icon: 'caret-right' })],
      }),
    );
    // It leaves your identity and is signed out. What it did before stays yours.
    const person = this.noun('Person');
    const leave = person && this.deedsOf(person.source, 'Person').find((d) => /leave|unlink|remove this/i.test(d.title));
    if (leave)
      card.append(
        this.srow('Remove this computer', {
          sub: 'It leaves your identity and is signed out. What it did before stays yours.',
          end: [this.sbtn('Remove', () => this.ask(leave, card), { tone: 'danger' })],
        }),
      );
    out.push(card);
    // What the machine says about the identity on it, and what is asked of it.
    for (const n of ['Identity', 'Request', 'Copy', 'Device']) if (this.noun(n)) out.push(this.nounCard(n));
    // Your other devices: each holds its own copy of your key.
    if (person) {
      const rs = this.records(person.source, 'Person');
      const add = this.deedsOf(person.source, 'Person').find((d) => d.makes || /add|link|creat/i.test(d.title));
      out.push(
        this.card({
          name: 'Person',
          title: 'Your other devices',
          sub: 'Each holds its own copy of your key. Removing one signs it out, and what it did before stays yours.',
          children: rs.length ? rs.map((r) => this.recordRow(person.source, r)) : [el('p', 'for', 'No other devices yet.')],
        }),
      );
      if (add) {
        const tacts = el('div', 'tacts');
        tacts.append(this.askBtn('Add a device', add, { icon: 'plus' }));
        out.push(tacts);
      }
    }
    return out;
  }

  /** Advanced: hosting other people, camera and microphone, the network underneath. */
  private advanced(): Node[] {
    const out: Node[] = [];
    // Hosting: where the node says who may keep their agent on it, its page carries the real
    // switches and asks. Where it says nothing the card keeps WE's words and a placeholder.
    if (!this.words) {
      out.push(this.ghead('Hosting'));
      const hosting = this.noun('Hosting');
      out.push(
        this.card({
          title: 'Host other people on this computer',
          sub: hosting ? 'Who may keep their agent on this node, and what that costs them, on its own page.' : 'Off. This computer is for your own use.',
          action: hosting ? this.sbtn('Open', () => this.go(hosting.source, 'Hosting'), { icon: 'caret-right' }) : this.soon(),
          children: [],
        }),
      );
    }
    // Camera & microphone: what calls capture with on this computer.
    const sound = this.noun('Sound');
    if (sound) {
      const w = this.words.toLowerCase();
      const all = this.records(sound.source, 'Sound');
      const rows: Node[] = [];
      if (all.length) for (const r of all.filter((r) => !w || titleOf(r).toLowerCase().includes(w))) rows.push(this.recordRow(sound.source, r));
      else {
        const id = this.idOf(sound.source, 'Sound');
        rows.push(...this.fields(id, [], this.words));
        if (!w) rows.push(...this.deedButtons(id));
      }
      if (rows.length || !w) {
        out.push(this.ghead('Camera & microphone'));
        out.push(this.card({ name: 'Sound', sub: 'What calls capture with on this computer. Remembered here, and not carried to your other devices.', children: rows }));
      }
    }
    // The network underneath: peers, trust and logs, for when something is wrong.
    const inner: Node[] = [];
    const many = ['Runtime', 'Trusted', 'Network', 'Log', 'Settings', 'Language', 'Relay']
      .map((name) => this.noun(name))
      .filter((n): n is Noun => Boolean(n))
      .reduce((n, x) => n + (this.world.panel(this.idOf(x.source, x.name))?.fields.length ?? 0), 0) > 12;
    if (many) {
      const find = el('input', 'find');
      find.placeholder = 'Find a setting';
      find.value = this.words;
      find.setAttribute('aria-label', 'Find');
      find.oninput = () => { this.words = find.value; this.last = this.drawn = ''; this.look(); this.main.querySelector<HTMLInputElement>('.find')?.focus(); };
      inner.push(find);
    }
    for (const name of ['Runtime', 'Trusted', 'Network', 'Log', 'Settings', 'Language', 'Relay']) {
      const n = this.noun(name);
      if (!n) continue;
      const block: Node[] = [];
      if (n.inside.one) {
        const id = this.idOf(n.source, name);
        block.push(...this.fields(id, [], this.words));
        if (!this.words) {
          block.push(...this.deedButtons(id));
          const t = this.records(n.source, name)[0] ?? this.host.open(n.source, name);
          if (t) block.push(...this.said(t));
        }
      } else {
        const rs = this.records(n.source, name).filter((r) => !this.words || titleOf(r).toLowerCase().includes(this.words.toLowerCase()));
        for (const r of rs) block.push(this.recordRow(n.source, r));
        if (!rs.length && !this.words) block.push(el('p', 'for', 'There is none.'));
        const make = this.deedsOf(n.source, name).find((d) => d.makes || /add|new|creat|trust/i.test(d.title));
        if (make) block.push(this.askBtn(`New ${n.inside.label.toLowerCase()}`, make, { icon: 'plus' }));
      }
      if (this.words && !block.length) continue;
      const subhead = el('h4', 'subhead', n.inside.label);
      // A noun an area holds can be looked up by name: choosing it lands here, as WE's cards do.
      subhead.dataset.card = name;
      inner.push(subhead);
      if (n.inside.whatFor) inner.push(el('p', 'for', `${n.inside.whatFor}.`.replace(/\.\.$/, '.')));
      inner.push(...block);
      if (!this.words) inner.push(...this.missing(name));
    }
    if (inner.length) {
      out.push(this.ghead('Network'));
      out.push(this.card({ name: 'Runtime', sub: 'Peers, trust and logs underneath your spaces: for when something is wrong.', children: inner }));
    }
    return out;
  }

  // ─── A page of its own: a noun no area holds, or the machine ────────────────
  private nounPage(source: string, name: string, tree: Tree): void {
    const d = this.world.about(source, name)!;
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
      for (const r of records) out.push(this.recordRow(source, r));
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
  private write(field: string, row: HTMLElement): void {
    const box = el('div', 'edit');
    row.after(box);
    row.classList.add('writing');
    this.host.ask(this.world.ask([field]), box, () => (box.remove(), row.classList.remove('writing'), (this.last = this.drawn = ''), this.look()));
  }

  /** One thing: its fields by section, then what can be done with it. */
  private thing(id: string): Node[] {
    const p = this.world.panel(id);
    if (!p) return [];
    const by = new Map<string, About['fields']>();
    const out: Node[] = [];
    const many = p.fields.length > 12;
    const w = this.words.toLowerCase();
    if (many) {
      const find = el('input', 'find');
      find.placeholder = 'Find a setting';
      find.value = this.words;
      find.setAttribute('aria-label', 'Find');
      find.oninput = () => { this.words = find.value; this.last = this.drawn = ''; this.look(); this.main.querySelector<HTMLInputElement>('.find')?.focus(); };
      out.push(find);
    }
    for (const f of p.fields) if (!w || `${f.label} ${f.whatFor} ${f.section}`.toLowerCase().includes(w)) by.set(f.section, [...(by.get(f.section) ?? []), f]);
    for (const [section, fields] of [...by].sort(([a], [b]) => a.localeCompare(b))) {
      if (section) out.push(el('h4', 'subhead', section));
      for (const f of fields) {
        if (f.type === 'lines') {
          const l = new Lines();
          this.lines.set(`${id}/.${f.name}`, l);
          out.push(el('span', 'sname', f.label), l.el);
        } else out.push(this.fieldRow(f));
      }
    }
    const it = this.world.at(id)?.tree;
    return [...out, ...this.deedButtons(id), ...(it ? this.said(it) : [])];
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
