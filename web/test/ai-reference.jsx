/** Visual reference harness: WE schema rendered independently of the browser mount. Same mock and Glow theme. */
/** WE owns the UI, defaults, validation, and all executor calls. This file only lends a browser lifecycle. */
import { render } from 'solid-js/web';
import * as components from '@we/components/solid';
import { RenderSchema } from '@we-ai/renderer';
import { solidReactivity } from '@we-ai/reactivity';
import { createModelAdminStore } from '@we-ai/store';
import { createAd4mModelAdmin } from '@we-ai/backend';
import { buildTemplateBag, CHROME_TIER } from '@we-ai/bag';
import { aiSection, modelAdminError } from '@we-ai/schema';
import WhileDrawn from '@we-ai/WhileDrawn';

/** Mount only in trusted browser chrome. The caller supplies the authenticated SDK client and its access facts. */
export function mountWeReference(element, client, options) {
  return render(() => {
    const models = createAd4mModelAdmin(client, options);
    const store = createModelAdminStore({
      reactivity: solidReactivity,
      platform: { storage: localStorage, timers: { setTimeout, clearTimeout } },
      sessionStore: {
        backendPorts: () => ({ models }), serverUrl: () => options.serverUrl,
        signInStep: () => null, holdForAiSetup: () => {}, finishSetup: () => {},
      },
      shellStore: { activeView: () => 'settings' },
    });
    const stores = buildTemplateBag({ modelAdminStore: store, templateStore: { brand: () => ({ name: 'WE' }) } }, { grants: CHROME_TIER, gesture: 'report' });
    const node = { type: 'Column', props: { gap: '600' }, children: [modelAdminError, aiSection] };
    return <RenderSchema node={node} stores={stores} registry={{ Column: components.Column, Row: components.Row, Combobox: components.Combobox, Card: components.Card, WhileDrawn }} />;
  }, element);
}
