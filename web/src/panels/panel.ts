/**
 * Beside a place, on the right: its own fields, each written where it stands, and who keeps the rules. Made from what
 * the place says it is. The same rows are the page of the node: `rows` draws them wherever they are needed.
 */
import { SHOWN } from '../map/arrange';
import type { About, Levels } from '../workspace/levels';
import type { Plane } from '../workspace/plane';
import { type Trust, viewName } from '../engine/trust';

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

/** The fields of a place. `press` opens one for writing in its row; it says whether it did. */
export function rows(fields: About['fields'], press: (id: string, box: HTMLElement) => void): HTMLElement {
  const list = el('div', 'rows');
  for (const f of fields) {
    const row = el('div', 'row');
    row.dataset.field = f.id;
    const value = f.write ? el('button', 'value', f.value || 'add …') : el('span', 'value', f.value || '–');
    if (!f.value) value.classList.add('none');
    if (!f.value && f.write) value.setAttribute('aria-label', `add ${f.label}`);
    if (f.type === 'picture' && /^data:image\//i.test(f.value)) {
      const img = el('img', 'pic');
      img.src = f.value;
      img.alt = f.label;
      value.replaceChildren(img);
    }
    if (value instanceof HTMLButtonElement) {
      value.type = 'button';
      value.title = 'Change it';
      value.onclick = () => press(f.id, row);
    }
    const tags = el('span', 'tags');
    if (f.restart) tags.append(el('span', 'tag', 'needs restart'));
    if (f.secret) tags.append(el('span', 'tag', 'asks each time'));
    row.append(el('span', 'what', f.label), ...(tags.childElementCount ? [tags] : []), value);
    if (f.whatFor) row.append(el('span', 'for', f.whatFor));
    if (f.note) row.append(el('span', 'note', f.note));
    list.append(row);
  }
  return list;
}

export class Panel {
  readonly el = el('aside', 'about');
  open = false;
  private shown = '';
  constructor(private about: () => About | undefined, private press: (id: string, box: HTMLElement) => void, private dna: () => void, private more: () => HTMLElement[] = () => []) {
    this.el.setAttribute('aria-label', 'About this place');
    this.look();
  }
  toggle(on = !this.open): void {
    this.open = on;
    this.look();
  }
  look(): void {
    const about = this.open ? this.about() : undefined;
    this.el.hidden = !about;
    const extra = about ? this.more() : [];
    const now = JSON.stringify(about ?? null) + extra.map((e) => e.outerHTML).join('');
    // Somebody writes in it: it is drawn again when that is over.
    if (now === this.shown || (about && this.el.querySelector('.edit'))) return;
    this.shown = now;
    this.el.replaceChildren();
    if (!about) return;
    const dna = el('button', 'dna', 'What can be here, and what it means');
    dna.type = 'button';
    dna.onclick = this.dna;
    this.el.append(el('span', 'what', about.kind), el('h2', '', about.name));
    if (about.whatFor) this.el.append(el('p', '', about.whatFor));
    this.el.append(rows(about.fields, this.press), ...extra);
    if (about.kept) this.el.append(el('span', 'what', 'Who keeps the rules'), el('p', 'kept', `${about.kept.who.replace(/^./, (c) => c.toUpperCase())}.${about.kept.what ? ` ${about.kept.what}.` : ''}`));
    if (about.guessed) this.el.append(el('p', 'for', 'This place says nothing about itself.'));
    else if (about.missing.length) this.el.append(el('p', 'for', `Not said here: ${about.missing.join('; ')}.`));
    this.el.append(dna);
  }
}

/** How the level is arranged: a choice of a few, for everybody or for me, and a way to tidy up that can be taken back. */
export function arranging(world: Levels, plane: Plane, tidy: () => void): HTMLElement[] {
  const id = plane.current;
  const it = world.arrangement(id);
  if (!it) return [];
  const box = el('div', 'arranging');
  const row = (label: string, options: { label: string; on: boolean; pick: () => void }[]) => {
    const r = el('div', 'choice');
    r.append(el('span', 'what', label));
    for (const o of options) {
      const b = el('button', '', o.label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(o.on));
      b.onclick = () => plane.ease(o.pick);
      r.append(b);
    }
    box.append(r);
  };
  row('How things stand', SHOWN.map((m) => ({ label: m, on: it.mode === m, pick: () => world.setArrange(id, { MODE: m }) })));
  if (it.follows) row('What belongs to a thing', [0, 1, 2, 3].map((d) => ({ label: d ? `${d} deep` : 'inside', on: it.depth === d, pick: () => world.setArrange(id, { DEPTH: d }) })));
  row('For', it.can ? [{ label: 'everybody', on: !it.only, pick: () => world.setOnly(id, false) }, { label: 'only me', on: it.only, pick: () => world.setOnly(id, true) }] : [{ label: 'only me', on: true, pick: () => {} }]);
  if (!it.can) box.append(el('span', 'for', 'This place has no way to keep where things stand. It is kept on this device.'));
  row('', [{ label: 'Tidy up', on: false, pick: tidy }, ...(it.undo ? [{ label: 'Undo', on: false, pick: () => world.untidy(id) }] : [])]);
  return [box];
}

/** What views may do here without a question, each with a way to take it back. */
export function allowed(trust: Trust, source: string | undefined, changed: () => void): HTMLElement[] {
  const space = source === undefined ? undefined : trust.spaceOf(source);
  const list = trust.list().filter((a) => a.space === space);
  if (!list.length) return [];
  const box = el('div', 'allowed');
  box.append(el('span', 'what', 'Views may do this here without asking'));
  for (const a of list) {
    const row = el('div', 'grant');
    const b = el('button', '', 'Ask again');
    b.type = 'button';
    b.onclick = () => (trust.revoke(a), changed());
    row.append(el('span', '', `${viewName(a.view)}: ${a.short}`), b);
    box.append(row);
  }
  return [box];
}
