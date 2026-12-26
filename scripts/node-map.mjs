/**
 * The executor's handler map as one data file for the node source: every RPC method with the fields of
 * its params, its result type, its flags and its guard. Nothing here is written by hand: it is read from
 * what the executor generates from `ws_handler.rs` (`RpcMethods.ts`, the ts-rs types, `Events.ts`) and
 * from the guard table in `rust-executor/src/api/AGENTS.md`.
 *
 *   node scripts/node-map.mjs /path/to/ad4m <commit>      writes web/src/node/map.json
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [repo, commit = 'origin/dev'] = process.argv.slice(2);
if (!repo) throw new Error('usage: node-map.mjs <ad4m checkout> [commit]');
const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
const show = (path) => git('show', `${commit}:${path}`);
const API = 'core/src/generated/api';

// ---- methods, flags ----

const rpc = show(`${API}/RpcMethods.ts`);
const methods = {};
for (const [, name, params, result] of rpc.matchAll(/^  "([\w.]+)": \{ params: (.*?); result: (.*) \};$/gm)) methods[name] = { params, result };
const flagged = (set) => new Set([...rpc.match(new RegExp(`${set}[^\\[]*\\[([^\\]]*)\\]`))[1].matchAll(/"([\w.]+)"/g)].map((m) => m[1]));
const [reads, longs, opens] = ['READ_METHODS', 'LONG_METHODS', 'OPENS_METHODS'].map(flagged);

// ---- guards ----

const doc = show('rust-executor/src/api/AGENTS.md');
const table = doc.slice(doc.indexOf('guard-table:start'), doc.indexOf('guard-table:end'));
const cap = (text) => {
  const [, domain, pointer, action] = /^(.*?)(?:\[(.*)\])?:(\S+)$/.exec(text.trim());
  return { domain, action, ...(pointer ? { pointer } : {}) };
};
function guard(text) {
  const [, kind, , inner = ''] = /^`(\w+)(\((.*)\))?`/.exec(text);
  const g = { kind };
  if (kind === 'Owns') {
    const [, owner, id, c] = /^(\w+) (.*), ([^,]+)$/.exec(inner);
    Object.assign(g, { owner, id, cap: cap(c) });
  } else if (inner) g.cap = cap(inner);
  if (text.includes('local only')) g.localOnly = true;
  if (text.includes('→ `null`')) g.orNull = true;
  return g;
}
const guards = Object.fromEntries([...table.matchAll(/^\| `([\w.]+)` \| (.*?) \|$/gm)].map(([, name, text]) => [name, guard(text)]));

// ---- types ----

const files = new Map(git('ls-tree', '-r', '--name-only', commit, API).split('\n').filter((f) => f.endsWith('.ts')).map((f) => [f.split('/').pop().slice(0, -3), f]));
const types = {};
/** The fields of an object type, a list of words for a union of them, or its text. */
function type(name) {
  if (name in types) return types[name];
  if (!files.has(name)) return undefined;
  types[name] = null;
  const text = show(files.get(name));
  const body = /export type \w+(?:<[^=]*>)? = ([\s\S]*);\s*$/.exec(text)?.[1].trim() ?? '';
  const about = /\/\*\*([\s\S]*?)\*\/\s*export type/.exec(text)?.[1];
  const tidy = (c) => c?.replace(/^\s*\* ?/gm, '').replace(/\s+/g, ' ').trim();
  let out;
  if (/^("[^"]*"( \| )?)+$/.test(body)) out = { oneOf: [...body.matchAll(/"([^"]*)"/g)].map((m) => m[1]) };
  else if (body.startsWith('{') && body.endsWith('}') && !/^\{ \[key/.test(body)) {
    const fields = [];
    let depth = 0, start = 1, note;
    const inner = body.slice(0, -1);
    const take = (end) => {
      let part = inner.slice(start, end);
      const c = /\/\*\*([\s\S]*?)\*\//.exec(part);
      if (c) (note = tidy(c[1])), (part = part.replace(c[0], ''));
      const m = /^\s*"?([\w$-]+)"?(\?)?:\s*([\s\S]+?)\s*$/.exec(part);
      if (m) fields.push({ name: m[1], type: m[3].replace(/\s+/g, ' '), ...(m[2] || / \| null$/.test(m[3]) ? { optional: true } : {}), ...(note ? { doc: note } : {}) });
      note = undefined;
    };
    for (let i = 1; i < inner.length; i++) {
      if (inner.startsWith('/**', i)) i = inner.indexOf('*/', i) + 1;
      else if ('{<[('.includes(inner[i])) depth++;
      else if ('}>])'.includes(inner[i])) depth--;
      else if (inner[i] === ',' && depth === 0) take(i), (start = i + 1);
    }
    take(inner.length);
    out = { fields };
  } else out = { is: body.replace(/\s+/g, ' ').slice(0, 300) };
  if (about) out.doc = tidy(about);
  types[name] = out;
  // What its fields are made of, one level at a time.
  for (const f of out.fields ?? []) for (const [w] of f.type.matchAll(/\b[A-Z]\w+\b/g)) type(w);
  return out;
}
for (const m of Object.values(methods)) for (const side of [m.params, m.result]) for (const [w] of side.matchAll(/\b[A-Z]\w+\b/g)) type(w);

// ---- events ----

const ev = show(`${API}/Events.ts`);
const events = Object.fromEntries([...ev.matchAll(/^  "([\w-]+)": (\w+);$/gm)].map(([, name, payload]) => [name, { payload }]));
for (const [, name] of ev.slice(ev.indexOf('SCOPED_EVENTS')).matchAll(/"([\w-]+)"/g)) events[name].scoped = true;

const out = { commit: git('rev-parse', commit).trim(), methods: {}, types: {}, events };
for (const name of Object.keys(methods).sort()) {
  const m = methods[name];
  out.methods[name] = { ...m, ...(reads.has(name) ? { read: true } : {}), ...(longs.has(name) ? { long: true } : {}), ...(opens.has(name) ? { opens: true } : {}), guard: guards[name] ?? { kind: 'Inline' } };
}
for (const name of Object.keys(types).sort()) if (types[name]) out.types[name] = types[name];
writeFileSync(new URL('../web/src/node/map.json', import.meta.url), JSON.stringify(out));
const fields = Object.values(out.types).flatMap((t) => t.fields ?? []);
console.log(`${Object.keys(out.methods).length} methods (${Object.keys(guards).length} with a guard), ${Object.keys(out.types).length} types, ${fields.length} fields, ${fields.filter((f) => f.doc).length} with a comment, ${Object.keys(events).length} events, at ${out.commit.slice(0, 10)}`);
