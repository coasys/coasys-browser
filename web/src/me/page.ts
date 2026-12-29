/**
 * Me, as a layer of its own. It can open and close. It does not know where it hangs, and it does not ask
 * anybody: it draws what it was given (`show`), and leaves out whatever was not. `ways` lead on from it, and close it.
 */
import { PHONE, type MeKnown } from './words';

const el = (tag: string, cls = '', text = ''): HTMLElement => {
  const made = document.createElement(tag);
  if (cls) made.className = cls;
  if (text) made.textContent = text;
  return made;
};

export interface MePage {
  readonly el: HTMLDialogElement;
  readonly opened: boolean;
  open(): void;
  close(): void;
  show(known: MeKnown): void;
}

const PICTURE = /^data:image\//i;

const section = (title: string, id: string, lead: string): HTMLElement => {
  const box = el('section');
  const h = el('h2', '', title);
  h.setAttribute('id', id);
  box.setAttribute('aria-labelledby', id);
  box.append(h, el('p', 'me-lead', lead));
  return box;
};

const line = (name: string, detail?: string): HTMLElement => {
  const row = el('li');
  row.append(el('span', 'sname', name));
  if (detail) row.append(el('span', 'ssub', detail));
  return row;
};

/** The face, the name, the Coasys ID, one line per device, the key log, and what stays on your phone. */
export function mePage(ways: () => { text: string; run: () => void }[] = () => []): MePage {
  const root = document.createElement('dialog');
  root.className = 'me-page';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'me-title');
  root.setAttribute('data-me', 'page');
  const bar = el('div', 'me-bar');
  const closeBtn = el('button', 'me-x', 'Close');
  closeBtn.setAttribute('type', 'button');
  closeBtn.setAttribute('aria-label', 'Close');
  bar.append(closeBtn);
  const cols = el('div', 'me-cols');
  root.append(bar, cols);

  let opened = false;
  let back: HTMLElement | undefined;

  const shut = (): void => {
    if (!opened) return;
    opened = false;
    const there = back;
    back = undefined;
    const leave = (): void => {
      const stuck = document.activeElement;
      if (stuck instanceof HTMLElement && root.contains(stuck)) stuck.blur?.();
    };
    leave();
    if (typeof root.close === 'function') { if (root.open) root.close(); }
    else root.removeAttribute('open');
    if (there) there.focus();
    leave();
  };
  const open = (): void => {
    if (opened) return;
    opened = true;
    const active = document.activeElement;
    back = active instanceof HTMLElement && !root.contains(active) ? active : undefined;
    try {
      if (typeof root.showModal === 'function') root.showModal();
      else root.setAttribute('open', '');
    } catch {
      root.setAttribute('open', '');
    }
    closeBtn.focus();
  };
  closeBtn.addEventListener('click', () => shut());
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation?.();
      shut();
      return;
    }
    if (e.key !== 'Tab' || !opened) return;
    const list = [...root.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea')].filter((item) => !item.hasAttribute('disabled'));
    const first = list[0];
    const last = list[list.length - 1];
    if (!first || !last) return;
    const active = document.activeElement;
    if (e.shiftKey ? active === first || !root.contains(active) : active === last || !root.contains(active)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });
  root.addEventListener('cancel', (e) => { e.preventDefault(); shut(); });

  const show = (known: MeKnown): void => {
    const head = el('header', 'me-side');
    if (known.picture && PICTURE.test(known.picture)) {
      const face = el('div', 'me-face');
      const img = el('img');
      const alt = known.name || 'Your picture';
      img.setAttribute('alt', alt);
      img.setAttribute('src', known.picture);
      face.append(img);
      head.append(face);
    }
    const title = el('h1', '', known.name || 'Me');
    title.setAttribute('id', 'me-title');
    head.append(title);
    if (known.about) head.append(el('p', 'me-about', known.about));
    if (known.id) {
      const id = el('p', 'me-id');
      id.append(el('span', 'what', 'Coasys ID'), el('span', 'did', known.id));
      head.append(id);
    } else if (known.noId) head.append(el('p', 'me-none', 'This host has no Coasys ID.'));

    const main = el('main');
    const any = Boolean(known.name || known.about || (known.picture && PICTURE.test(known.picture)) || known.id || known.noId || known.devices || known.log);
    if (!any) {
      const none = el('p', 'me-none', 'Nothing of you is known from this host.');
      none.setAttribute('role', 'status');
      main.append(none);
    }
    if (known.devices) {
      const box = section('Devices', 'me-devices', 'Whoever has one of these keys counts as you.');
      if (known.devices.length) {
        const list = el('ul', 'me-devs');
        for (const device of known.devices) list.append(line(device.name, device.detail));
        box.append(list);
      } else box.append(el('p', 'me-none', 'No device is listed.'));
      main.append(box);
    }
    if (known.log) {
      const box = section('What happened with your keys', 'me-log-title', 'The key log. Everybody can check it, and nobody can change what is in it. A date is not known here.');
      if (known.log.length) {
        const list = el('ol', 'me-log');
        for (const entry of known.log) list.append(line(entry.title, entry.detail));
        box.append(list);
      } else box.append(el('p', 'me-none', 'The key log has no line.'));
      main.append(box);
    }
    if (known.id) {
      const box = section('On your phone', 'me-phone', 'The master key stays on your phone. This page does not hold it.');
      const list = el('ul', 'me-phone-list');
      for (const text of PHONE) list.append(el('li', '', text));
      box.append(list);
      main.append(box);
    }
    const on = known.id ? ways() : [];
    if (on.length) {
      const box = section('More of you and this app', 'me-more', 'Your profile, your host, and how this app works.');
      const row = el('div', 'me-ways');
      for (const way of on) {
        const b = el('button', 'me-way', way.text);
        b.setAttribute('type', 'button');
        b.setAttribute('data-way', way.text.toLowerCase());
        b.addEventListener('click', () => { shut(); way.run(); });
        row.append(b);
      }
      box.append(row);
      main.append(box);
    }
    // What had the focus is made anew.
    const had = cols.contains(document.activeElement) ? document.activeElement?.getAttribute('data-way') : undefined;
    cols.replaceChildren();
    cols.append(head, main);
    if (had) (cols.querySelector<HTMLElement>(`[data-way="${had}"]`) ?? closeBtn).focus();
  };

  show({});
  return { el: root, get opened() { return opened; }, open, close: shut, show };
}
