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
  mobile?: boolean;
  platform?: string;
  maxTouchPoints?: number;
  coarsePointer?: boolean;
  noHover?: boolean;
}

export interface DeskStep { kind: string; keyId?: string }

/** Not decided yet: the tests name what this must return. */
export function identityOrigin(_universe: { identityServices?: string | null } | null | undefined, _signIn: string): string | undefined {
  return undefined;
}
export function keyUrl(_origin: string, _act: KeyAct): string {
  return '';
}
export function desktopStep(_act: KeyAct, _keyId?: string): DeskStep | undefined {
  return undefined;
}
export function byHand(_hints: HandHints): boolean {
  return false;
}
export function thisHand(): HandHints {
  return {};
}
export function openTop(_url: string, _open?: (url?: string, target?: string, features?: string) => { opener: unknown; close(): void } | null): boolean {
  return false;
}
export function whenSeen(_onLook: () => void, _target?: EventTarget): () => void {
  return () => {};
}
