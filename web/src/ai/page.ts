/** Temporary entry until feat/settings-we supplies its AI placeholder. No credential is stored here. */
import '@we/tokens/css';
import '@we/themes';
import '@we/components/styles';
import '@we/primitives';
import { mountAiSetup, type AiSetupOptions } from './mount';
import type { Ad4mClient } from '@coasys/ad4m';

const target = document.querySelector<HTMLElement>('#ai')!;
target.textContent = 'Connect through browser Settings to set up AI.';
/** The connector lends its existing authenticated client. This page never asks for a token. */
export function connectAi(client: Ad4mClient, options: AiSetupOptions): () => void {
  target.replaceChildren();
  return mountAiSetup(target, client, options);
}
