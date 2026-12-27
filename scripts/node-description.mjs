/**
 * What the node says about itself, in one file: `web/src/node/description.json`. It is the file an executor could
 * answer by itself one day. Names, types, choices, sentences and what needs a restart are read from the executor's own
 * code where it says them; the rest is written into the same file by hand, and named there under `hand`.
 *
 *   node scripts/node-description.mjs /path/to/ad4m <commit>     read again; what is by hand stays
 *   node scripts/node-description.mjs                            only the table: what is generated, what is by hand
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const at = (f) => new URL(`../web/src/node/${f}`, import.meta.url);
const out = JSON.parse(readFileSync(at('description.json'), 'utf8'));
const map = JSON.parse(readFileSync(at('map.json'), 'utf8'));
const [repo, commit = map.commit] = process.argv.slice(2);

/** The first sentence of a comment, without what is only for who reads code. */
const sentence = (doc) => {
  const text = doc?.replace(/\[`([^`]+)`\]/g, '$1').replace(/`/g, '').replace(/\s*\([^()]*::[^()]*\)/g, '').replace(/\s+/g, ' ').trim();
  return text && (/^(.{12,220}?[.!?])(\s|$)/.exec(text.replace(/e\.g\. ?/g, 'for example '))?.[1] ?? text.slice(0, 220));
};
/** Put what was read into an entry, but for the parts that are by hand. */
const fill = (had = {}, read) => {
  const hand = had.hand ?? [];
  const now = {};
  for (const k of ['type', 'oneOf', 'whatFor', 'restart', 'machine', 'label', 'secret', 'section', 'words', 'hide']) {
    const v = hand.includes(k) ? had[k] : read[k];
    if (v !== undefined) now[k] = v;
  }
  return hand.length ? { ...now, hand } : now;
};
const typeOf = (text) => {
  const t = text.replace(/ \| null$/, '');
  if (['string', 'number', 'boolean'].includes(t)) return { type: t };
  if (t === 'bigint') return { type: 'number' };
  if (map.types[t]?.oneOf) return { type: 'string', oneOf: map.types[t].oneOf };
  return { type: 'json' };
};

if (repo) {
  const show = (p) => execFileSync('git', ['-C', repo, 'show', `${commit}:${p}`], { encoding: 'utf8', maxBuffer: 1 << 28 });
  /** The fields of a Rust struct with their comments. */
  const struct = (text, name) => {
    const body = text.slice(text.indexOf(`pub struct ${name} {`)).split('\n}')[0];
    const fields = {};
    let doc = [];
    for (const line of body.split('\n').slice(1)) {
      const s = line.trim();
      if (s.startsWith('///')) doc.push(s.slice(3).trim());
      const m = /^pub (\w+): (.+),$/.exec(s);
      if (m) { fields[m[1]] = { type: m[2], doc: doc.join(' ') }; doc = []; }
    }
    return fields;
  };
  const file = struct(show('rust-executor/src/config_file.rs'), 'ExecutorConfigFile');
  const config = struct(show('rust-executor/src/config.rs'), 'Ad4mConfig');
  const keys = [...show('rust-executor/src/config_rpc.rs').matchAll(/^\s+\("(\w+)", KeyClass::(\w+)\)/gm)];
  const rust = (t = '') => (/^Option<String>/.test(t) ? 'string' : /^Option<bool>/.test(t) ? 'boolean' : /^Option<u\d+>/.test(t) ? 'number' : 'json');
  const settings = out.inside.Settings;
  const was = settings.fields;
  const parts = Object.entries(was).filter(([k]) => k.includes('.'));
  settings.fields = Object.fromEntries([...keys.filter(([, key]) => !parts.some(([k]) => k.startsWith(`${key}.`))).map(([, key, cls]) => [key, fill(was[key], { type: rust(file[key]?.type), whatFor: sentence(file[key]?.doc || config[key]?.doc || config[key.replace(/^mcp_enabled$/, 'enable_mcp')]?.doc), restart: true, machine: cls === 'Machine' || undefined })]), ...parts]);
  for (const [name, noun] of Object.entries(out.inside)) {
    if (name === 'Settings' || noun.by) continue;
    const type = map.methods[noun.read]?.result.replace(/^Array<(.*)>$/, '$1').replace(/ \| null$/, '');
    const read = Object.fromEntries((noun.plain || noun.pick ? [] : map.types[type]?.fields ?? []).map((f) => [f.name, { ...typeOf(f.type), whatFor: sentence(f.doc) }]));
    const own = Object.fromEntries(Object.entries(noun.fields ?? {}).filter(([k, f]) => !(k in read) && f.hand));
    noun.fields = { ...Object.fromEntries(Object.entries(read).map(([k, f]) => [k, fill(noun.fields?.[k], f)])), ...Object.fromEntries(Object.entries(own)) };
  }
  out.commit = commit;
  writeFileSync(at('description.json'), `${JSON.stringify(out, null, 1)}\n`);
}

let [all, gen] = [0, 0];
console.log('group | fields | with a sentence | type, choices and sentence generated | by hand');
for (const [name, noun] of Object.entries(out.inside)) {
  const f = Object.entries(noun.fields ?? {});
  const hand = f.filter(([, x]) => x.hand?.length);
  [all, gen] = [all + f.length, gen + f.length - hand.length];
  console.log(`${name} | ${f.length} | ${f.filter(([, x]) => x.whatFor).length} | ${f.length - hand.length} | ${hand.map(([k, x]) => `${k} (${x.hand.join(', ')})`).join('; ') || '-'}`);
}
console.log(`${all} fields, ${gen} wholly generated. By hand for every group: its name, its sentence, which call reads it, which field is its address, its actions' names and questions.`);
