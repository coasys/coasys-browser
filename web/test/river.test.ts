import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { type Dna, type Flow, riverOf, signOf, wayOf, wide } from '../src/river/river';
import { flowWords } from '../src/kinds/names';
import { sets } from './river-sets';

const flow = (states: string, steps: string): Flow => ({ name: 'F', of: 'K', states: states.split(' '), steps: steps.split(' ').filter(Boolean).map((s) => ({ name: s, from: s.split('>')[0]!, to: s.split('>')[1]!, needs: 1 })) });
/** Every number of it is one: no way, no place and no size is lost. */
const sound = (d: object, what: string): void => { const look = (v: unknown): void => { if (typeof v === 'number') assert.ok(Number.isFinite(v), what); else if (typeof v === 'string') assert.doesNotMatch(v, /NaN|undefined|Infinity/, what); else if (v && typeof v === 'object') Object.values(v).forEach(look); }; look(d); };
const whole = (dna: Dna, w: number, what: string) => {
  const d = riverOf(dna, w);
  sound(d, what);
  const x = [...d.ribs.flatMap((r) => [r.from.x, r.to.x]), ...d.dots.map((o) => o.x)];
  assert.ok(x.every((v) => v > -2 && v < w + 2), `${what}: over the edge`);
  // Everything has its place: a kind or a flow that is nowhere would be a lie about the space.
  const words = new Set(d.words.map((t) => t.text));
  for (const f of dna.flows) assert.ok(words.has(flowWords(f.name)), `${what}: ${f.name} is not there`);
  for (const k of dna.kinds) assert.ok(words.has(k.label), `${what}: ${k.label} is not there`);
  // Downwards, on a phone: every kind, flow and state has its words there too.
  const down = riverOf(dna, 358, true);
  sound(down, `${what}, downwards`);
  const said = down.words.map((t) => t.text).join(' ');
  for (const f of dna.flows) assert.ok(said.includes(flowWords(f.name)), `${what}, downwards: ${f.name} is not there`);
  for (const k of dna.kinds) assert.ok(said.includes(k.label), `${what}, downwards: ${k.label} is not there`);
  if (dna.kinds.length) sound(signOf(dna), `${what}, its sign`);
  return d;
};

test('one module on a wide page still names every state', () => {
  // DnaMap draws one module narrower than the river box, then the picture grows to the window. 1360 is that box on a 1440 page.
  const box = 1360;
  const big = Math.min(1.5, Math.max(1, box / 900));
  const w = Math.max(600, box / big);
  const dna = sets('today').find((s) => s.key === 'affairs')!.dna;
  const said = riverOf(dna, w).words.filter((t) => t.spot === 'state').map((t) => t.text);
  for (const f of dna.flows) for (const state of f.states) assert.ok(said.includes(state), `${state} is missing at width ${Math.round(w)}`);
});

test('every set is drawn whole, with and without what its maker says of it, and twice the same', () => {
  for (const way of ['today', 'author'] as const) for (const s of sets(way)) {
    const d = whole(s.dna, 1360, `${way} ${s.key}`);
    assert.deepEqual(riverOf(s.dna, 1360), d);
    const words = d.words.map((t) => t.text);
    if (s.key !== 'together') for (const f of s.dna.flows) for (const state of f.states) assert.ok(words.includes(state), `${way} ${s.key}: the state ${state} is not there`);
  }
});

test('the main way: the longest forward, whatever order the states are said in, and what does not fit a river is known', () => {
  const way = (states: string, steps: string) => { const w = wayOf(flow(states, steps)); return [w.how, w.main.join(' '), w.sides.map((s) => s.name).join(' ')]; };
  assert.deepEqual(way('open doing done', 'open>doing doing>open doing>done done>open'), ['river', 'open doing done', '']);
  assert.deepEqual(way('raised talked agreed parked', 'raised>talked raised>agreed talked>agreed raised>parked talked>parked parked>talked'), ['river', 'raised talked agreed', 'parked']);
  assert.deepEqual(way('planned home going', 'planned>going going>home'), ['river', 'planned going home', '']);
  assert.deepEqual(way('a b c', 'a>b b>c c>a'), ['ring', 'a b c', '']);
  assert.equal(way('a b c', '')[0], 'steps');
  assert.equal(way('a b c', '*>c')[0], 'steps');
});

test('what a flow says it gives joins it to the next, and what it does not say joins nothing of the same kind', () => {
  const pieces = (way: 'today' | 'author', key: string) => riverOf(sets(way).find((s) => s.key === key)!.dna).pieces;
  assert.deepEqual(pieces('today', 'affairs-flows').map((p) => p.of.length), [1, 1]);
  assert.deepEqual(pieces('author', 'affairs-flows').map((p) => p.of), [['Break down', 'Make it true']]);
  assert.deepEqual(pieces('author', 'affairs-flows')[0]!.guesses, []);
  assert.ok(pieces('author', 'twelve').every((p) => p.of.length === 1));
});

test('any DNA gets a drawing: 600 that chance made', () => {
  let seed = 7;
  const dice = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  for (let i = 0; i < 600; i++) {
    const names = Array.from({ length: 1 + dice(7) }, (_, k) => `K${k}`);
    const some = () => names[dice(names.length)]!;
    const kinds = names.map((name, k) => ({ name, label: `kind ${k}`, hue: k * 50, relations: Array.from({ length: dice(3) }, (_, r) => ({ name: `r${r}`, ...(dice(4) ? { to: some() } : {}), many: !dice(2) })) }));
    const flows = Array.from({ length: dice(6) }, (_, k): Flow => {
      const states = Array.from({ length: dice(8) }, (_, s) => `s${s}`);
      return { name: `flow ${k}`, of: some(), states, steps: Array.from({ length: states.length ? dice(12) : 0 }, (_, s) => ({ name: `t${s}`, from: dice(12) ? states[dice(states.length)]! : '*', to: states[dice(states.length)]!, needs: 1 + dice(3) })), ...(dice(2) ? { gives: Array.from({ length: 1 + dice(2) }, some) } : {}), ...(dice(2) ? { many: (['in', 'out', 'both'] as const)[dice(3)]! } : {}) };
    });
    whole({ kinds, flows }, 1360, `number ${i}`);
  }
});

test('the program knows no kind and no set by its name', () => {
  const code = ['river/river.ts', 'river/paint.tsx', 'dna/modules.ts', 'dna/dna-board.tsx'].map((f) => readFileSync(`${process.cwd()}/web/src/${f}`, 'utf8')).join('\n');
  const names = sets('today').flatMap((s) => [...s.dna.kinds.map((k) => k.name), ...s.dna.flows.filter((f) => /\s|[a-z][A-Z]/.test(f.name)).map((f) => f.name)]);
  for (const n of new Set(names)) assert.doesNotMatch(code, new RegExp(`['"\`]${n}['"\`]`), n);
});

test('a small picture of a set: what divides, what joins, what goes round, and what stands still', () => {
  const sign = (way: 'today' | 'author', key: string) => signOf(sets(way).find((s) => s.key === key)!.dna);
  assert.deepEqual([sign('author', 'affairs-flows')].map((s) => s.how === 'river' && [s.cols[0], Math.max(...s.cols), s.cols.at(-1)]), [[1, 3, 1]]);
  const plain = signOf({ kinds: [{ name: 'K', label: 'k', hue: 10, relations: [] }], flows: [flow('a b c', 'a>b b>c')] });
  assert.deepEqual(plain, { how: 'river', cols: [1, 1, 1], hues: [10, 10, 10] });
  assert.equal(signOf({ kinds: [{ name: 'K', label: 'k', hue: 10, relations: [] }], flows: [flow('a b c', 'a>b b>c c>a')] }).how, 'ring');
  assert.deepEqual(signOf({ kinds: [{ name: 'K', label: 'k', hue: 10, relations: [{ name: 'on', to: 'L', many: false }] }, { name: 'L', label: 'l', hue: 90, relations: [] }], flows: [] }), { how: 'still', hues: [10, 90], ties: [[0, 1]] });
});

test('things of the space stand over the stretch they are in, and how many more there are is said', () => {
  const real = (n: number, some: string[]) => ({ n, some: some.map((name) => ({ id: name, name, css: 'red' })) });
  const f = { ...flow('a b c d', 'a>b b>c a>d'), here: { a: real(40, ['one', 'two']), c: real(1, ['three']), d: real(5, ['four']) } };
  const dna: Dna = { kinds: [{ name: 'K', label: 'k', hue: 10, relations: [] }], flows: [f] };
  for (const down of [false, true]) {
    const d = riverOf(dna, down ? 358 : 900, down);
    assert.deepEqual(d.things.map((t) => t.text), ['one', 'two', '+38', 'three']);
    assert.deepEqual(d.things.map((t) => t.id), ['one', 'two', undefined, 'three']);
    assert.ok(d.words.some((w) => w.text === 'd  5'), 'a state beside the way says its number');
    const seen = new Set(d.things.map((t) => `${Math.round(t.x)} ${Math.round(t.y)}`));
    assert.equal(seen.size, 4, 'none stands on another');
    assert.ok(d.things.every((t) => t.y > 0 && t.y < d.h && t.x + t.most <= d.w + 1));
    // Not on a word either.
    for (const t of d.things) for (const w of d.words) if (w.at === 'start') assert.ok(Math.abs(t.y - w.y) >= 14 || t.x + 17 + wide(t.text, 14) < w.x || w.x + wide(w.text, w.size) < t.x, `${t.text} on ${w.text}`);
  }
  assert.ok(riverOf({ ...dna, flows: [{ ...f, steps: [{ name: 'x', from: '*', to: 'c', needs: 1 }] }] }, 900).words.some((w) => w.text === 'a  40'), 'plain steps say how many');
});
