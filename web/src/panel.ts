/**
 * Beside a place, on the right: its own fields, each written where it stands, and who keeps the rules. Made from what
 * the place says it is. The same rows are the page of the node: `rows` draws them wherever they are needed.
 */
import type { About } from './levels';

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
    const value = f.write ? el('button', 'value', f.value || 'not set') : el('span', 'value', f.value || 'not set');
    if (!f.value) value.classList.add('none');
    if (value instanceof HTMLButtonElement) {
      value.type = 'button';
      value.title = 'Change it';
      value.onclick = () => press(f.id, row);
    }
    row.append(el('span', 'what', f.label), value);
    if (f.whatFor) row.append(el('span', 'for', f.whatFor));
    if (f.restart) row.append(el('span', 'for', 'A change counts when it starts again.'));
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
    const shut = el('button', 'x', '×');
    shut.type = 'button';
    shut.setAttribute('aria-label', 'Close');
    shut.onclick = () => this.toggle(false);
    const dna = el('button', 'dna', 'What can be here, and what it means');
    dna.type = 'button';
    dna.onclick = this.dna;
    this.el.append(shut, el('span', 'what', about.kind), el('h2', '', about.name));
    if (about.whatFor) this.el.append(el('p', '', about.whatFor));
    this.el.append(rows(about.fields, this.press), ...extra);
    if (about.kept) this.el.append(el('span', 'what', 'Who keeps the rules'), el('p', 'kept', `${about.kept.who.replace(/^./, (c) => c.toUpperCase())}.${about.kept.what ? ` ${about.kept.what}.` : ''}`));
    if (about.guessed) this.el.append(el('p', 'for', 'This place says nothing about itself.'));
    else if (about.missing.length) this.el.append(el('p', 'for', `Not said here: ${about.missing.join('; ')}.`));
    this.el.append(dna);
  }
}
