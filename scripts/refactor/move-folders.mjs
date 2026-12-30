/**
 * Move web/src into the folders in folders.map.json, and point every path at the file it already meant.
 *
 * Run again after a merge: files still at the old path are moved, and imports are resolved again.
 * A specifier is resolved from the file's old place first (so a stale `./engine` still finds engine.ts),
 * then from where the file sits now (so a specifier already rewritten is left as it is).
 * The target is that real file. Nothing is matched by searching for a name in the text.
 *
 * If a mapped file is at both paths, the run stops. Set FOLDERS_PREFER_OLD=1 to drop the copy at the
 * new path and move the old one again (the incoming file, then resolved). Conflict markers are the same.
 *
 *   node scripts/refactor/move-folders.mjs
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('../../web/node_modules/typescript/lib/typescript.js');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const srcDir = path.join(root, 'web/src');
const map = JSON.parse(readFileSync(path.join(here, 'folders.map.json'), 'utf8'));
const logPath = '/tmp/tidy1b-rewrites.log';

const CODE_EXT = ['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs', '.cjs', '.jsx', '.css', '.svg', '.json', '.wasm', '.d.ts'];
const PARSE_EXT = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.mts', '.cts', '.jsx']);
const TEXT_EXT = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.mts', '.cts', '.jsx', '.css', '.html', '.md', '.svg', '.rs', '.yml', '.yaml', '.toml', '.sh', '.json']);
const SKIP_DIR = new Set(['node_modules', 'dist', 'dist-checks', 'target', '.git', 'wasm', '.we', '.ad4m', 'trees']);
const SKIP_FILE = new Set(['pnpm-lock.yaml', 'Cargo.lock', 'package-lock.json']);

const oldToNew = new Map();
const newToOld = new Map();
const destDirs = new Set();
for (const [folder, files] of Object.entries(map.folders)) {
  const dir = path.resolve(srcDir, folder);
  destDirs.add(dir);
  for (const file of files) {
    const oldP = path.resolve(srcDir, file);
    const newP = path.resolve(dir, file);
    if (oldToNew.has(oldP)) throw new Error(`mapped twice: ${file}`);
    oldToNew.set(oldP, newP);
    newToOld.set(newP, oldP);
  }
}

const readme = {
  engine: `The engine on the page: it loads the wasm, holds the trees, and runs one session for each mounted view.
Start at engine.ts. tree.ts is one tree, renderer.tsx draws it, and trees.ts reads the trees in this repo.
hostPaint.js paints a host from the wasm bytes on disk, with no page around it.
Main wires features, then domain, then this core. It imports nothing from the UI.
Left as it is: trust.ts imports dna.
`,
  kinds: `What a thing is: shapes, names, stages, and which view a kind gets.
Start at shapes.ts. names.ts is the words a kind uses. views.ts says which view a kind gets.
Domain sits under the features and over the engine. It imports nothing from the UI.
Left as they are: hang.ts imports levels and things, describe.ts imports arrange, stand.ts imports map, takes.ts imports the panel, shapes.ts imports dna-edit, and views.ts imports dna.
`,
  dna: `Changing what a space is made of: the views it brings, and the kinds of things it can hold.
Start at dna.ts. dna-board.tsx is the board a person edits. dna-map.ts reads a set back from a tree.
builtin-models.ts and modules.ts live here, with the dna they read.
Domain imports the engine and nothing from the UI.
`,
  map: `A level drawn as a map: what everything hangs on, and where each thing of a place stands.
Start at map.ts. mapview.ts draws the canvas. place.ts is one place on it.
A feature. It imports domain and the engine, and nothing from home, people, or dna.
Left as it is: connect.ts imports levels.
`,
  workspace: `The zoom plane: places inside places, one transform, the level you are in filling the window.
Start at plane.ts. levels.ts says which level is where and what can be done there. world.ts mounts a place.
mount.ts and preview.ts live here. A feature. It may not import calls or people.
Left as they are: mount.ts imports levels and scenario, and preview.ts imports memory and the panel.
`,
  home: `The home: the land, the places on it, and the guide beside it.
Start at home.ts. land.ts places things on the ground. myside.ts is the side that is yours.
A feature, wired by main. It may not import map, calls, people, or dna.
`,
  calls: `Calls at a place: the room, the seats, the sound and the picture, and the transcript.
Start at call.ts. callwin.ts is the call window. devices.ts is the camera and the microphone.
A feature, wired by main. It may not import home, people, or dna.
`,
  people: `The others, where they are: a face on the circle of a place, and a person's profile.
Start at around.ts. profile.ts is the profile.
A feature, wired by main. It may not import map, home, calls, panels, dna, appearance, or app.
`,
  panels: `What the browser says around a level: the horizon, the rail, the side, the tools, and the sheets.
Start at chrome.ts. panel.ts is the side panel. ask.ts is the question asked there.
A feature, wired by main. It may not import people. A profile is not a panel.
agent.css stays here: it also styles the preview and the form for a kind.
`,
  appearance: `The look of the browser: Coasys Glow, dark or light, and the icons.
Start at theme.ts. icon.ts and icons.ts are the drawings. display.ts is how a value is shown.
It may not import map, home, calls, people, or app. The features import it.
`,
  app: `The name of this program, the build, the universe it was built for, and signing out.
Start at brand.ts. universe.ts is the one universe of this build. logout.ts clears a session.
Main wires the features. This folder imports nothing else of the page. The page imports it.
`,
};

function norm(p) {
  return path.resolve(p);
}
function posix(p) {
  return p.split(path.sep).join('/');
}
function git(args) {
  const run = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`git ${args.join(' ')} failed\n${run.stdout || ''}${run.stderr || ''}`);
}
function fileExists(p, which) {
  p = norm(p);
  if (which === 'original') {
    if (oldToNew.has(p)) return true;
    if (newToOld.has(p)) return false;
  }
  return existsSync(p) && statSync(p).isFile();
}
function dirExists(p, which) {
  p = norm(p);
  if (which === 'original') {
    if (oldToNew.has(p)) return false;
    if (destDirs.has(p)) return false;
  }
  return existsSync(p) && statSync(p).isDirectory();
}

const options = {
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  module: ts.ModuleKind.ESNext,
  target: ts.ScriptTarget.ESNext,
  jsx: ts.JsxEmit.Preserve,
  allowJs: true,
  resolveJsonModule: true,
  allowImportingTsExtensions: true,
};

function hostFor(which) {
  return {
    fileExists: (f) => fileExists(f, which),
    directoryExists: (f) => dirExists(f, which),
    readFile: (f) => {
      try { return readFileSync(f, 'utf8'); } catch { return undefined; }
    },
    getCurrentDirectory: () => root,
    getDirectories: () => [],
    realpath: (f) => f,
  };
}
const hostOriginal = hostFor('original');
const hostCurrent = hostFor('current');

function manualResolve(fromFile, spec, which) {
  if (!spec.startsWith('.')) return null;
  const abs = norm(path.resolve(path.dirname(fromFile), spec));
  const ext = path.extname(abs);
  // The file the specifier names, not its .d.ts. A declaration sits beside the script and must not win.
  const candidates = [];
  if (ext) candidates.push(abs);
  else {
    for (const e of ['.ts', '.tsx', '.mts', '.js', '.mjs', '.cjs', '.jsx', '.css', '.svg', '.json', '.wasm']) candidates.push(abs + e);
    if (!abs.split(path.sep).includes('node_modules')) {
      for (const e of ['.ts', '.tsx', '.js', '.mjs']) candidates.push(path.join(abs, 'index' + e));
    }
  }
  for (const c of candidates) if (fileExists(c, which)) return norm(c);
  return null;
}
function preferSource(abs, which) {
  if (!abs.endsWith('.d.ts')) return abs;
  const stem = abs.slice(0, -5);
  for (const ext of ['.ts', '.tsx', '.js', '.mjs', '.cjs', '.wasm', '.css', '.svg', '.json']) {
    if (fileExists(stem + ext, which)) return norm(stem + ext);
  }
  if (fileExists(stem, which)) return norm(stem);
  return abs;
}
function resolveIn(fromFile, spec, which) {
  const manual = manualResolve(fromFile, spec, which);
  if (manual) return manual;
  const host = which === 'original' ? hostOriginal : hostCurrent;
  const hit = ts.resolveModuleName(spec, fromFile, options, host).resolvedModule?.resolvedFileName;
  if (!hit) return null;
  return preferSource(norm(hit), which);
}
function translate(p) {
  p = norm(p);
  return oldToNew.get(p) || p;
}
/** Where this specifier points, once moves are done. Old text is read as if the file had not moved yet. */
function resolveTarget(fromCurrent, spec) {
  const fromOld = newToOld.get(norm(fromCurrent)) || fromCurrent;
  const orig = resolveIn(fromOld, spec, 'original');
  if (orig) {
    const next = translate(orig);
    if (existsSync(next)) return next;
  }
  const cur = resolveIn(fromCurrent, spec, 'current');
  if (cur && existsSync(cur)) return cur;
  return null;
}
function toSpecifier(fromFile, targetAbs, originalPath) {
  let target = targetAbs;
  const hadExt = path.posix.extname(originalPath) !== '';
  const origExt = path.posix.extname(originalPath);
  const asPosix = target.split(path.sep).join('/');
  if (!hadExt && /\/index\.(tsx?|jsx?|mjs|cjs)$/.test(asPosix) && !/\/index$/.test(originalPath)) target = path.dirname(target);
  let rel = path.relative(path.dirname(fromFile), target);
  rel = posix(rel);
  const resolvedExt = path.posix.extname(rel);
  if (hadExt) {
    if (resolvedExt && origExt && resolvedExt !== origExt) rel = rel.slice(0, -resolvedExt.length) + origExt;
  } else if (/^\.(tsx?|mts|cts|jsx?|mjs|cjs)$/.test(resolvedExt)) rel = rel.slice(0, -resolvedExt.length);
  if (!rel.startsWith('.')) rel = `./${rel}`;
  return rel;
}
function resolveDirectory(fromCurrent, rel) {
  const fromOld = newToOld.get(norm(fromCurrent)) || fromCurrent;
  const absOld = norm(path.resolve(path.dirname(fromOld), rel));
  const absNew = norm(path.resolve(path.dirname(fromCurrent), rel));
  if (existsSync(absOld) && statSync(absOld).isDirectory()) return absOld;
  if (existsSync(absNew) && statSync(absNew).isDirectory()) return absNew;
  return null;
}
function relativeTo(fromFile, abs) {
  let rel = posix(path.relative(path.dirname(fromFile), abs));
  if (!rel.startsWith('.')) rel = `./${rel}`;
  return rel;
}

/**
 * New specifier, or null when this text is not a path we can resolve.
 * `same` means it resolved and already points at the right file.
 */
function planSpecifier(fromCurrent, specifier) {
  const match = /^([^?#]*)(.*)$/.exec(specifier);
  const pathPart = match[1];
  const suffix = match[2];
  if (!pathPart) return { resolved: false };
  if (pathPart.includes('*')) {
    const star = pathPart.indexOf('*');
    const slash = pathPart.lastIndexOf('/', star);
    if (slash < 0) return { resolved: false };
    const prefix = pathPart.slice(0, slash + 1);
    const rest = pathPart.slice(slash + 1);
    const dir = resolveDirectory(fromCurrent, prefix);
    if (!dir) return { resolved: false };
    let neu = relativeTo(fromCurrent, dir);
    if (!neu.endsWith('/')) neu += '/';
    neu += rest;
    return { resolved: true, spec: neu + suffix, changed: neu !== pathPart };
  }
  if ((pathPart.startsWith('./') || pathPart.startsWith('../')) && pathPart.endsWith('/')) {
    const dir = resolveDirectory(fromCurrent, pathPart);
    if (!dir) return { resolved: false };
    let neu = relativeTo(fromCurrent, dir);
    if (!neu.endsWith('/')) neu += '/';
    return { resolved: true, spec: neu + suffix, changed: neu !== pathPart };
  }
  if (pathPart.startsWith('web/src/') || (pathPart.startsWith('src/') && !pathPart.startsWith('src/node_modules'))) {
    const abs = pathPart.startsWith('web/') ? path.join(root, pathPart) : path.join(root, 'web', pathPart);
    const hit = locateRepo(abs);
    if (!hit) return { resolved: false };
    const rel = posix(path.relative(root, hit));
    const neu = pathPart.startsWith('web/') ? rel : rel.replace(/^web\//, '');
    return { resolved: true, spec: neu + suffix, changed: neu !== pathPart };
  }
  if (pathPart.startsWith('/src/')) {
    const hit = locateRepo(path.join(root, 'web', pathPart.slice(1)));
    if (!hit) return { resolved: false };
    const neu = `/${posix(path.relative(path.join(root, 'web'), hit))}`;
    return { resolved: true, spec: neu + suffix, changed: neu !== pathPart };
  }
  let spec = pathPart;
  let implicit = false;
  if (!spec.startsWith('.') && !spec.startsWith('/')) {
    if (!/^[A-Za-z0-9_@.-]+\/.+\.[A-Za-z0-9]+$/.test(spec)) return { resolved: false };
    spec = `./${spec}`;
    implicit = true;
  }
  if (!spec.startsWith('.')) return { resolved: false };
  const target = resolveTarget(fromCurrent, spec);
  if (!target || !statSync(target).isFile()) return { resolved: false };
  // A package path from a file that stayed put already names the right place. Do not follow its types file.
  if (target.split(path.sep).includes('node_modules') && !newToOld.has(norm(fromCurrent))) {
    return { resolved: true, spec: pathPart + suffix, changed: false };
  }
  let neu = toSpecifier(fromCurrent, target, pathPart);
  if (implicit && neu.startsWith('./')) neu = neu.slice(2);
  return { resolved: true, spec: neu + suffix, changed: neu !== pathPart };
}
function locateRepo(abs) {
  abs = norm(abs);
  if (oldToNew.has(abs)) return oldToNew.get(abs);
  if (existsSync(abs) && statSync(abs).isFile()) return abs;
  if (!path.extname(abs)) {
    for (const ext of CODE_EXT) {
      const withExt = abs + ext;
      if (oldToNew.has(withExt)) return oldToNew.get(withExt);
      if (existsSync(withExt) && statSync(withExt).isFile()) return withExt;
    }
  }
  return null;
}
function webSrcSuffix(spec) {
  if (!spec || spec.startsWith('.') || spec.startsWith('/') || spec.includes('..')) return null;
  if (!/^[\w./-]+\.(tsx?|jsx?|mjs|cjs|css)$/.test(spec)) return null;
  const abs = norm(path.join(srcDir, spec));
  const moved = oldToNew.get(abs);
  if (!moved) return null;
  return posix(path.relative(srcDir, moved));
}

function kindFor(file) {
  if (file.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (file.endsWith('.jsx')) return ts.ScriptKind.JSX;
  if (file.endsWith('.ts') || file.endsWith('.mts') || file.endsWith('.cts')) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}
function loose(spec) {
  const pathPart = spec.split('?')[0].split('#')[0];
  if (pathPart.includes('*')) return pathPart.startsWith('.');
  if ((pathPart.startsWith('./') || pathPart.startsWith('../')) && pathPart.endsWith('/')) return true;
  if (pathPart.startsWith('web/src/') || pathPart.startsWith('/src/')) return true;
  if ((pathPart.startsWith('./') || pathPart.startsWith('../')) && /\.(tsx?|mts|cts|jsx?|mjs|cjs|css|svg|wasm|json|tree|md|sh)$/.test(pathPart)) return true;
  if (/^[A-Za-z0-9_.-]+\/.+\.(wasm|json|svg|css)$/.test(pathPart)) return true;
  return false;
}

const unresolved = [];
let specifierEdits = 0;
let filesRewritten = 0;

function rewriteCode(file) {
  const text = readFileSync(file, 'utf8');
  if (text.includes('\0')) return text;
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kindFor(file));
  const seen = new Set();
  const edits = [];
  const interp = text.includes('web/src/${') || text.includes('web/src/`');
  const take = (node, importPos) => {
    if (!node || seen.has(node) || !(ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))) return;
    seen.add(node);
    const spec = node.text;
    if (!importPos && !loose(spec) && !(interp && webSrcSuffix(spec))) return;
    let planned = planSpecifier(file, spec);
    if (!planned.resolved && interp) {
      const suffix = webSrcSuffix(spec);
      if (suffix) planned = { resolved: true, spec: suffix, changed: suffix !== spec };
    }
    if (!planned.resolved) {
      if (importPos && spec.startsWith('.')) unresolved.push(`${posix(path.relative(root, file))}: ${spec}`);
      return;
    }
    if (!planned.changed) return;
    const raw = node.getText(sf);
    const start = node.getStart(sf);
    const inner = raw.slice(1, -1);
    if (inner !== spec) return;
    edits.push({ start: start + 1, end: start + raw.length - 1, neu: planned.spec, old: spec });
  };
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) take(node.moduleSpecifier, true);
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) take(node.argument.literal, true);
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const imported = callee.kind === ts.SyntaxKind.ImportKeyword;
      const required = ts.isIdentifier(callee) && callee.text === 'require';
      const glob = ts.isPropertyAccessExpression(callee) && callee.name.text === 'glob' && ts.isMetaProperty(callee.expression);
      if (imported || required || glob) take(node.arguments[0], true);
    }
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && !seen.has(node)) take(node, false);
    if (ts.isTemplateExpression(node)) {
      const head = node.head.text;
      if ((head.startsWith('./') || head.startsWith('../')) && (head.endsWith('/') || head.includes('*'))) {
        const planned = planSpecifier(file, head);
        if (planned.resolved && planned.changed) {
          const start = node.head.getStart(sf) + 1;
          const end = start + head.length;
          if (text.slice(start, end) !== head) throw new Error(`template head span in ${file}: ${JSON.stringify(text.slice(start, end))} vs ${JSON.stringify(head)}`);
        edits.push({ start, end, neu: planned.spec, old: head });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  if (!edits.length) return text;
  edits.sort((a, b) => b.start - a.start);
  for (let i = 1; i < edits.length; i++) if (edits[i].end > edits[i - 1].start) throw new Error(`overlap in ${file}`);
  let out = text;
  for (const edit of edits) {
    out = out.slice(0, edit.start) + edit.neu + out.slice(edit.end);
    specifierEdits++;
    appendFileSync(logPath, `${posix(path.relative(root, file))}\t${edit.old}\t${edit.neu}\n`);
  }
  filesRewritten++;
  return out;
}

function rewriteCss(file, text) {
  const re = /url\(\s*(['"]?)([^'")]+)\1\s*\)|@import\s+(?:url\(\s*)?(['"])([^'"]+)\3/g;
  const edits = [];
  for (const hit of text.matchAll(re)) {
    const spec = hit[2] ?? hit[4];
    const at = hit[2] != null ? hit.index + hit[0].indexOf(hit[2]) : hit.index + hit[0].lastIndexOf(hit[4]);
    if (!spec || !loose(spec) && !spec.startsWith('.')) continue;
    const planned = planSpecifier(file, spec);
    if (!planned.resolved || !planned.changed) continue;
    edits.push({ start: at, end: at + spec.length, neu: planned.spec, old: spec });
  }
  return applyEdits(file, text, edits);
}
function rewriteHtml(file, text) {
  const re = /\b(?:src|href)=(['"])([^'"]+)\1/g;
  const edits = [];
  for (const hit of text.matchAll(re)) {
    const spec = hit[2];
    if (!spec.startsWith('.') && !spec.startsWith('/src/')) continue;
    const planned = planSpecifier(file, spec);
    if (!planned.resolved || !planned.changed) continue;
    const at = hit.index + hit[0].indexOf(spec);
    edits.push({ start: at, end: at + spec.length, neu: planned.spec, old: spec });
  }
  return applyEdits(file, text, edits);
}
function applyEdits(file, text, edits) {
  if (!edits.length) return text;
  edits.sort((a, b) => b.start - a.start);
  let out = text;
  for (const edit of edits) {
    out = out.slice(0, edit.start) + edit.neu + out.slice(edit.end);
    specifierEdits++;
    appendFileSync(logPath, `${posix(path.relative(root, file))}\t${edit.old}\t${edit.neu}\n`);
  }
  filesRewritten++;
  return out;
}

function pathTokens(text) {
  const pairs = [...oldToNew.entries()].map(([oldP, newP]) => [posix(path.relative(root, oldP)), posix(path.relative(root, newP))]);
  pairs.sort((a, b) => b[0].length - a[0].length);
  let out = text;
  let n = 0;
  for (const [oldRel, newRel] of pairs) {
    const body = oldRel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?<![\\w./-])${body}(?![\\w./-])`, 'g');
    out = out.replace(re, () => { n++; return newRel; });
  }
  return { out, n };
}

function walk(dir, acc) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const entry of entries) {
    if (SKIP_DIR.has(entry.name) || SKIP_FILE.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (full === here) continue;
      walk(full, acc);
    } else if (entry.isFile()) acc.push(full);
  }
  return acc;
}

function moveFiles() {
  const counts = {};
  for (const [folder, files] of Object.entries(map.folders)) {
    counts[folder] = 0;
    for (const file of files) {
      const oldP = path.resolve(srcDir, file);
      const newP = path.resolve(srcDir, folder, file);
      const hasOld = existsSync(oldP) && statSync(oldP).isFile();
      const hasNew = existsSync(newP) && statSync(newP).isFile();
      if (hasOld && hasNew) {
        const prefer = process.env.FOLDERS_PREFER_OLD === '1' || readFileSync(newP, 'utf8').includes('<<<<<<<');
        if (!prefer) throw new Error(`${file} is at both web/src/${file} and web/src/${folder}/${file}. Set FOLDERS_PREFER_OLD=1 to keep the old-path copy.`);
        git(['rm', '-f', '--', posix(path.relative(root, newP))]);
        mkdirSync(path.dirname(newP), { recursive: true });
        git(['mv', '--', posix(path.relative(root, oldP)), posix(path.relative(root, newP))]);
      } else if (hasOld) {
        mkdirSync(path.dirname(newP), { recursive: true });
        git(['mv', '--', posix(path.relative(root, oldP)), posix(path.relative(root, newP))]);
      } else if (!hasNew) throw new Error(`missing ${file}: not at web/src/${file} or web/src/${folder}/${file}`);
      counts[folder]++;
    }
  }
  return counts;
}

function assertIncludes(rel, needles, absent) {
  const text = readFileSync(path.join(root, rel), 'utf8');
  for (const needle of needles) if (!text.includes(needle)) throw new Error(`${rel} does not contain ${needle}`);
  for (const needle of absent || []) if (text.includes(needle)) throw new Error(`${rel} still contains ${needle}`);
}

writeFileSync(logPath, '');
const counts = moveFiles();
for (const [folder, n] of Object.entries(counts)) console.log(`MOVED ${folder} ${n}`);

let tokenEdits = 0;
for (const file of walk(root, [])) {
  const ext = path.extname(file);
  if (!TEXT_EXT.has(ext)) continue;
  if (file.length > 400 && statSync(file).size > 1_000_000) continue;
  let text = readFileSync(file, 'utf8');
  if (text.includes('\0')) continue;
  const before = text;
  if (PARSE_EXT.has(ext)) text = rewriteCode(file);
  else if (ext === '.css') text = rewriteCss(file, text);
  else if (ext === '.html') text = rewriteHtml(file, text);
  const tokens = pathTokens(text);
  text = tokens.out;
  tokenEdits += tokens.n;
  if (text !== before) writeFileSync(file, text);
}

const missingReadme = Object.keys(map.folders).filter((folder) => !readme[folder]);
const extraReadme = Object.keys(readme).filter((folder) => !map.folders[folder]);
if (missingReadme.length || extraReadme.length) throw new Error(`README folders: missing ${missingReadme.join(', ')}; extra ${extraReadme.join(', ')}`);

for (const [folder, body] of Object.entries(readme)) {
  const lines = body.trimEnd().split('\n');
  if (lines.length < 3 || lines.length > 8) throw new Error(`README ${folder} is ${lines.length} lines`);
  const file = path.join(srcDir, folder, 'README.md');
  writeFileSync(file, `${body.trimEnd()}\n`);
  git(['add', '--', posix(path.relative(root, file))]);
}

const top = readdirSync(srcDir).filter((name) => statSync(path.join(srcDir, name)).isFile());
const stay = new Set(map.stayAtTop);
const extra = top.filter((name) => !stay.has(name));
if (extra.length) throw new Error(`still at the top of web/src: ${extra.join(', ')}`);

assertIncludes('web/src/engine/trees.ts', ["import.meta.glob<string>('../../../trees/**/*.tree'", 'files[`../../../trees/${name}.tree`]', ".replace('../../../trees/', '')"], []);
if (/['"`]\.\.\/\.\.\/trees\//.test(readFileSync(path.join(srcDir, 'engine/trees.ts'), 'utf8'))) throw new Error('trees.ts still has a ../../trees/ key');
assertIncludes('web/src/engine/hostPaint.js', ["from '../wasm/engine_wasm.js'", "from '../node/hostAct.ts'", "join(here, '../wasm/engine_wasm_bg.wasm')"]);
assertIncludes('web/src/main.tsx', ["from './engine/engine'", "import './app/logout'", "from './mark.svg?raw'", "from './ad4m/door'", "import './how/ring.css'", "import './workspace/plane.css'", "from './panels/ask'"]);
assertIncludes('web/src/engine/engine.ts', ["from '../wasm/engine_wasm.js'", "from './tree'", "from '../kinds/names'"]);
assertIncludes('web/src/engine/trust.ts', ["from '../dna/dna'"]);
assertIncludes('web/src/workspace/mount.ts', ["from './levels'", "from './scenario'"]);
assertIncludes('web/src/workspace/preview.ts', ["from './memory'", "from '../panels/panel'"]);
assertIncludes('web/src/map/connect.ts', ["from '../workspace/levels'"]);
assertIncludes('web/src/dna/modules.ts', ["from './dna'", "from './dna-map'"]);
assertIncludes('web/src/dna/builtin-models.ts', ["from './dna'"]);
assertIncludes('web/src/kinds/hang.ts', ["from '../workspace/levels'", "from '../panels/things'"]);
assertIncludes('web/src/kinds/describe.ts', ["from '../map/arrange'"]);
assertIncludes('web/src/kinds/stand.ts', ["from '../map/map'"]);
assertIncludes('web/src/kinds/takes.ts', ["from '../panels/panel'"]);
assertIncludes('web/src/kinds/shapes.ts', ["from '../dna/dna-edit'"]);
assertIncludes('web/src/kinds/views.ts', ["from '../dna/dna'"]);
assertIncludes('web/src/app/universe.ts', ["from '../../../desktop/electron/universes.js'"]);
assertIncludes('web/vite.config.ts', ["from './src/app/brand'"]);
assertIncludes('desktop/vite.identity.config.mjs', ["from '../web/src/app/brand.ts'"]);
assertIncludes('web/test/river.test.ts', ["'dna/modules.ts'", "'dna/dna-board.tsx'", "'river/river.ts'"]);
assertIncludes('scripts/check-hosting.mjs', ["../web/src/workspace/plane.ts", "../web/src/engine/hostPaint.js", "../web/src/panels/hostView.ts"]);
assertIncludes('scripts/check-ai-tree.cjs', ["/src/workspace/memory.ts", "/src/engine/engine.ts", "/src/workspace/hands.ts"]);

const oldRels = [...oldToNew.keys()].map((oldP) => posix(path.relative(root, oldP))).sort((a, b) => b.length - a.length);
const stillOld = [];
for (const file of walk(root, [])) {
  const ext = path.extname(file);
  if (!TEXT_EXT.has(ext) || statSync(file).size > 1_000_000) continue;
  const text = readFileSync(file, 'utf8');
  for (const rel of oldRels) {
    const body = rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?<![\\w./-])${body}(?![\\w./-])`).test(text)) stillOld.push(`${posix(path.relative(root, file))}: ${rel}`);
  }
}
if (stillOld.length) {
  console.error(stillOld.slice(0, 40).join('\n'));
  throw new Error(`${stillOld.length} old paths remain`);
}
if (unresolved.length) {
  console.error(unresolved.slice(0, 40).join('\n'));
  throw new Error(`${unresolved.length} imports did not resolve`);
}

console.log(`REWROTE files ${filesRewritten} specifiers ${specifierEdits} tokens ${tokenEdits}`);
console.log('OK');
