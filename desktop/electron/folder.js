/**
 * The one folder everything of this app is in, named by its universe (`universes.js`): `~/.coasys-browser-dev`,
 * `~/.coasys-browser-staging` or `~/.coasys-browser`. The node's data, its settings and logs, the key
 * and what the window keeps (Electron's `userData`, `window/`). Deleting it deletes all of it, but for the entry in the keyring.
 *
 * It has a mark of ours in it. A folder of that name without the mark was made by something else, and is never used.
 */
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

import { universe as row } from './universes.js';

const MARK = 'coasys-browser.json';

/** `universe` is where the agent of this folder lives: that never changes, so a folder of another one is refused. */
export function ownFolder(universe, home = homedir()) {
  const root = path.join(home, row(universe).folder);
  const mark = path.join(root, MARK);
  const no = (why) => new Error(`${root} ${why}. This app uses only a folder it made itself. Move it away and start again.`);
  let is;
  try {
    is = lstatSync(root);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  if (is && !is.isDirectory()) throw no('is not a folder');
  if (is && !existsSync(mark) && readdirSync(root).length) throw no('was made by something else');
  if (is && process.getuid && is.uid !== process.getuid()) throw no('belongs to somebody else');
  if (!existsSync(mark)) {
    mkdirSync(root, { recursive: true, mode: 0o700 });
    keep(mark, { app: 'coasys-browser', universe, made: new Date().toISOString() });
  }
  let said;
  try {
    said = JSON.parse(readFileSync(mark, 'utf8'));
  } catch {
    throw no('has a mark that can not be read');
  }
  if (said.app !== 'coasys-browser') throw no('was made by something else');
  if (said.universe !== universe) throw no(`is for the universe "${said.universe}", and this start is for "${universe}"`);
  const at = (...p) => path.join(root, ...p);
  return { made: said, root, data: at('node'), config: at('node-settings.json'), logs: at('logs'), key: at('key.json'), port: at('port'), window: at('window'), ai: at('local-ai'), custody: at('custody'), mark };
}

/** Written whole or not at all, for nobody else to read. */
export function keep(file, what) {
  writeFileSync(`${file}.new`, `${JSON.stringify(what, null, 2)}\n`, { mode: 0o600 });
  renameSync(`${file}.new`, file);
}
