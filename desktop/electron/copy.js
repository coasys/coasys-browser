/**
 * A copy of everything, in one file: the folder without what can be made again (the logs, the models, what the window
 * keeps for speed), sealed whole with a password. It holds the passphrase of the agent, so another computer can open it.
 *
 *   "coasys-copy-1\n" salt(16) iv(12) tar.gz under AES-256-GCM … tag(16)
 */
import { spawn } from 'node:child_process';
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readSync, closeSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const HEAD = Buffer.from('coasys-copy-1\n');
const keyOf = (password, salt) => scryptSync(password, salt, 32, { N: 1 << 16, r: 8, p: 1, maxmem: 1 << 27 });
const WITHOUT = ['window/*Cache*', 'window/Singleton*', 'node/executor.lock'];
/** Of what lies in the folder itself. The key is written anew: see `save`. */
const taken = (name) => !['logs', 'local-ai', 'key.json'].includes(name) && !name.startsWith('before-');
const ended = (proc, what) => new Promise((ok, no) => { let err = ''; proc.stderr.on('data', (d) => (err += d)); proc.on('error', no); proc.on('close', (code) => (code === 0 ? ok() : no(new Error(`${what} (${err.trim().split('\n').pop() || code})`)))); });

/** `secret` is the passphrase of the agent: what is on the disk is sealed for the keyring of this computer only. */
export async function save(root, file, password, secret) {
  const [salt, iv] = [randomBytes(16), randomBytes(12)];
  const cipher = createCipheriv('aes-256-gcm', keyOf(password, salt), iv);
  // In memory where there is such a place, and gone when the copy is made.
  const aside = mkdtempSync(path.join(process.env.XDG_RUNTIME_DIR ?? tmpdir(), 'coasys-copy-'));
  writeFileSync(path.join(aside, 'key.json'), JSON.stringify({ how: 'file', value: secret }), { mode: 0o600 });
  // The names are given one by one: the tar of macOS would take an exclusion of `key.json` for the new one too.
  const tar = spawn('tar', ['-cz', ...WITHOUT.map((w) => `--exclude=./${w}`), '-C', root, ...readdirSync(root).filter(taken).map((n) => `./${n}`), '-C', aside, './key.json'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, COPYFILE_DISABLE: '1' } });
  const whole = ended(tar, 'The copy could not be made');
  whole.catch(() => {});
  const part = `${file}.part`;
  let first = true;
  const frame = new Transform({
    transform(chunk, _e, next) { if (first) this.push(Buffer.concat([HEAD, salt, iv])); first = false; next(null, chunk); },
    flush(next) { this.push(cipher.getAuthTag()); next(); },
  });
  try {
    await pipeline(tar.stdout, cipher, frame, createWriteStream(part, { mode: 0o600 }));
    await whole;
    renameSync(part, file);
  } catch (e) {
    rmSync(part, { force: true });
    throw e;
  } finally {
    rmSync(aside, { recursive: true, force: true });
  }
}

/** Opens a copy beside `root` and puts it in its place, once all of it was read and is right. What was there is kept beside it. */
export async function bring(root, file, password) {
  const all = statSync(file).size;
  const start = HEAD.length + 28;
  const at = (n, from) => { const b = Buffer.alloc(n); const fd = openSync(file, 'r'); try { readSync(fd, b, 0, n, from); } finally { closeSync(fd); } return b; };
  if (all < start + 16 || !at(HEAD.length, 0).equals(HEAD)) throw new Error('This file is not a copy made by this app');
  const plain = createDecipheriv('aes-256-gcm', keyOf(password, at(16, HEAD.length)), at(12, HEAD.length + 16));
  plain.setAuthTag(at(16, all - 16));
  const beside = `${root}.coming`;
  rmSync(beside, { recursive: true, force: true });
  mkdirSync(beside, { mode: 0o700 });
  try {
    const packed = path.join(beside, '.copy.tar.gz');
    // Nothing of it is unpacked before the seal was checked.
    await pipeline(createReadStream(file, { start: start, end: all - 17 }), plain, createWriteStream(packed, { mode: 0o600 })).catch(() => { throw new Error('The password is another one, or the file is damaged'); });
    await ended(spawn('tar', ['-xz', '--no-same-owner', '-f', packed, '-C', beside], { stdio: ['ignore', 'ignore', 'pipe'] }), 'The copy could not be opened');
    rmSync(packed);
    if (!existsSync(path.join(beside, 'coasys-browser.json'))) throw new Error('This copy has nothing of this app in it');
  } catch (e) {
    rmSync(beside, { recursive: true, force: true });
    throw e;
  }
  const old = `${root}.before-${new Date().toISOString().slice(0, 19).replaceAll(':', '')}`;
  renameSync(root, old);
  renameSync(beside, root);
  return old;
}

/** The logs in one file, to give to somebody who looks for a fault. */
export const logs = (root, file) => ended(spawn('tar', ['-czf', file, '-C', root, 'logs'], { stdio: ['ignore', 'ignore', 'pipe'] }), 'The logs could not be saved');
