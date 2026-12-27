/**
 * What a node says about itself. All of it stands in `description.json`, in a form the executor could answer by itself:
 * which things it has, what each is for, their fields with type, choices and sentence, what a change needs, and its
 * actions. `scripts/node-description.mjs` reads from the executor's code what is said there, and names what is by hand.
 *
 * This file, `description.json` and `map.json` are the only places where a method of the executor is named.
 */
import said from './description.json';

export interface ActionMeta {
  method: string;
  label: string;
  /** create | edit | delete | start, as in `/CAN`. */
  kind: string;
  /** The question the host asks before it sends. `{title}` is the thing's name. */
  confirm?: string;
  /** Fields that must never be shown or kept. */
  secret?: string[];
  labels?: Record<string, string>;
  /**
   * It takes any of the thing's fields by name, as a map under this param, and the names of those to take
   * away under `unset`. The executor says which fields there are and who may write them, not of what type.
   */
  map?: { set: string; unset: string; hint: string };
  /** Its fields are those of the type of this one param. */
  nest?: string;
  /** Fields that name one of another list of the node. */
  lists?: Record<string, string>;
  /** Only the browser's own pages may ask for it, never a view: why, in one word (`vocab.rs`, GUARD). */
  guard?: string;
  /** It is shown, and asked about, and not sent: why. */
  held?: string;
  /** The field of the thing without which it can not be done, and what to say then. */
  needs?: { field: string; why: string };
  /** Where a result that is not an error says what was refused. */
  refusals?: string;
}
/** A field as the node describes it. `hand` names the parts nobody could read from the executor. */
export interface FieldMeta { type?: string; oneOf?: string[]; whatFor?: string; label?: string; restart?: boolean; machine?: boolean; secret?: boolean; section?: string; hand?: string[] }
export interface NounMeta {
  label: string;
  /** One of them. */
  one_label?: string;
  whatFor: string;
  section: string;
  /** The core kind of one of them, when it is not a record. */
  core?: string;
  /** What the executor does not say about it. */
  missing?: string[];
  fields?: Record<string, FieldMeta>;
  /** With the call that lists them: what it is asked for, and other calls whose answers are fields of the same thing. */
  params?: Record<string, unknown>;
  also?: Record<string, string>;
  /** It is asked for when somebody looks, and not before. */
  lazy?: boolean;
  /** It is asked for again when somebody looks and it is older than this, in ms. */
  fresh?: number;
  /** The call that lists them, or answers the one there is. */
  read: string;
  /** There is one, not a list. */
  one?: boolean;
  /** Where in the answer the fields are, and where it lists all there can be, each with who may write it. */
  values?: { values: string; keys: string };
  /** The field of a row that is its address, and the one that is its name (a path, `auth.appName`). */
  id?: string;
  title?: string;
  /** The `Owner` of the guards whose resource this is: `Owns(<owner> …)`. */
  owner?: string;
  /** Events after which the list is asked again. */
  live?: string[];
  /** Actions on the collection, and on one of them. */
  make?: Record<string, ActionMeta>;
  item?: Record<string, ActionMeta>;
}

/** The one call that writes records of a space: a list of creates, updates and deletes, all or none. */
export const WRITE = 'perspective.mutate';
export const RENAME = 'perspective.update';
export const STEP = 'perspective.proposeFlowTransition';

/** What a space can carry a call with, and the read that says so. A call is offered to who may make one. */
export const CARRIES: Record<string, string> = { signals: 'neighbourhood.hasTelepresence', relay: 'sfu.servesAllMembers' };
export const CALLS = 'sfu.callJoin';
/** Who is in a shared space, and the online status of its agents, where it is written who is at which place. */
export const PEOPLE = { members: 'neighbourhood.otherAgents', online: 'neighbourhood.onlineAgents', own: 'neighbourhood.ownOnlineStatus', set: 'neighbourhood.setOnlineStatus' };
/** Writing down what somebody says: a model of this node, a stream to it, and the text that comes back. The sound goes by a request of its own. */
export const SPEECH = { models: 'ai.models', preferred: 'ai.getDefaultModel', kind: 'TRANSCRIPTION', open: 'ai.transcriptionOpen', close: 'ai.transcriptionClose', text: 'transcription-text', sound: '/api/v1/ai/transcription/feed' };
/** What a language model finds in what was said, and what people say to it. */
export const FIND = { list: 'perspective.interpretationOverlays', keep: 'perspective.acceptInterpretation', skip: 'perspective.rejectInterpretation', start: 'perspective.addAutoProcessor', stop: 'perspective.removeAutoProcessor', mine: 'auto-processor-event', theirs: 'auto-processor-neighbourhood-state', kind: 'LLM' };
/** Something for everybody who is in a space now, and the event it comes with. */
export const AIR = { tell: 'neighbourhood.sendBroadcast', heard: 'signal' };

/** The thing of the node that is a space: a new one is made in its group. */
export const SPACES = 'Perspective';

export const NODE = said as unknown as { name: string; whatFor: string; keptBy: string; keptWhat: string; inside: Record<string, NounMeta> };
export const NOUNS = NODE.inside;
