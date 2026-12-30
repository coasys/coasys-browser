#!/usr/bin/env node
/**
 * The identity copy check: the Coasys ID term list (docs/ui-copy.md of coasys/identity-services) in the strings of this repo.
 *
 *   node scripts/copy-check.mjs      exit 1 with file:line, the phrase and the right word
 *
 * It reads string and template literals that read as a sentence (two or more words, begins with a capital or a digit) in
 * `web/src`, `desktop/identity`, `desktop/electron`, the double-quoted strings of `trees`, and the text and visible attributes (title,
 * alt, placeholder, aria-label) of the HTML files there. Comments, imports, tests, urls, class
 * names and code do not read as a sentence and are not read. A string that must keep a phrase carries `ui-copy-ignore` in a
 * comment on its line or the line before. Code names (`Identity`, `identityPage`) stay as they are: only prose is read.
 * The AD4M node page (`web/src/node/description.json`) is out of scope: it is AD4M's own wording.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
// The page's own TypeScript, installed by `pnpm install` in web.
const ts = createRequire(`${root}web/package.json`)('typescript');

const IDENTITY_UI = /^(?:web\/src\/me\/|web\/src\/machine\/(?:host|store)\.ts|desktop\/identity\/)/;

/** Phrases that must not reach a screen. `fix` is what to write instead. */
export const RULES = [
  { name: 'identity', re: /\bidentity\b/i, fix: 'ID' },
  { name: 'twelve words', re: /\btwelve words\b/i, fix: 'recovery phrase' },
  { name: '12 words', re: /\b12 words\b/i, fix: 'recovery phrase', allow: 'instruction' },
  { name: 'mnemonic', re: /\bmnemonic\b/i, fix: 'recovery phrase' },
  { name: 'seed phrase', re: /\bseed phrase\b/i, fix: 'recovery phrase' },
  { name: 'rotate', re: /\brotat(?:e|es|ed|ing)\b/i, fix: 'replace' },
  { name: 'the master key', re: /\b(?:replace|replaced|replacing) the master key\b/i, fix: 'Replace master key' },
  { name: 'counts as you', re: /\bcounts? as you\b/i, fix: 'your devices' },
  { name: 'acts as you', re: /\b(?:acts?|acting) as you\b/i, fix: 'your devices, or do everything in your name' },
  { name: 'bring back', re: /\b(?:bring|brings|bringing|brought) (?:one|a copy|your ID) back\b|^Brought back$/i, fix: 'restore' },
  { name: 'check the recovery phrase', re: /\bcheck(?:ing)? the recovery phrase\b/i, fix: 'Enter recovery phrase' },
  { name: 'node', re: /\bnodes?\b/i, fix: 'host', only: IDENTITY_UI },
  { name: 'server', re: /\bservers?\b/i, fix: 'host', only: IDENTITY_UI },
  { name: 'please', re: /\bplease\b/i, fix: 'drop it', not: /^trees\// },
  { name: 'sorry', re: /\bsorry\b/i, fix: 'say what happened', not: /^trees\// },
  { name: 'invalid', re: /\binvalid\b/i, fix: 'say what is wrong', not: /^trees\// },
  { name: '— (em dash)', re: /—/, fix: 'a full stop', only: /^(?:web\/src\/me\/|web\/src\/machine\/|desktop\/identity\/|web\/src\/sheet\.ts)/ },
];

/** "12 words" is allowed as a count ("3 of 12 words") and after an instruction verb ("Enter the 12 words"). */
const WORDS_OK = [
  /\bof 12 words\b/i,
  /\b(?:enter|type|write|give|read|copy|paste|spell|find)\s+(?:in\s+)?(?:the |your |all |these )?12 words\b/i,
];

/** Does this text read as a sentence a person sees? */
const reads = (text) => /^[A-Z0-9][A-Za-z0-9_\s,.'’!?:;()\-—/&%"“”]*$/.test(text) && /\S\s+\S/.test(text) && /[A-Za-z]{2}/.test(text);

/** Findings in one text of one file. */
export function check(file, text) {
  const found = [];
  for (const rule of RULES) {
    if (rule.only && !rule.only.test(file)) continue;
    if (rule.not && rule.not.test(file)) continue;
    const m = rule.re.exec(text);
    if (!m) continue;
    if (rule.allow === 'instruction' && WORDS_OK.some((ok) => ok.test(text))) continue;
    found.push({ phrase: m[0], rule });
  }
  return found;
}

const ignoredLines = (source) => {
  const ignored = new Set();
  source.split('\n').forEach((text, i) => {
    if (!/(?:\/\/|\/\*|<!--).*ui-copy-ignore/.test(text)) return;
    ignored.add(i + 1);
    if (/^\s*(?:\/\/|\/\*|<!--)/.test(text)) ignored.add(i + 2);
  });
  return ignored;
};

const message = (file, line, phrase, rule) => `${file}:${line}: "${phrase}" -> ${rule.fix}`;

/** Findings of one script file: the string and template literals that read as a sentence. */
export function scanSource(file, source) {
  const kind = /\.tsx$/.test(file) ? ts.ScriptKind.TSX : /\.(?:ts|mts)$/.test(file) ? ts.ScriptKind.TS : ts.ScriptKind.JS;
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind);
  const ignored = ignoredLines(source);
  const out = [];
  const literal = (node, text) => {
    const p = node.parent;
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isExternalModuleReference(p)) return;
    if (ts.isLiteralTypeNode(p) || ts.isImportTypeNode(p)) return;
    if ((ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p) || ts.isEnumMember(p)) && p.name === node) return;
    // A template that spans lines is code (a tree), not a sentence.
    if (text.includes('\n') || !reads(text.trim())) return;
    const line = tree.getLineAndCharacterOfPosition(node.getStart()).line + 1;
    if (ignored.has(line)) return;
    for (const { phrase, rule } of check(file, text)) out.push({ file, line, message: message(file, line, phrase, rule) });
  };
  (function walk(node) {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) literal(node, node.text);
    else if (ts.isTemplateExpression(node)) literal(node, node.head.text + node.templateSpans.map((s) => `_${s.literal.text}`).join(''));
    ts.forEachChild(node, walk);
  })(tree);
  return out;
}

/** Findings of one tree file: its double-quoted strings. */
export function scanTree(file, source) {
  const ignored = ignoredLines(source);
  const out = [];
  source.split('\n').forEach((text, i) => {
    if (ignored.has(i + 1)) return;
    for (const [, inner] of text.matchAll(/"((?:[^"\\]|\\.)*)"/g)) {
      if (!reads(inner.trim())) continue;
      for (const { phrase, rule } of check(file, inner)) out.push({ file, line: i + 1, message: message(file, i + 1, phrase, rule) });
    }
  });
  return out;
}

/** Findings of one HTML file: the text between its tags (the title too) and the attributes a person sees. Scripts, styles and comments are not read. */
export function scanHtml(file, source) {
  const ignored = ignoredLines(source);
  const out = [];
  const blank = (m) => m.replace(/[^\n]/g, ' ');
  const text = source.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/gi, blank);
  const seen = (value, at) => {
    const line = text.slice(0, at).split('\n').length;
    if (ignored.has(line) || !reads(value.trim())) return;
    for (const { phrase, rule } of check(file, value)) out.push({ file, line, message: message(file, line, phrase, rule) });
  };
  for (const m of text.matchAll(/>([^<]+)</g)) seen(m[1], m.index + 1 + m[1].search(/\S|$/));
  for (const m of text.matchAll(/\b(?:title|alt|placeholder|aria-label)="([^"]*)"/gi)) seen(m[1], m.index);
  return out;
}

const SCOPE = /^(?:web\/src\/|desktop\/identity\/|desktop\/electron\/|trees\/)/;

/** Findings in the repository at `dir`: the tracked and the new files in scope. */
export function scanRepo(dir) {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: dir, encoding: 'utf8' }).trim().split('\n');
  const out = [];
  for (const file of files) {
    if (!SCOPE.test(file) || /\.test\.ts$|\.d\.ts$|\/node_modules\//.test(file)) continue;
    // We's identity window, at the commit in scripts/setup.sh. A person already sees these sentences
    // (a few are replaced when the window is built). Rewriting them here would change the window.
    if (file.startsWith('desktop/identity/portal/')) continue;
    let source;
    try { source = readFileSync(`${dir}/${file}`, 'utf8'); } catch { continue; }
    if (/\.(?:tsx?|mts|js|cjs|mjs)$/.test(file)) out.push(...scanSource(file, source));
    else if (file.endsWith('.tree')) out.push(...scanTree(file, source));
    else if (file.endsWith('.html')) out.push(...scanHtml(file, source));
  }
  return out;
}

/** Strings that were in the browser and must be found, and their replacements, which must not. `node scripts/copy-check.mjs --self` */
function self() {
  const was = [
    'Replace the master key', 'Check the recovery phrase', 'Bring one back', 'Bring a copy back', 'Twelve words are shown once, to write on paper',
    'Everything that acts as you', 'Whoever has one of these keys counts as you.', 'Your identity', 'Keep your 12 words safe', 'Link a server, with an address',
    'Your master key is rotated, and this device gets the new one.', 'Sorry, that did not work', 'That code is invalid', 'Please try again', 'Nothing was lost — it is fine',
  ];
  const now = ['Replace master key', 'Enter recovery phrase', 'Restore your ID', 'Restore a copy', 'Your recovery phrase is shown once, to write on paper', 'Your devices', 'Your ID', 'Link a host, with an address', 'Enter the 12 words from your paper', '3 of 12 words'];
  let bad = 0;
  for (const text of was) if (!scanSource('web/src/machine/host.ts', `x(${JSON.stringify(text)});`).length) (bad++, console.error(`not found: ${text}`));
  for (const text of now) if (scanSource('web/src/machine/host.ts', `x(${JSON.stringify(text)});`).length) (bad++, console.error(`found, and it is right: ${text}`));
  // HTML: a title and a visible attribute are read; a comment and a script are not.
  const page = (title) => `<!-- Your identity -->\n<title>${title}</title>\n<input placeholder="${title}">\n<script>x("Your identity")</script>\n`;
  if (scanHtml('desktop/identity/index.html', page('Your identity')).length !== 2) (bad++, console.error('not found twice: <title>Your identity</title> and its placeholder'));
  if (scanHtml('desktop/identity/index.html', page('Your ID')).length) (bad++, console.error('found, and it is right: <title>Your ID</title>'));
  if (bad) process.exit(1);
  console.log(`copy-check --self: ${was.length} old phrases and an HTML title are found, ${now.length} new ones and their HTML pass.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] === '--self') self();
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const found = scanRepo(root);
  for (const f of found) console.error(f.message);
  if (found.length) {
    console.error(`\n${found.length} forbidden phrase(s) in the strings. See docs/ui-copy.md of coasys/identity-services. A string that must keep one carries "// ui-copy-ignore".`);
    process.exit(1);
  }
  console.log('copy-check: no forbidden phrase in the strings.');
}
