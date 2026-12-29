/**
 * A calm layer over the place: it slides up, and goes with Esc, with Close and with Back. The camera does not move for it, and
 * what is under it stays as it was. It has a first page, and pages one deep behind that, each with a way back to the first.
 * Me, My host and This app are three of them. One at a time: what opens closes the one before.
 */
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const made = document.createElement(tag);
  if (cls) made.className = cls;
  if (text) made.textContent = text;
  return made;
};
export const press = (text: string, run: () => void, cls = ''): HTMLButtonElement => {
  const b = el('button', cls, text);
  b.setAttribute('type', 'button');
  b.addEventListener('click', run);
  return b;
};

export interface Layer {
  readonly el: HTMLDialogElement;
  /** What stands in it goes here. */
  readonly body: HTMLElement;
  readonly opened: boolean;
  /** The page one deep that is open, or nothing on the first one. */
  readonly page: string;
  open(page?: string): void;
  /** One step: from a page behind the first one to that, and from that out. */
  back(): void;
  close(): void;
}

let top: Layer | undefined;
/** The one that is open. */
export const layerOpen = (): Layer | undefined => top;

/** A step of the browser's own history while one is open, so that its Back, and the one of a phone, close it. */
const MARK = 'layer';
const there = (): boolean => typeof history !== 'undefined' && Boolean((history.state as { layer?: string } | null)?.layer);
const hold = (): void => { if (typeof history !== 'undefined' && !there()) history.pushState({ ...(history.state as object | null), layer: MARK }, ''); };
let leaving = false;
if (typeof addEventListener === 'function') addEventListener('popstate', () => {
  // The step that was held by the one that closed. Another may have opened meanwhile.
  if (leaving) return void ((leaving = false), top && hold());
  if (!top) return;
  top.back();
  if (top) hold();
});

/** `turn`: draw this page, one deep or the first one. `shut`: it is closed now. */
export function layer(name: string, titled: string, turn: (page: string) => void = () => {}, shut: () => void = () => {}): Layer {
  const root = el('dialog', 'layer');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', titled);
  root.setAttribute('data-layer', name);
  const bar = el('div', 'layer-bar');
  const body = el('div', 'layer-body');
  let opened = false;
  let page = '';
  let had: HTMLElement | undefined;
  const backBtn = press('Back', () => it.back(), 'layer-back');
  const closeBtn = press('Close', () => it.close(), 'layer-x');
  backBtn.hidden = true;
  bar.append(backBtn, closeBtn);
  root.append(bar, body);
  const to = (next: string): void => {
    page = next;
    backBtn.hidden = !next;
    turn(next);
    root.scrollTop = 0;
  };
  const it: Layer = {
    el: root, body,
    get opened() { return opened; },
    get page() { return page; },
    open(next = '') {
      if (top && top !== it) top.close();
      if (opened) { if (next !== page) to(next), closeBtn.focus(); return; }
      opened = true;
      top = it;
      const active = document.activeElement;
      had = active instanceof HTMLElement && !root.contains(active) ? active : undefined;
      try {
        if (typeof root.showModal === 'function') root.showModal();
        else root.setAttribute('open', '');
      } catch {
        root.setAttribute('open', '');
      }
      hold();
      to(next);
      closeBtn.focus();
    },
    back() {
      if (page) to(''), closeBtn.focus();
      else it.close();
    },
    close() {
      if (!opened) return;
      opened = false;
      page = '';
      if (top === it) top = undefined;
      const inside = document.activeElement;
      if (inside instanceof HTMLElement && root.contains(inside)) inside.blur?.();
      if (typeof root.close === 'function') { if (root.open) root.close(); }
      else root.removeAttribute('open');
      if (there()) (leaving = true), history.back();
      had?.focus();
      had = undefined;
      shut();
    },
  };
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation?.();
      it.back();
      return;
    }
    if (e.key !== 'Tab' || !opened) return;
    const list = [...root.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary, we-button, we-select, we-switch')].filter((item) => !item.hasAttribute('disabled') && !item.hidden);
    const [first, last] = [list[0], list[list.length - 1]];
    if (!first || !last) return;
    const active = document.activeElement;
    if (e.shiftKey ? active === first || !root.contains(active) : active === last || !root.contains(active)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });
  root.addEventListener('cancel', (e) => { if (e.target !== root) return; e.preventDefault(); it.back(); });
  return it;
}
