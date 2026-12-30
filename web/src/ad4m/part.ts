/** Words, limits and small trees shared by the parts of Ad4mSpace. */
import { part, type Tree } from '../tree';
import { before, type Query } from './ask';
import type { Shape } from '../shapes';
import { NOTE } from './kinds';
import { FLOW_GIVES, FLOW_MANY, FLOW_READS, FLOW_SAYS, FLOW_TAKES } from './flows';
import type { LinkSeen } from './reader';

/** The most records one question is answered with. */
export const WHOLE = 1000;

/** Changes of this long are looked at together. After a quiet time the first ones are looked at sooner: one write comes within a few milliseconds. */
export const TOGETHER = 200;

export const FIRST = 60;

/**
 * What nobody looked at for so long is let go. A space nobody is in stays as it is, and its news are heard: they only say what has to be
 * read again when somebody comes back. It rests, and is not watched any more, when all spaces together hold more than `most` records:
 * those nobody was in for the longest time first.
 */
export const REST = { after: 3 * 60_000, most: 20_000 };

/** Of so many statements it is remembered what was told last. */
export const ECHOES = 2000;

/** So many that changed meanwhile are asked for by their names. With more all of the answer is. */
export const NAMED = 200;

/** A question that failed is asked again when somebody still looks: after the first rest, and each time after twice as long. */
export const RETRY = { first: 2000, most: 60_000 };

/** Questions and tied groups that are kept, the last ones that were asked. */
export const KEEP = 40;

/** The group of the people in a space, and before the address of a node: who is there now. */
export const PEOPLE = 'people:';

export const HERE = 'here:';

/** So long a new thing found in a call waits for the word whether it is only suggested. */
export const SETTLES = 3000;

/** The record a space made with We has about itself, by its class. */
export const FACE = 'we://Space';

/** So long after a yes of the node the thing is read again, when no news of it came; and so long after a line broke. */
export const TENDS = 1200;

export const LOST = 1500;

/** From outside it is looked at again after so long. */
export const OUTSIDE = 45_000;

/** The states of a shared space at this executor that are not simply in order. */
export const HOW: Record<string, string> = { NEIGHBOURHOOD_CREATION_INITIATED: 'sharing', NEIGHBOURHOOD_JOIN_INITIATED: 'joining', LINK_LANGUAGE_FAILED_TO_INSTALL: 'broken', LINK_LANGUAGE_INSTALLED_BUT_NOT_SYNCED: 'coming', SYNCED: 'in-order' };

/** So many of the last lines of each kind are looked at for what is new. */
export const LATELY = 60;

/** Who is where in the space now. */
export const AROUND = 'around:';

/** What was found in a call. */
export const FOUND = 'found:';

export const isDid = (address: string): boolean => address.startsWith('did:');

/** Nobody tells when somebody joins: while the group is looked at it is asked for again. */
export const MEMBERS = 10_000;

/** So many people are asked for their names to find those with the same one. */
export const NAMES = 200;

export const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];

export const ref = (symbol: string, id: string): Tree => [symbol, id, true, []];

export const pending = n('PENDING');

export const refusal = (kind: string, what: string): Tree => n('REFUSAL', null, n('KIND', kind), n('WHAT', what));

/** What a person is, as far as a space can say: each writes it about themselves, elsewhere. */
export const PERSON = [n('KIND', 'RECORD'), n('NAME', 'person'), n('LABEL', 'Person'), n('WHAT_FOR', 'Somebody who is in this space, known by their DID'),
  ...[['NAME', 'name', 'What they call themselves. Anybody can take any name.'], ['about', 'about', 'What they say about themselves.'], ['DID', 'DID', 'What they are known by. Nobody else can have it.']].map(([name, label, why]) => n('FIELD', null, n('NAME', name), n('LABEL', label), n('TYPE', 'string'), n('FIXED'), n('WHAT_FOR', why)))];

/** What was promised for something that could not be sent at once, and what it still waits for. */
export interface Promised { id?: string; ticket?: number; until?: Promise<boolean> }

export interface Group {
  /** Its name in the space: the shape's, or the whole class address when two shapes share a name. */
  name: string;
  shape: Shape;
  count?: number;
  /** When the count was asked for. */
  read?: number;
  staleCount: boolean;
  /** By question. */
  answers: Map<string, Answer>;
  /** Only the records tied to one node: the part of a question that says so, and the predicate it hangs on. */
  tied?: { tie: Tree; path: string; /** Only these of them. */ where?: Record<string, unknown> };
}

/** Which records answer a question. Without `ids` it is on its way. */
export interface Answer {
  ask?: Tree;
  query: Query;
  ids?: string[];
  total?: number;
  left: string[];
  /** All of it has to be asked for again, when somebody looks. */
  stale: boolean;
  /** The next time it is asked it is asked whole, and not of the named records only. */
  whole: boolean;
  /** Only these records can be in it now and were not, or the other way, or stand elsewhere. */
  named: Set<string>;
  /** Whether how many there are can be another. */
  recount: boolean;
  /** The predicate of the list it goes by. */
  list?: string;
  /** A change of it was told and nobody has asked since. */
  told: boolean;
  /** When it was looked at last. */
  at: number;
  /** When its reading began; and that of single records, which were asked for again since. */
  read?: number;
  again: Map<string, number>;
}

/** `read`: when the reading of it began. */
export interface Held { tree?: Tree | null; stale: boolean; told: boolean; at: number; read?: number }

export const keyOf = (l: LinkSeen): string => `${l.author} ${l.at} ${l.source} ${l.predicate} ${l.target}`;

export const action = (name: string, kind: string, label: string): Tree => n('ACTION', null, n('NAME', name), n('KIND', kind), n('LABEL', label), n('PARAMS'));

/** The question is for some of a kind, and not for all there is of it. */
export const isPart = (q: Query): boolean => Boolean(q.where && !q.whole || q.list);

/** What is done to something that is there: its id is not a new one. */
export const OWN = ['edit', 'delete', 'put', 'take', 'step', 'place', 'judge', 'find', 'back', 'look'];

export const newId = (): string => `ad4m://obj/${Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => 'abcdefghijklmnopqrstuvwxyz'[b % 26]).join('')}`;

/** A shape is links too: `sh://` ones, on the shape's own address. */
export const ofShape = ({ predicate: p }: LinkSeen): boolean => p.startsWith('sh://') || p.startsWith('http://www.w3.org/ns/shacl#') || p === NOTE || p === 'ad4m://shape' || p === 'ad4m://has_shape' || FLOWS.includes(p);

/** What a flow is made of, too. The last links of one that comes are its steps. */
export const FLOWS = ['ad4m://has_flow', 'ad4m://flow_uri', 'ad4m://hasState', 'ad4m://hasTransition', 'ad4m://stateName', 'ad4m://stateValue', 'ad4m://actionName', 'ad4m://fromState', 'ad4m://toState', 'ad4m://consensusRule', FLOW_GIVES, FLOW_MANY, FLOW_SAYS, FLOW_READS, FLOW_TAKES];

/** The same tree. */
export function equal(a: Tree | null, b: Tree | null): boolean {
  if (a === b) return true;
  return Boolean(a && b) && a![0] === b![0] && a![1] === b![1] && a![2] === b![2] && a![3].length === b![3].length && a![3].every((c, i) => equal(c, b![3][i]));
}
