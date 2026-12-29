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
  sets.includes('tasks') && rows('Task', Array.from({ length: many }, (_, i) => ({ id: `t${i}`, is: `title "${TASKS[i % 12]}${i > 11 ? ` ${Math.floor(i / 12) + 1}` : ''}", STATE ${['open', 'doing', 'done', 'open', 'done'][(i * 3) % 5]}` }))),
  sets.includes('decisions') && rows('Decision', [['d0', 'One shed for all tools', 'proposed'], ['d1', 'Water only in the evening', 'agreed'], ['d2', 'A lock on the gate', 'dropped']].map(([id, title, state]) => ({ id, is: `title "${title}", STATE ${state}` }))),
  sets.includes('decisions') && rows('Option', [['o0', 'Behind the school'], ['o1', 'At number 12']].map(([id, title]) => ({ id, is: `title "${title}", decision <d0>` }))),
  own && rows('Bed', [['b0', 'By the wall'], ['b1', 'At the pond']].map(([id, name]) => ({ id, is: `name "${name}", sun half` }))),
  own && rows('Plant', [['p0', 'Quince'], ['p1', 'Mint'], ['p2', 'Fern']].map(([id, name], i) => ({ id, is: `name "${name}", bed <b${i % 2}>` }))),
].filter(Boolean).join('\n')}
`;
