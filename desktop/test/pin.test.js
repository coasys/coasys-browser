import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { Node } from '../electron/node.js';

const OLD = 'bafkreid6rdjprnizdnoidw6sdcymdupftsf5ktub2qttvuxwiauyvhypyu';
const NEW = 'bafkreibzy3nqcmbo3s6gzkzs73bqu2wgh34qkkaumh7lyr6d4hlqq6yt4a';
const STALE = 'a537e3db4d9fdb160cc33a68c10970f22346ba79';
/** The merge of ad4m #2346: its development seed names the same old agent language. */
const PINNED = '991b68d981a794583e5b7753a63cd5c4667f106a';
const seedOf = (language) => `{"universe":"development","agentLanguage":"${language}"}`;

/** A folder and an executor that notes the seed it is started on, and ends. */
async function start({ seed, commit, universe = 'development', init, root }) {
  root ??= mkdtempSync(path.join(tmpdir(), 'cb-pin-'));
  const data = path.join(root, 'node');
  mkdirSync(data, { recursive: true });
  const file = path.join(data, 'mainnet_seed.seed');
  if (seed) writeFileSync(file, seed);
  const bin = path.join(root, 'bin');
  writeFileSync(
    bin,
    `#!${process.execPath}
const { readFileSync, writeFileSync } = require('node:fs');
if (process.argv[2] === 'init') writeFileSync(${JSON.stringify(file)}, ${JSON.stringify(init ?? '')});
else { writeFileSync(${JSON.stringify(path.join(root, 'ran'))}, readFileSync(${JSON.stringify(file)})); process.exit(1); }
`,
  );
  chmodSync(bin, 0o755);
  const node = new Node({
    folder: { root, data, logs: path.join(root, 'logs'), config: path.join(root, 'node-settings.json'), port: path.join(root, 'port'), ai: path.join(root, 'ai'), custody: path.join(root, 'custody'), key: path.join(root, 'key.json'), mark: path.join(root, 'coasys-browser.json'), made: {} },
    bin,
    empty: path.join(root, 'none'),
    keeper: path.join(root, 'none'),
    version: '0.0.1',
    commit,
    universe,
    secret: () => ({ passphrase: 'x' }),
    tell: () => {},
  });
  await assert.rejects(node.start());
  await node.stop();
  return { root, ran: readFileSync(path.join(root, 'ran'), 'utf8'), seed: readFileSync(file, 'utf8') };
}

test('a folder made on the old pin is started on the newer agent language', async () => {
  const { ran } = await start({ seed: seedOf(OLD), commit: STALE });
  assert.equal(ran, seedOf(NEW));
});

test('so is a new folder, after its init', async () => {
  const { ran } = await start({ init: seedOf(OLD), commit: STALE });
  assert.equal(ran, seedOf(NEW));
});

test('the next executor finds the seed as its folder had it, so that it can refresh it', async () => {
  const first = await start({ seed: seedOf(OLD), commit: STALE });
  const again = await start({ root: first.root, commit: STALE });
  assert.equal(again.ran, seedOf(NEW));
  const next = await start({ root: first.root, commit: 'b'.repeat(40) });
  assert.equal(next.ran, seedOf(OLD));
  assert.equal(existsSync(path.join(first.root, 'node', 'mainnet_seed.seed.program')), false);
});

test('a seed written anew since is not overwritten with the one set aside', async () => {
  const first = await start({ seed: seedOf(OLD), commit: STALE });
  writeFileSync(path.join(first.root, 'node', 'mainnet_seed.seed'), seedOf('later'));
  const next = await start({ root: first.root, commit: 'b'.repeat(40) });
  assert.equal(next.ran, seedOf('later'));
});

test('another pin and another universe are left alone', async () => {
  assert.equal((await start({ seed: seedOf('other'), commit: STALE })).ran, seedOf('other'));
  assert.equal((await start({ seed: seedOf(OLD), commit: STALE, universe: 'local' })).ran, seedOf(OLD));
});

test('the pinned executor, whose seed still names the old agent language, starts on the newer one', async () => {
  const { commit } = JSON.parse(readFileSync(new URL('../executor.json', import.meta.url), 'utf8'));
  assert.equal(commit, PINNED);
  assert.equal((await start({ seed: seedOf(OLD), commit: PINNED })).ran, seedOf(NEW));
  assert.equal((await start({ init: seedOf(OLD), commit: PINNED })).ran, seedOf(NEW));
});
