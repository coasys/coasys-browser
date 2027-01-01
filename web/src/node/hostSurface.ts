/**
 * Host mode as a full-window layer. The layer decides the mode, makes the rest of the page inert,
 * and mounts the rail tree and the page tree. It does not draw the pages.
 *
 * The Rpc is injected. `?hosting=1` is read here, and only in the checks build. Money is not sent.
 * The gate's "your node stopped" line stays above the layer: it is not made inert.
 */
import { hostHere, hostingOn, hostingRequested, setHostingFromSettings, takeFromSettings, type HostRpc } from './hostMode';
import { buildHostPicture, thingFrom } from './hostPicture';
import { hostView, shownPage } from '../panels/hostView';
import { openHostSettings } from '../panels/hostOpen';

const SHELL = `[data-host-layer]{position:fixed;inset:0;z-index:2147483646;display:flex;background:var(--we-color-bg,#0d0f26);color:inherit}[data-host-layer][data-narrow=true]{flex-direction:column}[data-host-rail]{flex:none;display:flex}[data-host-main]{flex:1;min-width:0;overflow:auto}body>.sayings{z-index:2147483647}`;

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
  onRow?(row: Record<string, unknown>): void;
  onJoin?(fields: Record<string, string>): void;
}) => Promise<Painter>;

let trees: HostTreeText[] = [];
let current: { close(): void } | null = null;
let generation = 0;

/** The seven host trees, from the boot script. The check passes its own. */
export function useHostTrees(list: HostTreeText[]): void {
  trees = list;
}

/** The layer is down, and a mount that is still reading does not put it back. */
export function closeHosting(): void {
  generation += 1;
  current?.close();
  current = null;
}

function searchOf(given?: string): string {
  if (given != null) return given;
  return typeof location === 'undefined' ? '' : location.search;
}

function narrowNow(forced?: boolean): boolean {
  if (typeof forced === 'boolean') return forced;
  return typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth < 640;
}

function isSayings(el: Element): boolean {
  const named = `${(el as HTMLElement).className ?? ''} ${(el as HTMLElement).getAttribute?.('class') ?? ''}`;
  return named.split(/\s+/).includes('sayings');
}

const absent = (): HostHandle => ({ mounted: false, close() {}, page: () => 'personal', picture: () => null });

/**
 * Mount host mode into `parent` when the node is hosting, or when `?hosting=1` asks in the checks
 * build and the session is the operator. Hosting off leaves the page untouched.
 * `carried` is the node this browser runs. A remote node mounts only when its address is local.
 */
export async function mountHosting(parent: HTMLElement, rpc: HostRpc & { url?: string; on?(heard: (type: string, payload: Record<string, unknown>) => void): void }, opts: { search?: string; now?: number; trees?: HostTreeText[]; paint?: Paint; checks?: boolean; carried?: boolean; url?: string; narrow?: boolean; onSettings?: () => void; onLeave?: () => void } = {}): Promise<HostHandle> {
  const here = opts.url ?? rpc.url;
  if ((opts.url != null || opts.carried != null || rpc.url != null) && !hostHere({ carried: opts.carried, url: here })) return absent();
  const mine = generation;
  const search = searchOf(opts.search);
  const session = await rpc.call('user.currentSession').then((v) => v as { role?: string } | null, () => null);
  if (mine !== generation || !session) return absent();
  // Nobody but the operator hosts: nothing more is asked for anybody else.
  if (session.role !== 'operator') {
    current?.close();
    current = null;
    return absent();
  }
  if (hostingRequested(search, opts.checks)) await setHostingFromSettings(true, rpc);
  if (mine !== generation) return absent();
  const enabledRaw = await rpc.call('user.multiUserEnabled').then((v) => (typeof v === 'boolean' ? v : null), () => null);
  if (mine !== generation) return absent();
  const on = hostingOn({ role: String(session.role ?? ''), multiUserEnabled: enabledRaw === true });
  if (!on) {
    current?.close();
    current = null;
    return { mounted: false, close() {}, page: () => 'personal', picture: () => null };
  }
  current?.close();

  let row: Record<string, unknown> = {};
  /** The port's join fields. Every row is shown with them: the first picture, its late wallet picture, the port's. */
  let join: Record<string, string> = {};
  let page = 'dashboard';
  const narrow = narrowNow(opts.narrow);
  const nodeAddress = here ?? '';
  const thing = () => thingFrom({ ...row, ...join }, { page, narrow: narrow ? 'true' : 'false', node: nodeAddress, carried: opts.carried === true ? 'true' : 'false' });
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
    if (isSayings(el)) continue;
    saved.push({ el: el as HTMLElement, inert: (el as HTMLElement).inert, hidden: (el as HTMLElement).getAttribute('aria-hidden') });
    (el as HTMLElement).inert = true;
    (el as HTMLElement).setAttribute('aria-hidden', 'true');
  }
  parent.append(layer);

  let painter: Painter | undefined;
  let closed = false;
  let handle!: HostHandle;
  const close = () => {
    if (closed) return;
    closed = true;
    painter?.close();
    restore();
    if (current === handle) current = null;
  };
  const apply = (next: Record<string, unknown>) => {
    if (closed || mine !== generation) return;
    row = next;
    painter?.update(thing());
  };
  const onJoin = (fields: Record<string, string>) => {
    if (closed || mine !== generation) return;
    join = fields;
    painter?.update(thing());
  };
  handle = { mounted: true, close, page: () => page, picture: () => ({ ...row, ...join }) };
  row = await buildHostPicture((type, params) => rpc.call(type, params ?? {}), opts.now, { known: { session: session as Record<string, unknown>, enabled: enabledRaw }, onWallet: apply });
  if (mine !== generation || closed) return (close(), absent());
  page = shownPage(row.free === 'true', takeFromSettings() || hostingRequested(search, opts.checks) ? 'node' : 'dashboard');
  const onPage = (next: string) => {
    if (closed) return;
    if (next === 'settings') {
      close();
      (opts.onSettings ?? openHostSettings)();
      return;
    }
    if (next === 'leave') {
      close();
      opts.onLeave?.();
      return;
    }
    page = shownPage(row.free === 'true', next);
    painter?.update(thing());
  };
  const list = opts.trees ?? trees;
  const browser = typeof customElements !== 'undefined';
  if (browser) {
    const { mountHostViews } = await import('./hostMount');
    if (mine !== generation || closed) return (close(), absent());
    painter = await mountHostViews({ rail, page: main, trees: list, thing: thing(), rpc, view: hostView, onPage, onStop: close, onRow: apply, onJoin });
  } else if (opts.paint) {
    painter = await opts.paint({ rail, page: main, trees: list, thing: thing(), rpc, view: hostView, onPage, onStop: close, onRow: apply, onJoin });
  } else {
    close();
    throw new Error('host mode has no painter');
  }
  if (mine !== generation) return (close(), absent());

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
