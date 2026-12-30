/**
 * The node named in `desktop/executor.json` is one file, and that file has no keeper pin of its own.
 * The sum is of the compressed file, the same way `scripts/executor.mjs` checks it before unpacking.
 *
 *   node desktop/scripts/check-pin.mjs /path/to/ad4m-executor.zst
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const pin = JSON.parse(readFileSync(new URL('../executor.json', import.meta.url), 'utf8'));
const file = process.argv[2];
const problems = [];
if (!file) problems.push('name the ad4m-executor.zst this pin speaks of');
if (Object.hasOwn(pin, 'keeper')) problems.push('executor.json still names a keeper');
if (!/^[0-9a-f]{40}$/.test(pin.commit ?? '')) problems.push('commit is not the full hash of one commit');
if (typeof pin.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(pin.sha256)) problems.push('sha256 is not the sum of the one compressed file');
let sum = '';
if (file && typeof pin.sha256 === 'string') {
  try {
    sum = createHash('sha256').update(readFileSync(file)).digest('hex');
    if (sum !== pin.sha256) problems.push(`the file sums to ${sum}, and executor.json says ${pin.sha256}`);
  } catch (e) {
    problems.push(`the file could not be read: ${e.message}`);
  }
}
if (problems.length) {
  console.error(problems.map((p) => `FAIL ${p}`).join('\n'));
  process.exit(1);
}
console.log(`ok  ${pin.commit.slice(0, 9)} ${sum.slice(0, 12)} and no keeper`);
