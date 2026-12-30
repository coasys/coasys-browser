import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';
import { releaseUniverse, universe as universeRow } from '../desktop/electron/universes.js';
import { APP } from './src/app/brand';

/**
 * The universe of this build (`COASYS_UNIVERSE`), from the one table. Set, it must be a release universe, and its page address is
 * part of the build. Not set, the build is `development` and the page is wherever it is served (`vite`, `vite preview`).
 * `VITE_CONNECT` and `VITE_PAGE` in the environment still win, for a sign-in page or a site of one's own.
 */
const explicit = process.env.COASYS_UNIVERSE;
const universe = explicit ? releaseUniverse(explicit) : universeRow('development');
const built = {
  'import.meta.env.VITE_UNIVERSE': JSON.stringify(universe.name),
  'import.meta.env.VITE_CONNECT': JSON.stringify(process.env.VITE_CONNECT || universe.connect),
  // The program (`COASYS_DESKTOP`) is served from its own address and has no page address: its links to "this page" are the local one.
  ...((explicit && !process.env.COASYS_DESKTOP) || process.env.VITE_PAGE ? { 'import.meta.env.VITE_PAGE': JSON.stringify(process.env.VITE_PAGE || universe.page) } : {}),
};

/**
 * The page is given the row of its own universe and no other: a bundle must not name the identity sites or the addresses of
 * the universes it was not built for. The source imports the whole table (`desktop/electron/universes.js`, for the tests and
 * the program); in the build that import is this one row.
 */
const ownUniverse = {
  name: 'own-universe',
  enforce: 'pre' as const,
  resolveId(id: string) {
    return /(^|\/)desktop\/electron\/universes\.js$/.test(id) ? '\0own-universe' : null;
  },
  load(id: string) {
    return id === '\0own-universe' ? `export const UNIVERSES = ${JSON.stringify({ [universe.name]: universe })};` : null;
  },
};

/**
 * A release builds against a checkout of AD4M (`AD4M_DIR`, its JS packages built): Coasys Connect from its source, and
 * `@coasys/ad4m` from its `core`, for every importer: this page, Connect and We's packages alike. One AD4M commit then makes
 * the app and the executor. Without it the pinned copy in `.ad4m` and the npm version are used.
 */
const ad4mDir = process.env.AD4M_DIR ? path.resolve(process.env.AD4M_DIR) : undefined;
const ad4mSource = {
  name: 'ad4m-source',
  enforce: 'pre' as const,
  resolveId(id: string) {
    if (!ad4mDir) return null;
    if (id === '@coasys/ad4m') return path.join(ad4mDir, 'core/lib/index.js');
    if (id === '@coasys/ad4m/model') return path.join(ad4mDir, 'core/lib/model.js');
    return null;
  },
};

/**
 * Leaves out two selectors of the one rule of We's Canvas component: `[data-we-artboard] > [style*='display: contents'] > *`.
 * While one is in the page, every change of any `style` attribute restyles everything below that element
 * (about 90 ms with 8,000 elements). We's graph view writes its camera that way. They reach through the wrappers of We's own
 * renderer; ours has none there, so what stands on a Canvas is placed by the selector that stays: `[data-we-artboard] > *`.
 */
const leaveOutArtboardRule = {
  name: 'leave-out-artboard-rule',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (!id.endsWith('.css') || !code.includes('data-we-artboard')) return;
    return { code: code.replace(/([^{}]*\[style\*=[^{}]*)(\{[^{}]*\})/g, (_, all: string, body: string) => { const left = all.split(',').filter((s) => !s.includes('[style*=')); return left.length ? left.join(',') + body : ''; }), map: null };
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

/** The page's title, from where its name stands. */
const named = { name: 'named', transformIndexHtml: (html: string) => html.replace('%APP%', APP) };

export default defineConfig({
  define: built,
  // After `connectClient`, which gives Connect its own client: the rest of the importers get the AD4M of `AD4M_DIR`.
  plugins: [named, icons, ownUniverse, connectClient, ad4mSource, leaveOutArtboardRule, speechFile, solid()],
  resolve: {
    // One solid-js: the linked We packages would otherwise bring their own copy and lose reactivity.
    dedupe: ['solid-js', '@we/primitives', '@we/components', '@we/design-utils'],
    // Two source files of We's app-shell, imported in place: the package only exports the whole app.
    alias: {
      '@coasys/connect': ad4mDir ? path.join(ad4mDir, 'connect-lib/src/index.ts') : path.resolve(import.meta.dirname, '../.ad4m/connect-lib/src/index.ts'),
      '@we-src/dsInterop': path.join(we, 'app-shell/src/frameworks/solid/dsInterop.ts'),
      '@we-src/vad': path.join(we, 'module-system/transcribe/src/vad.ts'),
      '@we-src/worklet': path.join(we, 'module-system/transcribe/src/workletSource.ts'),
      '@we-src/strip': path.join(we, 'module-system/call/src/strip.ts'),
      '@we-src/functions': path.join(we, 'app-shell/src/shared/sources/index.ts'),
      '@shared': path.join(we, 'app-shell/src/shared'),
    },
  },
  server: { host: '127.0.0.1', port: Number(process.env.PORT ?? 4177), strictPort: true, fs: { allow: ['..'] } },
  preview: { host: '127.0.0.1', port: Number(process.env.PORT ?? 4177), strictPort: true, headers: { 'Content-Security-Policy': `${policy}; frame-ancestors 'none'` } },
  build: { target: 'esnext', chunkSizeWarningLimit: 5000 },
});
