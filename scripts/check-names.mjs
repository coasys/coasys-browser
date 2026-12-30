/**
 * The browser's own code names no call of the executor, no shape and no interface: node scripts/check-names.mjs
 * Own code is `web/src` without its two adapters (`ad4m`, `node`), and `crates`. Views may say what they are FOR.
 * And WE is imported through a few named files, each for one thing: the first part, and with `--we` the only one.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { counter } from './lib.mjs';
const root = new URL('..', import.meta.url).pathname;
const files = (dir) => readdirSync(`${root}${dir}`, { recursive: true }).filter((f) => /\.(ts|tsx|rs)$/.test(f)).map((f) => `${dir}/${f}`);
const own = [...files('web/src').filter((f) => !/^web\/src\/(ad4m|node|machine|wasm)\//.test(f)), ...files('crates')];
const views = ['record', 'raw', 'bar', 'chat', 'call', 'callbar', 'canvas'].map((v) => `trees/${v}.tree`);
const methods = Object.keys(JSON.parse(readFileSync(`${root}web/src/node/map.json`, 'utf8')).methods);
// The shapes of the test spaces, and of the Coasys app.
const shapes = ['Topic', 'Message', 'Comment', 'Step', 'Person', 'Item', 'Loan', 'Observation', 'Perspective', 'TextBlock', 'CollectionBlock', 'TaskBlock', 'Conversation'];
/** The kinds, flows and fields of the spaces that are nothing but a tree: the browser may know none of them. */
const trees = ['notes', 'hall', 'shelf'].map((n) => readFileSync(`${root}trees/data/${n}.tree`, 'utf8'));
const words = [...new Set(trees.flatMap((t) => [...t.matchAll(/^    (?:SHAPE|FLOW)\n +NAME (\w+)/gm), ...t.matchAll(/^ +(?:STATE|TRANSITION) \( NAME "?([\w ]+)"?/gm)].map((m) => m[1])))];
const spaces = trees.map((t) => /^\w+ (\w+)$/m.exec(t)[1]);
const { ok, end } = counter();

// ---- what comes from WE, and through which files ----
/** By what each is for: parts, theming, the functions of an expression. Nothing else of the page imports WE. The identity window (`desktop/identity`) is a page of its own, built from WE's. */
const DOORS = ['web/src/components/libraries/we.ts', 'web/src/appearance/we-theme.ts', 'web/src/engine/we-functions.ts'];
/** The types of what has none, for the compiler alone. */
const TYPES = 'web/src/env.d.ts';
const page = ['web/src', 'desktop'].flatMap((d) => readdirSync(`${root}${d}`, { recursive: true }).map((f) => `${d}/${f}`)).filter((f) => /\.(m?[jt]sx?|css|html)$/.test(f) && !/\/(node_modules|dist[\w-]*|out|wasm)\/|^desktop\/(identity\/|vite\.identity|test\/)/.test(f) && f !== TYPES);
const WE = /(?:@we\/|@we-src\b|(?<![\w/])\.we\/|\/\.we\/)[\w./-]*/g;
const loose = page.filter((f) => !DOORS.includes(f)).flatMap((f) => [...readFileSync(`${root}${f}`, 'utf8').matchAll(WE)].map((m) => `${f}: ${m[0].replace(/^\//, '')}`));
ok(`WE is imported by ${DOORS.length} files of the page, and by no other`, loose.length === 0, loose);
if (process.argv.includes('--we')) end();

const found = (list, words) => list.flatMap((f) => { const text = readFileSync(`${root}${f}`, 'utf8'); return words.filter((w) => text.includes(`'${w}'`) || text.includes(`"${w}"`) || text.includes(`\`${w}\``)).map((w) => `${f}: ${w}`); });
ok(`no call of the executor in ${own.length + views.length} files`, found([...own, ...views], methods).length === 0, found([...own, ...views], methods));
ok('no shape', found([...own.filter((f) => !/tests|examples/.test(f)), ...views], shapes).length === 0, found([...own.filter((f) => !/tests|examples/.test(f)), ...views], shapes));
ok(`nothing of the test spaces: none of their ${words.length} kinds, flows, states and steps`, found([...own.filter((f) => !/tests|examples/.test(f)), ...views], words).length === 0, found([...own.filter((f) => !/tests|examples/.test(f)), ...views], words));
ok('and which spaces there are only the scenario says', found(own.filter((f) => !/scenario\.ts$/.test(f)), spaces).length === 0, found(own.filter((f) => !/scenario\.ts$/.test(f)), spaces));
const iris = own.filter((f) => /sdna\/|https?:\/\/[^\s'"`]*#/.test(readFileSync(`${root}${f}`, 'utf8')));
ok('no interface: which ones a view is FOR stands in the view', iris.length === 0, iris);
const through = own.filter((f) => !/main\.tsx$/.test(f) && /from '[^']*\/(ad4m|node|machine)\//.test(readFileSync(`${root}${f}`, 'utf8')));
// What a node has is in its description, and the steps of the first run in a tree of the machine.
const things = Object.keys(JSON.parse(readFileSync(`${root}web/src/node/description.json`, 'utf8')).inside).filter((w) => !shapes.includes(w));
ok(`no thing of a node: none of its ${things.length} lists is named`, found(own.filter((f) => !/tests|examples/.test(f)), things).length === 0, found(own.filter((f) => !/tests|examples/.test(f)), things));
const host = readdirSync(`${root}desktop/electron`).filter((f) => f.endsWith('.js') && f !== 'node.js' && f !== 'main.js').map((f) => `desktop/electron/${f}`);
// The executor has no call to name a model, so the program around it brings the one a person chose, with these and no others.
const bringing = ['ai.localInstall', 'ai.localStart', 'ai.localStatus', 'ai.localStop', 'ai.setDefaultModel'].map((m) => `desktop/electron/models.js: ${m}`);
const called = found(host, methods).filter((f) => !bringing.includes(f));
ok('nor a call in what carries the program, but where it starts the node, brings a chosen model and asks before it ends', called.length === 0, called);
ok('and none of it goes to an adapter past the port: only the page itself sets them up', through.length === 0, through);
end();
