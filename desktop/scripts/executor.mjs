/**
 * The executor that goes into the package: the one AD4M's CI built for the commit in `executor.json`. The sum stands
 * there too, so another file under the same address is not taken.
 *
 *   node scripts/executor.mjs        into .executor/ad4m-executor, once
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { zstdDecompressSync } from 'node:zlib';

import { took } from './external.mjs';

// A release: the executor AD4M built, from AD4M_EXECUTOR.
if (took('AD4M_EXECUTOR', 'ad4m-executor')) process.exit(0);
const here = (p) => new URL(`../${p}`, import.meta.url);
const { commit, sha256 } = JSON.parse(readFileSync(here('executor.json'), 'utf8'));
const [file, which] = [here('.executor/ad4m-executor'), here('.executor/commit')];
if (existsSync(file) && existsSync(which) && readFileSync(which, 'utf8') === commit) process.exit(0);
const url = `https://executor.ad4m.dev/${commit}/ad4m-executor.zst`;
const res = await fetch(url, { redirect: 'error' });
if (!res.ok) throw new Error(`${url} answered ${res.status}`);
const packed = Buffer.from(await res.arrayBuffer());
const sum = createHash('sha256').update(packed).digest('hex');
if (sum !== sha256) throw new Error(`${url} has the sum ${sum}, and executor.json says ${sha256}`);
mkdirSync(here('.executor'), { recursive: true });
writeFileSync(here('.executor/new'), zstdDecompressSync(packed), { mode: 0o755 });
renameSync(here('.executor/new'), file);
writeFileSync(which, commit);
console.log(`the executor of coasys/ad4m@${commit.slice(0, 9)}`);
