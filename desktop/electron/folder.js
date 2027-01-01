/**
 * The one folder everything of this app is in, named by its universe (`universes.js`): `~/.coasys-browser-dev`,
 * `~/.coasys-browser-staging` or `~/.coasys-browser`. The node's data, its settings and logs, the key
 * and what the window keeps (Electron's `userData`, `window/`). Deleting it deletes all of it, but for the entry in the keyring.
 *
 * It has a mark of ours in it. A folder of that name without the mark was made by something else, and is never used.
 */
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

import { universe as row } from './universes.js';

const MARK = 'coasys-browser.json';
/** In the folder: the person logged out, and the next start sets the folder aside (`setAside`). */
const WISH = 'log-out.json';

const no = (root, why) => new Error(`${root} ${why}. This app uses only a folder it made itself. Move it away and start again.`);
const look = (file) => {
  try {
    return lstatSync(file);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
};
/** What our mark in `root` says. Throws for a folder that is not ours, or is of another universe. */
function marked(root, universe) {
  let said;
  try {
    said = JSON.parse(readFileSync(path.join(root, MARK), 'utf8'));
  } catch {
    throw no(root, 'has a mark that can not be read');
  }
  if (said.app !== 'coasys-browser') throw no(root, 'was made by something else');
  if (said.universe !== universe) throw no(root, `is for the universe "${said.universe}", and this start is for "${universe}"`);
  return said;
}

/** `universe` is where the agent of this folder lives: that never changes, so a folder of another one is refused. */
export function ownFolder(universe, home = homedir()) {
  const root = path.join(home, row(universe).folder);
  const mark = path.join(root, MARK);
  const is = look(root);
  if (is && !is.isDirectory()) throw no(root, 'is not a folder');
  if (is && !existsSync(mark) && readdirSync(root).length) throw no(root, 'was made by something else');
  if (is && process.getuid && is.uid !== process.getuid()) throw no(root, 'belongs to somebody else');
  if (!existsSync(mark)) {
    mkdirSync(root, { recursive: true, mode: 0o700 });
    keep(mark, { app: 'coasys-browser', universe, made: new Date().toISOString() });
  }
  const said = marked(root, universe);
  const at = (...p) => path.join(root, ...p);
  return { made: said, root, data: at('node'), config: at('node-settings.json'), logs: at('logs'), key: at('key.json'), port: at('port'), window: at('window'), ai: at('local-ai'), custody: at('custody'), mark };
}

/** Written whole or not at all, for nobody else to read. */
export function keep(file, what) {
  writeFileSync(`${file}.new`, `${JSON.stringify(what, null, 2)}\n`, { mode: 0o600 });
  renameSync(`${file}.new`, file);
}

// ---- logging out ----

/** What the folder is renamed to when it is set aside at `when`: a name beside it that nothing has yet. */
export function asideName(root, when) {
  const two = (n) => String(n).padStart(2, '0');
  const name = `${root}-set-aside-${when.getFullYear()}-${two(when.getMonth() + 1)}-${two(when.getDate())}-${two(when.getHours())}${two(when.getMinutes())}`;
  let free = name;
  for (let i = 2; look(free); i++) free = `${name}-${i}`;
  return free;
}

/** Written when all that used the folder has ended. It holds no path: only when, and who wrote it. */
export const wishAside = (folder, when) => keep(path.join(folder.root, WISH), { at: when.toISOString(), by: process.pid });

const alive = (pid) => {
  if (!Number.isInteger(pid) || pid <= 0 || pid === process.pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};
/** The process that has the window's folder to itself (Chromium's `SingletonLock`, a link to "host-pid"). */
const holder = (root) => {
  try {
    return Number(/-(\d+)$/.exec(readlinkSync(path.join(root, 'window', 'SingletonLock')))?.[1]);
  } catch {
    return NaN;
  }
};

/**
 * Does what was wished when the person logged out: renames our folder, whole, so the next one is new. Called at the start,
 * before anything of the folder is opened. Nothing is ever deleted or overwritten, and only a folder with our mark moves.
 * The wish goes first: whatever fails after that leaves the person where they were, and is not tried again by itself.
 *
 * Answers `{}` when there was nothing to do, `{ moved }` with the new name, or `{ failed }` with why it did not happen.
 */
export function setAside(universe, { home = homedir(), rename = renameSync, wait = 10_000 } = {}) {
  const root = path.join(home, row(universe).folder);
  const wish = path.join(root, WISH);
  try {
    if (!look(root)?.isDirectory() || !look(wish)) return {};
    marked(root, universe);
    if (process.getuid && lstatSync(root).uid !== process.getuid()) return {};
  } catch {
    return {}; // `ownFolder` says what is wrong with it.
  }
  let said = {};
  try {
    said = JSON.parse(readFileSync(wish, 'utf8'));
  } catch { /* half a wish is none */ }
  // The one who wrote it is on its way out. Another that still runs on the folder keeps it: this start ends at its lock.
  for (const end = Date.now() + wait; alive(said.by) && Date.now() < end; ) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
  if (alive(said.by) || alive(holder(root))) return {};
  const when = new Date(said.at ?? NaN);
  try {
    rmSync(wish);
    if (Number.isNaN(when.getTime())) return {};
    const to = asideName(root, when);
    rename(root, to);
    return { moved: to };
  } catch (e) {
    return { failed: `${root} could not be set aside: ${e.message}` };
  }
}
