// from coasys/we, packages/identity-portal/vitest.config.ts, commit 0e712f95e42fa90fca82027ca8384b94241f9deb, MIT, author Josh Field
// Vitest is that package's own. The tokens resolve from the checkout this app builds against.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfig } from '../../../.we/packages/identity-portal/node_modules/vitest/dist/config.js';

import { identityWindowConfig } from './vite.js';

const at = (p) => path.resolve(path.dirname(fileURLToPath(import.meta.url)), p);

export default defineConfig({
  // The window's own plugins, so a test that loads `window.ts` resolves its theme stylesheet.
  plugins: identityWindowConfig({ root: '.', outDir: 'dist' }).plugins,
  resolve: {
    alias: {
      '@we/tokens/css': at('../../../.we/packages/design-system/1-tokens/dist/css/index.css'),
    },
  },
  test: {
    // The window's stylesheet is read as text by its tests (`identity.css?raw`): left out, vitest
    // hands every stylesheet over empty.
    css: { include: [/identity\.css/] },
  },
});
