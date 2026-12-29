/** A street that looks after its gardens, with as many things as one asks for: goals, tasks under them, ideas, plants and notes. Made up. For `check-flip.mjs` and `record-flip.mjs`. */
const WHAT = ['Fix the gate', 'Water the beds', 'Cut the hedge', 'Sort the seeds', 'Paint the bench', 'Mend the hose', 'Build a trellis', 'Turn the compost', 'Plant the bulbs', 'Clean the shed', 'Sharpen the tools', 'Sweep the path'];
const WHERE = ['by the wall', 'behind the school', 'at number 12', 'near the pond', 'in the yard', 'along the fence', 'at the corner', 'under the old tree'];
const GOALS = ['A street that blooms all year', 'Water for every bed', 'Nobody gardens alone', 'Food we grow ourselves', 'A place for bees', 'Tools for everybody'];
const PEOPLE = ['mira', 'tomas', 'asha', 'lev'];
const at = (i) => `2026-12-${String(1 + (i % 28)).padStart(2, '0')}T${String(8 + (i % 11)).padStart(2, '0')}:00:00.000Z`;
export const street = (name, n, may = 'VALUE create, VALUE edit, VALUE place, VALUE delete, VALUE dna') => {
  const goals = GOALS.length;
  const ideas = Math.round(n * 0.12);
  const plants = Math.round(n * 0.13);
  const tasks = n - goals - ideas - plants;
  // Tasks hang on goals, and more of them on tasks: a tree of three or four levels.
  const up = (i) => (i < goals * 7 ? `<g${i % goals}>` : `<t${Math.floor((i - goals * 7) / 5) % Math.max(1, i)}>`);
  const by = (i) => `BY did:x:${PEOPLE[i % 4]}, AT ${at(i)}`;
  return `NEIGHBOURHOOD ${name}
  NAME "Garden street"
  WHAT_FOR "The gardens of our street, and who looks after what"
  COLOUR 140
  ME did:x:me
${PEOPLE.map((p) => `  MEMBER did:x:${p} ( NAME "${p.replace(/^./, (c) => c.toUpperCase())}" )`).join('\n')}
  DNA
    MAY ( ${may} )
    SHAPE
      NAME Goal
      LABEL "goal"
      WHAT_FOR "What the street wants to be true one day"
      ICON "flag"
      COLOUR 90
      PROPERTY ( NAME title, TYPE string, REQUIRED )
    SHAPE
      NAME Task
      LABEL "task"
      WHAT_FOR "Something one of us does for all of us"
      ICON "check-square"
      COLOUR 200
      ARRANGE ( MODE map, FOLLOW ( REL Task.of, DEPTH 3 ) )
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      PROPERTY ( NAME size, TYPE string, ONE_OF ( VALUE small, VALUE large ) )
      PROPERTY ( NAME hours, TYPE number )
      RELATION ( NAME of, SHAPE Goal )
    SHAPE
      NAME Idea
      LABEL "idea"
      WHAT_FOR "A thought, before it is lost"
      ICON "lightbulb"
      COLOUR 300
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      RELATION ( NAME of, SHAPE Goal )
    SHAPE
      NAME Plant
      LABEL "plant"
      WHAT_FOR "Something green that needs water"
      ICON "plant"
      COLOUR 145
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      PROPERTY ( NAME place, TYPE string )
      RELATION ( NAME of, SHAPE Task )
    FLOW
      NAME Work
      FOR Task
      STATE ( NAME open )
      STATE ( NAME doing )
      STATE ( NAME done )
      TRANSITION ( NAME begin, FROM open, TO doing )
      TRANSITION ( NAME finish, FROM doing, TO done )
  GROUP
    OF Goal
${GOALS.map((g, i) => `    RECORD g${i} ( title "${g}", ${by(i)} )`).join('\n')}
  GROUP
    OF Task
${Array.from({ length: tasks }, (_, i) => `    RECORD t${i} ( title "${WHAT[i % 12]} ${WHERE[(i * 3 + Math.floor(i / 12)) % 8]}", size ${i % 3 ? 'small' : 'large'}, hours ${(i * 7) % 9}, of ${up(i)}, STATE ${['open', 'doing', 'done'][(i * 7) % 3]}, ${by(i)} )`).join('\n')}
  GROUP
    OF Idea
${Array.from({ length: ideas }, (_, i) => `    RECORD i${i} ( title "What if we ${WHAT[(i * 5) % 12].toLowerCase()} together", of <g${i % goals}>, ${by(i)} )`).join('\n')}
  GROUP
    OF Plant
${Array.from({ length: plants }, (_, i) => `    RECORD p${i} ( title "${['Fern', 'Rose', 'Basil', 'Ivy', 'Quince', 'Mint'][i % 6]} ${WHERE[i % 8]}", of <t${(i * 3) % Math.max(1, tasks)}>, ${by(i)} )`).join('\n')}
`;
};
