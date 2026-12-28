/**
 * We's own records read as what they are for this browser. A call there is a collection of the kind `call`, and what was
 * said in it are its children, texts that say whether somebody spoke or typed them. Their shapes do not say that they
 * are a call and a message, as the browser's interfaces ask for: here it is said for them. Nothing is written into the
 * space for it, and what is written into a call is what We writes, so that both read the same.
 */
import type { Shape } from '../shapes';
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
/** The sound of a call goes by this name in We, so that its people and ours meet. */
export const roomOf = (kind: string | undefined, id: string): string => (kind === COLLECTION ? `call:${id}` : id);
