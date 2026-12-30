/** The identity window, built by itself into `.identity`, in the look the browser begins with. Its screens live with it. */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { identityWindowConfig } from './identity/portal/vite.js';
import { APP } from '../web/src/app/brand.ts';

const at = (p) => path.resolve(import.meta.dirname, p);
const wasm = await import('../web/src/wasm/engine_wasm.js');
wasm.initSync({ module: readFileSync(at('../web/src/wasm/engine_wasm_bg.wasm')) });
const engine = new wasm.Engine();
const theme = (name) => { const { browser: _, ...t } = JSON.parse(engine.read(readFileSync(at(`../trees/themes/${name}.tree`), 'utf8'))); return t; };
const config = identityWindowConfig({
  root: at('identity'), outDir: at('.identity'),
  theme: { overrides: theme('glow-dark') },
  brand: { name: APP, mark: readFileSync(at('../web/src/mark.svg'), 'utf8') },
});
export default {
  ...config,
  plugins: config.plugins,
  resolve: {
    ...config.resolve,
    alias: {
      ...config.resolve?.alias,
      // The window's stylesheet. The build reads it; the screen does not import the page.
      '@we/tokens/css': at('../.we/packages/design-system/1-tokens/dist/css/index.css'),
    },
  },
};
