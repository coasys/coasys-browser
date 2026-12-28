/**
 * The keeper of the master key opens one page in the person's browser: the email check of a new identity. It would start the
 * browser itself, in the surroundings we give it: without a session bus, so a browser could not reach its keyring, and in the
 * keeper's group, so it would end with this app. So on Linux it finds a small script in the place of `xdg-open`, which only
 * writes down what it was asked for, and this program opens it as it opens every link.
 */
import { mkdirSync, readFileSync, rmSync, watch, writeFileSync } from 'node:fs';
import path from 'node:path';

const SCRIPT = `#!/bin/sh
# Written by Coasys Browser: hands the address over to it.
umask 077
here=$(dirname "$0")
printf '%s' "$1" > "$here/asked.$$" && mv "$here/asked.$$" "$here/asked"
`;

/** The page of the email check with an answer that comes back to this computer, and nothing else a program could ask for. */
export function isEmailPage(text, universe) {
  let url;
  try {
    url = new URL(text);
  } catch {
    return false;
  }
  const secure = url.protocol === 'https:' || (universe === 'local' && url.protocol === 'http:' && url.hostname === '127.0.0.1');
  return secure && url.pathname === '/email' && !url.username && !url.hash && /^http:\/\/127\.0\.0\.1:\d{4,5}\/email$/.test(url.searchParams.get('return') ?? '');
}

/** `env` is what the keeper is given besides its own. */
export function pageOpener({ dir, universe, open, log = () => {}, platform = process.platform, env = process.env }) {
  if (platform !== 'linux') return { env: {}, close: () => {} };
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const asked = path.join(dir, 'asked');
  rmSync(asked, { force: true });
  writeFileSync(path.join(dir, 'xdg-open'), SCRIPT, { mode: 0o700 });
  const look = () => {
    let text;
    try {
      text = readFileSync(asked, 'utf8');
      rmSync(asked, { force: true });
    } catch {
      return;
    }
    if (isEmailPage(text, universe)) open(text);
    // The address holds a secret of this one check: it is not written down.
    else log('the keeper asked for a page that is not the email check, and it was not opened');
  };
  const watching = watch(dir, look);
  return { env: { PATH: `${dir}:${env.PATH ?? '/usr/bin:/bin'}` }, close: () => watching.close() };
}
