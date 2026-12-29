/**
 * The mock-up of the home that begins with me as one file that opens without a server: `node node_modules/vite/bin/vite.js build -c offline.config.ts`.
 * All of the page is in it, with the engine. A browser runs no module from a folder, so everything stands in the page itself.
 */
import { type Plugin } from 'vite';
import base from './vite.config';

const oneFile: Plugin = {
  name: 'one-file',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html'];
    if (html?.type !== 'asset') throw new Error('no page');
    let text = String(html.source).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '').replace(/<link rel="icon"[^>]*>/, '');
    const scripts: string[] = [];
    for (const [name, item] of Object.entries(bundle)) {
      if (item.type === 'chunk') {
        text = text.replace(new RegExp(`<script[^>]*src="[^"]*${item.fileName}"[^>]*></script>`), '').replace(new RegExp(`<link[^>]*href="[^"]*${item.fileName}"[^>]*>`), '');
        // Nothing is to be fetched before a part is run: all of it is here.
        scripts.push(item.code.replace(/__VITE_PRELOAD__\w*/g, '[]').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'));
        delete bundle[name];
      } else if (name.endsWith('.css')) {
        text = text.replace(new RegExp(`<link[^>]*href="[^"]*${item.fileName}"[^>]*>`), () => `<style>${item.source}</style>`);
        delete bundle[name];
      }
    }
    if (scripts.length !== 1) throw new Error(`${scripts.length} scripts, and one was wanted`);
    // Opened without anything in the address it shows the first scene.
    const at = `<script>if (!location.search) history.replaceState(null, '', location.pathname + '?mock=me&layout=b&scene=1');</script>`;
    html.source = text.replace('</head>', () => `${at}</head>`).replace('</body>', () => `<script type="module">${scripts[0]}</script></body>`);
  },
};
export default {
  ...base,
  plugins: [...base.plugins!, oneFile],
  define: { 'import.meta.env.VITE_CHECKS': '"1"' },
  build: { ...base.build, outDir: 'dist-offline', assetsInlineLimit: 100_000_000, cssCodeSplit: false, modulePreload: false, rolldownOptions: { output: { codeSplitting: false } } },
};
