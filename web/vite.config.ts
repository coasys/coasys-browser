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

const we = path.resolve(import.meta.dirname, '../.we/packages');

export default defineConfig({
  plugins: [connectClient, leaveOutArtboardRule, solid()],
  resolve: {
    // One solid-js: the linked We packages would otherwise bring their own copy and lose reactivity.
    dedupe: ['solid-js', '@we/primitives', '@we/components', '@we/design-utils'],
    // Two source files of We's app-shell, imported in place: the package only exports the whole app.
    alias: {
      '@coasys/connect': path.resolve(import.meta.dirname, '../.ad4m/connect-lib/src/index.ts'),
      '@we-src/dsInterop': path.join(we, 'app-shell/src/frameworks/solid/dsInterop.ts'),
      '@we-src/functions': path.join(we, 'app-shell/src/shared/sources/index.ts'),
      '@shared': path.join(we, 'app-shell/src/shared'),
    },
  },
  server: { host: '127.0.0.1', port: Number(process.env.PORT ?? 4177), strictPort: true, fs: { allow: ['..'] } },
  preview: { host: '127.0.0.1', port: Number(process.env.PORT ?? 4177), strictPort: true },
  build: { target: 'esnext', chunkSizeWarningLimit: 5000 },
});
