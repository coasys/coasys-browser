/**
 * The bar at the top of the draft place, and the question before it is published. The words are `SAYS`.
 */
import { el, press } from './layer';
import { SAYS } from './public';

export interface DraftLine { title: string; detail?: string }
export interface DraftBar {
  readonly el: HTMLElement;
  look(state: { text: string } | undefined): void;
}

/** A bar: whose version others see, and the two things one can do with the draft. */
export function draftBar(does: { publish(): void; throwAway(): void }): DraftBar {
  const box = el('div', 'draft-bar');
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', SAYS.draft);
  box.hidden = true;
  const text = el('p');
  const publish = press(SAYS.publish, () => does.publish(), 'fill');
  const away = press(SAYS.throw, () => does.throwAway());
  box.append(text, publish, away);
  return {
    el: box,
    look(state) {
      box.hidden = !state;
      text.textContent = state?.text ?? '';
    },
  };
}

const line = (item: DraftLine): HTMLElement => {
  const li = el('li');
  li.append(el('b', '', item.title));
  if (item.detail) li.append(document.createTextNode(' '), el('span', '', item.detail));
  return li;
};

/** What would be published. Nothing is sent until the person answers. */
export function askDraft(q: { title?: string; added: DraftLine[]; gone: DraftLine[]; protect: boolean; unsigned: boolean; tooBig: boolean; confirm?: string; onYes(): void }): void {
  const box = el('dialog', 'draft-ask');
  const head = el('h2', '', q.title ?? SAYS.ask);
  head.id = 'draft-ask-title';
  box.setAttribute('aria-labelledby', head.id);
  box.setAttribute('aria-modal', 'true');
  const list = (title: string, items: DraftLine[]): HTMLElement | undefined => {
    if (!items.length) return undefined;
    const ul = el('ul');
    for (const item of items) ul.append(line(item));
    const box = el('div');
    box.append(el('h3', '', title), ul);
    return box;
  };
  const added = list(SAYS.added, q.added);
  const gone = list(SAYS.gone, q.gone);
  const notes = el('div');
  if (q.added.length) notes.append(el('p', 'draft-public', SAYS.everybody));
  if (!q.added.length && !q.gone.length && !q.protect) notes.append(el('p', '', SAYS.same));
  if (q.unsigned) notes.append(el('p', '', SAYS.unsigned));
  if (q.protect) notes.append(el('p', '', SAYS.protect));
  if (q.tooBig) notes.append(el('p', '', SAYS.tooBig));
  let done = false;
  const close = (): void => { if (done) return; done = true; box.close(); box.remove(); };
  const yes = press(q.confirm ?? (q.protect ? SAYS.mean : SAYS.yes), () => { close(); q.onYes(); }, 'fill');
  yes.disabled = q.tooBig;
  const no = press(SAYS.no, () => close());
  no.dataset.back = 'yes';
  const end = el('div', 'draft-end');
  end.append(yes, no);
  box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  box.append(head, ...(added ? [added] : []), ...(gone ? [gone] : []), notes, end);
  document.body.append(box);
  box.showModal();
  no.focus();
}
