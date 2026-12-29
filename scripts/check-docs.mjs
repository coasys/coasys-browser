/**
 * The README and `docs`: every link leads to a file that is there, or to a heading that is there, and every file that is named in the text is in
 * the repo. What a sentence says it does not check.   node scripts/check-docs.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const all = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
const pages = ['README.md', ...readdirSync(`${root}/docs`).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`)];
const text = (page) => readFileSync(`${root}/${page}`, 'utf8');
/** As GitHub makes them. */
const anchors = (page) => [...text(page).matchAll(/^#+ (.+)$/gm)].map(([, h]) => h.replace(/`|\[|\]\([^)]*\)/g, '').toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-'));
/** Files that are named and are made, or are somewhere else. */
const ELSEWHERE = new Set(['guards.rs', 'mira.wav', 'yuki.wav', 'speech.js', 'world.json']);
let bad = 0;
let good = 0;
const ok = (yes, what) => { if (yes) good++; else bad++, console.log(`FAIL ${what}`); };
for (const page of pages) {
  for (const [, to] of text(page).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^https?:/.test(to)) continue;
    const [file, at] = to.split('#');
    const full = file ? path.join(path.dirname(page), file) : page;
    ok(existsSync(`${root}/${full}`), `${page}: ${to} is not there`);
    if (at && existsSync(`${root}/${full}`)) ok(anchors(full).includes(at), `${page}: ${to}: no such heading`);
  }
  for (const [, name] of text(page).matchAll(/`([\w./-]+\.(?:tsx?|rs|m?js|mts|cjs|tree|json|sh|html|md|toml|yml|svg|jpg))`/g))
    ok(ELSEWHERE.has(name) || all.some((f) => f === name.replace(/^\.\//, '') || f.endsWith(`/${name}`)), `${page}: ${name} is named and is not in the repo`);
}
console.log(bad ? `${bad} FAILED, ${good} are right` : `all ${good} are right`);
process.exit(bad ? 1 : 0);
