/**
 * What a perspective says beside its shapes: how records move (AD4M's `SHACLFlow`), where each one is, and where
 * things stand on a canvas (We's `Placement`). Read here, and written as operations of the caller's own line.
 */
import type { Flow, Run, Shape } from '../shapes';
import { node, type Tree } from '../tree';
import type { Handle, Reader, Row } from './reader';

/** The classes the executor keeps a run in. They are bookkeeping: their state is shown at the record they are about. */
export const RUNS = 'ad4m://FlowInstance';
const VOTES = 'ad4m://FlowTransitionProposal';
export const BOOKS = [RUNS, VOTES];
/** `unplaced`: the run stands at the hidden beginning, or nothing is known of where it stands. */
export interface Runs { of: Map<string, (Run & { instance: string; unplaced?: boolean })[]> }
/**
 * The state every run of a flow We installs begins in, before it is put anywhere (We's `flowRuns.ts`). It is never shown:
 * a thing that stands there is where the flow begins, as one that nobody has moved.
 */
export const ENTRY = '_entry';

/**
 * AD4M has a word for what comes out of a flow (`outputTypes`), and none for whether one becomes many, nor for a sentence for people. These are links of
 * our own at the address of the flow: whoever does not know them passes over them. `in`: many become one. `out`: one becomes many. `both`.
 */
export const FLOW_MANY = 'coasys://browser/flow_many';
export const FLOW_SAYS = 'coasys://browser/flow_says';
/** AD4M's own: what comes out, as one statement for all of it. */
export const FLOW_GIVES = 'ad4m://outputTypes';
export const givesTarget = (classes: string[]): string => `literal:string:${encodeURIComponent(JSON.stringify(classes))}`;
/** These as the page has them. Somebody else may have written anything there. */
export const saidOf = (gives: string[] | undefined, many?: string, says?: string): Pick<Flow, 'gives' | 'many' | 'says'> => ({
  ...(gives?.length ? { gives } : {}), ...(many === 'in' || many === 'out' || many === 'both' ? { many } : {}), ...(says?.trim() ? { says: says.trim().slice(0, 120) } : {}),
});

/** AD4M gives a thousand at once at most: a place can have more things on their way. */
const PAGE = 1000;
async function all(reader: Reader, uuid: string, cls: string): Promise<Row[]> {
  const out: Row[] = [];
  for (let offset = 0; offset < 20 * PAGE; offset += PAGE) {
    const { rows } = await reader.query(uuid, cls, { limit: PAGE, ...(offset ? { offset } : {}), order: [['timestamp', 'ASC']] });
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}
/** The runs of a space, by the record each is about. A state nobody derived yet is the first one of its flow. */
export async function runsOf(reader: Reader, { uuid }: Handle, flows: (Flow & { uri: string })[], shapes: Shape[]): Promise<Runs> {
  const of: Runs['of'] = new Map();
  if (!flows.length || !shapes.some((s) => s.cls === RUNS)) return { of };
  const rows = await all(reader, uuid, RUNS);
  const states = await reader.flowStates(uuid);
  const votes = shapes.some((s) => s.cls === VOTES) ? await all(reader, uuid, VOTES) : [];
  for (const row of rows) {
    const flow = flows.find((f) => f.uri === row.flowUri);
    const about = String(row.subject ?? '');
    if (!flow || of.get(about)?.some((r) => r.flow === flow.name)) continue;
    const unplaced = !states[row.id] || states[row.id] === ENTRY;
    const state = unplaced ? flow.states[0]?.name : states[row.id];
    const open = votes.filter((v) => v.flowInstance === row.id && v.fromState === state);
    of.set(about, [...(of.get(about) ?? []), {
      instance: row.id, flow: flow.name, state, ...(unplaced && flow.entry ? { unplaced } : {}),
      votes: open.flatMap((v) => [...new Set([v.proposer, ...[v.acceptedBy ?? []].flat()].filter(Boolean).map(String))].map((by) => ({ to: String(v.toState), by }))),
    }]);
  }
  return { of };
}

/** The anchors of We's `Placement`. A shape with these three can say where a thing stands on a canvas. */
const PLACED = { node: 'we://placed_node', x: 'we://x', y: 'we://y', type: 'we://node_type' };
/**
 * Its unit is a pixel on We's canvas, where a card is 200 wide. Here a place is a part of the level's width and height, so
 * that it holds on every screen: on We's canvas that is this wide and high, about as a wide screen shows it.
 */
const CANVAS = { x: 900, y: 450 };
export interface PlaceShape { shape: Shape; node: string; x: string; y: string; type?: string }

/** The anchors of We's `Relationship`: a connection somebody drew, in their own words. */
const RELATES = { FROM: 'we://relationship_source', TO: 'we://relationship_target', WORDS: 'we://title', FROM_KIND: 'we://source_type', TO_KIND: 'we://target_type', KEY: 'we://connection' };
/**
 * The words with which one thing is a part of the other in We: the tree of a canvas goes from the source to the target, and this is what
 * We tells a model to write there ("Includes" rather than "is part of"). Its `children` are only for collections.
 */
const PART = 'includes';
export function connectsOf(shape: Shape): Tree | undefined {
  const at = Object.entries(RELATES).flatMap(([word, path]) => { const p = shape.properties.find((x) => x.path === path)?.name; return p ? [node(word, p)] : []; });
  return ['FROM', 'TO', 'WORDS'].every((w) => at.some((t) => t[0] === w)) ? node('CONNECTS', null, ...at, node('BELOW', PART)) : undefined;
}

export function placeShape(shapes: Shape[]): PlaceShape | undefined {
  for (const shape of shapes) {
    const at = (path: string) => shape.properties.find((p) => p.path === path)?.name;
    const [node, x, y] = [at(PLACED.node), at(PLACED.x), at(PLACED.y)];
    if (node && x && y) return { shape, node, x, y, type: at(PLACED.type) };
  }
  return undefined;
}
/** The predicate a canvas has its placements by. */
export const CANVAS_OF = 'ad4m://has_child';
/** `by` and `at`: whose word it was, and when. */
export interface Placed { id: string; node: string; x: number; y: number; by: string; at: string }
export async function placesOf(reader: Reader, uuid: string, p: PlaceShape, level: string): Promise<Placed[]> {
  const { rows } = await reader.query(uuid, p.shape.cls, { parent: { id: level, predicate: CANVAS_OF }, limit: 1000 });
  return rows.map((r) => ({ id: r.id, node: String(r[p.node] ?? ''), x: Number(r[p.x] ?? 0) / CANVAS.x, y: Number(r[p.y] ?? 0) / CANVAS.y, // Who made the record is known. Who changed it last the executor does not say.
    by: !r.updatedAt || r.updatedAt === r.createdAt ? String(r.author ?? '') : '', at: String(r.updatedAt ?? r.createdAt ?? '') }));
}
/** The operations that put a thing somewhere on a level. */
export function placeOps(p: PlaceShape, level: string, had: Placed | undefined, node: string, type: string, x: number, y: number, id: string): object[] {
  const at = { [p.x]: Math.round(x * CANVAS.x), [p.y]: Math.round(y * CANVAS.y) };
  if (had) return [{ op: 'update', class: p.shape.cls, id: had.id, set: at }];
  return [{ op: 'create', class: p.shape.cls, id, values: { ...at, [p.node]: node, ...(p.type ? { [p.type]: type } : {}) }, parent: { id: level, predicate: CANVAS_OF } }];
}
