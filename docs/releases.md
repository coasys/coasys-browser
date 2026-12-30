# Releases

Coasys Browser is built for three universes: `development`, `staging` and `production`. A build is for one of them, fixed when it is built.
No universe shares data with another, or with an installed We app.

## The universes

One table, `desktop/electron/universes.js`, which the web build (`web/vite.config.ts`, `web/src/app/universe.ts`), the desktop program
(`main.js`, `folder.js`) and its package (`electron-builder.config.js`) all read:

| universe | product name | desktop appId | data folder | identity site (`VITE_CONNECT`) | page (`VITE_PAGE`) |
|---|---|---|---|---|---|
| development | Coasys Dev | org.coasys.app.dev | ~/.coasys-browser-dev | dev.coasys.id | https://dev.coasys.app |
| staging | Coasys Staging | org.coasys.app.staging | ~/.coasys-browser-staging | staging.coasys.id | https://staging.coasys.app |
| production | Coasys | org.coasys.app | ~/.coasys-browser | coasys.id | https://coasys.app |

- The app ids are the Coasys app's own (`org.coasys.app`, `.staging`, `.dev`, as WE's phone and Tauri apps use), so an installer replaces the WE app
  of the same name. The data folders are new: the browser does not read the WE app's (`~/.coasys`, `~/.ad4m-*`), so it starts empty. The
  release text says to have the recovery phrase ready before the update.
- The development folder is the one of v0.2.0-dev.1, so those installs keep their data. Inside the program the name stays "Coasys Browser"
  (what the keyring entry is named by); only the package and the file are "Coasys Dev". Staging and production run under their product
  name, so each has a keyring entry of its own. Electron's `userData` is the folder `window` inside the data folder.
- The folder's mark file names its universe; a folder of another one is refused.
- `local` is a universe for developers and checks only (`COASYS_BROWSER_UNIVERSE=local` on a program run from source). It is not a release, and shares the development folder (the mark tells them apart).
- The page keeps no other universe's site: the known identity page (`web/src/me/id.ts`) is the one of its own universe.
- The existing site at app.coasys.app is a development build (`netlify.toml`: `COASYS_UNIVERSE = "development"`, with `VITE_PAGE` for its own address).
- The content policy (`web/index.html`, `netlify.toml`) names no universe: it allows `https:` and `wss:` generally, as before. `_headers` of a release is made from netlify.toml (`scripts/netlify-files.mjs`).

## How coasys/ad4m builds and publishes this app

coasys/ad4m builds and publishes the Coasys browser (it no longer builds WE's Coasys cartridge). It clones this repository at a pinned commit and runs one script:

    scripts/release.sh <web|electron-linux|electron-mac>

from anywhere, with these environment variables. A missing or wrong one stops the script with status 2, before anything is built (`scripts/test-release.sh`):

| variable | |
|---|---|
| `COASYS_UNIVERSE` | `development`, `staging` or `production`. Required. |
| `AD4M_DIR` | An ad4m checkout (absolute path) whose JS packages are built (`pnpm build-libs`). Required. Coasys Connect is taken from `$AD4M_DIR/connect-lib/src` (not from the commit in `scripts/setup.sh`), and `@coasys/ad4m` from `$AD4M_DIR/core/lib` for every importer, by a plugin of `web/vite.config.ts`: the app and the executor come from one ad4m commit. No lockfile is rewritten. |
| `AD4M_EXECUTOR`, `AD4M_CUSTODY` | Absolute paths of the `ad4m-executor` and `ad4m-custody` to package. Required for the electron targets. They replace the downloads of `desktop/scripts/executor.mjs` and `keeper.mjs`, which stay the default for developers. |
| `VERSION` | The release version, for example `0.13.1-staging.34`. Required for the electron targets: the app's version, and the version of its executor (`executorVersion`, which the data folder's "opened with" check compares). |
| `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID` | electron-builder's own. electron-mac signs (hardened runtime) and notarises when all five are set; otherwise it is built unsigned. They are never printed. |

Outputs, under the repo root (`out/` is not tracked):

- `out/web/`: the static site, with `_headers` (the policy and security headers of `netlify.toml`) and `_redirects`, so that `netlify deploy --dir out/web` keeps them.
- `out/electron-linux/Coasys.AppImage`
- `out/electron-mac/Coasys.dmg` and `out/electron-mac/Coasys.zip` (arm64). electron-mac builds on a Mac only.

Windows is not built yet. Marvin is building a Windows executor (ad4m branch `ci/windows-executor`). An `electron-windows` target can be added to `release.sh`
(its `TARGETS`, `needs_binaries`, and a `build_electron_windows` function) without changing anything above.

The steps of a clean machine (Rust, wasm-bindgen, We at its pin, the engine) are `scripts/prepare.sh`, which `scripts/netlify-build.sh` uses too.
A release builds only the We packages that the page and the program use (`WE_PACKAGES` in `scripts/setup.sh`; `calendar` is in it because the app shell's sources import it). `schema-shared`, `graph-layouts` and `graph-protocol` are not named there: the page does not import them, and the packages that still need them build them.
We's template-kit, module-feed and template-cartridges are left out of a release. The units need them (template-cartridges writes `.we/bundles/*.bundle.json`),
so `scripts/setup.sh` and `checks.yml` build `WE_CHECK_PACKAGES` as well.

`_redirects` is `/assets/* /404.html 404` and `/* /index.html 200`: a missing asset is a 404, and every other path is the page.

The executor of a release is sealed by ad4m to its universe (`scripts/universe-seed.cjs` there). The program passes `--universe <its universe>`
to the executor and to the keeper; ad4m accepts the universe a binary is sealed to (it only prints a warning for production).
Web: the executor's description of a node, `web/src/node/map.json`, is of the commit in `desktop/executor.json`.
