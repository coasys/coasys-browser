/** A space with so many things of one kind and a few of another, as a tree: with states, choices, yes and no, people, and some that hang on others. */
const PEOPLE = ['mira', 'tomas', 'asha', 'lev'];
export const crowd = (name, n) => `NEIGHBOURHOOD ${name}
  NAME "The crowd"
  COLOUR 200
  ME did:x:me
${PEOPLE.map((p) => `  MEMBER did:x:${p} ( NAME "${p.replace(/^./, (c) => c.toUpperCase())}" )`).join('\n')}
  DNA
    MAY ( VALUE create, VALUE edit, VALUE place, VALUE delete )
    SHAPE
      NAME Job
      LABEL "job"
      COLOUR 200
      ARRANGE ( MODE grow, FOLLOW ( REL Job.of, DEPTH 1 ) )
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      PROPERTY ( NAME size, TYPE string, ONE_OF ( VALUE small, VALUE large ) )
      PROPERTY ( NAME hours, TYPE number )
      PROPERTY ( NAME urgent, TYPE boolean )
      RELATION ( NAME of, SHAPE Job )
    SHAPE
      NAME Remark
      LABEL "remark"
      COLOUR 40
      PROPERTY ( NAME text, TYPE string, REQUIRED )
    FLOW
      NAME Way
      FOR Job
      STATE ( NAME open )
      STATE ( NAME done )
      TRANSITION ( NAME finish, FROM open, TO done )
  GROUP
    OF Job
${Array.from({ length: n }, (_, i) => `    RECORD j${i} ( title "Job ${i}${i % 7 === 0 ? ' with rope' : ''}", size ${i % 3 ? 'small' : 'large'}, hours ${(i * 13) % 40}, urgent ${i % 5 === 0}${i % 10 && i % 10 < 4 ? `, of <j${i - 1}>` : ''}, BY did:x:${PEOPLE[i % 4]}, AT ${new Date(Date.UTC(2026, 10, 1) - i * 3600e3).toISOString()}, RUN ( FLOW Way, STATE ${i % 4 === 3 ? 'done' : 'open'} ) )`).join('\n')}
  GROUP
    OF Remark
${Array.from({ length: 4 }, (_, i) => `    RECORD r${i} ( text "Remark ${i}: bring a rope", BY did:x:lev, AT 2026-12-0${i + 1}T10:00:00.000Z )`).join('\n')}
`;
