/**
 * One owner sends events.watch: node scripts/check-one-watch.mjs
 * A file under web/src other than node/rpc.ts may not call it. The allow-lists in ad4m/media.ts and
 * ad4m/reader.ts name `'events.watch'`, and that is not a call. scripts/check-*.mjs may name it too.
 */
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const dir = `${root}web/src`;
/** A call puts the name in the parentheses: `call('events.watch'`. A name in a list does not. */
const call = /\(\s*['"]events\.watch['"]/g;
const bad = [];
const files = readdirSync(dir, { recursive: true }).filter((f) => /\.(ts|tsx|js|mjs)$/.test(String(f))).map((f) => String(f).replaceAll('\\', '/'));
for (const file of files) {
  if (file === 'node/rpc.ts') continue;
  const text = readFileSync(`${dir}/${file}`, 'utf8');
  for (const m of text.matchAll(call)) bad.push(`web/src/${file}:${text.slice(0, m.index).split('\n').length}`);
}
if (bad.length) {
  console.error(`FAIL events.watch is called besides node/rpc.ts:\n${bad.join('\n')}`);
  process.exit(1);
}
console.log(`ok  events.watch is called from node/rpc.ts only (${files.length} files)`);
