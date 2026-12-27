/** The identity window, built by itself into `.identity`, in the browser's Day and Dusk. Its screens and its content policy are We's. */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { identityWindowConfig } from '../.we/packages/identity-portal/vite.js';

const at = (p) => path.resolve(import.meta.dirname, p);
const wasm = await import('../web/src/wasm/engine_wasm.js');
wasm.initSync({ module: readFileSync(at('../web/src/wasm/engine_wasm_bg.wasm')) });
const engine = new wasm.Engine();
const theme = (name) => { const { browser: _, ...t } = JSON.parse(engine.read(readFileSync(at(`../trees/themes/${name}.tree`), 'utf8'))); return t; };
export default identityWindowConfig({
  root: at('identity'), outDir: at('.identity'),
  theme: { overrides: { ...theme('day'), dark: theme('dusk') } },
  brand: { name: 'Coasys Browser', mark: readFileSync(at('../web/src/mark.svg'), 'utf8') },
});
