/**
 * Host mode as a full-window layer. The layer decides the mode, makes the rest of the page inert,
 * and mounts the rail tree and the page tree. It does not draw the pages.
 *
 * The Rpc is injected. `?hosting=1` is read here. Money is not sent: the trees show the held line,
 * and the deeds that are held never call the node.
 */
import { hostingOn, hostingRequested, setHostingFromSettings, takeFromSettings, type HostRpc } from './hostMode';
import { buildHostPicture, thingFrom } from './hostPicture';
import { hostView, shownPage } from './hostView';

const SHELL = `[data-host-layer]{position:fixed;inset:0;z-index:2147483646;display:flex;background:var(--we-color-bg,#0d0f26);color:inherit}[data-host-layer][data-narrow=true]{flex-direction:column}[data-host-rail]{flex:none;display:flex}[data-host-main]{flex:1;min-width:0;overflow:auto}`;

export interface HostTreeText {
  name: string;
  text: string;
}

export interface HostHandle {
  mounted: boolean;
  close(): void;
  page(): string;
  picture(): Record<string, unknown> | null;
}

interface Saved {
  el: HTMLElement;
  inert: boolean;
  hidden: string | null;
}

interface Painter {
  update(thing: { fields: Record<string, string>; values: Record<string, unknown> }): void;
  close(): void;
}

type Paint = (opts: {
  rail: HTMLElement;
  page: HTMLElement;
  trees: HostTreeText[];
  thing: { fields: Record<string, string>; values: Record<string, unknown> };
  rpc: HostRpc;
  view(page: string): string;
  onPage(page: string): void;
  onStop(): void;
}) => Promise<Painter>;

let trees: HostTreeText[] = [];
let current: { close(): void } | null = null;

/** The seven host trees, from the boot script. The check passes its own. */
export function useHostTrees(list: HostTreeText[]): void {
  trees = list;
}

function searchOf(given?: string): string {
  if (given != null) return given;
  return typeof location === 'undefined' ? '' : location.search;
}

function narrowNow(): boolean {
  return typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth < 640;
}

/**
 * Mount host mode into `parent` when the node is hosting, or when `?hosting=1` asks and the
 * session is the operator. Hosting off leaves the page untouched.
 */
export async function mountHosting(parent: HTMLElement, rpc: HostRpc, opts: { search?: string; now?: number; trees?: HostTreeText[]; paint?: Paint } = {}): Promise<HostHandle> {
  const search = searchOf(opts.search);
  const session = await rpc.call('user.currentSession').then((v) => v as { role?: string } | null, () => null);
  if (hostingRequested(search) && session?.role === 'operator') await setHostingFromSettings(true, rpc);
  const row = await buildHostPicture((type, params) => rpc.call(type, params ?? {}), opts.now);
  const on = hostingOn({ role: String(session?.role ?? row.role ?? ''), multiUserEnabled: row.enabled === 'true' });
  if (!on) {
    current?.close();
    current = null;
    return { mounted: false, close() {}, page: () => 'personal', picture: () => row };
  }
  current?.close();

  let page = shownPage(row.free === 'true', takeFromSettings() || hostingRequested(search) ? 'node' : 'dashboard');
  const narrow = narrowNow();
  const thing = () => thingFrom(row, { page, narrow: narrow ? 'true' : 'false' });
  const saved: Saved[] = [];
  const layer = document.createElement('div');
  layer.setAttribute('data-host-layer', 'true');
  if (narrow) layer.setAttribute('data-narrow', 'true');
  const rail = document.createElement('div');
  rail.setAttribute('data-host-rail', 'true');
  const main = document.createElement('div');
  main.setAttribute('data-host-main', 'true');
  const style = document.createElement('style');
  style.textContent = SHELL;
  layer.append(style, rail, main);

  const restore = () => {
    for (const item of saved) {
      item.el.inert = item.inert;
      if (item.hidden == null) item.el.removeAttribute('aria-hidden');
      else item.el.setAttribute('aria-hidden', item.hidden);
    }
    saved.length = 0;
    layer.remove();
  };
  for (const el of [...parent.children]) {
    saved.push({ el: el as HTMLElement, inert: (el as HTMLElement).inert, hidden: (el as HTMLElement).getAttribute('aria-hidden') });
    (el as HTMLElement).inert = true;
    (el as HTMLElement).setAttribute('aria-hidden', 'true');
  }
  parent.append(layer);

  let painter: Painter | undefined;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    painter?.close();
    restore();
    if (current === handle) current = null;
  };
  const onPage = (next: string) => {
    if (closed) return;
    page = shownPage(row.free === 'true', next);
    painter?.update(thing());
  };
  const handle: HostHandle = { mounted: true, close, page: () => page, picture: () => row };
  const list = opts.trees ?? trees;
  const browser = typeof customElements !== 'undefined';
  if (browser) {
    const { mountHostViews } = await import('./hostMount');
    painter = await mountHostViews({ rail, page: main, trees: list, thing: thing(), rpc, view: hostView, onPage, onStop: close });
  } else if (opts.paint) {
    painter = await opts.paint({ rail, page: main, trees: list, thing: thing(), rpc, view: hostView, onPage, onStop: close });
  } else {
    close();
    throw new Error('host mode has no painter');
  }

  layer.addEventListener('keydown', (event) => {
    const key = (event as KeyboardEvent).key;
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) return;
    const buttons = [...layer.querySelectorAll('[data-host-rail] [data-go]')] as HTMLElement[];
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    const next = key === 'Home' ? 0 : key === 'End' ? buttons.length - 1 : key === 'ArrowDown' ? Math.min(buttons.length - 1, at + 1) : Math.max(0, at - 1);
    buttons[next]?.focus();
    event.preventDefault?.();
  });

  current = handle;
  return handle;
}

/**
 * What the second script in `index.html` calls. Without an injected Rpc there is nothing to read.
 */
export function bootHosting(rpc?: HostRpc, list?: HostTreeText[]): Promise<HostHandle | null> {
  if (list) useHostTrees(list);
  const injected = rpc ?? (globalThis as { __coasysRpc?: HostRpc }).__coasysRpc;
  if (!injected || typeof document === 'undefined') return Promise.resolve(null);
  return mountHosting(document.body, injected);
}
