/**
 * Writes down what WE's parts take: web/src/components/libraries/we.parts.json, which is checked in.
 *
 *   node scripts/describe-parts.mjs            writes it, after another version of WE's packages in web/package.json
 *   node scripts/describe-parts.mjs --check    exit 1 when the file is not what WE's packages say
 *
 * All of it is read from the packages as they are installed in `web`: what a part takes from their TypeScript types, and the places
 * for children of an element from the code that draws them. The sentences about the parts are ours and stand in `we.list.ts`.
 */
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chrome, chromium } from './lib.mjs';

const root = new URL('..', import.meta.url).pathname;
const ts = createRequire(`${root}web/package.json`)('typescript');
/** Where an installed package lies. `from`: the package that needs it, for one the page does not name itself. */
const installed = (name, from = `${root}web`) => realpathSync(`${from}/node_modules/${name}`);
const primitives = installed('@we/primitives');
const OUT = `${root}web/src/components/libraries/we.parts.json`;
/** Not for a view: only for looking for a fault in WE itself. */
const LEFT_OUT = ['RerenderLog'];
/** More words than this are a scale or a palette, and nobody reads them one by one. */
const MOST = 24;

const files = {
  elements: `${primitives}/dist/types/solid/index.d.ts`,
  components: `${installed('@we/components')}/dist/solid/index.d.ts`,
  blocks: `${installed('@we/block-solid')}/dist/index.d.ts`,
  // Beside the package, where pnpm puts what it needs.
  design: `${realpathSync(path.join(primitives, '../../@we/design-types'))}/dist/index.d.ts`,
  words: `${primitives}/dist/types.ts`,
};
const program = ts.createProgram(Object.values(files), {
  target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.Preserve, jsxImportSource: 'solid-js',
  strict: true, noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, types: [],
});
const checker = program.getTypeChecker();
const source = (f) => program.getSourceFile(f) ?? (() => { throw new Error(`not there: ${f}. Is it installed? pnpm install in web/`); })();
const exported = (f, name) => checker.getExportsOfModule(checker.getSymbolAtLocation(source(f))).find((s) => s.name === name);

/** What a property is, in a word, and the words it can have. */
function read(type) {
  const all = (type.isUnion() ? type.types : [type]).filter((t) => !(t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)));
  const words = [...new Set(all.filter((t) => t.isStringLiteral()).map((t) => t.value).filter(Boolean))];
  const other = all.filter((t) => !t.isStringLiteral());
  const kind = (t) => t.flags & ts.TypeFlags.BooleanLike ? 'boolean' : t.flags & ts.TypeFlags.NumberLike ? 'number' : t.flags & ts.TypeFlags.StringLike ? 'string'
    : t.getCallSignatures().length ? 'handler' : checker.isArrayType(t) || checker.isTupleType(t) ? 'list' : t.isIntersection() && t.types.some((x) => x.flags & ts.TypeFlags.String) ? 'string' : 'object';
  const kinds = [...new Set(other.map(kind))];
  const said = kinds.length ? kinds.join(' or ') : 'string';
  return { type: words.length && !kinds.includes('string') && kinds.length ? `string or ${said}` : said, ...(words.length && words.length <= MOST ? { choices: words, ...(kinds.length ? { open: true } : {}) } : {}) };
}
const typeOf = (symbol, f) => checker.getTypeOfSymbolAtLocation(symbol, source(f));
/** Some types are named in WE's list and never imported there. What they are stands beside the elements, or is said by the text. */
function ofText(text) {
  const names = text.match(/\b[A-Z]\w+/g) ?? [];
  for (const n of names) for (const f of [files.words, files.design]) { const s = exported(f, n); if (s) return read(checker.getDeclaredTypeOfSymbol(s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s)); }
  return { type: /=>/.test(text) ? 'handler' : /\[\]/.test(text) ? 'list' : ['number', 'boolean', 'string'].filter((t) => new RegExp(`\\b${t}\\b`).test(text)).join(' or ') || 'object' };
}
const ANY = ts.TypeFlags.Any | ts.TypeFlags.Unknown;
const named = (type, text) => {
  const said = type.flags & ANY ? undefined : read(type);
  return said && (said.type !== 'object' || text.includes('{')) ? said : ofText(text);
};

/** The properties for place and look that nearly every part takes: once, and not at each. */
const designProps = checker.getPropertiesOfType(checker.getDeclaredTypeOfSymbol(exported(files.design, 'DesignSystemProps')));
const design_ = new Map(designProps.map((p) => [p.name, read(typeOf(p, files.design))]));
/** What WE says of these is `any`, or a type of the browser's own. */
const UNSAID = {
  'input.maxlength': { type: 'number' }, 'textarea.maxlength': { type: 'number' }, 'number-input.max': { type: 'number' }, 'menu-item.label': { type: 'string' }, 'menu-item.value': { type: 'string' },
  'timestamp.relativeStyle': { type: 'string', choices: ['long', 'short', 'narrow'] },
};
const parts = {};
const INTERNAL = /^_|El$|Element$/;
/** In WE's types as events, and none: names of constants, fields of an event, and what parts tell each other. */
const NO_EVENT = new Set(['name', 'event', 'spoken', 'table-row-variant', 'tab-select', 'tree-item-open', 'tree-item-select', 'we-drag-begin']);
/**
 * What the elements say of themselves, asked in a page: the properties each has of its own (Lit keeps them, and which of them are its
 * inner state), and the names of the places in the code that draws it.
 */
async function ask() {
  const out = mkdtempSync(path.join(tmpdir(), 'parts-'));
  writeFileSync(`${out}/in.js`, `import '${primitives}/dist/index.js';`);
  const { build } = await import(createRequire(`${root}web/package.json`).resolve('vite'));
  await build({ configFile: false, root: `${root}web`, logLevel: 'error', define: { 'process.env.NODE_ENV': '"production"' }, build: { outDir: out, emptyOutDir: false, minify: false, rolldownOptions: { input: `${out}/in.js`, output: { format: 'iife', entryFileNames: 'out.js', codeSplitting: false } } } });
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ path: `${out}/out.js` });
    return await page.evaluate((tags) => Object.fromEntries(tags.map((tag) => {
      const it = customElements.get(tag);
      const above = Object.getPrototypeOf(it).elementProperties ?? new Map();
      const own = [...it.elementProperties].filter(([k, o]) => !o.state && above.get(k) !== o).map(([k]) => k);
      // And those with a reading and a writing of their own, which Lit does not know.
      const pairs = Object.entries(Object.getOwnPropertyDescriptors(it.prototype)).filter(([k, d]) => d.get && d.set && !it.elementProperties.has(k)).map(([k]) => k);
      return [tag, { own: [...own, ...pairs], slots: [...new Set([...it.toString().matchAll(/<slot\b[^>]*\bname="([\w-]+)"/g)].map((m) => m[1]))] }];
    })), [...elements.keys()]);
  } finally {
    await browser.close();
    rmSync(out, { recursive: true });
  }
}
const elements = new Map();
// `declare module 'solid-js'` of the types adds to Solid's own elements: one element's type is found by its key there.
(function walk(n) { if (ts.isPropertySignature(n) && ts.isStringLiteral(n.name) && n.name.text.startsWith('we-')) elements.set(n.name.text, checker.getTypeAtLocation(n)); else ts.forEachChild(n, walk); })(source(files.elements));
const asked = await ask();
for (const [tag, type] of elements) {
  const typed = checker.getPropertiesOfType(type);
  const { own, slots } = asked[tag];
  const text = (p) => p.valueDeclaration.type.getText().replace(/import\('[^']*'\)\./g, '');
  const mine = typed.filter((p) => own.includes(p.name) && !INTERNAL.test(p.name) && p.name !== 'styles' && !/^DesignSystemProps\b/.test(text(p)));
  parts[tag.slice(3)] = {
    kind: 'element',
    props: mine.map((p) => ({ name: p.name, ...(UNSAID[`${tag.slice(3)}.${p.name}`] ?? named(typeOf(p, files.elements), text(p))) })),
    // What any element of a page sends has the type of the page's own event.
    events: typed.filter((p) => p.name.startsWith('on:') && /\bCustomEvent\b/.test(text(p))).map((p) => p.name.slice(3)).filter((n) => !/^[A-Z_]+$/.test(n) && !NO_EVENT.has(n)),
    slots,
    design: typed.some((p) => design_.has(p.name) && !mine.includes(p)),
  };
}

function component(name, f) {
  const said = exported(f, name);
  const symbol = said.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(said) : said;
  const props = checker.getTypeAtLocation(symbol.valueDeclaration.parameters[0]);
  const out = { kind: 'solid', props: [], events: [], slots: [], design: false };
  for (const p of checker.getPropertiesOfType(props)) {
    const type = checker.getNonNullableType(typeOf(p, f));
    const where = p.declarations?.[0];
    // What every element of a page takes comes with the types of Solid, and is no word of the part.
    if (['children', 'class', 'styles', 'ref'].includes(p.name) || /\/solid-js\//.test(where?.getSourceFile().fileName ?? '')) continue;
    // Its own `gap` with words of its own is its own.
    if (design_.has(p.name) && !p.declarations?.some((d) => d.parent.name?.text === `${name}Props`)) out.design = true;
    else if (/^on[A-Z]/.test(p.name)) out.events.push(p.name[2].toLowerCase() + p.name.slice(3));
    else if (/\bJSX\.Element\b/.test(where?.type?.getText() ?? '')) out.slots.push(p.name);
    else out.props.push({ name: p.name, ...named(type, where?.type?.getText() ?? '') });
  }
  return out;
}
for (const s of checker.getExportsOfModule(checker.getSymbolAtLocation(source(files.components)))) {
  if (!/^[A-Z]/.test(s.name) || LEFT_OUT.includes(s.name)) continue;
  const real = s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s;
  if (real.valueDeclaration && ts.isFunctionDeclaration(real.valueDeclaration)) parts[s.name] = component(s.name, files.components);
}
for (const name of ['BlockComposer', 'BlockRenderer']) parts[name] = component(name, files.blocks);

for (const p of Object.values(parts)) { for (const k of ['props', 'events', 'slots']) if (p[k] && !p[k].length) delete p[k]; if (!p.design) delete p.design; }

const line = (o) => JSON.stringify(o);
const text = `{\n"about": "Made by scripts/describe-parts.mjs from the packages of WE. Do not change it by hand.",\n"shared": {\n${[...design_].map(([n, v]) => `${line(n)}: ${line(v)}`).join(',\n')}\n},\n"parts": {\n${Object.entries(parts).sort(([a], [b]) => a.localeCompare(b, 'en')).map(([n, v]) => `${line(n)}: ${line(v)}`).join(',\n')}\n}\n}\n`;
if (process.argv.includes('--check')) {
  if (readFileSync(OUT, 'utf8') !== text) { console.error('FAIL we.parts.json is not what the packages of WE say: node scripts/describe-parts.mjs'); process.exit(1); }
  console.log(`ok   we.parts.json is what the packages of WE say: ${Object.keys(parts).length} parts`);
} else {
  writeFileSync(OUT, text);
  console.log(`${Object.keys(parts).length} parts`);
}
