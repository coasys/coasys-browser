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
- The package brings along `ad4m-custody` of coasys/ad4m (CAL-1.0), built from the commit in `desktop/executor.json` (`keeper`), unchanged.
- The package brings along the executor of coasys/ad4m (CAL-1.0), as AD4M's CI built it, at the commit in
  `desktop/executor.json`, unchanged.
