/**
 * Writes down what WE's parts take: web/src/components/libraries/we.parts.json, which is checked in.
 *
 *   node scripts/describe-parts.mjs            writes it, after a new pin of WE in scripts/setup.sh
 *   node scripts/describe-parts.mjs --check    exit 1 when the file is not what WE's packages say
 *
 * The small elements come from WE's own list (3-primitives/custom-elements.json), which says what of an element is public. The larger
 * parts come from their TypeScript types. Which words a property can have is read from the types for both. The sentences about the
 * parts are ours and stand in `we.list.ts`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const root = new URL('..', import.meta.url).pathname;
const ts = createRequire(`${root}web/package.json`)('typescript');
const design = `${root}.we/packages/design-system`;
const OUT = `${root}web/src/components/libraries/we.parts.json`;
/** Not for a view: only for looking for a fault in WE itself. */
const LEFT_OUT = ['RerenderLog'];
/** More words than this are a scale or a palette, and nobody reads them one by one. */
const MOST = 24;

const files = {
  elements: `${design}/3-primitives/dist/types/solid/index.d.ts`,
  components: `${design}/4-components/dist/solid/index.d.ts`,
  blocks: `${root}.we/packages/block-system/frameworks/solid/dist/index.d.ts`,
  design: `${design}/types/src/index.ts`,
  words: `${design}/3-primitives/src/types.ts`,
};
const program = ts.createProgram(Object.values(files), {
  target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.Preserve, jsxImportSource: 'solid-js',
  strict: true, noEmit: true, skipLibCheck: true, allowImportingTsExtensions: true, types: [],
});
const checker = program.getTypeChecker();
const source = (f) => program.getSourceFile(f) ?? (() => { throw new Error(`not there: ${f}. Is WE built? scripts/setup.sh`); })();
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
/** In WE's list of events, and none: names of constants, fields of an event, and what parts tell each other. */
const NO_EVENT = new Set(['name', 'event', 'spoken', 'table-row-variant', 'tab-select', 'tree-item-open', 'tree-item-select', 'we-drag-begin']);
const intrinsic = (() => {
  // `declare module 'solid-js'` of the list adds to Solid's own elements: one element's type is found by its key there.
  const found = new Map();
  const walk = (n) => { if (ts.isPropertySignature(n) && ts.isStringLiteral(n.name) && n.name.text.startsWith('we-')) found.set(n.name.text, checker.getTypeAtLocation(n)); else ts.forEachChild(n, walk); };
  walk(source(files.elements));
  return found;
})();
const manifest = JSON.parse(readFileSync(`${design}/3-primitives/custom-elements.json`, 'utf8'));
for (const [d, file] of manifest.modules.flatMap((m) => m.declarations.map((d) => [d, m.path])).filter(([d]) => d.tagName)) {
  const type = intrinsic.get(d.tagName);
  if (!type) throw new Error(`${d.tagName} is in WE's list and not in its types`);
  const typed = new Map(checker.getPropertiesOfType(type).map((p) => [p.name, p]));
  const fields = d.members.filter((m) => m.kind === 'field' && !m.static && !m.inheritedFrom && !m.privacy && !m.readonly && !INTERNAL.test(m.name));
  parts[d.tagName.slice(3)] = {
    kind: 'element',
    props: fields.map((m) => ({ name: m.name, ...(UNSAID[`${d.tagName.slice(3)}.${m.name}`] ?? (typed.has(m.name) ? named(typeOf(typed.get(m.name), files.elements), m.type?.text ?? '') : ofText(m.type?.text ?? 'string'))) })),
    events: [...new Set((d.events ?? []).map((e) => e.name).filter((n) => n && !/^[A-Z_]+$/.test(n) && !NO_EVENT.has(n)))],
    // The list does not name the places for children, so they are read where they are drawn. One file can have several elements.
    slots: [...new Set([...readFileSync(`${design}/3-primitives/${file}`, 'utf8').matchAll(/<slot\b[^>]*\bname="([\w-]+)"/g)].map((m) => m[1]))],
    design: [...typed.keys()].some((n) => design_.has(n) && !fields.some((m) => m.name === n)),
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
