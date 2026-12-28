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

const isText = (p: Param): boolean => p.type === 'string' && !p.options.length && !p.many && !p.secret;

export function talkAt(node: Tree | null, interfaces: string[]): Talk {
  const can = node && part(node, 'CAN');
  if (!can) return { lines: [], why: 'nothing can be done here' };
  const adds = offered(node).filter((a) => a.kind === 'add');
  if (!adds.length) return { lines: [], why: 'nothing here can have something added to it' };
  const known = can[3].filter((k) => k[0] === 'KNOWS').map((k) => String(k[1])).filter((k) => interfaces.includes(k));
  const line = (action: Offered): Line | undefined => {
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

/** What an empty talk says. */
export const EMPTY = 'Nobody has written here yet';
/** What is said when a shared place has no message kind and this person may not add one. */
export const NO_DNA = 'The kinds of this place can not be changed, so a message can not be started here.';
/** The action that brings We's message kind in with the first line. Not one of the place's own actions. */
export const START = 'start-talk';
const MESSAGE = 'https://coasys.org/sdna/talk#MessageShape';

/** A shared place always offers a talk. Anywhere else, only when a message kind is already there. */
export function offersTalk(node: Tree | null, interfaces: string[], shared: boolean): boolean {
  return shared || talkAt(node, interfaces).lines.length > 0;
}

/** The one line a shared place uses until it has a message kind: one text, in the shape We reads. */
export function starter(): Line {
  const text: Param = { name: 'text', label: 'Message', type: 'string', required: true, many: false, secret: false, hint: '', of: '', anchor: `${MESSAGE.replace(/Shape$/, '')}.text`, options: [] };
  const action: Offered = {
    name: START, label: 'New message', kind: 'add', params: [text], confirm: '', held: '', long: false, into: 'TextBlock', field: '', is: [MESSAGE],
    copy: '', hint: '', of: 'TextBlock', guard: '', undo: '', needs: 1, have: 0,
  };
  return { action, text };
}

/**
 * What can be said here. A shared place with no message kind still has {@link starter}, so the field to write is there.
 * A place that already has lines keeps those.
 */
export function talkFor(node: Tree | null, interfaces: string[], shared: boolean): Talk {
  const talk = talkAt(node, interfaces);
  if (talk.lines.length || !shared) return talk;
  return { lines: [starter()], why: 'a shared place, before anybody has written' };
}

/** What the first message of a place asks of its port. The kind is We's message shape, the same one both apps read. */
export interface TalkPort {
  hasKind(): boolean;
  mayChange(): boolean;
  addKind(shape: object): Promise<void>;
  write(text: string): Promise<void>;
}

/**
 * The first message adds the message kind, then writes the line. A later one only writes.
 * A sentence when the kind is missing and the DNA may not be changed; nothing was written then.
 */
export async function firstMessage(port: TalkPort, text: string, shape: object): Promise<string | undefined> {
  const words = text.trim();
  if (!words) return 'A message needs some text.';
  if (!port.hasKind()) {
    if (!port.mayChange()) return NO_DNA;
    await port.addKind(shape);
  }
  await port.write(words);
}
