/**
 * The passphrase of the agent: random, made once, and never asked for. It is kept sealed with a key from the keyring of
 * the system. Where there is no keyring it is kept as it is, in a file only this user can read, and the app says so.
 */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

import { keep } from './folder.js';

/** On a desktop it does not know Chromium looks for no keyring. So the bus is asked whether there is one. */
export function keyringOnBus(run = spawnSync) {
  const ask = (method) => String(run('dbus-send', ['--session', '--dest=org.freedesktop.DBus', '--type=method_call', '--print-reply', '/org/freedesktop/DBus', `org.freedesktop.DBus.${method}`], { encoding: 'utf8', timeout: 2000 }).stdout ?? '');
  return ['ListNames', 'ListActivatableNames'].some((m) => ask(m).includes('"org.freedesktop.secrets"'));
}

const sealed = (safe) => safe.isEncryptionAvailable() && !(process.platform === 'linux' && ['basic_text', 'unknown'].includes(safe.getSelectedStorageBackend()));

/** `{ passphrase, how }`, where `how` is `keyring` or `file`. `safe` is Electron's `safeStorage`. */
export function passphrase(file, safe) {
  if (existsSync(file)) {
    const had = JSON.parse(readFileSync(file, 'utf8'));
    if (had.how === 'file') {
      // From a copy, or from before there was a keyring: sealed as soon as there is one.
      if (!sealed(safe)) return { passphrase: had.value, how: 'file' };
      keep(file, { how: 'keyring', value: safe.encryptString(had.value).toString('base64') });
      return { passphrase: had.value, how: 'keyring' };
    }
    if (!sealed(safe)) throw new Error('The passphrase of your agent is sealed with the keyring of this system, and the keyring does not answer. Unlock it and try again.');
    try {
      return { passphrase: safe.decryptString(Buffer.from(had.value, 'base64')), how: 'keyring' };
    } catch {
      throw new Error('The passphrase of your agent can not be opened: the key for it is not in the keyring any more.');
    }
  }
  const made = randomBytes(32).toString('base64url');
  const how = sealed(safe) ? 'keyring' : 'file';
  keep(file, { how, value: how === 'keyring' ? safe.encryptString(made).toString('base64') : made });
  return { passphrase: made, how };
}
