/**
 * We's own records read as what they are for this browser. A call there is a collection of the kind `call`, and what was
 * said in it are its children, texts that say whether somebody spoke or typed them. Their shapes do not say that they
 * are a call and a message, as the browser's interfaces ask for: here it is said for them. Nothing is written into the
 * space for it, and what is written into a call is what We writes, so that both read the same.
 */
import { keptByWe } from '../kinds/builtin';
import { isMany, isReference, type PropertyShape, type Shape } from '../kinds/shapes';
import type { Tree } from '../engine/tree';

const TALK = 'https://coasys.org/sdna/talk#';
export const MESSAGE = `${TALK}MessageShape`;
export const COLLECTION = 'we://CollectionBlock';
export const LINE = 'we://TextBlock';
const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];

export function known(shape: Shape): Shape {
  if (shape.cls === LINE) {
    const means: Record<string, string> = { text: `${TALK}Message.text`, source: `${TALK}Message.source` };
    return { ...shape, parents: [...shape.parents, MESSAGE], ...(shape.parents.includes(MESSAGE) ? {} : { assumed: [MESSAGE] }), properties: shape.properties.map((p) => (p.name && means[p.name] ? { ...p, anchor: means[p.name] } : p)) };
  }
  if (shape.cls === COLLECTION) return { ...shape, properties: shape.properties.map((p) => (p.name === 'children' && !p.target_class_name && !p.class ? { ...p, target_class_name: 'TextBlock' } : p)) };
  return shape;
}
/** What starts a call at the space, where We's shapes are. `group`: what collections are called here. */
export const callOf = (group: string): Tree => n('ACTION', null, n('NAME', 'call'), n('KIND', 'add'), n('LABEL', 'New call'), n('OF', group), n('INTO', group), n('IS', `${TALK}CallShape`),
  // Which of the collections are calls.
  n('WHICH', null, n('WHERE', null, n('OBJECT', null, n('ENTRY', null, n('NAME', 'kind'), n('VALUE', 'call'))))),
  n('PARAMS', null, n('PARAM', null, n('NAME', 'participants'), n('TYPE', 'ref'), n('LABEL', 'who is in it'), n('MANY'), n('ANCHOR', `${TALK}Call.present`))));
export const callValues = (values: Record<string, unknown>): Record<string, unknown> => ({ ...values, kind: 'call', mode: 'feed' });
/**
 * What was spoken in a call stands in the call, and is not one of the texts of the place: a talk of a minute has twenty. So what is
 * written at a thing stands at that thing. Who asks for it by the field that says so gets it.
 */
export const unheard = (shape: Shape): { field: string; where: Record<string, unknown> } | undefined => {
  const [field, what] = shape.cls === LINE ? ['source', 'spoken'] : ['kind', ANSWER];
  return (shape.cls === LINE || shape.cls === COLLECTION) && shape.properties.some((p) => p.name === field) ? { field, where: { NOT: { [field]: what } } } : undefined;
};

// ---- the chat of a space, and of a thing in it ----

/** The collection everything of a space hangs on, its messages too: We makes it with the space, and says which one it is. */
export const ROOT = 'we://root';
/** The one that is made where a space has none. It has the same address at everybody, so two who write first at the same moment write into one. */
export const HOME = 'coasys://talk';
export const homeValues = { kind: 'channel', mode: 'feed' };
const ANSWER = 'reply';
const RESPONSE = 'we://response';
/** What somebody writes in a chat: one text. `ANSWERS`: the list of a line with what was answered to it. */
const says = (name: string, label: string, of: string, into: string, text: string): Tree => n('ACTION', null, n('NAME', name), n('KIND', 'say'), n('LABEL', label), n('OF', of), n('INTO', into), n('UNDO', 'delete'), n('IS', MESSAGE), n('ANSWERS', 'responses'),
  n('PARAMS', null, n('PARAM', null, n('NAME', text), n('TYPE', 'string'), n('LABEL', 'text'), n('REQUIRED'), n('ANCHOR', `${TALK}Message.text`))));
export const SAY = 'talk';
export const COMMENT = 'comment';
/** `group`: what texts are called here, `into`: where those of this chat are. */
export const talkOf = (group: string, into: string): Tree => says(SAY, 'New message', group, into, 'text');
export const commentOf = (group: string, into: string): Tree => says(COMMENT, 'New comment', group, into, 'textContent');
/** The kinds a chat needs are put in, for everybody in the space. No view may do that. */
export const BEGIN = 'begin-talk';
/** What a chat is made of is what a call is made of too: who has the one can begin the other. */
export const beginOf = (): Tree => n('ACTION', null, n('NAME', BEGIN), n('KIND', 'rules'), n('GUARD', 'rules'), n('LABEL', 'Begin a chat'), n('IS', MESSAGE), n('IS', `${TALK}CallShape`), n('PARAMS'));
/** The list of a thing that takes what others say about it. */
export const answersOf = (shape: Shape) => shape.properties.find((p) => p.path === RESPONSE && isMany(p));
/**
 * A thing of a kind that has no such list gets what is said at it all the same, by the same statement from the thing to the comment: it
 * is no field of its kind and changes no shape, and We reads a comment on whatever it is from. Nothing of the two is all a kind is.
 */
export const RESPONDS: PropertyShape = { name: 'we:response', path: RESPONSE, collection: true };
/** The kinds a comment is made of. Where one is missing, the first message brings them. */
export const HOLDS_TALK = [COLLECTION, LINE];
/** What is said at is no thing one talks about: a message, a call, a connection. */
export const talkedAbout = (shape: Shape): boolean => !shape.connects && shape.cls !== LINE && !shape.parents.includes(MESSAGE) && !shape.parents.includes(`${TALK}CallShape`);
/** Which of the collections there are what somebody wrote at a thing: a call about it hangs there too. */
export const ANSWERED = { kind: ANSWER };
export const CHANNEL = 'channel';
export const TYPED = { source: 'typed' };
/**
 * Where these two are all there is of We's own kinds, they came with the first message: they hold what is said, and nobody makes one of
 * them as a thing. A space as We makes it has more, and there a text is a thing like any other.
 */
export const onlySaid = (shapes: Shape[]): string[] => {
  const we = shapes.map((s) => s.cls).filter(keptByWe);
  return we.includes(LINE) && we.every((c) => c === LINE || c === COLLECTION) ? we : [];
};
/** Whether everybody adds to this collection on their own. Any other one is a text of whoever wrote it, and nobody writes into it. */
export const isFeed = (record: Tree): boolean => record[3].find((c) => c[0] === 'mode')?.[1] !== 'document';
/** What somebody wrote at a thing, as We keeps it: a document of one paragraph, hanging on the thing and on its thread. */
export function commentOps(id: string, line: string, text: string, at: string, of: string, list?: string): object[] {
  const document = JSON.stringify([{ _type: 'block', _key: line, style: 'normal', text, children: [{ _type: 'span', _key: 's1', text, marks: [] }], markDefs: [] }]);
  const data_base64 = btoa(Array.from(new TextEncoder().encode(document), (b) => String.fromCharCode(b)).join(''));
  return [
    { op: 'create', class: COLLECTION, id, values: { kind: ANSWER, mode: 'document', textContent: text, editorState: { data_base64, name: 'editor-state.json', file_type: 'application/json' } }, parent: list ? { id: at, relation: list, model: of } : { id: at, predicate: RESPONSE } },
    // Typed at a thing, and no thing of its own.
    { op: 'create', class: LINE, id: line, values: { text, source: 'typed' }, parent: { id, relation: 'children', model: COLLECTION } },
    // A kind without the list has no thread either: that statement is made beside these (`threadOf`).
    ...(list ? [{ op: 'update', class: of, id: at, add: { thread: [id] } }] : []),
  ];
}
export const threadOf = (at: string, id: string) => ({ source: at, predicate: 'we://thread', target: id });
/** The sound of a call goes by this name in We, so that its people and ours meet. */
export const roomOf = (kind: string | undefined, id: string): string => (kind === COLLECTION ? `call:${id}` : id);

const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
/** What a call and a line of it are in a space, as far as somebody who reads the lines has to know. `held`: the call lists its lines; otherwise a line names its call. */
export interface TalkForm { we: boolean; call: string; line: string; type: [string, string]; text: { name: string; path: string }; to: { name: string; path: string; held: boolean }; source?: string }
/** We's own, or what the shapes of a space say of themselves by the interfaces of talk. Nothing where one of the two is missing. */
export function talkForm(shapes: Shape[]): TalkForm | undefined {
  const own = ownForm(shapes);
  // We's two kinds that came for what is said at a thing do not take the place of the space's own talk and calls.
  if (HOLDS_TALK.every((c) => shapes.some((s) => s.cls === c)) && !(own && onlySaid(shapes).length)) return { we: true, call: COLLECTION, line: LINE, type: [RDF, LINE], text: { name: 'text', path: 'we://text' }, to: { name: 'children', path: 'ad4m://has_child', held: true }, source: 'we://text_source' };
  return own;
}
function ownForm(shapes: Shape[]): TalkForm | undefined {
  const call = shapes.find((s) => s.parents.includes(`${TALK}CallShape`));
  for (const s of call ? shapes.filter((x) => x.parents.includes(MESSAGE)) : []) {
    const type = s.properties.find((p) => p.has_value !== undefined);
    const text = s.properties.find((p) => (p.anchor ?? p.path) === `${TALK}Message.text`);
    const to = s.properties.find((p) => p.name && isReference(p) && !isMany(p) && ((!p.target_class_name && !p.class) || p.target_class_name === call!.name || p.class === call!.cls));
    if (type && text?.name && to) return { we: false, call: call!.cls, line: s.cls, type: [type.path, type.has_value!], text: { name: text.name, path: text.path }, to: { name: to.name!, path: to.path, held: false } };
  }
  return undefined;
}
