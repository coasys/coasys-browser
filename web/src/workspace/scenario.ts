/** The test scenario: spaces in memory that are always beside whatever is connected, and what is put at the start. */
import { engine, pokeAll } from '../engine/engine';
import type { Start } from './levels';

/** Level 0: what is beside each other at the start. Its links say where, and how big. */
export const START: Start[] = [
  { id: 'coasys|', name: 'Lantern Commons', theme: 'glow', view: 'ported/coasys', note: 'The Coasys app’s space' },
  { id: 'coasys|#canvas', name: 'Tree canvas', theme: 'glow', view: 'canvas', note: 'What Lantern Commons knows' },
  { id: 'tool-library|', name: 'Elm Road Tools', theme: 'workshop', view: 'ported/tool-library', note: 'Tool Library' },
  { id: 'field-guide|', name: 'Field Guide', theme: 'moss', view: 'ported/field-guide', note: 'Field Guide' },
  { id: 'circle|Poll', name: 'Polls', view: 'polls', note: 'New, written as a tree' },
  { id: 'circle|Habit', name: 'Habits', view: 'habits', note: 'New, written as a tree' },
  { id: 'components|Library', name: 'Components', view: 'components', note: 'What a view can be made of' },
  { id: 'notes|' }, { id: 'hall|' }, { id: 'shelf|' },
];
/** Views say where their reader is. Nobody else is here to be told. */
export const PRESENCE = { 'modules.live.setWhere': () => null, 'modules.feed.watchFeed': () => null };
/** Spaces with a DNA of their own. All there is of them is a tree. */
export const HELD = ['notes', 'hall', 'shelf'];
/**
 * What a new space can begin with: the shapes and flows of these, without a record of theirs. `share`: it is for several
 * from the start, and the first of these is offered first. `kinds`: what is in one that is not a tree of ours.
 */
export const BEGINNINGS: { from: string; label: string; icon: string; share?: boolean; kinds?: string[] }[] = [{ from: 'coasys', label: 'Coasys', icon: 'circles-three', share: true, kinds: ['topics', 'action items', 'agenda items', 'questions', 'statements', 'chat', 'calls'] }, { from: 'notes', label: 'Notes', icon: 'note' }, { from: 'hall', label: 'Working group', icon: 'users-three', share: true }, { from: 'shelf', label: 'Library', icon: 'book-open' }];
/** A node to look at while none is connected. */
export const EXAMPLE = 'node';
export const SOURCES = ['coasys', 'tool-library', 'field-guide', 'circle', 'components', ...HELD];

/** One record of every source changes, as if somebody else had written it. Every live view looks. */
let turn = 0;
export function disturb(): void {
  turn++;
  const say = (source: string, address: string, field: string, text: string) => {
    engine.act(source, `EMIT ( UPDATE ${address} ( ${field} ${JSON.stringify(text)} ) )`);
    pokeAll(source);
  };
  say('coasys', 'call-0', 'title', `Weekly, 22 December (${turn})`);
  say('coasys', 'action-0-0-0', 'title', `Call the roofer (${turn})`);
  say('tool-library', 'item-drill', 'description', `18V, two batteries, ${turn} bits.`);
  say('field-guide', 'species-otter', 'description', `Seen ${turn} times.`);
  say('circle', 'p1', 'question', `Shall we meet outside next week? (${turn})`);
  say('circle', 'h1', 'name', `Walk before noon (${turn})`);
}
