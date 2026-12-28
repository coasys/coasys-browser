import { readFileSync } from 'node:fs';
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

/** The policy of `index.html` again as a header, which alone can say that no other page may hold this one in a frame. Whoever serves the page elsewhere has to send it too. */
const policy = /Content-Security-Policy" content="([^"]*)"/.exec(readFileSync(path.resolve(import.meta.dirname, 'index.html'), 'utf8'))![1];

const we = path.resolve(import.meta.dirname, '../.we/packages');

export default defineConfig({
  plugins: [connectClient, leaveOutArtboardRule, speechFile, solid()],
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
    },
  },
  server: { host: '127.0.0.1', port: Number(process.env.PORT ?? 4177), strictPort: true, fs: { allow: ['..'] } },
  preview: { host: '127.0.0.1', port: Number(process.env.PORT ?? 4177), strictPort: true, headers: { 'Content-Security-Policy': `${policy}; frame-ancestors 'none'` } },
  build: { target: 'esnext', chunkSizeWarningLimit: 5000 },
});
