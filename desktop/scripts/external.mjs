/**
 * A release brings the executor and the keeper that AD4M built (`AD4M_EXECUTOR`, `AD4M_CUSTODY`: absolute paths of the
 * files), and not the ones of `executor.json`. `executor.mjs` and `keeper.mjs` call this first and have nothing else to do
 * when it says it took the file. `--mac` puts them where the Mac package looks (`.executor/mac`).
 */
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** Whether `env[name]` was given and copied to `.executor/[mac/]<file>`. A name that is set and wrong is an error, never a fall back to the download. */
export function took(name, file, { env = process.env, argv = process.argv, root = path.resolve(import.meta.dirname, '..') } = {}) {
  const from = env[name];
  if (!from) return false;
  if (!path.isAbsolute(from) || !existsSync(from) || !statSync(from).isFile()) throw new Error(`${name} has to be the absolute path of a file: ${from}`);
  const dir = path.join(root, '.executor', argv.includes('--mac') ? 'mac' : '');
  mkdirSync(dir, { recursive: true });
  // Not in place: a half-written file must not stay under the name of the executor.
  copyFileSync(from, path.join(dir, `${file}.new`));
  chmodSync(path.join(dir, `${file}.new`), 0o755);
  renameSync(path.join(dir, `${file}.new`), path.join(dir, file));
  // The marker of the download is replaced by the sum of this file: a later developer build fetches its own again, and `empty.mjs` makes its database anew for each file.
  const sum = createHash('sha256').update(readFileSync(path.join(dir, file))).digest('hex');
  writeFileSync(path.join(dir, file === 'ad4m-executor' ? 'commit' : 'custody-commit'), `external ${sum}`);
  console.log(`${file}: ${from}`);
  return true;
}
