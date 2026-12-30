/**
 * Me, as a layer of its own. It can open and close. It does not know where it hangs, and it does not ask
 * anybody: it draws what it was given (`show`), and leaves out whatever was not. What one changes of oneself, the
 * picture, the name and a line, goes to `does`, which says how that went.
 */
import { el, layer, press } from './layer';
import { icon } from '../appearance/icon';
import { chooser } from './picture';
import { KEY_ACTS, KEYS, openTop, type KeyAct } from './id';
import { qrSvg } from './qr';
import { SAYS } from './public';
import { type Change, historyOf, inFours, type MeDevice, type MeKnown, type MeLine } from './words';

export interface MePage {
  readonly el: HTMLDialogElement;
  readonly opened: boolean;
  /** The page one deep that is open. */
  readonly page: string;
  open(page?: string): void;
  close(): void;
  show(known: MeKnown): void;
  /** One of the three is opened to be changed. */
  edit(what: Part): void;
}
/** What leads one deeper. */
export interface Way { text: string; sub?: string; icon?: string; run: () => void }
export type Part = 'picture' | 'name' | 'about';
export const PARTS: readonly Part[] = ['picture', 'name', 'about'];
/** What to draw after a master-key act. The address is the identity page. A key is not in it. */
export interface KeyPlan {
  where: 'phone' | 'computer' | 'program' | 'choose';
  url: string;
  /** The domain, when this browser does not know the page: it is shown, and pressed once more, before anything opens. */
  unknown?: string;
  /** The code is shown inside the desktop program: it does not send one to the desktop app. */
  inProgram?: boolean;
  /** Device names, in the list's order, when the program must pick one to remove. */
  names?: string[];
}
export interface MeDoes {
  /** Written where everybody reads it: why it was not, or nothing. */
  save(change: Change): Promise<string>;
  /** This sign-in may not: a new one is asked for that may, and it comes back to that part. */
  again(what: Part): void;
  /** Another page of Me, one deep: it is drawn into `body`. Without a page: the first one is there again. */
  turn?(page: string, body: HTMLElement): void;
  /** A master-key act. The caller decides the address and, in the program, opens the identity window. */
  /** Answers at once where it can: a window only opens while the press is being handled. */
  key?(act: KeyAct, index?: number): KeyPlan | undefined | Promise<KeyPlan | undefined>;
  /** The ways out, at the end of the left column: none where nobody is signed in. */
  out?(): { text: string; run: () => void }[];
  /** The public perspective, opened as a place of its own. */
  editPublic?(): void;
}

const PICTURE = /^data:image\//i;
const LONG = { name: 60, about: 400 };

const section = (title: string, id: string, lead: string): HTMLElement => {
  const box = el('section');
  const h = el('h2', '', title);
  h.setAttribute('id', id);
  box.setAttribute('aria-labelledby', id);
  box.append(h, el('p', 'me-lead', lead));
  return box;
};

const SIGNS: Record<MeDevice['kind'], string> = { host: 'hard-drives', bot: 'robot', device: 'device-mobile' };
/** A device, as Coasys ID has them: its sign in the colour of what counts as you, its name, and what is known of it. */
const line = (device: MeDevice): HTMLElement => {
  const row = el('li');
  const words = el('span', 'btext');
  words.append(el('span', 'sname', device.name));
  if (device.detail) words.append(el('span', 'ssub', device.detail));
  row.append(icon(SIGNS[device.kind], 'nic'), words);
  return row;
};

/** The same icon as the device that line is about. A sign-in is a browser. The ID and a new master key are not devices. */
const iconOf = (entry: MeLine): string => {
  if (entry.kind === 'words') return 'arrows-clockwise';
  if (entry.kind === 'start') return 'user';
  if (entry.of === 'signIn' || entry.title.includes('sign-in')) return 'browser';
  return SIGNS.device;
};

/** One line of History: the device's icon, and dim when that key was removed or no longer counts. */
const past = (entry: MeLine): HTMLElement => {
  const row = el('li');
  row.setAttribute('data-kind', entry.kind);
  if (entry.kind === 'remove' || entry.ended) row.setAttribute('data-dim', '');
  const words = el('span', 'btext');
  words.append(el('span', 'sname', entry.title));
  const detail = [entry.detail, entry.ended ? 'does not count any more' : ''].filter(Boolean).join(', ');
  if (detail) words.append(el('span', 'ssub', detail));
  row.append(icon(iconOf(entry), 'nic'), words);
  return row;
};

/** History, closed until it is opened. A new read keeps it open when it was. */
const history = (devices: readonly MeDevice[], log: readonly MeLine[], open: boolean): HTMLElement => {
  const box = el('details', 'me-history');
  if (open) box.setAttribute('open', '');
  const summary = el('summary', '', 'History');
  summary.setAttribute('data-history', '1');
  box.append(summary);
  const lines = historyOf(devices, log);
  if (!log.length) box.append(el('p', 'me-none', 'The key log has no line.'));
  else if (lines.length) {
    const list = el('ul', 'me-past');
    for (const entry of [...lines].reverse()) list.append(past(entry));
    box.append(list);
  }
  box.append(el('p', 'me-lead', 'Everybody can check it, and nobody can change what is in it.'));
  return box;
};

const told = (name: string, sub: string): HTMLElement => { const t = el('span', 'btext'); t.append(el('span', 'sname', name), el('span', 'ssub', sub)); return t; };

/** The face, the name, the Coasys ID, one line per device, its history, and what stays on your phone. */
export function mePage(ways: () => Way[] = () => [], does?: MeDoes): MePage {
  let known: MeKnown = {};
  let editing: Part | undefined;
  let stop = (): void => {};
  /** What a master-key act is showing. A new read of the log does not take it down. */
  let doing: { act: KeyAct; plan: KeyPlan; opened: boolean; asked?: boolean } | undefined;
  let keyTicket = 0;
  const it = layer('me', 'me-title', (page) => turned(page), () => { over(false); does?.turn?.('', deep); });
  it.el.className = 'layer me-page';
  it.el.setAttribute('data-me', 'page');
  const cols = el('div', 'me-cols');
  const deep = el('div', 'me-deep');
  it.body.append(cols);
  function turned(page: string): void {
    if (editing) over(false);
    // Only one of them is there: each has the heading the layer is named by.
    if (page) cols.remove(), it.body.append(deep); else deep.remove(), it.body.append(cols);
    does?.turn?.(page, deep);
  }

  /** What was being changed is over: it is drawn as it is now, and the keys go back to where they were. */
  function over(draws = true): void {
    const was = editing;
    editing = undefined;
    stop();
    stop = () => {};
    if (!draws) return void (was && draw());
    draw();
    if (was) cols.querySelector<HTMLElement>(`[data-change="${was}"]`)?.focus();
  }
  const save = async (change: Change): Promise<string> => {
    const no = (await does!.save(change)) || '';
    if (no) return no;
    // Seen at once: what was read of it anew comes after.
    known = { ...known, ...change, ...(change.picture === '' ? { picture: undefined } : {}) };
    over();
    return '';
  };
  const writer = (what: 'name' | 'about'): HTMLElement => {
    const form = el('form', 'me-write');
    const field = el(what === 'name' ? 'input' : 'textarea', 'me-field') as HTMLInputElement | HTMLTextAreaElement;
    field.value = known[what] ?? '';
    field.setAttribute('maxlength', String(LONG[what]));
    field.setAttribute('name', what);
    field.setAttribute('autocomplete', what === 'name' ? 'name' : 'off');
    field.setAttribute('aria-label', what === 'name' ? 'Your name' : 'A line about you');
    const note = el('p', 'me-note');
    note.setAttribute('role', 'alert');
    const go = el('button', 'fill', 'Save');
    go.setAttribute('type', 'submit');
    const row = el('div', 'me-row');
    row.append(go, press('Cancel', () => over(), 'quiet'));
    form.append(field, note, row);
    const send = (): void => {
      const text = field.value.replace(/\s+/g, ' ').trim();
      if (go.disabled) return;
      if (text === (known[what] ?? '')) return over();
      go.disabled = field.disabled = true;
      go.textContent = 'Saving…';
      note.textContent = '';
      void save({ [what]: text }).then((no) => {
        if (!no) return;
        go.disabled = field.disabled = false;
        go.textContent = 'Save';
        note.textContent = no;
        field.focus();
      });
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); send(); });
    form.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) e.preventDefault(), send();
      // Only the writing is over, and not the page.
      if (e.key === 'Escape') e.preventDefault(), e.stopPropagation(), over();
    });
    return form;
  };
  const code = (url: string): HTMLImageElement => {
    const img = el('img', 'me-qr');
    img.setAttribute('alt', 'QR code. It opens the Coasys ID page on your phone.');
    img.setAttribute('data-qr', url);
    img.setAttribute('src', `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg(url))}`);
    return img;
  };
  /** Opens the identity page, or asks which device, and draws what came of that. */
  async function go(act: KeyAct, index?: number): Promise<void> {
    const mine = ++keyTicket;
    const said = does?.key?.(act, index);
    // No `await` before the window opens where the answer is here already.
    const plan = said instanceof Promise ? await said : said;
    if (mine !== keyTicket || !plan?.url) return;
    const asked = Boolean(plan.unknown);
    const opened = plan.where === 'phone' && !asked ? openTop(plan.url) : false;
    doing = plan.where === 'program' ? undefined : { act, plan, opened, asked };
    if (!editing) draw();
  }
  /** The second press, for a page this browser does not know. A phone's window opens in it. */
  function goOn(): void {
    if (!doing) return;
    doing = { ...doing, asked: false, opened: doing.plan.where === 'phone' && openTop(doing.plan.url) };
    draw();
  }
  const change = (what: Part, text: string, says = text): HTMLElement => {
    const b = press(text, () => edit(what), 'me-change');
    b.setAttribute('data-change', what);
    b.setAttribute('aria-label', says);
    return b;
  };

  function edit(what: Part): void {
    if (!does || !known.may) return;
    stop();
    stop = () => {};
    editing = what;
    draw();
    cols.querySelector<HTMLElement>(what === 'picture' ? '.me-choose button' : '.me-field')?.focus();
  }

  function draw(): void {
    const shown = known.picture && PICTURE.test(known.picture) ? known.picture : undefined;
    const may = Boolean(does && known.may);
    const head = el('header', 'me-side');
    if (editing === 'picture') {
      const it = chooser((picture) => save({ picture }), () => over(), Boolean(shown));
      stop = it.stop;
      it.el.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.preventDefault(), e.stopPropagation(), over(); });
      head.append(it.el);
    } else {
      if (shown || may) {
        const face = el('div', 'me-face');
        if (shown) {
          const img = el('img');
          img.setAttribute('alt', known.name || 'Your picture');
          img.setAttribute('src', shown);
          face.append(img);
        } else face.append(el('span', '', [...(known.name ?? '')][0]?.toUpperCase() ?? ''));
        head.append(face);
      }
      if (may) head.append(change('picture', shown ? 'Change picture' : 'Add a picture'));
    }
    const title = el('h1', editing === 'name' ? 'unseen' : '', known.name || 'Me');
    title.setAttribute('id', 'me-title');
    if (editing === 'name') head.append(title, writer('name'));
    else {
      const row = el('div', 'me-named');
      row.append(title);
      if (may) row.append(change('name', known.name ? 'Change' : 'Add your name', known.name ? 'Change your name' : 'Add your name'));
      head.append(row);
    }
    if (editing === 'about') head.append(writer('about'));
    else {
      if (known.about) head.append(el('p', 'me-about', known.about));
      if (may) head.append(change('about', known.about ? 'Change this line' : 'Add a line about you'));
    }
    if (may) head.append(el('p', 'me-public', 'Everybody who meets you can see your picture, your name and this line.'));
    else if (does && known.may === false) {
      const no = el('div', 'me-may');
      no.append(el('p', '', 'This sign-in may not change your picture, your name or the line about you.'), press('Sign in again to change this', () => does.again('name'), 'fill'));
      head.append(no);
    }
    if (known.id) {
      const id = el('div', 'me-id');
      const did = known.id;
      const whole = el('p', 'did', inFours(did));
      // Read letter by letter in fours by nobody: a screen reader gets it whole.
      whole.setAttribute('aria-label', did);
      const copy = press('Copy', () => void navigator.clipboard?.writeText(did).then(() => { copy.textContent = 'Copied'; }), 'me-change');
      copy.setAttribute('aria-label', 'Copy your Coasys ID');
      id.append(el('h2', '', 'Your Coasys ID'), whole, copy);
      head.append(id);
    } else if (known.noId) head.append(el('p', 'me-none', 'This host has no Coasys ID.'));

    const main = el('main');
    const any = Boolean(known.name || known.about || shown || known.id || known.noId || known.devices || known.log || known.public || may);
    if (!any) {
      const none = el('p', 'me-none', 'Nothing of you is known from this host.');
      none.setAttribute('role', 'status');
      main.append(none);
    }
    if (known.public) {
      const box = section(SAYS.title, 'me-read', SAYS.lead);
      if (known.public.length) {
        const list = el('ul', 'me-devs');
        for (const row of known.public) {
          const item = el('li');
          const words = el('span', 'btext');
          words.append(el('span', 'sname', row.title));
          if (row.detail) words.append(el('span', 'ssub', row.detail));
          item.append(words);
          list.append(item);
        }
        box.append(list);
      } else box.append(el('p', 'me-none', SAYS.empty));
      // Who may not change what is theirs could make a draft and never publish it.
      if (does?.editPublic && known.may !== false) {
        const b = press(SAYS.edit, () => does.editPublic!(), 'me-key');
        b.setAttribute('data-public', 'edit');
        box.append(b);
      }
      main.append(box);
    }
    if (known.devices || known.log) {
      const box = section('Your devices', 'me-devices', 'Each key here belongs to one of your devices.');
      if (known.devices) {
        if (known.devices.length) {
          const list = el('ul', 'me-devs');
          for (const device of known.devices) list.append(line(device));
          box.append(list);
        } else box.append(el('p', 'me-none', 'No device is listed.'));
      }
      if (known.log) box.append(history(known.devices ?? [], known.log, Boolean(cols.querySelector('.me-history')?.hasAttribute('open'))));
      main.append(box);
    }
    if (known.id) {
      const box = section('Keep it safe', 'me-phone', 'The master key stays on your phone. This page does not hold it.');
      const row = el('div', 'me-keys');
      // The recovery phrase is the whole ID: no way from here leads to a page that is not known with it.
      if (known.otherPage && doing?.act === 'phrase') doing = undefined;
      for (const act of KEY_ACTS.filter((a) => a !== 'phrase' || !known.otherPage)) {
        const b = press(KEYS[act].label, () => { void go(act); }, 'me-key');
        b.setAttribute('data-key', act);
        row.append(b);
      }
      box.append(row);
      if (known.otherPage) box.append(el('p', 'me-none', 'You can’t enter your recovery phrase from here. This host names another Coasys ID page.'));
      const now = doing;
      const other = now?.plan.unknown;
      if (other) {
        const warn = el('div', 'me-other');
        warn.setAttribute('role', 'alert');
        warn.append(el('p', '', 'This host names another Coasys ID page.'), el('p', 'me-domain', other), el('p', '', 'Never enter your recovery phrase there unless you know this page.'));
        if (now.asked) {
          const b = press(`Open ${other}`, goOn, 'me-key');
          b.setAttribute('data-open', other);
          warn.append(b);
        }
        box.append(warn);
      }
      if (now?.asked) { /* Nothing of the address before the second press. */ }
      else if (now?.plan.where === 'computer') box.append(el('p', 'me-lead', KEYS[now.act].sentence), ...(now.plan.inProgram ? [] : [el('p', 'me-lead', 'or in the desktop app')]), code(now.plan.url));
      else if (now?.plan.where === 'phone' && !now.opened) {
        const a = el('a', 'me-key-link', now.plan.url);
        a.setAttribute('href', now.plan.url);
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
        box.append(a);
      } else if (now?.plan.where === 'choose') {
        const names = now.plan.names ?? [];
        if (!names.length) box.append(el('p', 'me-none', 'No device is listed.'));
        else {
          const list = el('div', 'me-keys');
          names.forEach((name, index) => {
            const b = press(name, () => { void go('remove', index); }, 'me-key');
            b.setAttribute('data-pick', String(index));
            list.append(b);
          });
          box.append(el('p', 'me-lead', 'Which device?'), list);
        }
      }
      main.append(box);
    } else doing = undefined;
    const on = any ? ways() : [];
    if (on.length) {
      const row = el('div', 'me-ways');
      for (const way of on) {
        const b = press(way.text, () => way.run(), 'me-way');
        b.setAttribute('data-way', way.text.toLowerCase());
        if (way.sub) b.replaceChildren(), b.append(...(way.icon ? [icon(way.icon, 'nic')] : []), told(way.text, way.sub), icon('caret-right', 'caret'));
        row.append(b);
      }
      main.append(row);
    }
    // What had the focus is made anew.
    const at = document.activeElement;
    const had = cols.contains(at) ? (['data-way', 'data-change', 'data-key', 'data-pick', 'data-open', 'data-history', 'data-public'] as const).map((k) => [k, at?.getAttribute(k)] as const).find(([, v]) => v) : undefined;
    cols.replaceChildren();
    cols.append(head, main);
    const out = does?.out?.() ?? [];
    if (out.length) {
      const row = el('div', 'me-out');
      for (const way of out) row.append(press(way.text, () => { it.close(); way.run(); }, 'me-way'));
      cols.append(row);
    }
    if (had) cols.querySelector<HTMLElement>(`[${had[0]}="${had[1]}"]`)?.focus({ preventScroll: true });
    cols.querySelector<HTMLElement>('[data-qr], .me-key-link, [data-pick], [data-open]')?.scrollIntoView?.({ block: 'nearest' });
  }

  draw();
  return {
    el: it.el,
    get opened() { return it.opened; },
    get page() { return it.page; },
    open: (page) => it.open(page),
    close: () => it.close(),
    // Who is writing something is not interrupted: what came in is drawn when that is over.
    show(now) { known = now; if (!editing) draw(); },
    edit,
  };
}
