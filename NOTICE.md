# From other repositories

- `desktop/electron/we/`: `executorProcess.js`, `executorLog.js`, `ipcSender.js`, `custodySidecar.js`, `identityWindow.js` and `identityPreload.js` of coasys/we, `apps/we-electron/electron/`
  at `7b5241a16` (branch dev). MIT licence, as stated in the `package.json` there. Copyright: James Weir and the contributors
  of We, Coasys. That repository has no file with the text of the licence, so there is none here. Changed here: the first line
  of the log names the folder the node's own log is in; the keeper takes a folder and the universe `local`; the window's scheme has our name. `desktop/electron/main.js` and `key.js` follow We's `main.js` in what
  they guard, and are written new.
- `crates/we-expr`: see `NOTICE.md` there.
- The identity window's screens are `desktop/identity/portal`, from coasys/we `packages/identity-portal` at `0e712f95e42fa90fca82027ca8384b94241f9deb` (the commit in `scripts/setup.sh`). MIT. Author: Josh Field. `csp.txt` is that file, unchanged. The window still uses `@we/themes` and `@we/tokens` from that commit (`vite.js` imports the built presets; the screen imports `@we/tokens/css`). Folded into that source: the sentences a person already sees when an ID is restored, the two email screens, and that no device starts ticked. `web/src/ad4m/coasys.json` is made from We's own classes.
- `desktop/models.json` is taken from the model list of coasys/ad4m (CAL-1.0). The models themselves are not in the package: whoever chooses one downloads it from its publisher, under the licence shown there.
- The package brings along `ad4m-custody` of coasys/ad4m (CAL-1.0), built from the commit in `desktop/executor.json`, unchanged. The Mac build's node is older, so `desktop/mac/executor.json` still names a `keeper`.
- The package brings along the executor of coasys/ad4m (CAL-1.0), as AD4M's CI built it, at the commit in
  `desktop/executor.json`, unchanged.
- Pieces of coasys/we at `0e712f95e42fa90fca82027ca8384b94241f9deb` (the commit in `scripts/setup.sh`), MIT, unchanged apart from where they are imported. Copyright: James Weir and the contributors of We, Coasys. That repository has no file with the text of the licence, so there is none here.
  - `web/src/calls/strip.ts` from `packages/module-system/call/src/strip.ts`
  - `web/src/calls/vad.ts` from `packages/module-system/transcribe/src/vad.ts`
  - `web/src/calls/workletSource.ts` from `packages/module-system/transcribe/src/workletSource.ts` (`speech.js` is built from it)
  - `web/src/calls/tiling.ts` from `packages/design-system/utils/src/tiling.ts`
  - `web/src/map/treeLayout.ts` from `packages/graph-system/layouts/src/deterministic.ts` (`treeLayout` and what it calls), with the types it reads from `packages/graph-system/protocol/src/layout.ts`
  - `web/src/map/spanningForest.ts` from `packages/schema-system/shared/src/spanningForest.ts`
  Their tests are in `web/test/strip.test.ts`, `worklet.test.ts`, `tiling.test.ts`, `tree.test.ts` and `spanning.test.ts`.
  - `web/src/node/ai.ts` joins the functions the page uses from `packages/backend-system/ad4m/src/modelAdminAdapter.ts`, `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts` and `packages/app-shell/src/shared/stores/runtime/localAiView.ts`, same commit and licence. It does not import a type of `@we/backend-shared`. `shown` reads the host's answers straight into the sentences those files produced. `web/test/ai-shown.test.ts` keeps the outputs recorded from We before that.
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
