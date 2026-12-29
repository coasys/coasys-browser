/** A made-up street with a tree of states that shows all there is to see of the two flows of “State of affairs”, for `check-stages.mjs` and its pictures. */
import { readFileSync } from 'node:fs';
/** What a set has below its head, as a place says it. */
const dna = () => { const lines = readFileSync(new URL('../trees/bundles/affairs.tree', import.meta.url), 'utf8').split('\n').filter((l) => !/^\s*#/.test(l)); return lines.slice(lines.findIndex((l) => /^  (SHAPE|FLOW)\b/.test(l))).filter(Boolean).map((l) => `  ${l}`).join('\n'); };
/** As a place has it that took the set before there were flows and leaves. */
const before = (text) => text.slice(0, text.indexOf('    FLOW\n')).replace(/VALUE leaf \( [^)]*\), /, '').replace(/LABEL "yellow, broken down", WAS "([^"]*)"/, 'LABEL "$1"').replace(/LABEL "red, not clear yet", WAS "([^"]*)"/, 'LABEL "$1"');
/** `[id, sentence, colour, what it needs, who carries it, what is said in its run]` */
export const STATES = [
  ['top', 'Our street is a good place in spring', 'yellow', 'beds water gate party'],
  ['beds', 'Every bed is planted', 'yellow', 'b1 b2 b3'],
  ['b1', 'The seeds are here', 'green', '', 'Tomas'],
  ['b2', 'The soil is turned over', 'leaf', '', 'Mira', 'Build:to check:mira:https://example.org/beds/2'],
  ['b3', 'The strawberries have nets', 'leaf'],
  ['water', 'Water reaches every bed', 'yellow', 'w1 w2'],
  ['w1', 'The rain barrel is clean', 'leaf', '', 'Asha'],
  ['w2', 'The hose reaches the far end', 'red'],
  ['gate', 'The gate closes by itself', 'yellow'],
  ['party', 'The neighbours meet in May', 'red', 'p1 p2', '', 'BreakDown:parts proposed:tomas:'],
  ['p1', 'A date is found', 'leaf'],
  ['p2', 'There is something to eat', 'leaf'],
  ['news', 'Everybody hears what is going on', 'red'],
  ['tools', 'The shed is in order', 'yellow', 't1 t2'],
  ['t1', 'Every tool has its hook', 'green'],
  ['t2', 'The broken ladder is gone', 'green'],
  ['cut', 'The hedge stays low', 'purple'],
];
const at = (i) => `2026-12-${String(1 + i).padStart(2, '0')}T09:00:00.000Z`;
export const street = ({ old = false, states = STATES, name = 'street' } = {}) => `NEIGHBOURHOOD ${name}
  NAME "Spring street"
  WHAT_FOR "What our street wants to be true by May"
  COLOUR 140
  ME did:x:me
  MEMBER did:x:me ( NAME "Yuki" )
  MEMBER did:x:mira ( NAME "Mira" )
  MEMBER did:x:tomas ( NAME "Tomas" )
  MEMBER did:x:asha ( NAME "Asha" )
  DNA
    MAY ( VALUE create, VALUE edit, VALUE place, VALUE delete, VALUE dna )
${old ? before(dna()) : dna()}
  GROUP
    OF StateOfAffair
${states.filter((s) => !old || s[2] !== 'leaf' || true).map(([id, title, colour, needs = '', who = '', said = ''], i) => {
    const [flow, state, by, ...says] = said.split(':');
    const parts = needs.split(' ').filter(Boolean);
    return `    RECORD ${name}-${id} ( title "${title}", ${colour ? `status ${old && colour === 'leaf' ? 'yellow' : colour}, ` : ''}${who ? `assignee "${who}", ` : ''}${parts.length ? `GROUP ( NAME requires, COUNT ${parts.length}, ${parts.map((p) => `REF <${name}-${p}>`).join(', ')} ), ` : ''}${said && !old ? `RUN ( FLOW ${flow}, STATE "${state}", BY did:x:${by}, AT "2026-12-28T09:00:00.000Z"${says.join(':') ? `, SAYS "${says.join(':')}"` : ''} ), ` : ''}BY did:x:mira, AT ${at(i)} )`;
  }).join('\n')}
`;
