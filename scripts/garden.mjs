/** A garden to be ready for spring: a goal and twenty states below it, as a team would write them. Made up. For `check-suggest.mjs` and `count-suggest.mjs`. */
import { SOA } from './affairs.mjs';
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
export const alone = (...titles) => titles.map((title) => ({ class: S, title }));
/** All of an answer, as the engine wants it: what is new is named by its number in it. */
export const answer = (...parts) => { const all = parts.flat(); return JSON.stringify(all.map((x) => (x.requires ? { ...x, requires: x.requires.map((t) => `new:${S}:${all.findIndex((y) => y.title === t) + 1}`) } : x))); };
