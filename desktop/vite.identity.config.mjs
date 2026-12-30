/** The identity window, built by itself into `.identity`, in the look the browser begins with. Its screens and its content policy are We's. */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { identityWindowConfig } from './identity/portal/vite.js';
import { APP } from '../web/src/brand.ts';

const at = (p) => path.resolve(import.meta.dirname, p);
const wasm = await import('../web/src/wasm/engine_wasm.js');
wasm.initSync({ module: readFileSync(at('../web/src/wasm/engine_wasm_bg.wasm')) });
const engine = new wasm.Engine();
const theme = (name) => { const { browser: _, ...t } = JSON.parse(engine.read(readFileSync(at(`../trees/themes/${name}.tree`), 'utf8'))); return t; };
/** What We's screen says where one restores an ID, for a screen on which nothing is ticked. Each has to be there: We may have changed it. */
const WORDS = [
  ['screens.ts', "title: 'Remove lost devices',", "title: 'Your other devices',"],
  ['screens.ts', '`Select each device you lost or no longer use. Your master key is rotated, and this ${noun} gets the new one.`', '`They all stay, and get the new master key, unless you tick one. Tick only a device that is lost, stolen or not yours any more. It is locked out of your ID at once, and can’t sign in as you again.`'],
  ['screens.ts', "'Say since when they were missing: anything from them that arrives from then on may no longer show as yours, even if it was made earlier.'", "'For a ticked one you can say since when it was missing: what arrives from it from then on may no longer show as yours.'"],
  ['window.ts', "'Missing since (leave empty for now)'", "'If you ticked one: missing since (empty means now)'"],
  ['window.ts', '`Remove ${t.label}`', '`Lock out ${t.label}`'],
];
const words = {
  name: 'words', enforce: 'pre',
  transform(code, id) {
    if (!id.includes('/identity/portal/src/')) return;
    for (const [file, was, now] of WORDS) if (id.endsWith(`/${file}`)) {
      if (!code.includes(was)) throw new Error(`${file} of We says something else now: ${was}`);
      code = code.replace(was, now);
    }
    return { code, map: null };
  },
};
const config = identityWindowConfig({
  root: at('identity'), outDir: at('.identity'),
  theme: { overrides: theme('glow-dark') },
  brand: { name: APP, mark: readFileSync(at('../web/src/mark.svg'), 'utf8') },
});
export default {
  ...config,
  plugins: [words, ...config.plugins],
  resolve: {
    ...config.resolve,
    alias: {
      ...config.resolve?.alias,
      // The window's stylesheet. The build reads it; the screen does not import the page.
      '@we/tokens/css': at('../.we/packages/design-system/1-tokens/dist/css/index.css'),
    },
  },
};
