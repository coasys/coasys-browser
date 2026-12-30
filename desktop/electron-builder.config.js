/**
 * One file for Linux. The page and the executor are beside the program, not in its archive: the one is served, the other run.
 *
 * The universe is `COASYS_UNIVERSE` (`development` without it): it names the app, its id and its file (`electron/universes.js`),
 * and is written into the package as `universe`, which is what the packed app runs in. `VERSION` is the version of the release,
 * and of the executor that is in it.
 */
import { fileName, releaseUniverse } from './electron/universes.js';

const universe = releaseUniverse(process.env.COASYS_UNIVERSE || 'development');
const version = process.env.VERSION;
export const stamp = {
  universe: universe.name,
  desktopName: `${universe.appId}.desktop`,
  // v0.2.0-dev.1 was called "Coasys Browser" inside, and an install of it keeps what is keyed by that name (the keyring entry). Only the development build keeps it; the other universes are new.
  ...(universe.name === 'development' ? { productName: 'Coasys Browser' } : {}),
  ...(version ? { version, executorVersion: version } : {}),
};

export default {
  appId: universe.appId,
  productName: universe.product,
  extraMetadata: stamp,
  directories: { output: process.env.COASYS_OUT || 'out' },
  publish: null,
  npmRebuild: false,
  files: ['electron/**/*', 'executor.json', 'models.json', 'package.json', '!node_modules'],
  extraResources: [{ from: '../web/dist', to: 'page' }, { from: '.identity', to: 'identity' }, { from: '.executor/ad4m-executor', to: 'ad4m-executor' }, { from: '.executor/ad4m-custody', to: 'ad4m-custody' }, { from: '.executor/empty.sqlite', to: 'empty.sqlite' }, { from: 'build/icon.png', to: 'icon.png' }, { from: '../NOTICE.md', to: 'NOTICE.md' }],
  electronLanguages: ['en-US', 'de'],
  icon: 'build/icon.png',
  artifactName: `${fileName(universe)}-\${version}-x86_64.\${ext}`,
  linux: { target: ['AppImage'], category: 'Network', executableName: universe.name === 'production' ? 'coasys-browser' : `coasys-browser-${universe.name}`, syncDesktopName: true },
};
