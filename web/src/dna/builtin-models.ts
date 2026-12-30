/**
 * Call, a chat message and a person, as the DNA page reads them. Call and a chat message are the shapes the talk set
 * brings (`trees/bundles/talk.tree`): the browser knows them by the interfaces they say they are. A person has no shape
 * there. What a space says of one is written in `ad4m/space.ts`, and each person writes it about themselves, elsewhere.
 * Nothing here can be changed: the section starts closed, and `may` stays false.
 */
import { ofBundle } from './dna';
import type { KindSet } from './dna-map';
import { part, textOf, type Tree } from '../engine/tree';

const CALL = 'https://coasys.org/sdna/talk#CallShape';
const MESSAGE = 'https://coasys.org/sdna/talk#MessageShape';

export interface ReadField { name: string; label: string; type: string; of: string; many: boolean; needed: boolean; whatFor: string }
/** `input` is the name the flow's `FOR` says: the model it takes. */
export interface ReadFlow { name: string; input: string; whatFor: string }
export interface ReadModel {
  name: string;
  label: string;
  whatFor: string;
  icon: string;
  colour?: number;
  /** A shape the browser brings. False where there is none, and `missing` says so. */
  shaped: boolean;
  missing?: string;
  fields: ReadField[];
  flows: ReadFlow[];
  /** Nothing of it can be changed. */
  may: false;
}
export interface BuiltIn { /** The section starts closed. */ closed: true; may: false; models: ReadModel[] }

/** What a space says a person is. The same words as `PERSON` in `ad4m/space.ts`. */
const PERSON: ReadModel = {
  name: 'Person', label: 'Person', whatFor: 'Somebody who is in this space, known by their DID', icon: 'user', shaped: false,
  missing: 'The browser brings no shape for a person. A space says of one what is written here. Each person writes it about themselves, elsewhere.',
  fields: [
    { name: 'name', label: 'name', type: 'string', of: '', many: false, needed: false, whatFor: 'What they call themselves. Anybody can take any name.' },
    { name: 'about', label: 'about', type: 'string', of: '', many: false, needed: false, whatFor: 'What they say about themselves.' },
    { name: 'DID', label: 'DID', type: 'string', of: '', many: false, needed: false, whatFor: 'What they are known by. Nobody else can have it.' },
  ],
  flows: [], may: false,
};

const is = (s: Tree): string[] => s[3].filter((c) => c[0] === 'IS').map((c) => String(c[1]));
function shapeBy(sets: KindSet[], uri: string): Tree | undefined {
  for (const set of sets) for (const s of set.bundle ? ofBundle(set.bundle, 'SHAPE') : []) if (is(s).includes(uri)) return s;
  return undefined;
}
function fieldsOf(s: Tree): ReadField[] {
  return s[3].filter((c) => c[0] === 'PROPERTY' || c[0] === 'RELATION').map((p) => {
    const rel = p[0] === 'RELATION';
    const name = textOf(p, 'NAME') ?? '';
    return { name, label: textOf(p, 'LABEL') ?? name, type: rel ? 'ref' : (textOf(p, 'TYPE') ?? 'string'), of: rel ? (textOf(p, 'SHAPE') ?? '') : '', many: Boolean(part(p, 'MANY')), needed: Boolean(part(p, 'REQUIRED')), whatFor: textOf(p, 'WHAT_FOR') ?? '' };
  });
}
function flowsFor(sets: KindSet[], shapeName: string): ReadFlow[] {
  const out: ReadFlow[] = [];
  for (const set of sets) for (const f of set.bundle ? ofBundle(set.bundle, 'FLOW') : []) {
    if (!f[3].some((c) => c[0] === 'FOR' && String(c[1]) === shapeName)) continue;
    out.push({ name: textOf(f, 'NAME') ?? '', input: shapeName, whatFor: textOf(f, 'WHAT_FOR') ?? '' });
  }
  return out;
}
function fromShape(s: Tree, label: string, sets: KindSet[]): ReadModel {
  const name = textOf(s, 'NAME') ?? label;
  const colour = part(s, 'COLOUR')?.[1];
  return { name, label, whatFor: textOf(s, 'WHAT_FOR') ?? '', icon: textOf(s, 'ICON') ?? 'cube', ...(typeof colour === 'number' ? { colour } : {}), shaped: true, fields: fieldsOf(s), flows: flowsFor(sets, name), may: false };
}
function none(name: string, label: string, icon: string, missing: string): ReadModel {
  return { name, label, whatFor: '', icon, shaped: false, missing, fields: [], flows: [], may: false };
}

/** The three, in the order the page lists them. Call and a chat message come from the sets the browser brings. */
export function builtInOf(sets: KindSet[]): BuiltIn {
  const call = shapeBy(sets, CALL);
  const message = shapeBy(sets, MESSAGE);
  return {
    closed: true, may: false,
    models: [
      call ? fromShape(call, 'Call', sets) : none('Call', 'Call', 'phone', 'The browser brings no shape for a call.'),
      message ? fromShape(message, 'Chat message', sets) : none('Message', 'Chat message', 'chat-circle', 'The browser brings no shape for a chat message.'),
      PERSON,
    ],
  };
}
