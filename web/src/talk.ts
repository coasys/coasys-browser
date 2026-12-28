/**
 * Whether one can talk at a node: read from its `CAN`, by the form of what it offers. A line of a talk is
 * an action of kind `add`, which makes something tied to this node, with exactly one thing to fill in: a
 * text. That is all today's shapes say, and a step of a task has the same form as a comment on it. So a
 * space may say more: when its shapes have an interface that the chat view is FOR, only those are lines.
 *
 * Nothing here knows a level, a kind of node or a shape.
 */
import { type Offered, offered, type Param } from './can';
import { part, type Tree } from './tree';

export interface Line { action: Offered; text: Param }
export interface Talk { lines: Line[]; /** Why there is a talk here, or why not, in words. */ why: string }

/** A shape says this of a text that is kept and not said to anybody: by its form alone it would be a line of a talk. */
export const UNSAID = 'https://coasys.org/sdna/talk#UnsaidShape';

const isText = (p: Param): boolean => p.type === 'string' && !p.options.length && !p.many && !p.secret;

export function talkAt(node: Tree | null, interfaces: string[]): Talk {
  const can = node && part(node, 'CAN');
  if (!can) return { lines: [], why: 'nothing can be done here' };
  const adds = offered(node).filter((a) => a.kind === 'add');
  if (!adds.length) return { lines: [], why: 'nothing here can have something added to it' };
  const known = can[3].filter((k) => k[0] === 'KNOWS').map((k) => String(k[1])).filter((k) => interfaces.includes(k));
  const line = (action: Offered): Line | undefined => {
    if (action.is.includes(UNSAID)) return undefined;
    const texts = action.params.filter(isText);
    // Its own relation to this place. What a list of this node takes stands by itself: a person is no line.
    if (!known.length) return !action.field && texts.length === 1 && action.params.length === 1 ? { action, text: texts[0] } : undefined;
    if (!action.is.some((i) => known.includes(i))) return undefined;
    const base = action.is.find((i) => known.includes(i))!.replace(/Shape$/, '');
    const text = texts.find((p) => p.anchor === `${base}.text`) ?? texts.find((p) => p.required) ?? (texts.length === 1 ? texts[0] : undefined);
    return text && { action, text };
  };
  const lines = adds.map(line).filter((l) => l !== undefined);
  const names = (list: Offered[]) => list.map((a) => a.label.replace(/^New /, '')).join(', ');
  const say = names(lines.map((l) => l.action));
  if (known.length) return { lines, why: lines.length ? `${say}: its shape says it is a message` : `none of ${names(adds)} says it is a message, and this space says which are` };
  return { lines, why: lines.length ? `${say}: one text, tied to this place` : `none of ${names(adds)} is one text with a relation of its own to this place` };
}
export const nameOf = (l: Line): string => l.action.label.replace(/^New /, '').replace(/^./, (c) => c.toUpperCase());
