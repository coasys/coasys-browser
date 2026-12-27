# From other repositories

- `desktop/electron/we/`: `executorProcess.js`, `executorLog.js` and `ipcSender.js` of coasys/we, `apps/we-electron/electron/`
  at `7b5241a16` (branch dev). MIT licence, as stated in the `package.json` there. Copyright: James Weir and the contributors
  of We, Coasys. That repository has no file with the text of the licence, so there is none here. Changed here: the first line
  of the log names the folder the node's own log is in. `desktop/electron/main.js` and `key.js` follow We's `main.js` in what
  they guard, and are written new.
- `crates/we-expr`: see `NOTICE.md` there.
- The package brings along the executor of coasys/ad4m (CAL-1.0), as AD4M's CI built it, at the commit in
  `desktop/executor.json`, unchanged.
