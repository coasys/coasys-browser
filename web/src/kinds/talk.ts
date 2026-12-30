/**
 * Whether one can talk at a node: read from its `CAN`, by the form of what it offers. A line of a talk is an action whose shape
 * has an interface that the chat view is FOR (or of which the source says so), or, where no shape of the space says anything of the
 * kind, one of kind `add` with exactly one thing to fill in: a text. That is all some shapes say, and a step of a task has the same
 * form as a comment on it. A kind that says it is something else is none in any case.
 *
 * What `SHOWS` holds is written by others: who sees it reads, and has nothing to write with.
 *
 * Nothing here knows a level, a kind of node or a shape.
 */
import { type Offered, offered, type Param } from '../engine/can';
import { part, type Tree } from '../engine/tree';

/** `may`: this person can write one. */
export interface Line { action: Offered; text: Param; may: boolean }
export interface Talk { lines: Line[]; /** Why there is a talk here, or why not, in words. */ why: string }

const isText = (p: Param): boolean => p.type === 'string' && !p.options.length && !p.many && !p.secret;
const makes = (a: Offered): boolean => a.kind === 'add' || a.kind === 'say';

export function talkAt(node: Tree | null, interfaces: string[]): Talk {
  const from = (['CAN', 'SHOWS'] as const).filter((w) => node && part(node, w));
  if (!node || !from.length) return { lines: [], why: 'nothing can be done here' };
  const adds = from.flatMap((w) => offered(node, w).filter(makes).map((action) => ({ action, may: w === 'CAN' })));
  if (!adds.length) return { lines: [], why: 'nothing here can have something added to it' };
  const known = from.some((w) => part(node, w)![3].some((k) => k[0] === 'KNOWS' && interfaces.includes(String(k[1]))));
  const line = ({ action, may }: (typeof adds)[number]): (Line & { said: boolean }) | undefined => {
    const texts = action.params.filter(isText);
    const is = action.is.find((i) => interfaces.includes(i));
    // Its own relation to this place. What a list of this node takes stands by itself: a person is no line.
    // What says what it is, and not that it is a message, is something else: a note is kept, not said.
    if (!is) return !known && !action.is.length && !action.field && texts.length === 1 && action.params.length === 1 ? { action, text: texts[0], may, said: false } : undefined;
    const base = is.replace(/Shape$/, '');
    const text = texts.find((p) => p.anchor === `${base}.text`) ?? texts.find((p) => p.required) ?? (texts.length === 1 ? texts[0] : undefined);
    return text && { action, text, may, said: true };
  };
  const all = adds.map(line).filter((l) => l !== undefined);
  // What says of itself that it is a message comes first. The others stay: a kind that comes later takes no talk away.
  const lines = [...all.filter((l) => l.said), ...all.filter((l) => !l.said)];
  const names = (list: Offered[]) => list.map((a) => a.label.replace(/^New /, '')).join(', ');
  const say = names(lines.map((l) => l.action));
  if (lines.length) return { lines, why: lines[0].said ? `${say}: it says that it is a message` : `${say}: one text, tied to this place` };
  return { lines, why: known ? `none of ${names(adds.map((a) => a.action))} says it is a message, and this space says which are` : `none of ${names(adds.map((a) => a.action))} is one text with a relation of its own to this place` };
}
/** Where nothing can be a line, the action that puts in what a line needs. It is the browser's own: no view may ask for it. */
export const beginsAt = (node: Tree | null, interfaces: string[]): Offered | undefined => (node ? offered(node).find((a) => a.kind === 'rules' && a.is.some((i) => interfaces.includes(i))) : undefined);
export const nameOf = (l: Line): string => l.action.label.replace(/^New /, '').replace(/^./, (c) => c.toUpperCase());
