/** The window that alone sees the words and passphrases: We's screens over the four calls of its own preload. Nothing of the browser is in it. */
import { type IdentityTransport, runIdentityWindow } from '../../.we/packages/identity-portal/src/index.ts';

import { withEmailPage } from './email';

runIdentityWindow(withEmailPage((window as unknown as { identity: IdentityTransport }).identity));
