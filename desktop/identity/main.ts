/**
 * The window that alone sees the words and passphrases: We's screens over the four calls of its own preload. Nothing of the
 * browser is in it. One thing is other than in We's app: when an identity is brought back no device is ticked to be removed.
 * AD4M does not need one to go: the others are sent the new master key.
 */
import { type IdentityTransport, runIdentityWindow } from '../../.we/packages/identity-portal/src/index.ts';

import { withEmailPage } from './email';

const calls = (window as unknown as { identity: IdentityTransport }).identity;
type Screen = Awaited<ReturnType<IdentityTransport['step']>>;
/** What the person ticked themselves stays, when the screen comes again. */
let ticked: string[] = [];
const kept = <T extends Screen | null>(s: T): T => (s?.screen === 'restore-devices' ? { ...s, devices: s.devices.map((d) => ({ ...d, lockOut: ticked.includes(d.keyId) })) } : s);
runIdentityWindow(withEmailPage({
  start: async () => kept(await calls.start()),
  step: async (input) => {
    if (input.kind === 'lock-out') ticked = input.keyIds;
    return kept(await calls.step(input));
  },
  cancel: async (drawn) => kept(await calls.cancel(drawn)),
  finish: (drawn) => calls.finish(drawn),
}));
