# From other repositories

- `desktop/electron/we/`: `executorProcess.js`, `executorLog.js`, `ipcSender.js`, `custodySidecar.js`, `identityWindow.js` and `identityPreload.js` of coasys/we, `apps/we-electron/electron/`
  at `7b5241a16` (branch dev). MIT licence, as stated in the `package.json` there. Copyright: James Weir and the contributors
  of We, Coasys. That repository has no file with the text of the licence, so there is none here. Changed here: the first line
  of the log names the folder the node's own log is in; the keeper takes a folder and the universe `local`; the window's scheme has our name. `desktop/electron/main.js` and `key.js` follow We's `main.js` in what
  they guard, and are written new.
- `crates/we-expr`: see `NOTICE.md` there.
- The identity window (`desktop/identity`) is built from We's `packages/identity-portal`, `@we/themes` and `@we/tokens` (MIT, as above), at the commit in
  `scripts/setup.sh`. `web/src/ad4m/coasys.json` is made from We's own classes.
- `desktop/models.json` is taken from the model list of coasys/ad4m (CAL-1.0). The models themselves are not in the package: whoever chooses one downloads it from its publisher, under the licence shown there.
- The package brings along `ad4m-custody` of coasys/ad4m (CAL-1.0), built from the commit in `desktop/executor.json`, unchanged. The Mac build's node is older, so `desktop/mac/executor.json` still names a `keeper`.
- The package brings along the executor of coasys/ad4m (CAL-1.0), as AD4M's CI built it, at the commit in
  `desktop/executor.json`, unchanged.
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
