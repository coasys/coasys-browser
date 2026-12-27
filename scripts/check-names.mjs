/**
 * The browser's own code names no call of the executor, no shape and no interface: node scripts/check-names.mjs
 * Own code is `web/src` without its two adapters (`ad4m`, `node`), and `crates`. Views may say what they are FOR.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { counter } from './lib.mjs';
const root = new URL('..', import.meta.url).pathname;
const files = (dir) => readdirSync(`${root}${dir}`, { recursive: true }).filter((f) => /\.(ts|tsx|rs)$/.test(f)).map((f) => `${dir}/${f}`);
const own = [...files('web/src').filter((f) => !/^web\/src\/(ad4m|node|wasm)\//.test(f)), ...files('crates')];
const views = ['record', 'raw', 'bar', 'chat', 'call', 'canvas'].map((v) => `trees/${v}.tree`);
const methods = Object.keys(JSON.parse(readFileSync(`${root}web/src/node/map.json`, 'utf8')).methods);
// The shapes of the test spaces, and of the Coasys app.
const shapes = ['Topic', 'Message', 'Comment', 'Step', 'Person', 'Item', 'Loan', 'Observation', 'Perspective', 'TextBlock', 'CollectionBlock', 'TaskBlock', 'Conversation'];
const { ok, end } = counter();
const found = (list, words) => list.flatMap((f) => { const text = readFileSync(`${root}${f}`, 'utf8'); return words.filter((w) => text.includes(`'${w}'`) || text.includes(`"${w}"`) || text.includes(`\`${w}\``)).map((w) => `${f}: ${w}`); });
ok(`no call of the executor in ${own.length + views.length} files`, found([...own, ...views], methods).length === 0, found([...own, ...views], methods));
ok('no shape', found([...own.filter((f) => !/tests|examples/.test(f)), ...views], shapes).length === 0, found([...own.filter((f) => !/tests|examples/.test(f)), ...views], shapes));
const iris = own.filter((f) => /sdna\/|https?:\/\/[^\s'"`]*#/.test(readFileSync(`${root}${f}`, 'utf8')));
ok('no interface: which ones a view is FOR stands in the view', iris.length === 0, iris);
const through = own.filter((f) => !/main\.tsx$/.test(f) && /from '[^']*\/(ad4m|node)\//.test(readFileSync(`${root}${f}`, 'utf8')));
ok('and none of it goes to an adapter past the port: only the page itself sets them up', through.length === 0, through);
end();
