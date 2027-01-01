/**
 * One stale pin of the executors' built-in seed. The development seed of ad4m a537e3db4d, and still of 991b68d981 (the
 * merge of #2346), names an agent language that is older than the executor: it drops `reveal` from a device claim, and
 * the phone then says "Not linked". The newer one is published (the pin of ad4m #2326), and the seed in the folder is what the executor reads at every start.
 *
 * The folder's own seed is set aside and put back before the next start. The executor replaces the seed of an older
 * build only while it is byte for byte what that build wrote, so a seed left changed would never be refreshed again.
 * Once `executor.json` names an executor that is not in `commits` this only puts back; the whole file can go when no
 * folder that ran with the old one is left to think of.
 */
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const STALE = {
  commits: ['a537e3db4d9fdb160cc33a68c10970f22346ba79', '991b68d981a794583e5b7753a63cd5c4667f106a'],
  universe: 'development',
  from: 'bafkreid6rdjprnizdnoidw6sdcymdupftsf5ktub2qttvuxwiauyvhypyu',
  to: 'bafkreibzy3nqcmbo3s6gzkzs73bqu2wgh34qkkaumh7lyr6d4hlqq6yt4a',
};

const newer = (text) => text.replaceAll(STALE.from, STALE.to);

/** Whole or not at all: the seed is also what says which universe a folder is of. */
function put(file, text) {
  writeFileSync(`${file}.new`, text, { mode: 0o600 });
  renameSync(`${file}.new`, file);
}

/** Before a start of the executor, after `init`. Answers what to write in the log, or nothing. */
export function repin(data, commit, universe) {
  const seed = path.join(data, 'mainnet_seed.seed');
  const aside = `${seed}.program`;
  if (!existsSync(seed)) return;
  if (existsSync(aside)) {
    // Only over what this wrote: an `init` since then has the last word.
    if (readFileSync(seed, 'utf8') === newer(readFileSync(aside, 'utf8'))) renameSync(aside, seed);
    else rmSync(aside);
  }
  if (!STALE.commits.includes(commit) || universe !== STALE.universe) return;
  const text = readFileSync(seed, 'utf8');
  if (!text.includes(STALE.from)) return;
  put(aside, text);
  put(seed, newer(text));
  return `the seed's agent language is older than this program: ${STALE.to} is used instead of ${STALE.from}`;
}
