/**
 * About forty states of affairs in four levels, as a team would write them of this browser, for the checks of the map. The kinds have the
 * form We gives them (`soa://`): a state names all that it requires, and says how it stands as one of a few words.
 */
import { createRequire } from 'node:module';
const { SHACLShape } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');

/** `[sentence, how it stands, what it requires]` */
const GOAL = ['A small team plans its week in the browser', 'red', [
  ['A new place can be begun by anybody', 'red', [
    ['An empty place says what one can do there', 'green'],
    ['Sets of kinds can be taken with one press', 'yellow'],
    ['Whoever has the link is in after a few seconds', 'green'],
  ]],
  ['The map can be read', 'red', [
    ['Every state has its name', 'yellow', [['No name lies on another one', 'yellow'], ['A long name has as many lines as it needs', 'green']]],
    ['The tree has lines', 'green'],
    ['Loose notes wait at the edge', 'yellow'],
    ['Five thousand things move without a jerk', 'purple'],
  ]],
  ['One sees how things stand', 'red', [
    ['The colour of a goal comes from what is below it', 'yellow', [['Work that never ends is not counted', 'green'], ['A goal is called true by a person', 'red']]],
    ['A colour is set with one press', 'yellow'],
    ['The list says the same as the map', 'green'],
  ]],
  ['Talking and writing happen in one place', 'red', [
    ['A call begins where one is', 'green'],
    ['What is said becomes a suggestion', 'red', [['It stands under the state it belongs to', 'red'], ['Nothing is kept that nobody pressed', 'green'], ['It comes while one still talks about it', 'yellow']]],
    ['A call is one line in the talk', 'yellow'],
  ]],
  ['Writing a tree needs no mouse', 'yellow', [
    ['Enter opens the next line', 'yellow'],
    ['Tab goes one deeper', 'red'],
  ]],
  ['Everybody knows who does what', 'red', [
    ['A face stands on what somebody took', 'red', [['Taking it is one press', 'yellow'], ['Giving it back is one press too', 'yellow']]],
    ['What nobody took can be filtered', 'green'],
  ]],
  ['It works on a phone', 'red', [
    ['The tree can be read with one hand', 'yellow'],
    ['A state can be written on the way', 'red', [['The keyboard does not hide the line', 'red'], ['What was typed is kept without a connection', 'red']]],
  ]],
  ['Nothing is lost', 'purple'],
]];
/** Each with its number, what it requires, and how deep it is. */
export const STATES = [];
(function walk([title, status, below = []], deep) {
  const it = { id: `soa${STATES.length}`, title, status, deep, needs: [] };
  STATES.push(it);
  for (const b of below) it.needs.push(walk(b, deep + 1));
  return it.id;
})(GOAL, 0);
export const NOTES = ['If the sets are not ready in time we begin with one', 'Ask those who use a screen reader'];
const COLOURS = [['green', 'green, it is true'], ['yellow', 'yellow, about a day of work'], ['red', 'red, not true yet'], ['purple', 'purple, it goes on']];

/** The same as a place that lives in the page. `more`: records and kinds of others beside it. */
export const place = (name, { states = STATES, notes = [], more = '', kinds = '' } = {}) => `NEIGHBOURHOOD ${name}
  NAME "Week plan"
  ADDRESS "neighbourhood://${name}"
  DNA
    MAY ( VALUE create, VALUE edit, VALUE delete, VALUE place )
    SHAPE
      NAME StateOfAffair
      LABEL "state of affairs"
      ICON flag
      COLOUR 140
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      PROPERTY ( NAME status, TYPE string, ONE_OF ( ${COLOURS.map(([v, l]) => `VALUE ${v} ( LABEL "${l}" )`).join(', ')} ) )
      PROPERTY ( NAME assignee, TYPE string )
      RELATION ( NAME requires, SHAPE StateOfAffair, MANY )
    SHAPE
      NAME Slip
      LABEL "note"
      ICON note
      COLOUR 45
      PROPERTY ( NAME text, TYPE string, REQUIRED )
      RELATION ( NAME about )
    SHAPE
      NAME Meeting
      LABEL "call"
      ICON phone
      IS "https://coasys.org/sdna/talk#CallShape"
      PROPERTY ( NAME started, TYPE time, ANCHOR "https://coasys.org/sdna/talk#Call.started" )
      RELATION ( NAME place )
${kinds}  GROUP
    OF StateOfAffair
${states.map((s, i) => `    RECORD ${s.id} ( title "${s.title}"${s.status ? `, status ${s.status}` : ''}${s.needs.length ? `, GROUP ( NAME requires, ${s.needs.map((n) => `REF <${n}>`).join(', ')} )` : ''}, AT 2026-12-0${1 + Math.floor(i / 1440)}T${String(Math.floor(i / 60) % 24).padStart(2, '0')}:${String(i % 60).padStart(2, '0')} )`).join('\n')}
${notes.length ? `  GROUP\n    OF Slip\n${notes.map((t, i) => `    RECORD slip${i} ( text "${t[0]}"${t[1] ? `, about <${t[1]}>` : ''}, AT 2026-12-20T10:0${i} )`).join('\n')}\n` : ''}${more}`;

/** So many states in four levels, for the clock. */
export const many = (n) => { const list = Array.from({ length: n }, (_, i) => ({ id: `m${i}`, title: `State ${i} is so and everybody sees it`, status: ['green', 'yellow', 'red', 'purple', 'yellow'][(i * 7) % 5], needs: [] })); const [a, b] = [9, 9 + Math.round(n / 12)]; for (let i = 1; i < n; i++) list[i <= a ? 0 : i <= b ? 1 + (i % a) : a + 1 + ((i * 31) % (b - a))].needs.push(`m${i}`); return list; };

const XSD = 'http://www.w3.org/2001/XMLSchema#';
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const link = (action, predicate) => [{ action, source: 'this', predicate, target: 'value' }];
const text = (path, name, more = {}) => ({ path, name, datatype: `${XSD}string`, max_count: 1, writable: true, setter: link('setSingleTarget', path), ...more });
const refs = (path, name, target, many) => ({ path, name, node_kind: 'IRI', relation_kind: many ? 'hasMany' : 'hasOne', ...(many ? {} : { max_count: 1 }), ...(target ? { target_class_name: target } : {}), adder: link('addLink', path), remover: link('removeLink', path) });
const made = (cls, properties, hint) => { const flag = { source: 'this', predicate: RDF, target: cls }; return SHACLShape.fromJSON({ target_class: cls, ...(hint ? { interpretation_hint: hint } : {}), properties: [{ path: RDF, name: 'type', has_value: cls, min_count: 1, max_count: 1 }, ...properties], constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }] }); };
export const SOA = 'we://bundle/project-management/StateOfAffair';
export const SLIP = 'soa://Slip';
/** The kinds as a node has them. We's state has more links to its own kind than the one that makes the tree. */
export const shapes = (hints = {}) => [
  made(SOA, [text('soa://title', 'title', { min_count: 1, identity: true }), text('soa://status', 'status', { in: COLOURS.map(([value, label]) => ({ value, label })) }), text('soa://description', 'description'), refs('soa://rel_blocks', 'blocks', 'StateOfAffair', true), refs('soa://rel_requires', 'requires', 'StateOfAffair', true), refs('soa://rel_similar', 'similar', 'StateOfAffair', true)], hints.state),
  made(SLIP, [text('soa://text', 'text', { min_count: 1, identity: true }), refs('soa://about', 'about')], hints.note),
];
/** All of it as writes for a node: the lowest first, so that each names what is there. */
export const writes = (states = STATES) => [...states].reverse().map((s) => ({ op: 'create', class: SOA, id: `soa://${s.id}`, values: { title: s.title, status: s.status, ...(s.needs.length ? { requires: s.needs.map((n) => `soa://${n}`) } : {}) } }));
