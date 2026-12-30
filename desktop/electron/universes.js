/**
 * The universes this browser is built for, in one table. The web build (`web/vite.config.ts`, `web/src/app/universe.ts`), the
 * desktop app (`main.js`, `folder.js`) and its package (`electron-builder.config.js`) all read this file and no other.
 *
 * A build is for exactly one universe, fixed when it is built. No two share a data folder, an app id or an identity site.
 * The app ids are the We app's (`org.coasys.app*`), so an install replaces the We app of the same universe. The data
 * folders are not the We app's (`~/.coasys*`, `~/.ad4m-*`): the browser starts empty.
 *
 * `local` is for developers and checks only (`COASYS_BROWSER_UNIVERSE=local` on an unpackaged app). It is not a release.
 * It keeps the folder of `development`: the mark in the folder says which of the two made it, and the other is refused.
 */

/** @type {Readonly<Record<string, {name: string, product: string, appId: string, folder: string, connect: string, page: string, release: boolean}>>} */
export const UNIVERSES = Object.freeze({
  development: { name: 'development', product: 'Coasys Dev', appId: 'org.coasys.app.dev', folder: '.coasys-browser-dev', connect: 'dev.coasys.id', page: 'https://dev.coasys.app', release: true },
  staging: { name: 'staging', product: 'Coasys Staging', appId: 'org.coasys.app.staging', folder: '.coasys-browser-staging', connect: 'staging.coasys.id', page: 'https://staging.coasys.app', release: true },
  production: { name: 'production', product: 'Coasys', appId: 'org.coasys.app', folder: '.coasys-browser', connect: 'coasys.id', page: 'https://coasys.app', release: true },
  local: { name: 'local', product: 'Coasys Local', appId: 'org.coasys.app.dev', folder: '.coasys-browser-dev', connect: 'dev.coasys.id', page: 'http://127.0.0.1:4177', release: false },
});

/** The universes a release can be built for. */
export const RELEASES = Object.freeze(Object.values(UNIVERSES).filter((u) => u.release).map((u) => u.name));

/** The row of `name`. An unknown name is an error, never a default: a build must not fall into another universe. */
export function universe(name) {
  if (typeof name !== 'string' || !Object.hasOwn(UNIVERSES, name)) throw new Error(`unknown universe "${name}": use ${Object.keys(UNIVERSES).join(', ')}`);
  return UNIVERSES[name];
}

/** The same, for a release: `local` is not one. */
export function releaseUniverse(name) {
  const row = universe(name);
  if (!row.release) throw new Error(`the universe "${name}" is for developers only: a release is ${RELEASES.join(', ')}`);
  return row;
}

/** The name of a built file: `Coasys-Staging`. */
export const fileName = (row) => row.product.replaceAll(' ', '-');

/**
 * The universe this app runs in. A packaged app has the one it was built for (`universe` in its package.json, which
 * `electron-builder.config.js` writes) and nothing in the environment changes it. An app run from source takes
 * `COASYS_BROWSER_UNIVERSE`, and is `development` without it.
 */
export function runningUniverse({ packaged, stamped, env = {} }) {
  if (packaged) return releaseUniverse(stamped).name;
  const asked = env.COASYS_BROWSER_UNIVERSE;
  return universe(asked ? asked : 'development').name;
}
