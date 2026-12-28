import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';

/**
 * Leaves out one rule of We's Canvas component: `[data-we-artboard] > [style*='display: contents'] > *`.
 * While it is in the page, every change of any `style` attribute restyles everything below that element
 * (about 90 ms with 8,000 elements). We's graph view writes its camera that way. No tree here uses Canvas.
 */
const leaveOutArtboardRule = {
  name: 'leave-out-artboard-rule',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (!id.endsWith('.css') || !code.includes('data-we-artboard')) return;
    return { code: code.replace(/[^{}]*\[style\*=[^{}]*\{[^{}]*\}/g, ''), map: null };
  },
};

/** Connect is built from AD4M's source, with the client this page has. */
const connectClient = {
  name: 'connect-client',
  enforce: 'pre' as const,
  resolveId(id: string, from?: string) {
    return id === '@coasys/ad4m' && from?.includes('/connect-lib/') ? path.resolve(import.meta.dirname, 'src/ad4m/connectClient.ts') : null;
  },
};

/** We's code that tells speech from silence. It runs beside the page, on the thread of the sound, so it has to be a file of its own. */
const speechFile = {
  name: 'speech-worklet',
  generateBundle(this: { emitFile(f: object): string }) {
    const text = readFileSync(path.resolve(import.meta.dirname, '../.we/packages/module-system/transcribe/src/workletSource.ts'), 'utf8');
    const [, name] = /WORKLET_NAME = '([^']+)'/.exec(text)!;
    const [, code] = /String\.raw`([\s\S]*?)`;/.exec(text)!;
    this.emitFile({ type: 'asset', fileName: 'speech.js', source: code.replace('${WORKLET_NAME}', name) });
  },
};

/** Phosphor's drawings, from the package We's icon element is made for: all of one weight as one module, and its licence beside them. */
const phosphor = path.resolve(import.meta.dirname, '../.we/packages/design-system/3-primitives/node_modules/@phosphor-icons/core');
const icons = {
  name: 'icons',
  resolveId: (id: string) => (id.startsWith('virtual:icons/') ? `\0${id}` : null),
  load(id: string) {
    if (!id.startsWith('\0virtual:icons/')) return null;
    const weight = id.slice('\0virtual:icons/'.length);
    const all = Object.fromEntries(readdirSync(path.join(phosphor, 'assets', weight)).filter((f) => f.endsWith('.svg')).map((f) => {
      const inner = /^<svg [^>]*viewBox="0 0 256 256"[^>]*>(.*)<\/svg>\s*$/s.exec(readFileSync(path.join(phosphor, 'assets', weight, f), 'utf8'));
      if (!inner) throw new Error(`${weight}/${f} is not drawn as the others are`);
      return [f.slice(0, -4).replace(weight === 'regular' ? '' : new RegExp(`-${weight}$`), ''), inner[1]];
    }));
    return `export default JSON.parse(${JSON.stringify(JSON.stringify(all))})`;
  },
  generateBundle(this: { emitFile(f: object): void }) {
    this.emitFile({ type: 'asset', fileName: 'licences/phosphor-icons.txt', source: readFileSync(path.join(phosphor, 'LICENSE'), 'utf8') });
  },
};

/** The policy of `index.html` again as a header, which alone can say that no other page may hold this one in a frame. Whoever serves the page elsewhere has to send it too. */
const policy = /Content-Security-Policy" content="([^"]*)"/.exec(readFileSync(path.resolve(import.meta.dirname, 'index.html'), 'utf8'))![1];

const we = path.resolve(import.meta.dirname, '../.we/packages');

export default defineConfig({
  plugins: [icons, connectClient, leaveOutArtboardRule, speechFile, solid()],
  resolve: {
    // One solid-js: the linked We packages would otherwise bring their own copy and lose reactivity.
    dedupe: ['solid-js', '@we/primitives', '@we/components', '@we/design-utils'],
    // Two source files of We's app-shell, imported in place: the package only exports the whole app.
    alias: {
      '@coasys/connect': path.resolve(import.meta.dirname, '../.ad4m/connect-lib/src/index.ts'),
      '@we-src/dsInterop': path.join(we, 'app-shell/src/frameworks/solid/dsInterop.ts'),
      '@we-src/vad': path.join(we, 'module-system/transcribe/src/vad.ts'),
      '@we-src/worklet': path.join(we, 'module-system/transcribe/src/workletSource.ts'),
      '@we-src/functions': path.join(we, 'app-shell/src/shared/sources/index.ts'),
      '@shared': path.join(we, 'app-shell/src/shared'),
      '@we-ai/renderer': path.join(we, 'schema-system/frameworks/solid/src/index.ts'),
      '@we-ai/reactivity': path.join(we, 'reactivity-system/frameworks/solid/src/index.ts'),
      '@we-ai/store': path.join(we, 'app-shell/src/shared/stores/ModelAdminStore.ts'),
      '@we-ai/backend': path.join(we, 'backend-system/ad4m/src/modelAdminAdapter.ts'),
      '@we-ai/bag': path.join(we, 'app-shell/src/shared/registries/templateSurface.ts'),
      '@we-ai/schema': path.join(we, 'templates/shell/src/AiSettings.schema.ts'),
      '@we-ai/WhileDrawn': path.join(we, 'app-shell/src/frameworks/solid/components/WhileDrawn.tsx'),
    },
  },
  server: { host: '127.0.0.1', port: Number(process.env.PORT ?? 4177), strictPort: true, fs: { allow: ['..'] } },
  preview: { host: '127.0.0.1', port: Number(process.env.PORT ?? 4177), strictPort: true, headers: { 'Content-Security-Policy': `${policy}; frame-ancestors 'none'` } },
  build: { rolldownOptions: { input: { main: path.resolve(import.meta.dirname, 'index.html'), ai: path.resolve(import.meta.dirname, 'ai-setup.html') } }, target: 'esnext', chunkSizeWarningLimit: 5000 },
});
