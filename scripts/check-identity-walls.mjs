#!/usr/bin/env node
/**
 * The walls around the identity window (`desktop/identity`). The recovery phrase is typed there, so a
 * file of that window must not import the page, a tree or a view, and must not build HTML from a string.
 *
 *   node scripts/check-identity-walls.mjs
 *   node scripts/check-identity-walls.mjs --self
 *
 * An import fails when its specifier contains `web/src`, a tree (`trees/` or a file ending in `.tree`),
 * or a view of the page (`views`, `mapview`, `mapviews`, `viewswitch`, `preview`). `@we/themes` and
 * `@we/tokens` stay allowed: the window still wears them.
 *
 * Build-time reads stay allowed, and only in a build file (`vite.js` or a `*.config.*` file): a
 * specifier that ends in `web/src/app/brand.ts`, or one that names the wasm engine (`web/src/wasm/engine_wasm`).
 * A screen that imports either still fails. The host reads the brand and the engine while it builds the
 * window (`desktop/vite.identity.config.mjs`, outside this tree). This exception is what keeps that read
 * allowed if it moves into `desktop/identity`.
 *
 * HTML from a string is `.innerHTML`, `.outerHTML`, `.insertAdjacentHTML` or `document.write`. A comment,
 * a string and a regular expression are not that write: the window's own tests name the pattern so as to
 * forbid it.
 *
 * When `desktop/identity/portal/csp.txt` is present it has to be the one policy line, with nothing added.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const IDENTITY = path.join(root, 'desktop/identity');

/** The policy in coasys/we `packages/identity-portal/csp.txt` at the commit in `scripts/setup.sh`. */
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src ipc: http://ipc.localhost; frame-src 'none'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'";

const SOURCE = /\.(?:[cm]?[jt]sx?|html|css)$/;
const BUILD = /(?:^|\/)vite\.js$|\.config\.[cm]?[jt]s$/;
const VIEW = /(?:^|\/)(?:views|mapviews|mapview|viewswitch|preview)(?:\.|\/|$)/;
const BEFORE_REGEX = /^(?:return|throw|case|void|typeof|delete|do|else|in|of|yield|await|instanceof|&&|\|\||[([{:;,!?=~%^&|+\-*%<>]|)$/;

const isBuild = (file) => BUILD.test(file);

/** Why `spec` may not be imported from `file`, or `null` when it may. */
export function refusedSpecifier(file, spec) {
  const page = spec.includes('web/src') || spec.includes('web\\src');
  const tree = spec.includes('/trees/') || spec.startsWith('trees/') || spec.endsWith('.tree');
  const view = VIEW.test(spec);
  if (!page && !tree && !view) return null;
  const brand = spec.endsWith('web/src/app/brand.ts');
  const engine = spec.includes('web/src/wasm/engine_wasm');
  if (page && !tree && !view && isBuild(file) && (brand || engine)) return null;
  const what = [
    page ? 'the page (web/src)' : '',
    tree ? 'a tree' : '',
    view ? 'a view' : '',
  ].filter(Boolean).join(' and ');
  return `imports ${what}`;
}

/**
 * Imports and string-built HTML in one file. Comments, strings and regular expressions are skipped,
 * apart from the specifier of an import.
 */
export function findings(file, source) {
  const found = [];
  let i = 0;
  let line = 1;
  let last = '';
  let prev = '';
  const see = (token) => {
    prev = last;
    last = token;
  };
  const problem = (at, text) => found.push({ file, line: at, message: `${file}:${at}: ${text}` });
  const specifier = (spec, at) => {
    const why = refusedSpecifier(file, spec);
    if (why) problem(at, `${why}: ${spec}`);
  };

  const readString = (quote, at) => {
    let text = '';
    i++;
    while (i < source.length) {
      const c = source[i];
      if (c === '\n') line++;
      if (c === '\\') {
        text += source.slice(i, i + 2);
        i += 2;
        continue;
      }
      if (quote === '`' && c === '$' && source[i + 1] === '{') {
        i += 2;
        const depthAt = last;
        walk(true);
        last = depthAt;
        continue;
      }
      if (c === quote) {
        i++;
        return text;
      }
      text += c;
      i++;
    }
    return text;
  };

  const walk = (inTemplate) => {
    let depth = 0;
    while (i < source.length) {
      const c = source[i];
      if (inTemplate && c === '}' && depth === 0) {
        i++;
        return;
      }
      if (c === '\n') {
        line++;
        i++;
        continue;
      }
      if (c === ' ' || c === '\t' || c === '\r') {
        i++;
        continue;
      }
      if (c === '/' && source[i + 1] === '/') {
        while (i < source.length && source[i] !== '\n') i++;
        continue;
      }
      if (c === '/' && source[i + 1] === '*') {
        i += 2;
        while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
          if (source[i] === '\n') line++;
          i++;
        }
        i = Math.min(i + 2, source.length);
        continue;
      }
      if (c === '/' && (last === '' || BEFORE_REGEX.test(last))) {
        i++;
        while (i < source.length && source[i] !== '/' && source[i] !== '\n') {
          if (source[i] === '\\') i += 2;
          else i++;
        }
        if (source[i] === '/') i++;
        while (/[a-z]/i.test(source[i] ?? '')) i++;
        see('/');
        continue;
      }
      if (c === '"' || c === "'" || c === '`') {
        const at = line;
        const text = readString(c, at);
        if (last === 'from' || last === 'import' || (last === '(' && (prev === 'import' || prev === 'require'))) specifier(text, at);
        see('string');
        continue;
      }
      if (/[A-Za-z_$]/.test(c)) {
        const at = line;
        let j = i + 1;
        while (/[\w$]/.test(source[j] ?? '')) j++;
        const word = source.slice(i, j);
        i = j;
        if (last === '.' && (word === 'innerHTML' || word === 'outerHTML' || word === 'insertAdjacentHTML')) {
          problem(at, `HTML from a string (.${word})`);
        }
        if (word === 'write' && last === '.' && prev === 'document') problem(at, 'HTML from a string (document.write)');
        see(word);
        continue;
      }
      if (c === '{') depth++;
      if (c === '}') depth = Math.max(0, depth - 1);
      if (c === '(' || c === ')' || c === '.') see(c);
      else if (!/[0-9]/.test(c) || last === '' || !/[A-Za-z0-9_$)]$/.test(last)) see(c);
      else see('number');
      i++;
    }
  };
  walk(false);
  return found;
}

const filesOf = (dir, rel = '') => {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules') continue;
    const abs = path.join(dir, name);
    const next = rel ? `${rel}/${name}` : name;
    if (statSync(abs).isDirectory()) out.push(...filesOf(abs, next));
    else if (SOURCE.test(name)) out.push([`desktop/identity/${next}`, abs]);
  }
  return out;
};

/** Findings in `desktop/identity`, and a changed content policy. */
export function scanTree() {
  const found = [];
  for (const [file, abs] of filesOf(IDENTITY)) found.push(...findings(file, readFileSync(abs, 'utf8')));
  const policy = path.join(IDENTITY, 'portal/csp.txt');
  try {
    const text = readFileSync(policy, 'utf8');
    const body = text.endsWith('\n') ? text.slice(0, -1) : text;
    if (body !== CSP) found.push({ file: 'desktop/identity/portal/csp.txt', line: 1, message: 'desktop/identity/portal/csp.txt:1: the content policy is not the one the window was given' });
  } catch {
    // The portal is not here yet. The check still holds for the files that are.
  }
  return found;
}

/** Samples that must fail, and samples that must pass. */
function self() {
  let bad = 0;
  const fail = (file, source, pattern) => {
    const hit = findings(file, source);
    if (!hit.some((f) => pattern.test(f.message))) {
      bad++;
      console.error(`not refused: ${file}: ${source.trim()} -> ${hit.map((f) => f.message).join('; ') || 'nothing'}`);
    }
  };
  const pass = (file, source) => {
    const hit = findings(file, source);
    if (hit.length) {
      bad++;
      console.error(`refused, and it may stay: ${hit.map((f) => f.message).join('; ')}`);
    }
  };
  fail('desktop/identity/portal/src/screens.ts', "import { page } from '../../web/src/main.tsx';\n", /the page/);
  fail('desktop/identity/portal/src/screens.ts', "import { Views } from '../../web/src/views.ts';\n", /a view/);
  fail('desktop/identity/portal/src/window.ts', "import theme from '../../trees/themes/glow-dark.tree';\n", /a tree/);
  fail('desktop/identity/portal/src/window.ts', "export { mark } from '../../web/src/mark.svg';\n", /the page/);
  fail('desktop/identity/portal/src/window.ts', "const x = await import('../../web/src/wasm/engine_wasm.js');\n", /the page/);
  fail('desktop/identity/portal/vite.js', "import { page } from '../../web/src/main.tsx';\n", /the page/);
  fail('desktop/identity/portal/src/devices.ts', "list.innerHTML = name;\n", /innerHTML/);
  fail('desktop/identity/portal/src/devices.ts', "el.outerHTML = name;\n", /outerHTML/);
  fail('desktop/identity/portal/src/devices.ts', "el.insertAdjacentHTML('beforeend', name);\n", /insertAdjacentHTML/);
  fail('desktop/identity/portal/src/devices.ts', "document.write(name);\n", /document\.write/);
  pass('desktop/identity/portal/src/window.ts', "import '@we/tokens/css';\nimport '@we/themes/presets';\nel.textContent = name;\n");
  pass('desktop/identity/portal/src/window.ts', "// no `innerHTML`, and document.write stays out\n/* el.innerHTML = name */\nconst s = '.innerHTML';\n");
  pass('desktop/identity/portal/src/devices.test.ts', "expect(source).not.toMatch(/\\.(innerHTML|outerHTML|insertAdjacentHTML)\\b|document\\.write\\(/);\n");
  pass('desktop/identity/portal/vite.js', "import { APP } from '../../web/src/app/brand.ts';\nconst wasm = await import('../../web/src/wasm/engine_wasm.js');\n");
  pass('desktop/identity/portal/vite.config.mjs', "import { APP } from '../../web/src/app/brand.ts';\n");
  fail('desktop/identity/portal/src/screens.ts', "import { APP } from '../../web/src/app/brand.ts';\n", /the page/);
  pass('desktop/identity/main.ts', "// do not import web/src or a tree\nimport { run } from './portal/src/index.ts';\n");
  if (bad) process.exit(1);
  console.log('identity-walls --self: an import of the page, a tree or a view is refused, and so is HTML from a string. The brand, the engine, @we/themes and @we/tokens stay.');
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] === '--self') self();
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const found = scanTree();
  for (const f of found) console.error(f.message);
  if (found.length) {
    console.error(`\n${found.length} breach(es) of the identity window. It imports nothing of the page, and it builds no HTML from a string.`);
    process.exit(1);
  }
  console.log('identity-walls: the window imports nothing of the page, and it builds no HTML from a string.');
}
