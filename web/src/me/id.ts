/**
 * Where a master-key act goes. The address is decided here. Nothing of a key, a phrase or an offer is.
 * The page draws what these return. It does not ask anybody itself.
 */

import { UNIVERSES } from '../../../desktop/electron/universes.js';
import { UNIVERSE } from '../universe';

export const KEY_ACTS = ['add-device', 'add-bot', 'remove', 'replace', 'phrase'] as const;
export type KeyAct = (typeof KEY_ACTS)[number];

export interface KeySpec {
  path: string;
  label: string;
  sentence: string;
  /** The desktop program's step, where it has one. A removal names a key as well, and only then. */
  step?: string;
}

export const KEYS: Record<KeyAct, KeySpec> = {
  'add-device': { path: '/d', label: 'Add a device', sentence: 'Scan this with your phone to add a device.', step: 'scan-device' },
  'add-bot': { path: '/me#bot', label: 'Add a bot', sentence: 'Scan this with your phone to add a bot.', step: 'add-bot' },
  // `#remove` takes this id off the phone that opens it. Removing another device is the list.
  remove: { path: '/me', label: 'Remove a device', sentence: 'Scan this with your phone to remove a device.', step: 'unlink' },
  replace: { path: '/restore#change', label: 'Replace the master key', sentence: 'Scan this with your phone to replace the master key.', step: 'rotate-master' },
  phrase: { path: '/restore#list', label: 'Check the recovery phrase', sentence: 'Scan this with your phone to check the recovery phrase.' },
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
/** What the program's key keeper says of this computer, as far as it matters here. */
export interface Holder { did?: string | null; holdsMaster?: unknown; devices?: { keyId: string; name?: string }[] }

/**
 * The identity page of this browser's universe: the `authDomain` of its build of `identity-services` (`apps/identity-site/config`).
 * A host says which page it uses, and anybody can run a host. So what a host names is opened at once only when it is
 * this one, which is also the page this browser was built to sign in on. The pages of the other universes are not known here. Compared as a whole origin, never as a part of one.
 */
export const IDENTITY_PAGES: readonly string[] = [`https://${UNIVERSES[UNIVERSE].connect}`];

/** `known`: the acts may open it at once. Otherwise the person reads its domain first, and presses a second time. */
export interface IdentityPage { origin: string; known: boolean }

const LOOP = new Set(['127.0.0.1', 'localhost']);
const HAND = /iPhone|iPad|iPod|Android|Windows Phone|Mobile|BlackBerry|Opera Mini/i;

/** An origin we may open: https, or http on this machine in a dev build. A path is dropped. Anything else is refused. */
function asOrigin(raw: string | null | undefined, dev: boolean): string | undefined {
  const text = raw?.trim();
  if (!text) return undefined;
  let url: URL;
  try {
    url = new URL(text.includes('://') ? text : `https://${text}`);
  } catch {
    return undefined;
  }
  if (url.username || url.password) return undefined;
  const loop = dev && url.protocol === 'http:' && LOOP.has(url.hostname);
  if (url.protocol !== 'https:' && !loop) return undefined;
  return url.origin;
}

/**
 * The identity page the host named, else the sign-in page. Never the address of this page. `signIn` is set when the
 * browser is built (`VITE_CONNECT`), so no host chose it.
 */
export function identityPage(universe: { identityServices?: string | null } | null | undefined, signIn: string, dev = false): IdentityPage | undefined {
  const own = asOrigin(signIn, dev);
  const origin = asOrigin(universe?.identityServices, dev) ?? own;
  if (!origin) return undefined;
  return { origin, known: origin === own || IDENTITY_PAGES.includes(origin) || (dev && LOOP.has(new URL(origin).hostname)) };
}

export function keyUrl(origin: string, act: KeyAct): string {
  return `${origin}${KEYS[act].path}`;
}

/**
 * Whether the program's identity window can do this act for the ID that Me shows. It can not when this computer has
 * another ID or none. Adding and removing take the master key, which may be on the phone; a replacement is signed by
 * the words, on any device. The program has no step that only checks the words: its `restore` refuses a computer that
 * has an ID.
 */
export function canHere(act: KeyAct, holder: Holder | null | undefined, id?: string): boolean {
  if (!holder?.did || (id && holder.did !== id) || !KEYS[act].step) return false;
  return act === 'replace' || Boolean(holder.holdsMaster);
}

/** The desktop program's step. A removal without a key is not a step: the program would refuse it. */
export function desktopStep(act: KeyAct, keyId?: string): DeskStep | undefined {
  const kind = KEYS[act].step;
  if (!kind || (act === 'remove' && !keyId)) return undefined;
  return act === 'remove' ? { kind, keyId } : { kind };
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

interface Child {
  opener: unknown;
  document: { createElement(tag: 'a'): { href: string; rel: string; click(): void }; body: { append(child: never): void } };
}
type Opener = (url?: string, target?: string) => Child | null;

/**
 * Opens the address as its own window, and says whether the browser let it. It has to be called in the press itself.
 * One window is asked for: with `noopener` as a feature the answer is always empty, and a second ask after the first
 * finds the press used up. So an empty window is opened, loses its opener, and goes on without a referrer.
 */
export function openTop(url: string, open?: Opener): boolean {
  const opener = open ?? (globalThis.window?.open?.bind(globalThis.window) as unknown as Opener | undefined);
  const child = opener?.('', '_blank');
  if (!child) return false;
  child.opener = null;
  const link = child.document.createElement('a');
  link.href = url;
  link.rel = 'noreferrer';
  child.document.body.append(link as never);
  link.click();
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
