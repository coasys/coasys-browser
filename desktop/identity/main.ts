/**
 * The window that alone sees the words and passphrases: its own screens over the four calls of its preload. Nothing of the
 * browser is in it.
 */
import { type IdentityTransport, runIdentityWindow } from './portal/src/index.ts';

const calls = (window as unknown as { identity: IdentityTransport }).identity;
runIdentityWindow(calls);
