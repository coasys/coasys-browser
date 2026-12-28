/**
 * We's own records read as what they are for this browser. A call there is a collection of the kind `call`, and what was
 * said in it are its children, texts that say whether somebody spoke or typed them. Their shapes do not say that they
 * are a call and a message, as the browser's interfaces ask for: here it is said for them. Nothing is written into the
 * space for it, and what is written into a call is what We writes, so that both read the same.
 */
import { isMany, isReference, type Shape } from '../shapes';
import type { Tree } from '../tree';

const TALK = 'https://coasys.org/sdna/talk#';
export const COLLECTION = 'we://CollectionBlock';
export const LINE = 'we://TextBlock';
const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];

export function known(shape: Shape): Shape {
  if (shape.cls === LINE) {
    const means: Record<string, string> = { text: `${TALK}Message.text`, source: `${TALK}Message.source` };
    return { ...shape, parents: [...shape.parents, `${TALK}MessageShape`], properties: shape.properties.map((p) => (p.name && means[p.name] ? { ...p, anchor: means[p.name] } : p)) };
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
/** What was spoken in a call stands in the call, and is not one of the texts of the place: a talk of a minute has twenty. Who asks for it by its source gets it. */
export const unheard = (shape: Shape): { where?: Record<string, unknown> } => (shape.cls === LINE && shape.properties.some((p) => p.name === 'source') ? { where: { NOT: { source: 'spoken' } } } : {});
/** The sound of a call goes by this name in We, so that its people and ours meet. */
export const roomOf = (kind: string | undefined, id: string): string => (kind === COLLECTION ? `call:${id}` : id);

const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
/** What a call and a line of it are in a space, as far as somebody who reads the lines has to know. `held`: the call lists its lines; otherwise a line names its call. */
export interface TalkForm { we: boolean; call: string; line: string; type: [string, string]; text: { name: string; path: string }; to: { name: string; path: string; held: boolean }; source?: string }
/** We's own, or what the shapes of a space say of themselves by the interfaces of talk. Nothing where one of the two is missing. */
export function talkForm(shapes: Shape[]): TalkForm | undefined {
  if (shapes.some((s) => s.cls === COLLECTION) && shapes.some((s) => s.cls === LINE)) return { we: true, call: COLLECTION, line: LINE, type: [RDF, LINE], text: { name: 'text', path: 'we://text' }, to: { name: 'children', path: 'ad4m://has_child', held: true }, source: 'we://text_source' };
  const call = shapes.find((s) => s.parents.includes(`${TALK}CallShape`));
  for (const s of call ? shapes.filter((x) => x.parents.includes(`${TALK}MessageShape`)) : []) {
    const type = s.properties.find((p) => p.has_value !== undefined);
    const text = s.properties.find((p) => (p.anchor ?? p.path) === `${TALK}Message.text`);
    const to = s.properties.find((p) => p.name && isReference(p) && !isMany(p) && ((!p.target_class_name && !p.class) || p.target_class_name === call!.name || p.class === call!.cls));
    if (type && text?.name && to) return { we: false, call: call!.cls, line: s.cls, type: [type.path, type.has_value!], text: { name: text.name, path: text.path }, to: { name: to.name!, path: to.path, held: false } };
  }
  return undefined;
}
