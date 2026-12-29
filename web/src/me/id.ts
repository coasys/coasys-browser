/**
 * Where a master-key act goes. The address is decided here. Nothing of a key, a phrase or an offer is.
 * The page draws what these return. It does not ask anybody itself.
 */

export const KEY_ACTS = ['add-device', 'add-bot', 'remove', 'replace', 'phrase'] as const;
export type KeyAct = (typeof KEY_ACTS)[number];

export interface KeySpec {
  path: string;
  label: string;
  sentence: string;
  /** The desktop program's step. A removal names a key as well, and only then. */
  step: string;
}

export const KEYS: Record<KeyAct, KeySpec> = {
  'add-device': { path: '/d', label: 'Add a device', sentence: 'Scan this with your phone to add a device.', step: 'add-device' },
  'add-bot': { path: '/me#bot', label: 'Add a bot', sentence: 'Scan this with your phone to add a bot.', step: 'add-bot' },
  // `#remove` takes this id off the phone that opens it. Removing another device is the list.
  remove: { path: '/me', label: 'Remove a device', sentence: 'Scan this with your phone to remove a device.', step: 'unlink' },
  replace: { path: '/restore#change', label: 'Replace the master key', sentence: 'Scan this with your phone to replace the master key.', step: 'rotate-master' },
  phrase: { path: '/restore#list', label: 'Check the recovery phrase', sentence: 'Scan this with your phone to check the recovery phrase.', step: 'restore' },
};

export interface HandHints {
  userAgent?: string;
  /** What the browser itself says, when it says it. That wins. */
  mobile?: boolean;
  platform?: string;
  maxTouchPoints?: number;
  coarsePointer?: boolean;
  noHover?: boolean;
}

export interface DeskStep { kind: string; keyId?: string }

const LOOP = new Set(['127.0.0.1', 'localhost']);
const HAND = /iPhone|iPad|iPod|Android|Windows Phone|Mobile|BlackBerry|Opera Mini/i;

/** An origin we may open: https, or http on this machine only. A path is dropped. Anything else is refused. */
function asOrigin(raw: string | null | undefined): string | undefined {
  const text = raw?.trim();
  if (!text) return undefined;
  let url: URL;
  try {
    url = new URL(text.includes('://') ? text : `https://${text}`);
  } catch {
    return undefined;
  }
  if (url.username || url.password) return undefined;
  const loop = url.protocol === 'http:' && LOOP.has(url.hostname);
  if (url.protocol !== 'https:' && !loop) return undefined;
  return url.origin;
}

/** The identity page the universe named, else the sign-in host. Never the address of this page. */
export function identityOrigin(universe: { identityServices?: string | null } | null | undefined, signIn: string): string | undefined {
  return asOrigin(universe?.identityServices) ?? asOrigin(signIn);
}

export function keyUrl(origin: string, act: KeyAct): string {
  return `${origin}${KEYS[act].path}`;
}

/** The desktop program's step. A removal without a key is not a step: the program would refuse it. */
export function desktopStep(act: KeyAct, keyId?: string): DeskStep | undefined {
  if (act === 'remove') return keyId ? { kind: 'unlink', keyId } : undefined;
  return { kind: KEYS[act].step };
}

/** Whether this looks like a phone in the hand. The width of the window is not part of it. Guidance only. */
export function byHand(hints: HandHints): boolean {
  if (typeof hints.mobile === 'boolean') return hints.mobile;
  if (hints.userAgent && HAND.test(hints.userAgent)) return true;
  // An iPad that asks for the desktop site sends a Mac user agent, and it is the one with a touch screen.
  if (hints.platform === 'MacIntel' && (hints.maxTouchPoints ?? 0) > 1) return true;
  return hints.coarsePointer === true && hints.noHover === true;
}

/** What this browser says about the device it runs on. */
export function thisHand(): HandHints {
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  const matches = (query: string) => (typeof matchMedia === 'function' ? matchMedia(query).matches : undefined);
  return {
    userAgent: nav.userAgent,
    mobile: nav.userAgentData?.mobile,
    platform: nav.platform,
    maxTouchPoints: nav.maxTouchPoints,
    coarsePointer: matches('(pointer: coarse)'),
    noHover: matches('(hover: none)'),
  };
}

type Opener = (url?: string, target?: string, features?: string) => { opener: unknown; close(): void } | null;

/**
 * Opens the address as its own window. `noopener` is asked for, and the opener is cleared when the browser
 * still hands one back. A browser that answers nothing for that feature is asked once more with an empty
 * window: only two empty answers mean the window was blocked.
 */
export function openTop(url: string, open?: Opener): boolean {
  const opener = open ?? globalThis.window?.open?.bind(globalThis.window);
  if (!opener) return false;
  const child = opener(url, '_blank', 'popup,noopener,noreferrer');
  if (child) {
    try { child.opener = null; } catch { /* already sealed */ }
    return true;
  }
  const probe = opener('', '_blank', 'popup');
  if (!probe) return false;
  probe.close();
  return true;
}

/**
 * Looks again when the person comes back to this page. A message from another window is not a way in:
 * nothing here listens for one.
 */
export function whenSeen(onLook: () => void, target?: EventTarget): () => void {
  const host = target ?? (globalThis.window ?? globalThis);
  const vis = target ?? ((globalThis as { document?: EventTarget }).document ?? host);
  let wait: ReturnType<typeof setTimeout> | undefined;
  const run = (): void => {
    if (wait !== undefined) clearTimeout(wait);
    wait = setTimeout(() => onLook(), 300);
  };
  const see = (): void => {
    const doc = (globalThis as { document?: { visibilityState?: string } }).document;
    if (doc?.visibilityState === 'hidden') return;
    run();
  };
  vis.addEventListener('visibilitychange', see);
  host.addEventListener('focus', run);
  host.addEventListener('pageshow', run);
  return () => {
    if (wait !== undefined) clearTimeout(wait);
    vis.removeEventListener('visibilitychange', see);
    host.removeEventListener('focus', run);
    host.removeEventListener('pageshow', run);
  };
}
