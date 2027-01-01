# From other repositories

- `desktop/electron/we/`: `executorProcess.js`, `executorLog.js`, `ipcSender.js`, `custodySidecar.js`, `identityWindow.js` and `identityPreload.js` of coasys/we, `apps/we-electron/electron/`
  at `7b5241a16` (branch dev). Copyright (c) 2025-2026 the contributors of WE. MIT, the text is [below](#we).
  Changed here: the first line
  of the log names the folder the node's own log is in; the keeper takes a folder and the universe `local`; the window's scheme has our name. `desktop/electron/main.js` and `key.js` follow We's `main.js` in what
  they guard, and are written new.
- `crates/we-expr`: see `NOTICE.md` there.
- The identity window's screens are `desktop/identity/portal`, from coasys/we `packages/identity-portal` at `0e712f95e42fa90fca82027ca8384b94241f9deb`. MIT. Author: Josh Field. `csp.txt` is that file, unchanged. The window uses the packages `@we/themes` and `@we/tokens` (`vite.js` imports the presets; the screen imports `@we/tokens/css`). Folded into that source: the sentences a person already sees when an ID is restored, the two email screens, and that no device starts ticked. `web/src/ad4m/coasys.json` is made from We's own classes.
- Trees, themes and sample data taken from coasys/we. Copyright (c) 2025-2026 the contributors of WE. MIT, the text is [below](#we).
  - `trees/ported/*.tree`: translated from We's templates at `0e712f95e42fa90fca82027ca8384b94241f9deb`: the space template of the Coasys app (with the feed views of `packages/module-system/feed`), Tool Library and Field Guide.
  - `trees/data/tool-library.tree` and `trees/data/field-guide.tree`: the sample content of the Tool Library and Field Guide cartridges. `trees/host/tool-library.tree`, `field-guide.tree` and `coasys.tree`: the names and icons of those templates' views, and invented people.
  - `trees/themes/glow-dark.tree` and `glow-light.tree`: Coasys Glow from `packages/templates/cartridges/src/coasys-core/themes.ts` at `2b6d9f20ef07f8efbd087e8236335277cb0eb409` (coasys/we#880), by Josh Field; the roles under `browser` are ours. `glow.tree`: the first theme of the Coasys app's bundle at `0e712f95e`. `moss.tree` and `workshop.tree`: the themes of the Field Guide and Tool Library cartridges.
  - `trees/node/ai-setup.tree`: translated from `packages/templates/shell/src/appSettings/ai.ts` and `AiSettings.schema.ts` at `9f8a2f31a` (branch dev), then changed here.
  - The pages of a host in `trees/host` (`dashboard`, `users`, `wallet` and the others) say the sentences of We's `HostMode.schema.ts`, but for the card "Join HoloFuel", whose sentences are ours.
  - `trees/bundles/affairs.tree`: the goal of We's bundle "Project management", with its address and predicates.
- `web/src/ad4m/discussion.json`: the kinds, notes and flows of the Coasys app, made from We's own code by `scripts/coasys-shapes.mjs` at the commit it names.
- `crates/engine/src/functions.rs`: written after We's TypeScript (`schema-system/expressions/src/functions.ts`, `schema-system/shared/src/spanningForest.ts`). MIT, same copyright.
- `desktop/models.json` is taken from the model list of coasys/ad4m (CAL-1.0). The models themselves are not in the package: whoever chooses one downloads it from its publisher, under the licence shown there.
- The package brings along `ad4m-custody` of coasys/ad4m (CAL-1.0), built from the commit in `desktop/executor.json`, unchanged. The Mac build's node is older, so `desktop/mac/executor.json` still names a `keeper`.
- The package brings along the executor of coasys/ad4m (CAL-1.0), as AD4M's CI built it, at the commit in
  `desktop/executor.json`, unchanged.
- Pieces of coasys/we at `0e712f95e42fa90fca82027ca8384b94241f9deb`, unchanged apart from where they are imported. Copyright (c) 2025-2026 the contributors of WE. MIT, the text is [below](#we).
  - `web/src/calls/strip.ts` from `packages/module-system/call/src/strip.ts`
  - `web/src/calls/vad.ts` from `packages/module-system/transcribe/src/vad.ts`
  - `web/src/calls/workletSource.ts` from `packages/module-system/transcribe/src/workletSource.ts` (`speech.js` is built from it)
  - `web/src/calls/tiling.ts` from `packages/design-system/utils/src/tiling.ts`
  - `web/src/map/treeLayout.ts` from `packages/graph-system/layouts/src/deterministic.ts` (`treeLayout` and what it calls), with the types it reads from `packages/graph-system/protocol/src/layout.ts`
  - `web/src/map/spanningForest.ts` from `packages/schema-system/shared/src/spanningForest.ts`
  Their tests are in `web/test/strip.test.ts`, `worklet.test.ts`, `tiling.test.ts`, `tree.test.ts` and `spanning.test.ts`.
  - `web/src/node/ai.ts` joins the functions the page uses from `packages/backend-system/ad4m/src/modelAdminAdapter.ts`, `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts` and `packages/app-shell/src/shared/stores/runtime/localAiView.ts`, same commit and licence. It does not import a type of `@we/backend-shared`. `shown` reads the host's answers straight into the sentences those files produced. `web/test/ai-shown.test.ts` keeps the outputs recorded from We before that.
- The packages `@coasys/we-*` in `web/package.json` and `desktop/package.json`, built from coasys/we-coasys, a fork of coasys/we. They are in the page of the web and in the package. Copyright (c) 2025-2026 the contributors of WE. MIT, the text is [below](#we).
- What tests compare with, from coasys/we at `0e712f95e42fa90fca82027ca8384b94241f9deb`. Copyright (c) 2025-2026 the contributors of WE. MIT, the text is [below](#we).
  - `crates/engine/tests/vectors/functions.json` is `packages/schema-system/conformance/vectors/functions.json`, unchanged.
  - `web/test/river/we/*.json` are `name`, `recordTypes` and `workflows` of `bundles/<name>.bundle.json`, as that commit's build writes them from `packages/templates/cartridges`. The views, themes and pictures in those files are left out.
- The icons are those of Phosphor, `@phosphor-icons/core` 2.1.1, all of them, unchanged but for the wrapper of each drawing. They are in the page of the web and in the package:

      MIT License

      Copyright (c) 2023 Phosphor Icons

      Permission is hereby granted, free of charge, to any person obtaining a copy
      of this software and associated documentation files (the "Software"), to deal
      in the Software without restriction, including without limitation the rights
      to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
      copies of the Software, and to permit persons to whom the Software is
      furnished to do so, subject to the following conditions:

      The above copyright notice and this permission notice shall be included in all
      copies or substantial portions of the Software.

      THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
      IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
      FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
      AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
      LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
      OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
      SOFTWARE.

## WE

    MIT License

    Copyright (c) 2025-2026 the contributors of WE

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.
