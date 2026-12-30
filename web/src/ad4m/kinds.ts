/**
 * How a space on AD4M keeps its views and its kinds. A view is a record of a shape of our own, `View`: its text is a file of
 * the node's file language, or stands in the record itself where the node has none, or when a program wrote it as a draft. A kind
 * is a SHACL shape. What SHACL has no word for (label, icon, colour) stands in the note We keeps at a shape, under its
 * names, so that We finds the icon too. Which record a model made is a record of another shape, `Mark`.
 *
 * The two shapes come into a space with the first thing that needs them.
 */
import { grown, MOST, type ShapeChange, type Version } from '../dna/dna';
import type { Beside } from '../dna/dna-edit';
import { TITLES } from '../kinds/names';
import type { Shape } from '../kinds/shapes';
import type { Put, Spot } from '../map/spots';
import type { Reader, Row } from './reader';

const NS = 'coasys://browser/';
export const VIEW = `${NS}View`;
export const MARK = `${NS}Mark`;
/** Where somebody put a thing on the map. */
export const SPOT = `${NS}Spot`;
/** How the predicates of their fields begin. */
export const VIEW_FIELD = `${NS}view_`;
export const MARK_FIELD = `${NS}mark_`;
export const SPOT_FIELD = `${NS}spot_`;
/** We's note at the node of a shape (`packages/backend-system/ad4m/src/shapeCodec.ts`). */
export const NOTE = 'https://we.example/ns/records#annotations';
const XSD = 'http://www.w3.org/2001/XMLSchema#';
const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';

export interface Json { node_shape_uri?: string; target_class: string; interpretation_hint?: string; properties: object[]; constructor_actions?: object[]; destructor_actions?: object[]; [more: string]: unknown }
const plain = (path: string, name: string, type: string, hint: string, need = false) => ({ path, name, datatype: XSD + type, interpretation_hint: hint, max_count: 1, ...(need ? { min_count: 1 } : {}), writable: true, setter: [{ action: 'setSingleTarget', source: 'this', predicate: path, target: 'value' }] });
function own(cls: string, hint: string, properties: object[]): Json {
  const flag = { source: 'this', predicate: `${NS}type`, target: cls };
  return { target_class: cls, interpretation_hint: hint, properties: [{ path: `${NS}type`, name: 'type', has_value: cls, min_count: 1, max_count: 1 }, ...properties], constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }] };
}
const v = (name: string, type: string, hint: string, need = false) => plain(VIEW_FIELD + name, name, type, hint, need);
export const VIEW_SHAPE = own(VIEW, 'How things of one kind are drawn in the Coasys Browser: a tree as text. Never changed: a change is a new record with the same key and the next version. A record with draft true is only a proposal, which nobody sees until a person takes it.', [
  v('name', 'string', 'What people call this view', true), v('whatFor', 'string', 'One sentence: what the view is for'), v('body', 'string', 'The whole text of the view, when it is not a file'), v('file', 'string', 'The address of the file with the text'),
  v('key', 'string', 'The same for all versions of one view'), v('version', 'decimal', 'Its number among them, from 1'), v('draft', 'boolean', 'True for a proposal'), v('gone', 'boolean', 'True when the view was taken away with this version'), v('madeWith', 'string', 'The model that wrote it, when one did'),
]);
export const MARK_SHAPE = own(MARK, 'Says that a record was made by a model for the person who signed it. The browser writes it; nobody has to.', [plain(`${MARK_FIELD}record`, 'record', 'string', 'The address of the record', true), plain(`${MARK_FIELD}with`, 'with', 'string', 'The model', true)]);

/** The thing is a link and no text: so a thing that is deleted takes its spot along. Both numbers are one text: of two who move a thing at once one is whole. */
export const SPOT_SHAPE = own(SPOT, 'Where somebody put a thing on the map of this space by hand. The browser writes it; nobody has to.', [
  { path: `${SPOT_FIELD}thing`, name: 'thing', node_kind: 'IRI', relation_kind: 'hasOne', max_count: 1, adder: [{ action: 'addLink', source: 'this', predicate: `${SPOT_FIELD}thing`, target: 'value' }], remover: [{ action: 'removeLink', source: 'this', predicate: `${SPOT_FIELD}thing`, target: 'value' }] },
  plain(`${SPOT_FIELD}in`, 'in', 'string', 'On which map: round or tree'), plain(`${SPOT_FIELD}inside`, 'inside', 'string', 'Inside which thing, when it is not the map of the space'), plain(`${SPOT_FIELD}at`, 'at', 'string', 'How far from the middle, to the right and down, as parts of its width and height'),
]);
const place = (x: number, y: number): string => `${Math.round(x * 1e5) / 1e5} ${Math.round(y * 1e5) / 1e5}`;
interface SpotRow extends Spot { row: string }
export async function spotsOf(reader: Reader, uuid: string): Promise<SpotRow[]> {
  const out: SpotRow[] = [];
  for (let offset = 0; offset < 10_000; offset += 1000) {
    const { rows } = await reader.query(uuid, SPOT, { limit: 1000, ...(offset ? { offset } : {}), order: [['timestamp', 'ASC']] });
    for (const r of rows) {
      const [x, y] = String(r.at ?? '').split(' ').map(Number);
      // Its thing is gone.
      if (r.thing && Number.isFinite(x) && Number.isFinite(y)) out.push({ row: r.id, id: String(r.thing), how: String(r.in ?? ''), inside: String(r.inside ?? ''), x: x!, y: y!, by: !r.updatedAt || r.updatedAt === r.createdAt ? String(r.author ?? '') : '', at: String(r.updatedAt ?? r.createdAt ?? '') });
    }
    if (rows.length < 1000) break;
  }
  return out;
}
/** What is written so that these stand there, or nowhere. Two people may have put one thing somewhere at the same moment: one spot stays. */
export function spotOps(had: SpotRow[], put: Put, id: () => string): object[] {
  return put.to.flatMap((to): object[] => {
    const mine = had.filter((s) => s.id === to.id && s.how === put.how && s.inside === put.inside).sort((a, b) => (a.at < b.at ? 1 : -1));
    const gone = (list: SpotRow[]) => list.map((s) => ({ op: 'delete', class: SPOT, id: s.row }));
    if (to.x === undefined) return gone(mine);
    const at = place(to.x, to.y!);
    return mine.length ? [{ op: 'update', class: SPOT, id: mine[0]!.row, set: { at } }, ...gone(mine.slice(1))] : [{ op: 'create', class: SPOT, id: id(), values: { thing: to.id, in: put.how, ...(put.inside ? { inside: put.inside } : {}), at } }];
  });
}

const yes = (x: unknown): boolean => x === true || x === 'true';
/** A row as a version. Its file is read apart: `file` says where it is. */
export function versionOf(row: Row): Version & { file?: string } {
  const text = (k: string) => (row[k] === undefined || row[k] === null ? '' : String(row[k]));
  const file = text('file');
  // One without a key is the first of its own: a program may leave it out.
  return { id: row.id, key: text('key') || row.id, name: text('name'), whatFor: text('whatFor'), version: row.version === undefined || row.version === null || row.version === '' ? 1 : Number(row.version), gone: yes(row.gone), draft: yes(row.draft), madeWith: text('madeWith'), by: text('author'), at: text('createdAt'), ...(file && !text('body') ? { file } : { body: text('body') }) };
}
export async function viewsOf(reader: Reader, uuid: string): Promise<(Version & { file?: string })[]> {
  // The latest, when there are very many: an old one can still be brought back as long as it is among them.
  const { rows } = await reader.query(uuid, VIEW, { limit: 500, order: [['timestamp', 'DESC']] });
  return rows.map(versionOf);
}
export async function marksOf(reader: Reader, uuid: string): Promise<Map<string, string>> {
  const { rows } = await reader.query(uuid, MARK, { limit: 1000, order: [['timestamp', 'DESC']] });
  return new Map(rows.map((r) => [String(r.record ?? ''), String(r.with ?? '')]));
}
/** The text of a file, as the file language gives it. Longer than a view may be is not decoded at all. */
export function textOfFile(data: unknown): string {
  const it = (typeof data === 'string' ? JSON.parse(data) : data) as { data_base64?: string } | null;
  const coded = it?.data_base64 ?? '';
  if (coded.length > MOST.text * 4) throw new Error('The file of this view is too long');
  return new TextDecoder().decode(Uint8Array.from(atob(coded), (c) => c.charCodeAt(0)));
}
export const fileOf = (name: string, text: string): object => ({ name: `${name.replace(/[^\w-]+/g, '-').slice(0, 40) || 'view'}.tree`, file_type: 'text/plain', data_base64: btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join('')) });

/** With this at a shape We leaves the sentences of it as the space has them (`HINTS_CUSTOMIZED_PREDICATE` in its `sdnaEntities.ts`). */
export const TUNED = 'we://interpretation_customized';

/** Where the fields of a space's own kinds live. A kind that is there keeps its class, and so do its fields. `space`: what everybody in it knows it by. */
const classOf = (c: ShapeChange, space: string): string => c.had?.cls ?? `coasys://kind/${space}/${c.name}`;
/**
 * The field that is the name of a thing: the one the page calls it by (`TITLES`), else its first text. AD4M marks it
 * `identity`. A call that is interpreted is shown the things that are there by that field, and does not make a second one
 * of the same name. Nothing else reads it: by hand two of one name stay two.
 */
export function nameField(texts: string[]): string | undefined {
  return TITLES.filter((t) => t !== 'status').find((t) => texts.includes(t)) ?? texts[0];
}
/** The shape for the executor: what it had, untouched, and the new fields after it. */
export function shapeJson(c: ShapeChange, space: string, had?: Json): Json {
  const cls = classOf(c, space);
  const path = (f: string) => `${cls}.${f}`;
  const link = (action: string, p: string) => [{ action, source: 'this', predicate: p, target: 'value' }];
  const fields = c.add.map((f) => {
    const base = { path: path(f.name), name: f.name, ...(f.whatFor ? { interpretation_hint: f.whatFor } : {}), ...(f.required ? { min_count: 1 } : {}), ...(f.many ? {} : { max_count: 1 }) };
    if (f.type === 'ref') return { ...base, node_kind: 'IRI', relation_kind: f.many ? 'hasMany' : 'hasOne', target_class_name: f.of, adder: link('addLink', path(f.name)), remover: link('removeLink', path(f.name)) };
    const datatype = XSD + ({ number: 'decimal', boolean: 'boolean', time: 'dateTime' }[f.type] ?? 'string');
    return { ...base, datatype, writable: true, ...(f.options.length ? { in: f.options.map((value) => ({ value })) } : {}), ...(f.many ? { collection: true, adder: link('addLink', path(f.name)), remover: link('removeLink', path(f.name)) } : { setter: link('setSingleTarget', path(f.name)) }) };
  });
  if (had) return { ...had, interpretation_hint: c.whatFor || undefined, properties: [...had.properties, ...fields] };
  const flag = { source: 'this', predicate: RDF_TYPE, target: cls };
  const named = nameField(c.add.filter((f) => f.type === 'string' && !f.many && !f.options.length).map((f) => f.name));
  for (const f of fields) if (f.name === named) Object.assign(f, { identity: true });
  return { target_class: cls, ...(c.whatFor ? { interpretation_hint: c.whatFor } : {}), properties: [{ path: RDF_TYPE, name: 'type', has_value: cls, min_count: 1, max_count: 1 }, ...fields], constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }] };
}
/** The kind as the page reads it before the space has told it back. */
export const shapeNow = (c: ShapeChange, space: string): Shape => grown(c, classOf(c, space), (f) => `${classOf(c, space)}.${f}`);

/** The note at a shape: ours beside whatever We says there. */
export interface Note { /** The order of its properties. At a property: what stands beside it (`dna-edit.ts`). */ order?: string[]; beside?: Beside; icon?: string; label?: string; colour?: number; /** Of what a model finds, a kind with a low number is shown before the others. With 0 it is not looked for, till somebody switches it on. */ first?: number; /** What people read where the shape has other words for a model: by field, and for the kind itself under no name. */ say?: Record<string, string> }
export function noteOf(target: string): Record<string, unknown> {
  try {
    const it = JSON.parse(decodeURIComponent(target.replace(/^literal:(\/\/)?json:/, ''))) as unknown;
    const plain = (x: unknown): x is Record<string, unknown> => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
    // Some write it with who said it around it.
    return !plain(it) ? {} : plain(it.data) && 'timestamp' in it ? it.data : it;
  } catch {
    return {};
  }
}
export const noteTarget = (note: object): string => `literal:json:${encodeURIComponent(JSON.stringify(note))}`;
export function readNote(target: string): Note {
  const { icon, label, colour, first, say, order, beside } = noteOf(target);
  const words = say && typeof say === 'object' ? Object.fromEntries(Object.entries(say).filter((e): e is [string, string] => typeof e[1] === 'string').map(([k, t]) => [k, t.slice(0, 2000)])) : undefined;
  return { ...(typeof icon === 'string' && /^[a-z0-9-]{1,40}$/.test(icon) ? { icon } : {}), ...(typeof label === 'string' && label ? { label: label.slice(0, 60) } : {}), ...(typeof colour === 'number' && colour >= 0 && colour <= 360 ? { colour } : {}), ...(typeof first === 'number' ? { first } : {}), ...(words ? { say: words } : {}), ...(Array.isArray(order) ? { order: order.map(String).slice(0, 100) } : {}), ...(beside && typeof beside === 'object' ? { beside: besideIn(beside as Record<string, unknown>) } : {}) };
}
/** Somebody else wrote it: only what has its form counts. */
const besideIn = (b: Record<string, unknown>): Beside => ({ ...(typeof b.label === 'string' && b.label ? { label: b.label.slice(0, 60) } : {}), ...(b.hide === true ? { hide: true } : {}), ...(typeof b.is === 'string' ? { is: b.is.slice(0, 20) } : {}), ...(b.hues && typeof b.hues === 'object' ? { hues: Object.fromEntries(Object.entries(b.hues).filter((e): e is [string, number] => typeof e[1] === 'number' && e[1] >= 0 && e[1] <= 360)) } : {}) });
