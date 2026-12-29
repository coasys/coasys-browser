/**
 * Host mode is on, or the personal app is. The rule is pure: the page, the checks and `?hosting=1`
 * all ask here. Nothing in this file draws, and nothing in it sends money.
 *
 * Hosting is on when the session may manage the node and the settled read of `user.multiUserEnabled`
 * is true. Here the page is the console, so the session that may manage it is an operator. A tenant
 * or a guest stays in the personal app. `runtime.freeHostingEnabled` is not the switch: it chooses
 * the free rail, and only once the read is `true`. `null` keeps the paid rail.
 */

export const RAIL_PAID = ['Dashboard', 'Users', 'Prices', 'Wallet', 'Node', 'Settings', 'Stop hosting'] as const;
export const RAIL_FREE = ['Dashboard', 'Users', 'Node', 'Settings', 'Stop hosting'] as const;

/** Targets that belong to the personal app. While hosting is on, none of them open. */
export const PERSONAL = ['home', 'space', 'canvas', 'chat', 'agent', 'call', 'guide', 'node-sheet'] as const;

const HOST_PAGES = new Set(['dashboard', 'users', 'prices', 'wallet', 'node', 'settings', 'stop']);
const PAID_ONLY = new Set(['prices', 'wallet']);

/** What a money button says, instead of sending. The same words as the node's `held` line. */
export const HELD = 'This browser shows it and does not send it';

export const MARKER = {
  paid: 'Paid hosting · HoloFuel',
  free: 'Free hosting · Free for everyone',
} as const;

export type WizardStep = 'off' | 'mode' | 'account' | 'verify' | 'join' | 'prices' | 'reachability' | 'dashboard';

export interface SurfaceInput {
  hosting: boolean;
  /** `runtime.freeHostingEnabled`. Only `true` drops Prices and Wallet. */
  free: boolean | null;
  fromSettings?: boolean;
  go: string;
}

export interface Surface {
  mode: 'personal' | 'host';
  page: string;
  rail: string[];
  blocked: boolean;
}

/** An operator, and the node open to other people. Both, or hosting is off. */
export function hostingOn(facts: { multiUserEnabled: boolean; role: string }): boolean {
  return facts.role === 'operator' && facts.multiUserEnabled === true;
}

/**
 * The settled read. Until `user.multiUserEnabled` and the session role have both answered,
 * hosting stays off: a missing read is not a host. Free stays unknown (`null`) until the read is a boolean.
 */
export function settle(read: { multiUserEnabled: boolean | null; role: string | null; freeHostingEnabled?: boolean | null }): {
  ready: boolean;
  hosting: boolean;
  free: boolean | null;
  role: string;
} {
  const ready = typeof read.multiUserEnabled === 'boolean' && typeof read.role === 'string' && read.role !== '';
  const free = read.freeHostingEnabled === true ? true : read.freeHostingEnabled === false ? false : null;
  return {
    ready,
    hosting: ready && hostingOn({ multiUserEnabled: read.multiUserEnabled === true, role: read.role ?? '' }),
    free,
    role: read.role ?? '',
  };
}

export function railFor(free: boolean | null | undefined): readonly string[] {
  return free === true ? RAIL_FREE : RAIL_PAID;
}

/** Vite sets this on the checks build. A check that loads this file has no env, so the query stays off. */
function checksBuild(): boolean {
  const env = (import.meta as ImportMeta & { env?: { VITE_CHECKS?: string } }).env;
  return env?.VITE_CHECKS === '1';
}

/**
 * `?hosting=1` turns hosting on only in the checks build. A public build ignores it:
 * pass `checks` to try the checks path without that build.
 */
export function hostingRequested(search: string, checks?: boolean): boolean {
  if (!(typeof checks === 'boolean' ? checks : checksBuild())) return false;
  const q = search.startsWith('?') ? search.slice(1) : search.replace(/^\?/, '');
  return new URLSearchParams(q).get('hosting') === '1';
}

const LOCAL_HOST = /^(localhost|127(\.\d+){3}|\[::1\])$/;

/**
 * Host mode covers the window only for the node this browser carries, or for one on this computer.
 * No address means the caller already decided (the checks). A remote host that merely says the
 * visitor is its operator does not.
 */
export function hostHere(facts: { carried?: boolean; url?: string } = {}): boolean {
  if (facts.carried === true) return true;
  if (facts.url == null) return facts.carried !== false;
  try { return LOCAL_HOST.test(new URL(facts.url).hostname); } catch { return false; }
}

/** Set by {@link setHostingFromSettings} until the next turn-on is answered. */
let pendingFromSettings = false;

export interface HostRpc {
  call(type: string, params?: Record<string, unknown>): Promise<unknown>;
}

/**
 * The only name Settings may call. It writes `user.setMultiUserEnabled` when an Rpc is given,
 * and remembers that this transition came from Settings, so the host view opens on the Node page.
 */
export function setHostingFromSettings(on: boolean, rpc?: HostRpc): Promise<unknown> | void {
  pendingFromSettings = on === true;
  if (!rpc) return;
  return rpc.call('user.setMultiUserEnabled', { enabled: on === true });
}

/** Whether the last {@link setHostingFromSettings} asked for the Node page. One read consumes it. */
export function takeFromSettings(): boolean {
  const on = pendingFromSettings;
  pendingFromSettings = false;
  return on;
}

/** Stop hosting, after the page has asked. The call only: the caller sends it. */
export function stopHostingCall(): { type: 'user.setMultiUserEnabled'; params: { enabled: false } } {
  return { type: 'user.setMultiUserEnabled', params: { enabled: false } };
}

/**
 * Where a target lands.
 * Hosting off: the personal app, the target unchanged.
 * Hosting on: the host view. A personal target is blocked and lands on the dashboard.
 * Free hosting has no Prices and no Wallet; a stale open of either lands on the dashboard.
 * Turned on from Settings (`go: 'turn-on'`): the Node page. Already on at start: the dashboard.
 */
export function hostSurface(input: SurfaceInput): Surface {
  const free = input.free === true;
  const fromSettings = input.fromSettings === true || (input.fromSettings !== false && input.go === 'turn-on' && pendingFromSettings);
  if (!input.hosting) return { mode: 'personal', page: input.go, rail: [], blocked: false };
  const rail = [...railFor(free)];
  if (input.go === 'turn-on') return { mode: 'host', page: fromSettings ? 'node' : 'dashboard', rail, blocked: false };
  const personal = (PERSONAL as readonly string[]).includes(input.go);
  if (personal || !HOST_PAGES.has(input.go)) return { mode: 'host', page: 'dashboard', rail, blocked: true };
  if (free && PAID_ONLY.has(input.go)) return { mode: 'host', page: 'dashboard', rail, blocked: true };
  return { mode: 'host', page: input.go, rail, blocked: false };
}

/**
 * Which wizard step is open. The same derivation as WE's `deriveWizardStep`: one step, and a
 * finished setup stays on the dashboard unless a step was opened again to edit it.
 */
export function deriveWizardStep(s: {
  enabled: boolean | null;
  joined: boolean;
  free: boolean;
  stage: 'signed-out' | 'verify' | 'ready';
  modeConfirmed: boolean;
  pricesConfirmed: boolean;
  ratesUnsaved: boolean;
  editing: WizardStep | null;
  reachabilityVerified?: boolean;
  setupDone?: boolean;
}): WizardStep {
  if (s.enabled !== true) return 'off';
  const complete = !!s.setupDone && (s.free || s.joined);
  if (s.editing && s.editing !== 'off' && (s.editing !== 'dashboard' || s.reachabilityVerified || complete)) return s.editing;
  if (complete) return 'dashboard';
  if (!s.modeConfirmed && !s.joined) return 'mode';
  if (s.free) return s.reachabilityVerified ? 'dashboard' : 'reachability';
  if (s.stage === 'verify') return 'verify';
  if (!s.joined) return s.stage === 'signed-out' ? 'account' : 'join';
  if (!s.pricesConfirmed && s.ratesUnsaved) return 'prices';
  return s.reachabilityVerified ? 'dashboard' : 'reachability';
}
