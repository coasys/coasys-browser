/**
 * What a node says about itself. All of it stands in `description.json`, in a form the executor could answer by itself:
 * which things it has, what each is for, their fields with type, choices and sentence, what a change needs, and its
 * actions. `scripts/node-description.mjs` reads from the executor's code what is said there, and names what is by hand.
 *
 * This file, `description.json` and `map.json` are the only places where a method of the executor is named.
 */
import said from './description.json';
import { AI_SERVICES } from './ai';

export interface ActionMeta {
  /** Whose guard says who may do it: the call itself, or the one that counts of several (`by`). */
  method: string;
  /** It takes several calls: its name in `own.ts`. What it asks for then stands in `params`. */
  by?: string;
  params?: { name: string; type: string; label: string; whatFor?: string; optional?: boolean; many?: boolean; secret?: boolean; oneOf?: { value: string; label: string }[]; /** Its choices stand in this field of the thing. */ from?: string; now?: string; /** Of a file: whether it is read or written, and what it is called then. */ file?: string }[];
  /** Params that are always the same. */
  fixed?: Record<string, unknown>;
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
  /** It wants the thing whole: what is not changed is sent as it is. */
  whole?: boolean;
  /** Fields that begin with what the thing has there. */
  same?: string[];
  /** Params the call takes as a list, and here one at a time. */
  wrap?: string[];
  /** The param that takes the address of the thing, where it is not called as the field is. */
  idParam?: string;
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
  /** The field of the thing with which it can not be done any more, and what to say then. */
  unless?: { field: string; why: string };
  /** What it makes, as a core kind. */
  of?: string;
  /** It is more than one call: `SHARE` says which ones. */
  then?: 'share';
}
/** A field as the node describes it. `hand` names the parts nobody could read from the executor. */
/** A setting that is a part of one the executor has whole is called by its way in it, `log_config.rust_executor`; `base` is what is around it when there is nothing. */
export interface FieldMeta { base?: Record<string, unknown>;  type?: string; oneOf?: string[]; /** What its choices are called. */ words?: Record<string, string>; /** It stands in another field already. */ hide?: boolean; whatFor?: string; label?: string; restart?: boolean; machine?: boolean; secret?: boolean; section?: string; hand?: string[] }
export interface NounMeta {
  /** Aggregate used by a node view, not another navigation row. */
  viewOnly?: boolean;
  label: string;
  /** One of them. */
  one_label?: string;
  whatFor: string;
  section: string;
  /** It stands with others of this name on a page of their own, the first of them in front. */
  page?: string;
  /** The core kind of one of them, when it is not a record. */
  core?: string;
  /** What the executor does not say about it. */
  missing?: string[];
  fields?: Record<string, FieldMeta>;
  /** With the call that lists them: what it is asked for, and other calls whose answers are fields of the same thing. */
  params?: Record<string, unknown>;
  also?: Record<string, string | { method: string; params: Record<string, unknown>; at?: string }>;
  /** The field with the agents a thing belongs to: what is only of others is not in the list. */
  owners?: string;
  /** The answer is a word, or a list of words: they stand in this field. */
  plain?: string;
  /** The answer is a thing of another kind, or nothing: this of it stands in that field. */
  pick?: { as: string; at: string };
  /** It is asked for when somebody looks, and not before. */
  lazy?: boolean;
  /** It is asked for again when somebody looks and it is older than this, in ms. */
  fresh?: number;
  /** The call that lists them, or answers the one there is. With `by` it is the one whose guard counts, and `own.ts` reads. */
  read: string;
  by?: string;
  /** What of the browser it is good for, `calls`: there one is shown the way to it. */
  helps?: string;
  /** Somebody waits for an answer: the browser says so wherever one is. */
  urgent?: string;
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
/** Changing what a space can hold: its shapes, and the notes beside them. And a file, for the text of a view. */
export const DNA = { shapes: 'perspective.shapes', register: 'perspective.registerShapes', links: 'perspective.queryLinks', add: 'perspective.addLinks', remove: 'perspective.removeLinks', again: 'perspective.addLinkExpression', languages: 'language.all', file: 'expression.create' };
export const RENAME = 'perspective.update';
export const STEP = 'perspective.proposeFlowTransition';

/** What makes a space with shapes in it, and what shares it. */
/** Making a space, and coming into one of others: both answer with the space. */
export const JOIN = 'neighbourhood.join';
/** The name of a space that is there for a moment only, to sign with. */
export const PASSING = 'Signing my profile';
export const MAKE = { space: 'perspective.create', shapes: 'perspective.registerShapes', links: 'perspective.addLinks', asked: 'perspective.queryLinks', share: 'neighbourhood.publish' };

/** What a space can carry a call with, and the read that says so. A call is offered to who may make one. */
export const CARRIES: Record<string, string> = { signals: 'neighbourhood.hasTelepresence', relay: 'sfu.servesAllMembers' };
/** Whether the host serves these agents, by their keys: a host since AD4M has it. It goes by who is in one call, `relay` above by all members. */
export const SERVES = 'sfu.servesAgents';
export const CALLS = 'sfu.callJoin';
/** Where the node listens for the sound and pictures it passes on. */
export const PASSES = 'sfu.status';
/** Who is in a shared space, and the online status of its agents, where it is written who is at which place. */
export const PEOPLE = { members: 'neighbourhood.otherAgents', online: 'neighbourhood.onlineAgents', own: 'neighbourhood.ownOnlineStatus', set: 'neighbourhood.setOnlineStatus' };
/** Writing down what somebody says: a model of this node, a stream to it, and the text that comes back. The sound goes by a request of its own. */
export const SPEECH = { models: 'ai.models', preferred: 'ai.getDefaultModel', kind: 'TRANSCRIPTION', open: 'ai.transcriptionOpen', close: 'ai.transcriptionClose', text: 'transcription-text', sound: '/api/v1/ai/transcription/feed' };
/** What a language model finds in what was said, and what people say to it. */
export const FIND = { list: 'perspective.interpretationOverlays', keep: 'perspective.acceptInterpretation', skip: 'perspective.rejectInterpretation', start: 'perspective.addAutoProcessor', stop: 'perspective.removeAutoProcessor', mine: 'auto-processor-event', theirs: 'auto-processor-neighbourhood-state', kind: 'LLM' };
/** Something for everybody who is in a space now, and the event it comes with. */
export const AIR = { tell: 'neighbourhood.sendBroadcast', heard: 'signal' };

/**
 * To share a space the node needs a link language of its own for it: made from a template it knows, then published, then
 * the space with it. So it is three calls, and may take a minute. Before them it is asked which link server it uses.
 */
export const SHARE = { info: 'runtime.info', templates: 'runtime.linkLanguageTemplates', language: 'language.applyTemplate', publish: 'neighbourhood.publish' };
/** The thing of the node that is a space: a new one is made in its group. */
export const SPACES = 'Perspective';
/** The thing of the node that says who one is. */
export const SELF = 'Profile';

export const NODE = said as unknown as { name: string; whatFor: string; keptBy: string; keptWhat: string; inside: Record<string, NounMeta> };
export const NOUNS = NODE.inside;

/** AI settings is a public aggregate of source-owned reads; keys stay in native secret forms. */
NOUNS.AiSetup = {
  label: 'AI & connections', one_label: 'AI settings', whatFor: 'Models and connected apps',
  section: 'AI', read: 'ai.models', by: 'aiSetup', viewOnly: true, one: true, lazy: true, fresh: 1500,
  live: ['model-status', 'ai-endpoint-status', 'ai-local-progress'],
  item: { refresh: { method: 'ai.models', by: 'refreshAi', kind: 'start', label: 'Reload AI settings', params: [] } },
};
for (const name of ['Model', 'Endpoint']) {
  const noun = NOUNS[name];
  noun.item!.settingsEdit = { ...noun.item!.edit, kind: 'start' };
}
NOUNS.Model.make!.add.by = 'addAiModel';
NOUNS.Model.make!.add.label = 'Add a model';
NOUNS.Model.item!.settingsEdit.label = 'Edit model';
NOUNS.Model.item!.standard.label = 'Make default';
NOUNS.Endpoint.make!.add.label = 'Add a server';
NOUNS.Endpoint.make!.add.labels = { baseUrl: 'Address', apiKey: 'API key', kind: 'Server', maxNumCtx: 'Context limit', name: 'Name' };
NOUNS.Endpoint.item!.settingsEdit.label = 'Edit model server';
NOUNS.Endpoint.item!.settingsEdit.labels = NOUNS.Endpoint.make!.add.labels;

const endpointParams: NonNullable<ActionMeta['params']> = [
  { name: 'service', type: 'choice', label: 'Server', oneOf: [...AI_SERVICES.map(s => ({ value: s.id, label: s.label })), { value: 'custom', label: 'Custom' }] },
  { name: 'protocol', type: 'choice', label: 'Protocol (custom server)', optional: true, oneOf: [{ value: 'ollama', label: 'Ollama' }, { value: 'llama-server', label: 'llama-server' }, { value: 'vllm', label: 'vLLM' }, { value: 'openai', label: 'OpenAI' }, { value: 'anthropic', label: 'Anthropic' }, { value: 'openai-audio', label: 'OpenAI audio' }, { value: 'openai-compatible', label: 'OpenAI-compatible' }] },
  { name: 'baseUrl', type: 'string', label: 'Address', optional: true, whatFor: 'Leave empty to use the selected service address' },
  { name: 'apiKey', type: 'string', label: 'API key', optional: true, secret: true, whatFor: 'Leave empty to keep the key that is set' },
  { name: 'removeKey', type: 'boolean', label: 'Remove key', optional: true },
  { name: 'maxContext', type: 'number', label: 'Context limit', optional: true },
  { name: 'name', type: 'string', label: 'Name', optional: true, whatFor: 'Named after the server when left empty' },
];
NOUNS.Endpoint.by = 'endpointSettings';
NOUNS.Endpoint.fields!.apiKey = { secret: true, hide: true };
NOUNS.Endpoint.make!.add = { ...NOUNS.Endpoint.make!.add, by: 'saveAiEndpoint', params: endpointParams.map(p => p.name === 'service' ? { ...p, now: 'ollama' } : p) };
NOUNS.Endpoint.item!.settingsEdit = { ...NOUNS.Endpoint.item!.settingsEdit, by: 'saveAiEndpoint', params: endpointParams,
  same: ['service', 'protocol', 'baseUrl', 'maxContext', 'name'], nest: undefined, idParam: 'id', whole: true, unless: { field: 'managed', why: 'Start, stop or remove it under Local AI.' } };
NOUNS.Endpoint.item!.remove.unless = { field: 'managed', why: 'Start, stop or remove it under Local AI.' };

NOUNS.AiSetup.item!.detect = { method: 'ai.detectEndpoints', by: 'detectAiEndpoints', kind: 'start', label: 'Look on this machine', params: [] };

const modelParams: NonNullable<ActionMeta['params']> = [
  { name: 'modelType', type: 'choice', label: 'Used for', now: 'LLM', oneOf: [{ value: 'LLM', label: 'Chat' }, { value: 'EMBEDDING', label: 'Search' }, { value: 'TRANSCRIPTION', label: 'Transcription' }, { value: 'SPEECH', label: 'Speech' }] },
  { name: 'endpointId', type: 'string', label: 'Server' },
  { name: 'remoteModel', type: 'string', label: 'Model' },
  { name: 'name', type: 'string', label: 'Name', optional: true, whatFor: 'Named after the model when left empty' },
  { name: 'nativeTools', type: 'boolean', label: 'Tools as definitions', optional: true },
];
NOUNS.Model.make!.add.params = modelParams;
// The page's own words, not the ones the plain list of the node has for the same fields.
NOUNS.Model.make!.add.labels = undefined;
NOUNS.Model.item!.settingsEdit.labels = undefined;
NOUNS.Model.item!.settingsEdit.params = modelParams.map(({ now, ...field }) => field);
NOUNS.Model.item!.settingsEdit.same = modelParams.map(p => p.name);
NOUNS.Model.item!.settingsEdit.idParam = 'id';

NOUNS.Model.item!.standard = { ...NOUNS.Model.item!.standard, by: 'setAiDefault', params: [], idParam: 'id' };

NOUNS.LocalAi.item!.remove = {
  ...NOUNS.LocalAi.item!.remove, by: 'removeLocalAi', fixed: undefined,
  params: [{ name: 'deleteFiles', type: 'boolean', label: 'Also delete the downloaded models and programs', optional: true, whatFor: 'Kept, they are not downloaded again if you install local AI later. Other agents on this computer can use the same files: deleted, they download them again.' }],
  confirm: 'Remove local AI? Its model servers stop, and its models are no longer the defaults. Apps asking for a model will use another one if there is one.',
};

NOUNS.Endpoint.item!.edit = { ...NOUNS.Endpoint.item!.settingsEdit, kind: 'edit' };

NOUNS.Model.item!.settingsEdit.by = 'updateAiModel';
NOUNS.Model.item!.edit = { ...NOUNS.Model.item!.settingsEdit, kind: 'edit' };

/**
 * A person reads “host” for what AD4M calls a node or an executor. The words come from AD4M's own description and from ours, and a
 * field that is new there comes with its own: so they are put into the person's words here, all of them and in one place.
 */
export const asHost = (text: string): string => text.replace(/\b(ad4m )?executor\b/gi, (w) => (/^[A-Z]/.test(w) ? 'Host' : 'host')).replace(/\bnode(s?)\b/g, 'host$1').replace(/\bNode(s?)\b/g, 'Host$1')
  .replace(/\bThis host as a host for\b/, 'This host, for');
/** What a person reads, by the name it has in the description. All else are names of calls and fields. */
const READ = new Set(['name', 'label', 'one_label', 'whatFor', 'keptWhat', 'confirm', 'why', 'hint', 'held', 'section', 'title']);
const LISTS = new Set(['labels', 'words', 'missing', 'hints']);
const hostly = (it: unknown, all = false): void => {
  if (!it || typeof it !== 'object') return;
  const o = it as Record<string, unknown>;
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'string') { if (all || (READ.has(k) && /\s|^[A-Z]/.test(v))) o[k] = asHost(v); } else hostly(v, all || LISTS.has(k));
  }
};
hostly(NODE);
