/** Temporary entry until feat/settings-we supplies its AI placeholder. No credential is stored here. */
import '@we/tokens/css';
import '@we/tokens/css/fonts';
import '@we/themes';
import '@we/components/styles';
import '@we/primitives';
import '../plane.css';
import './page.css';
import { injectDSInteropStyles } from '@we-src/dsInterop';
import { packIcons } from '../icons';
import { Look } from '../theme';
import { file } from '../trees';
import init, { Engine } from '../wasm/engine_wasm.js';

injectDSInteropStyles();
packIcons();
await init();
const themeReader = new Engine(() => null);
new Look((id) => JSON.parse(themeReader.read(file(`themes/${id}`))));
import { mountAiSetup, type AiSetupOptions } from './mount';
import type { Ad4mClient } from '@coasys/ad4m';

const target = document.querySelector<HTMLElement>('#ai')!;
target.textContent = 'Connect through browser Settings to set up AI.';
/** The connector lends its existing authenticated client. This page never asks for a token. */
export function connectAi(client: Ad4mClient, options: AiSetupOptions): () => void {
  target.replaceChildren();
  return mountAiSetup(target, client, options);
}
