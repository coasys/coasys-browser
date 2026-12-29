/**
 * The field to filter with, one for the canvas and the list and the same on every level: words, and a choice of kind, person,
 * state and of what a kind has as choices or as yes and no. It always says how many of how many are left. On the canvas what
 * does not fit fades and stays where it is; in the list it is left out. Nothing of it is kept: who comes back sees everything.
 */
import { icon } from './icon';
import { EXAMPLES, type Levels, split } from './levels';
import { el } from './panel';
import type { Plane } from './plane';
import { type Board, facetsOf, fits, isOn, NONE, type Sift } from './things';

export class Strip {
  readonly el = el('div', 'sift');
  private field = el('input');
  private facets = el('div', 'facets');
  private count = el('output');
  private clear = el('button', 'clear', 'Clear');
  private toggle = el('button', 'show');
  private offer = el('div', 'offer');
  private other = el('button', 'other');
  private wide = false;
  private id = '';
  private drawn = '';
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** What is new since one was in the place of a level, when something is. */
  fresh: (level: string) => { label: string; value: NonNullable<Sift['since']> } | undefined = () => undefined;

  constructor(private world: Levels, private plane: Plane, private show: (as: 'data' | 'list') => void) {
    this.el.setAttribute('role', 'search');
    this.toggle.type = this.clear.type = 'button';
    this.toggle.append(icon('funnel'), el('span', '', 'Filter'));
    this.toggle.title = 'Filter what is here ( F )';
    this.toggle.onclick = () => this.open();
    this.field.type = 'text';
    this.field.placeholder = 'Filter';
    this.field.setAttribute('aria-label', 'Filter what is here by words');
    this.field.autocomplete = 'off';
    this.count.setAttribute('role', 'status');
    this.clear.onclick = () => { this.set(NONE); this.field.value = ''; this.shut(); };
    this.field.oninput = () => { clearTimeout(this.timer); this.timer = setTimeout(() => this.set({ ...this.sift, text: this.field.value }), 90); };
    this.field.onkeydown = (e) => {
      if (e.key === 'Escape') { if (isOn(this.sift) || this.field.value) this.clear.click(); else this.shut(); this.rows()?.focus({ preventScroll: true }); }
      else if ((e.key === 'ArrowDown' || e.key === 'Enter') && this.rows()) { clearTimeout(this.timer); this.set({ ...this.sift, text: this.field.value }); this.rows()!.focus({ preventScroll: true }); if (e.key === 'ArrowDown') this.rows()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); }
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    const box = el('div', 'box');
    box.append(icon('funnel'), this.field, this.facets, this.count, this.clear);
    // On a phone the bar has no room for the switch: it stands here.
    this.other.type = 'button';
    this.other.onclick = () => this.show(this.asList ? 'data' : 'list');
    const row = el('div', 'line');
    row.append(this.toggle, box, this.other);
    this.el.append(row, this.offer);
    plane.listeners.states.add(() => this.fade());
    addEventListener('keydown', (e) => {
      if (e.key?.toLowerCase() !== 'f' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || this.el.hidden || e.composedPath().some((n) => n instanceof HTMLElement && (/^(input|textarea|select)$/i.test(n.tagName) || n.isContentEditable))) return;
      e.preventDefault();
      this.open();
    });
  }
  private get board(): Board { return this.world.board(this.id); }
  private get sift(): Sift { return this.board.sift; }
  private rows = (): HTMLElement | null => document.querySelector<HTMLElement>('.frame.current .listing');
  private get asList(): boolean { return this.world.modeOf(this.id) === 'list'; }

  /** One is at a level now, or what is known of it changed. */
  look(on: boolean): void {
    const id = this.plane.current;
    const here = on && this.world.modes(id).includes('list') && ['data', 'list'].includes(this.world.modeOf(id));
    this.el.hidden = !here;
    document.documentElement.toggleAttribute('data-list', here && this.world.modeOf(id) === 'list');
    if (id !== this.id) (this.wide = false), (this.field.value = ''), (this.drawn = '');
    this.id = id;
    if (!here) return void this.fade();
    // The list looks at what is there by itself, and keeps the row under the pointer in its place.
    if (!this.asList && (this.wide || isOn(this.sift))) this.board.again();
    this.draw();
  }
  open(letter = ''): void {
    this.wide = true;
    this.draw();
    this.field.focus({ preventScroll: true });
    if (letter) { this.field.value += letter; this.field.dispatchEvent(new Event('input')); }
  }
  /** The list looked again at what is there. */
  counted(): void {
    if (!this.el.hidden && this.asList) this.draw();
  }
  private shut(): void {
    this.wide = false;
    this.draw();
  }
  private set(s: Sift): void {
    this.board.set(s);
    this.draw();
    this.fade();
  }
  private draw(): void {
    const { world, id } = this;
    const open = this.wide || this.asList || isOn(this.sift);
    this.el.toggleAttribute('data-open', open);
    this.el.toggleAttribute('data-on', isOn(this.sift));
    const other = this.asList ? 'Canvas' : 'List';
    if (this.other.title !== other) (this.other.title = other), this.other.setAttribute('aria-label', `Show as ${other.toLowerCase()}`), this.other.replaceChildren(icon(this.asList ? 'circles-three' : 'list-bullets'));
    const more = world.offersList(id);
    const offer = more && `${more.shown.toLocaleString('en-GB')} of ${more.of.toLocaleString('en-GB')} stand here.`;
    if (this.offer.dataset.now !== (offer ?? '')) {
      this.offer.dataset.now = offer ?? '';
      const [yes, no] = [el('button', '', 'Show as list'), el('button', 'x', '×')];
      yes.type = no.type = 'button';
      no.setAttribute('aria-label', 'Do not say this again here');
      yes.onclick = () => { world.offered(id); this.show('list'); };
      no.onclick = () => { world.offered(id); this.draw(); };
      this.offer.replaceChildren(...(offer ? [el('span', '', offer), yes, no] : []));
    }
    this.offer.hidden = !offer;
    if (!open) return;
    const { sift, board } = this;
    const people = world.authors(id);
    // Who filters by it goes on doing so when the line is put away.
    const since = this.fresh(id) ?? (sift.since ? { label: 'New since', value: sift.since } : undefined);
    const facets = [...(since ? [{ key: 'since', label: 'new since', any: 'Everything', options: [{ value: '1', label: since.label }] }] : []), ...facetsOf(board.kinds, sift, people, world.takeable(board.kinds.map((k) => k.description)))].slice(0, innerWidth < 700 ? 3 : 5);
    const now = JSON.stringify([id, facets, sift.kind, sift.by, sift.state, sift.who, sift.since?.key, sift.fields, board.time, board.mixed, this.asList]);
    if (now !== this.drawn) {
      this.drawn = now;
      const had = document.activeElement instanceof HTMLSelectElement ? document.activeElement.name : '';
      const kids: HTMLElement[] = facets.map((f) => {
        const s = el('select');
        s.name = f.key;
        s.setAttribute('aria-label', f.label);
        const mine = f.key === 'since' ? (sift.since ? '1' : '') : f.key.startsWith('.') ? (sift.fields[f.key.slice(1)] ?? '') : (sift[f.key as 'kind' | 'by' | 'state' | 'who'] ?? '');
        s.append(new Option(f.any ?? `Any ${f.label}`, ''), ...f.options.map((o) => new Option(o.label, o.value)));
        s.value = mine;
        s.toggleAttribute('data-set', Boolean(mine));
        s.onchange = () => this.set(f.key === 'since' ? { ...this.sift, since: s.value ? since!.value : undefined } : f.key.startsWith('.') ? { ...this.sift, fields: { ...this.sift.fields, [f.key.slice(1)]: s.value } } : f.key === 'kind' ? { ...this.sift, kind: s.value, state: '', fields: {} } : { ...this.sift, [f.key]: s.value });
        return s;
      });
      if (this.asList && board.mixed) {
        const b = el('button', 'time', board.time ? 'By kind' : 'By time');
        b.type = 'button';
        b.title = board.time ? 'A section for each kind' : 'All kinds in one list, the newest first';
        b.onclick = () => { board.time = !board.time; board.tell(); this.draw(); };
        kids.push(b);
      }
      this.facets.replaceChildren(...kids);
      if (had) this.facets.querySelector<HTMLElement>(`[name="${CSS.escape(had)}"]`)?.focus({ preventScroll: true });
    }
    const [n, all, within] = [board.count(), board.all(), board.within()];
    const say = (x: number | undefined): string => x?.toLocaleString('en-GB') ?? '…';
    const text = isOn(sift) ? `${say(n)} of ${say(all)}${within ? `, in the ${say(within)} newest` : ''}` : `${say(all)}`;
    if (this.count.textContent !== text) this.count.textContent = text;
    this.clear.hidden = !isOn(sift);
  }

  /** On the canvas: what does not fit fades. Nothing moves. */
  private fade(): void {
    const { world, plane, id } = this;
    if (!id || id !== plane.current) return;
    const on = !this.el.hidden && world.modeOf(id) === 'data' && isOn(this.sift);
    if (!on && !plane.el.classList.contains('sifting')) return;
    plane.el.classList.toggle('sifting', on);
    const { kinds } = this.board;
    for (const l of world.links(id)) {
      const f = plane.element([...plane.currentPath, l.child]);
      if (!f) continue;
      let out = false;
      let hits = '';
      if (on) {
        const { address, from, source } = split(l.child);
        const t = id === world.root || id === EXAMPLES ? undefined : world.tree(l.child);
        if (from) out = false;
        else if (t?.[0] === 'RECORD') out = !fits(t, this.sift, (r) => world.whose(split(l.child).source, r));
        else if (t?.[0] === 'GROUP') { const n = kinds.find((k) => k.key === `${source}|${address}`)?.count(); out = n === 0; hits = n ? `${n}` : ''; }
        else out = !kinds.some((k) => k.indexOf(l.child) >= 0);
      }
      f.classList.toggle('sifted-out', out);
      if (hits) f.dataset.hits = hits;
      else delete f.dataset.hits;
    }
  }
}
