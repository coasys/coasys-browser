/** A garden to be ready for spring: a goal and twenty states below it, as a team would write them. Made up. For `check-suggest.mjs` and `count-suggest.mjs`. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { SOA } from './affairs.mjs';
const { SHACLShape } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
export const GARDEN = ['The garden is ready for spring', 'red', [
  ['The hedge is thick and green', 'red', [['There are enough young plants', 'red'], ['The soil along the wall is loose', 'yellow'], ['Birds can nest in it', 'green']]],
  ['The gate opens and closes', 'yellow', [['The hinges are new', 'yellow'], ['Nobody trips over the step', 'green']]],
  ['Water reaches every bed', 'red', [['The rain barrel has no leak', 'red'], ['The hose is long enough', 'green'], ['Nobody carries cans in July', 'purple']]],
  ['Everybody knows when to come', 'yellow', [['There is a list for the Saturdays', 'yellow'], ['New neighbours get a letter', 'red']]],
  ['The shed is tidy', 'yellow', [['Every tool has its hook', 'yellow'], ['The mower starts', 'green']]],
  ['Children have a corner of their own', 'red', [['The sand is clean', 'yellow'], ['The swing holds two', 'red']]],
]];
/** As writes for a node, the lowest first. */
export const OPS = [];
(function walk([title, status, below = []]) {
  const needs = below.map(walk);
  const id = `soa://g${OPS.length}`;
  OPS.push({ op: 'create', class: SOA, id, values: { title, status, ...(needs.length ? { requires: needs } : {}) } });
  return id;
})(GARDEN);
export const idOf = (title) => OPS.find((o) => o.values.title === title).id;
const S = 'StateOfAffair';
/** What a model finds below a state: with a colour it has no business to say. */
export const under = (up, ...titles) => [...titles.map((title) => ({ class: S, title, status: 'green' })), { class: S, id: idOf(up), title: up, requires: titles }];
/** One that names the state it belongs to as if that were below it: small models take the word the wrong way round. */
export const turned = (up, title) => [{ class: S, title, requires: [idOf(up)] }];
export const alone = (...titles) => titles.map((title) => ({ class: S, title }));
/** All of an answer, as the engine wants it: what is new is named by its number in it. */
export const answer = (...parts) => { const all = parts.flat(); return JSON.stringify(all.map((x) => (x.requires ? { ...x, requires: x.requires.map((t) => (/^soa:/.test(t) ? t : `new:${S}:${all.findIndex((y) => y.title === t) + 1}`)) } : x))); };

const XSD = 'http://www.w3.org/2001/XMLSchema#';
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
/** The kind of a set as it is in `trees/bundles`, with its words for the model: what somebody has who takes that set (`web/src/ad4m/dna.ts`). */
export function ofSet(set) {
  const text = readFileSync(new URL(`../trees/bundles/${set}.tree`, import.meta.url), 'utf8');
  const said = (line, word) => new RegExp(`\\b${word} "((?:[^"\\\\]|\\\\.)*)"`).exec(line)?.slice(1).map((t) => JSON.parse(`"${t}"`))[0];
  const cls = /\n    ADDRESS "([^"]+)"/.exec(text)[1];
  const link = (action, predicate) => [{ action, source: 'this', predicate, target: 'value' }];
  let named = false;
  const properties = [...text.matchAll(/\n    (PROPERTY|RELATION) \( NAME (\w+)([^\n]*)/g)].map(([, kind, name, rest]) => {
    const path = said(rest, 'ANCHOR') ?? `${cls}.${name}`;
    const many = /, MANY\b/.test(rest);
    const base = { path, name, interpretation_hint: said(rest, 'MODEL') ?? said(rest, 'WHAT_FOR'), ...(/, REQUIRED\b/.test(rest) ? { min_count: 1 } : {}), ...(many ? {} : { max_count: 1 }) };
    const to = /SHAPE (\w+)/.exec(rest)?.[1];
    if (kind === 'RELATION') return { ...base, node_kind: 'IRI', relation_kind: many ? 'hasMany' : 'hasOne', ...(to ? { target_class_name: to } : {}), adder: link('addLink', path), remover: link('removeLink', path) };
    const options = [...rest.matchAll(/VALUE (\w+) \( LABEL "([^"]+)"[^)]*\)/g)].map(([, value, label]) => ({ value, label }));
    const first = !named && !options.length;
    named ||= first;
    return { ...base, ...(first ? { identity: true } : {}), datatype: `${XSD}string`, writable: true, ...(options.length ? { in: options } : {}), setter: link('setSingleTarget', path) };
  });
  const flag = { source: 'this', predicate: RDF, target: cls };
  return SHACLShape.fromJSON({ target_class: cls, interpretation_hint: said(/\n    MODEL [^\n]*/.exec(text)?.[0] ?? '', 'MODEL') ?? said(/\n    WHAT_FOR [^\n]*/.exec(text)[0], 'WHAT_FOR'), properties: [{ path: RDF, name: 'type', has_value: cls, min_count: 1, max_count: 1 }, ...properties], constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }] });
}
