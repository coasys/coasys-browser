/** A made-up garden street that holds four of our sets, a kind of its own and things in all of them, for `check-modules.mjs` and its pictures. */
import { readFileSync } from 'node:fs';
const read = (k) => readFileSync(new URL(`../trees/bundles/${k}.tree`, import.meta.url), 'utf8');
/** What a set has below its head, as a place says it. */
const dnaOf = (k) => { const lines = read(k).split('\n').filter((l) => !/^\s*#/.test(l)); const from = lines.findIndex((l) => /^  (SHAPE|FLOW)\b/.test(l)); return lines.slice(from).filter(Boolean).map((l) => `  ${l}`).join('\n'); };
const at = (i) => `2026-12-${String(1 + (i % 27)).padStart(2, '0')}T${String(8 + (i % 11)).padStart(2, '0')}:00:00.000Z`;
const PEOPLE = ['mira', 'tomas', 'asha', 'lev'];
const rows = (of, list) => `  GROUP\n    OF ${of}\n${list.map((r, i) => `    RECORD ${r.id} ( ${r.is}, BY did:x:${PEOPLE[i % 4]}, AT ${at(i * 5)} )`).join('\n')}`;
const TASKS = ['Mend the garden hose', 'Order new hinges', 'Paint the bench', 'Sort the seed box', 'Sweep the yard', 'Sharpen the shears', 'Borrow a ladder', 'Turn the compost', 'Buy string', 'Call the school', 'Clean the rain barrel', 'Label the beds'];
/** The two flows State of affairs is meant to have. */
const AFFAIRS = `    FLOW
      NAME "Break down"
      FOR StateOfAffair
      GIVES StateOfAffair
      MANY out
      SAYS "A big wish becomes parts one can check"
      STATE ( NAME uncertain )
      STATE ( NAME "in parts" )
      STATE ( NAME "small enough" )
      TRANSITION ( NAME "break it down", FROM uncertain, TO "in parts" )
      TRANSITION ( NAME "small enough", FROM "in parts", TO "small enough" )
    FLOW
      NAME "Make it true"
      FOR StateOfAffair
      GIVES StateOfAffair
      MANY in
      SAYS "When all parts are true, the wish is"
      STATE ( NAME "not yet" )
      STATE ( NAME begun )
      STATE ( NAME true )
      TRANSITION ( NAME begin, FROM "not yet", TO begun )
      TRANSITION ( NAME "it is true", FROM begun, TO true )`;
export const garden = ({ sets = ['affairs', 'decisions', 'tasks'], many = 41, own = true, flows = false, may = 'VALUE create, VALUE edit, VALUE place, VALUE delete, VALUE dna' } = {}) => `NEIGHBOURHOOD garden
  NAME "Garden street"
  WHAT_FOR "The gardens of our street, and who looks after what"
  COLOUR 140
  ME did:x:me
${PEOPLE.map((p) => `  MEMBER did:x:${p} ( NAME "${p.replace(/^./, (c) => c.toUpperCase())}" )`).join('\n')}
  DNA
    MAY ( ${may} )
${sets.map(dnaOf).join('\n')}
${flows ? AFFAIRS : ''}
${own ? `    SHAPE
      NAME Bed
      ADDRESS "garden://Bed"
      LABEL "bed"
      WHAT_FOR "A piece of ground somebody looks after"
      ICON plant
      COLOUR 45
      PROPERTY ( NAME name, TYPE string, REQUIRED )
      PROPERTY ( NAME sun, TYPE string, ONE_OF ( VALUE shade, VALUE half, VALUE full ) )
    SHAPE
      NAME Plant
      ADDRESS "garden://Plant"
      LABEL "plant"
      WHAT_FOR "Something green that needs water"
      ICON plant
      COLOUR 70
      PROPERTY ( NAME name, TYPE string, REQUIRED )
      RELATION ( NAME bed, SHAPE Bed )` : ''}
${[
  sets.includes('affairs') && rows('StateOfAffair', [['s0', 'The garden is ready for spring', '', '<s1>, <s2>'], ['s1', 'Water reaches every bed', '', '<s3>, <s4>'], ['s2', 'The gate closes', 'yellow', '<s5>'], ['s3', 'The barrel holds water', 'green'], ['s4', 'The hose is long enough', 'red'], ['s5', 'The hinges are new', 'yellow'], ['s6', 'Everybody has a key', 'red']].map(([id, title, status, requires]) => ({ id, is: `title "${title}"${status ? `, status ${status}` : ''}${requires ? `, GROUP ( NAME requires, COUNT ${requires.split(',').length}, ${requires.split(', ').map((r) => `REF ${r}`).join(', ')} )` : ''}` }))),
  sets.includes('tasks') && rows('Task', Array.from({ length: many }, (_, i) => ({ id: `t${i}`, is: `title "${TASKS[i % 12]}${i > 11 ? ` ${Math.floor(i / 12) + 1}` : ''}", RUN ( FLOW Doing, STATE ${['open', 'doing', 'done', 'open', 'done'][(i * 3) % 5]} )` }))),
  sets.includes('decisions') && rows('Decision', [['d0', 'One shed for all tools', 'proposed'], ['d1', 'Water only in the evening', 'agreed'], ['d2', 'A lock on the gate', 'dropped']].map(([id, title, state]) => ({ id, is: `title "${title}", RUN ( FLOW Deciding, STATE ${state} )` }))),
  sets.includes('decisions') && rows('Option', [['o0', 'Behind the school'], ['o1', 'At number 12']].map(([id, title]) => ({ id, is: `title "${title}", decision <d0>` }))),
  own && rows('Bed', [['b0', 'By the wall'], ['b1', 'At the pond']].map(([id, name]) => ({ id, is: `name "${name}", sun half` }))),
  own && rows('Plant', [['p0', 'Quince'], ['p1', 'Mint'], ['p2', 'Fern']].map(([id, name], i) => ({ id, is: `name "${name}", bed <b${i % 2}>` }))),
].filter(Boolean).join('\n')}
`;
/** A kitchen a neighbourhood cooks in: six models that lead to each other. Made up. */
const model = (name, label, icon, colour, what, props) => `    SHAPE\n      NAME ${name}\n      ADDRESS "kitchen://${name}"\n      LABEL "${label}"\n      WHAT_FOR "${what}"\n      ICON ${icon}\n      COLOUR ${colour}\n${props.map((p) => `      ${p}`).join('\n')}\n`;
export const kitchen = () => `NEIGHBOURHOOD kitchen
  NAME "Kitchen on the corner"
  WHAT_FOR "We cook for the street every Thursday"
  ME did:x:me
  MEMBER did:x:mira ( NAME "Mira" )
  DNA
    MAY ( VALUE create, VALUE edit, VALUE place, VALUE delete, VALUE dna )
${model('Evening', 'evening', 'calendar-blank', 330, 'One Thursday: what is cooked, and who is there', ['PROPERTY ( NAME title, TYPE string, REQUIRED )', 'PROPERTY ( NAME day, TYPE time )', 'PROPERTY ( NAME guests, TYPE number )', 'RELATION ( NAME menu, SHAPE Dish, MANY )', 'RELATION ( NAME shifts, SHAPE Shift, MANY )'])}${model('Dish', 'dish', 'bowl-food', 45, 'Something we know how to cook', ['PROPERTY ( NAME name, TYPE string, REQUIRED )', 'PROPERTY ( NAME diet, TYPE string, ONE_OF ( VALUE vegan, VALUE vegetarian, VALUE fish ) )', 'PROPERTY ( NAME photo, TYPE string )', 'RELATION ( NAME needs, SHAPE Ingredient, MANY )'])}${model('Ingredient', 'ingredient', 'carrot', 90, 'What a dish is made of', ['PROPERTY ( NAME name, TYPE string, REQUIRED )', 'PROPERTY ( NAME season, TYPE string )', 'PROPERTY ( NAME inHouse, TYPE boolean )', 'RELATION ( NAME from, SHAPE Supplier )'])}${model('Supplier', 'supplier', 'truck', 155, 'Where we get things from', ['PROPERTY ( NAME name, TYPE string, REQUIRED )', 'PROPERTY ( NAME phone, TYPE string )'])}${model('Shift', 'shift', 'clock', 228, 'Two hours somebody helps', ['PROPERTY ( NAME title, TYPE string, REQUIRED )', 'PROPERTY ( NAME begins, TYPE time )', 'RELATION ( NAME helper, SHAPE Helper )'])}${model('Helper', 'helper', 'user', 296, 'Somebody who comes to cook', ['PROPERTY ( NAME name, TYPE string, REQUIRED )', 'PROPERTY ( NAME since, TYPE time )', 'RELATION ( NAME cooks, SHAPE Dish, MANY )'])}  GROUP
    OF Dish
${['Lentil soup', 'Bread with herbs', 'Apple cake'].map((t, i) => `    RECORD d${i} ( name "${t}", BY did:x:mira, AT ${at(i)} )`).join('\n')}
`;
/** A small view somebody brought: tasks as cards. */
export const VIEW = 'VIEW\n  FORMAT 1\n  NAME "Tasks as cards"\n  WHAT_FOR "Each task with who does it"\n  USES ( PREFIX we, ADDRESS builtin:we )\n  FOR Task\n  BODY\n    we:Column\n      we:text ( PROP ( NAME variant, VALUE "heading-lg" ), TEXT "To do" )\n      we:Row\n        we:Column\n          we:text ( TEXT "Open" )\n          we:text ( TEXT "Who" )\n          we:button ( TEXT "Take it" )\n        we:Column\n          we:text ( TEXT "Doing" )\n          we:text ( TEXT "Who" )\n          we:button ( TEXT "Done" )\n';
