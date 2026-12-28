/**
 * Host mode as a full-window layer. While it is up, the rest of the page is inert and hidden from
 * assistive tech, so the personal app cannot be reached, keyboard included. Turning it off takes
 * the layer away and puts the page back as it was.
 *
 * The Rpc is injected. This module does not look for the page's connection: that object lives in
 * the node opener, which this phase does not edit. `?hosting=1` is read here.
 */
import { COPY } from './hostCopy';
import { hostingRequested, setHostingFromSettings, stopHostingCall, takeFromSettings, type HostRpc, type WizardStep } from './hostMode';
import { readHostMode, type HostPicture } from './hostRead';
import { hostHtml, hostTree, shownPage, type HostLocal, type VNode } from './hostView';

const CSS = `
  .layer { position: fixed; inset: 0; z-index: 2147483647; display: flex; background: #0d0f26; color: #fff;
    font: 15px/1.45 "Segoe UI", system-ui, sans-serif; }
  .rail { width: 232px; flex: none; display: flex; flex-direction: column; gap: 4px; padding: 18px 12px;
    background: #0d0f26; border-right: 1px solid #2f3468; }
  .rail-pages { display: flex; flex-direction: column; gap: 2px; }
  .rail-foot { margin-top: auto; display: flex; flex-direction: column; gap: 2px; padding-top: 12px; }
  .marker { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 8px 10px 16px; }
  .marker-name { font-weight: 650; width: calc(100% - 42px); }
  .marker-detail { color: #c7c9dc; font-size: 12px; margin-left: 42px; width: 100%; }
  .marker.paid .marker-name { color: #f0c14a; }
  .marker.free .marker-name { color: #8ee0b0; }
  .face { width: 2rem; height: 2rem; border-radius: 999px; display: grid; place-items: center; flex: none; }
  .marker.paid .face, .face.paid { background: #3a2e14; color: #f0c14a; }
  .marker.free .face, .face.free { background: #143028; color: #8ee0b0; }
  .rail button { display: block; width: 100%; text-align: left; background: transparent; color: inherit;
    border: 0; border-radius: 12px; padding: 8px 12px; font: inherit; cursor: pointer; }
  .rail button[aria-current="page"] { background: #1b1e45; font-weight: 650; }
  .main { flex: 1; min-width: 0; overflow: auto; background: #131533; }
  .sheet { max-width: 1120px; margin: 0 auto; padding: 28px 32px 64px; display: flex; flex-direction: column; gap: 18px; }
  .head { display: flex; flex-direction: column; gap: 4px; padding-bottom: 16px; border-bottom: 1px solid #2f3468; }
  h1 { font-size: 18px; margin: 0; font-weight: 650; }
  h2 { font-size: 28px; margin: 0; font-weight: 650; letter-spacing: -0.02em; }
  h3 { font-size: 16px; margin: 0; }
  p { margin: 0; }
  .muted { color: #c7c9dc; }
  .kicker { color: #9497ba; font-size: 12px; letter-spacing: 0.04em; text-transform: uppercase; margin: 0; }
  .card { background: #1b1e45; border-radius: 22px; padding: 18px 20px; display: flex; flex-direction: column; gap: 10px; }
  .mode { display: flex; gap: 14px; align-items: center; }
  .mode div { flex: 1; display: flex; flex-direction: column; gap: 2px; }
  .stats { display: flex; flex-wrap: wrap; gap: 12px; }
  .stat { background: #1b1e45; border-radius: 22px; padding: 16px 18px; min-width: 160px; flex: 1; }
  .stat-value { font-size: 28px; font-weight: 650; margin: 0; }
  .row, .user, .actions, .switch { display: flex; gap: 12px; align-items: center; justify-content: space-between; }
  .user { align-items: flex-start; padding: 8px 0; border-top: 1px solid #2f3468; }
  .alert { background: #2a2416; border-radius: 16px; padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; }
  button, .held { font: inherit; color: inherit; background: #2a2e62; border: 0; border-radius: 999px; padding: 8px 14px; cursor: pointer; }
  .held, button.held { color: #c7c9dc; background: transparent; border: 1px solid #2f3468; opacity: 0.72; cursor: not-allowed; }
  .held-note { color: #c7c9dc; font-size: 13px; }
  input { font: inherit; color: inherit; background: #131533; border: 1px solid #2f3468; border-radius: 14px; padding: 8px 12px; }
  label { color: #c7c9dc; font-size: 13px; }
  .balance { font-size: 32px; font-weight: 650; }
  button:focus-visible, .rail button:focus-visible { outline: 2px solid #f0c14a; outline-offset: 2px; }
`;

export interface HostHandle {
  /** A layer is on the page. */
  mounted: boolean;
  /** Takes the layer off and restores the page. */
  close(): void;
  /** The page now showing. */
  page(): string;
  /** The picture last read. */
  picture(): HostPicture | null;
}

interface Saved {
  el: HTMLElement;
  inert: boolean;
  hidden: string | null;
}

let current: { close(): void } | null = null;

function draw(parent: HTMLElement, node: VNode): void {
  const add = (into: HTMLElement, vnode: VNode) => {
    if (vnode.tag === '#text') {
      into.append(document.createTextNode(vnode.attrs.text ?? ''));
      return;
    }
    const el = document.createElement(vnode.tag);
    for (const [k, v] of Object.entries(vnode.attrs)) el.setAttribute(k, v);
    for (const kid of vnode.children) add(el, kid);
    into.append(el);
  };
  // The host element itself is the layer, so a repaint keeps the same node the page holds.
  parent.replaceChildren();
  if (node.attrs['data-host-layer']) {
    for (const [k, v] of Object.entries(node.attrs)) parent.setAttribute(k, v);
    for (const kid of node.children) add(parent, kid);
    return;
  }
  add(parent, node);
}

function searchOf(given?: string): string {
  if (given != null) return given;
  return typeof location === 'undefined' ? '' : location.search;
}

/**
 * Mount host mode into `parent` (the page body) when the node is hosting, or when `?hosting=1` asks.
 * Hosting off leaves the page untouched. Money buttons never call the Rpc.
 */
export async function mountHosting(parent: HTMLElement, rpc: HostRpc, opts: { search?: string; now?: number } = {}): Promise<HostHandle> {
  const search = searchOf(opts.search);
  // `?hosting=1` is the checks' stand-in for Settings. Only an operator may turn the node open.
  if (hostingRequested(search)) {
    const session = await rpc.call('user.currentSession').then((v) => v as { role?: string } | null, () => null);
    if (session?.role === 'operator') await setHostingFromSettings(true, rpc);
  }
  const fromSettings = takeFromSettings() || hostingRequested(search);
  const read = await readHostMode(rpc, opts.now);
  if (!read.hosting) {
    current?.close();
    current = null;
    return { mounted: false, close() {}, page: () => 'personal', picture: () => read };
  }
  current?.close();

  const local: HostLocal = { page: fromSettings ? 'node' : 'dashboard', editing: null, historyOpen: false, creditsFor: '' };
  const saved: Saved[] = [];
  const layer = document.createElement('div');
  const host = parent.ownerDocument?.body && parent !== parent.ownerDocument.body ? parent : (parent.ownerDocument?.body ?? parent);

  const paint = () => {
    local.page = shownPage(read, local.page);
    draw(layer, hostTree(read, local));
    const sheet = layer.querySelector('.sheet');
    if (sheet && !sheet.querySelector('style')) {
      const style = document.createElement('style');
      style.textContent = CSS;
      sheet.prepend(style);
    }
  };

  const restore = () => {
    for (const row of saved) {
      row.el.inert = row.inert;
      if (row.hidden == null) row.el.removeAttribute('aria-hidden');
      else row.el.setAttribute('aria-hidden', row.hidden);
    }
    saved.length = 0;
    layer.remove();
  };

  const mark = (el: HTMLElement) => {
    if (el === layer || saved.some((s) => s.el === el)) return;
    saved.push({ el, inert: el.inert, hidden: el.getAttribute('aria-hidden') });
    el.inert = true;
    el.setAttribute('aria-hidden', 'true');
  };

  const close = () => {
    restore();
    if (current && current.close === close) current = null;
  };

  paint();
  host.append(layer);
  const kids = host.children;
  for (let i = 0; i < kids.length; i++) {
    const el = kids[i];
    if (el !== layer && el instanceof HTMLElement) mark(el);
  }
  // The app root, wherever it sits, as long as the layer is not inside it.
  const app = parent.ownerDocument?.getElementById('app') ?? null;
  if (app && app instanceof HTMLElement && !app.contains(layer)) mark(app);

  const buttons = () => [...layer.querySelectorAll('button')] as HTMLButtonElement[];
  const onKey = (ev: Event) => {
    const e = ev as KeyboardEvent;
    const railButtons = [...layer.querySelectorAll('[data-host-rail] button')] as HTMLButtonElement[];
    const active = parent.ownerDocument?.activeElement ?? null;
    const index = railButtons.indexOf(active as HTMLButtonElement);
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') && index >= 0) {
      e.preventDefault();
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? railButtons.length - 1 : e.key === 'ArrowDown' ? (index + 1) % railButtons.length : (index - 1 + railButtons.length) % railButtons.length;
      railButtons[next]?.focus();
      return;
    }
    if (e.key !== 'Tab') return;
    const all = buttons().filter((b) => !b.hasAttribute('data-held'));
    const at = all.indexOf(active as HTMLButtonElement);
    if (at < 0) return;
    e.preventDefault();
    const next = e.shiftKey ? (at <= 0 ? all.length - 1 : at - 1) : at === all.length - 1 ? 0 : at + 1;
    all[next]?.focus();
  };
  const onClick = (ev: Event) => {
    const target = ev.target;
    if (!(target instanceof Element)) return;
    const button = target.closest('button');
    if (!button || !layer.contains(button)) return;
    // Held: drawn, explained, and not sent. A click does not call the node.
    if (button.hasAttribute('data-held')) return;
    if (button.hasAttribute('data-history')) {
      local.historyOpen = !local.historyOpen;
      paint();
      return;
    }
    const edit = button.getAttribute('data-edit');
    if (edit) local.editing = edit as WizardStep;
    const go = button.getAttribute('data-go');
    if (go) local.page = go;
    if (button.hasAttribute('data-stop')) {
      const call = stopHostingCall();
      void rpc.call(call.type, { ...call.params }).then(() => close());
      return;
    }
    if (go || edit) {
      paint();
      const currentButton = layer.querySelector('[data-host-rail] button[aria-current="page"]');
      if (currentButton instanceof HTMLElement) currentButton.focus();
    }
  };
  layer.addEventListener('keydown', onKey);
  layer.addEventListener('click', onClick);
  const currentButton = layer.querySelector('[data-host-rail] button[aria-current="page"]');
  if (currentButton instanceof HTMLElement) currentButton.focus();

  const handle: HostHandle = { mounted: true, close, page: () => shownPage(read, local.page), picture: () => read };
  current = handle;
  return handle;
}

/** A whole document, for a screenshot. No Rpc and no page underneath. */
export function renderHostDocument(picture: HostPicture, local: HostLocal): string {
  const page = shownPage(picture, local.page);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${COPY.title}</title><style>html,body{margin:0;height:100%;background:#0d0f26}${CSS}</style></head><body>${hostHtml(picture, { ...local, page })}</body></html>`;
}

/**
 * What the second script in `index.html` calls. Without an injected Rpc there is nothing to read,
 * and the page stays as it is. `?hosting=1` is applied when `mountHosting` is given the connection.
 */
export function bootHosting(rpc?: HostRpc): Promise<HostHandle | null> {
  const injected = rpc ?? (globalThis as { __coasysRpc?: HostRpc }).__coasysRpc;
  if (!injected || typeof document === 'undefined') return Promise.resolve(null);
  return mountHosting(document.body, injected);
}
