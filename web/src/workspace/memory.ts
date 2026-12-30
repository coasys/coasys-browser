/**
 * A space held in this page, with a social DNA of its own: shapes, flows, who keeps the rules, and what may be
 * done. All of that stands in the tree it is made from (`trees/data/notes.tree` is one), in the words of the
 * spec, and it goes the same way as the shapes of any other backend: `shapes.ts` makes the `CAN` and the
 * description. So nothing here, and nothing in the browser, knows what kind of space it is.
 *
 *   NEIGHBOURHOOD <address>
 *     NAME, WHAT_FOR, COLOUR, KEPT_BY, MEMBER …
 *     DNA
 *       MAY ( VALUE create, VALUE edit, VALUE delete, VALUE place, VALUE dna )    without one of them it is not offered
 *       CARRIES self                                                   a call goes nowhere but here
 *       SHAPE ( NAME Task, LABEL "tasks", WHAT_FOR "…", PROPERTY ( NAME title, TYPE string, REQUIRED ), RELATION ( NAME who, SHAPE Person, MANY ) )
 *       FLOW ( NAME Delivery, FOR Task, GIVES Task, MANY out, SAYS "…", STATE ( NAME open ), TRANSITION ( NAME start, FROM open, TO doing, NEEDS 2 ) )
 *     GROUP ( OF Task, RECORD … )
 */
import { arranged } from '../map/arrange';
import { bringCan, bringing, factsIn, flowCan, flowChange, flowing, grown, keptIn, meansOf, nextVersion, NOT_YOURS, notABundle, ofBundle, shapeCan, shapeChange, shapeIn, shutFor, treeIn, type Version, versionTree, VIEWS, viewsCan } from '../dna/dna';
import { inRun, keyOf, ME, standingIn } from '../kinds/stages';
import { edited, type Edits, editsIn, type Made, whyNot } from '../dna/dna-edit';
import { Log } from '../engine/log';
import { titleOf, TITLES } from '../kinds/names';
/** The field a thing is called by (`ad4m/kinds.ts` says the same of a space on AD4M). */
const nameField = (texts: string[]): string | undefined => TITLES.filter((t) => t !== 'status').find((t) => texts.includes(t)) ?? texts[0];
import { type Flow, groupOf, insideOf, kindOf, Offers, type PropertyShape, readInto, type Run, runTree, SELF, type Shape, valuesFor } from '../kinds/shapes';
import { latest, putOf, type Spot, SPOTS, spotsCan, spotTree } from '../map/spots';
import { type Change, node as n, type PageSource, part, textOf, type Tree } from '../engine/tree';

interface Held { of: string; tree: Tree; runs: Run[] }
const all = (t: Tree | undefined, w: string): Tree[] => t?.[3].filter((c) => c[0] === w) ?? [];
const refusal = (kind: string, what: string): Tree => n('REFUSAL', null, n('KIND', kind), n('WHAT', what));
const XSD: Record<string, string> = { number: '#decimal', boolean: '#boolean', time: '#dateTime', lines: '#lines' };

/** A shape as the spec writes it, in the form `shapes.ts` reads. */
function shapeOf(t: Tree): Shape {
  const name = textOf(t, 'NAME')!;
  const properties = t[3].filter((p) => p[0] === 'PROPERTY' || p[0] === 'RELATION').map((p): PropertyShape => {
    const [field, many] = [textOf(p, 'NAME')!, Boolean(part(p, 'MANY'))];
    const base = { path: textOf(p, 'ANCHOR') ?? `#${name}.${field}`, name: field, interpretation_hint: textOf(p, 'WHAT_FOR'), column: part(p, 'COLUMN')?.[1] as number | undefined, min_count: part(p, 'REQUIRED') ? 1 : undefined };
    if (p[0] === 'RELATION') return { ...base, node_kind: 'IRI', relation_kind: many ? 'hasMany' : 'hasOne', target_class_name: textOf(p, 'SHAPE'), adder: [{}] };
    const unit = textOf(p, 'UNIT');
    return { ...base, datatype: XSD[textOf(p, 'TYPE') ?? ''] ?? '#string', collection: many, writable: !part(p, 'FIXED'), restart: Boolean(part(p, 'RESTART')), secret: Boolean(part(p, 'SECRET')), section: textOf(p, 'SECTION'), in: part(p, 'ONE_OF')?.[3].map((v) => ({ value: String(v[1]), label: textOf(v, 'LABEL') })), ...(unit ? { unit } : {}) };
  });
  const texts = properties.filter((p) => p.datatype === '#string' && !p.collection && !p.in).map((p) => p.name!);
  const called = nameField(texts);
  for (const p of properties) if (p.name === called) p.identity = true;
  return { name, cls: textOf(t, 'ADDRESS') ?? `#${name}`, label: textOf(t, 'LABEL'), hint: textOf(t, 'WHAT_FOR'), colour: part(t, 'COLOUR')?.[1] as number | undefined, icon: textOf(t, 'ICON'), connects: part(t, 'CONNECTS'), arrange: part(t, 'ARRANGE'), one: Boolean(part(t, 'ONE')), section: textOf(t, 'SECTION'), parents: all(t, 'IS').map((i) => String(i[1])), abstract: false, properties };
}
const flowOf = (t: Tree): Flow => ({
  name: textOf(t, 'NAME')!, of: all(t, 'FOR').map((f) => String(f[1])), hint: textOf(t, 'WHAT_FOR'),
  ...factsIn(t),
  states: all(t, 'STATE').map((s) => ({ name: textOf(s, 'NAME')!, hint: textOf(s, 'WHAT_FOR') })),
  steps: all(t, 'TRANSITION').map((s) => ({ name: textOf(s, 'NAME')!, from: textOf(s, 'FROM')!, to: textOf(s, 'TO')!, needs: Number(part(s, 'NEEDS')?.[1] ?? 1), hint: textOf(s, 'WHAT_FOR') })),
});

export class MemorySpace implements PageSource {
  private shapes: Map<string, Shape>;
  private flows: Flow[];
  private offers: Offers;
  private records = new Map<string, Held>();
  /** By level: how its items stand, and where those are that somebody moved. */
  private places = new Map<string, { arrange?: Tree; at: Map<string, Tree[]> }>();
  private spots: Spot[] = [];
  /** What was deleted, as it was, and who named it. */
  private gone = new Map<string, { held: Held; at: number }>();
  private log = new Log();
  /** The views of this place, all versions, and which records a model made. */
  private views: Version[] = [];
  private made = new Map<string, string>();
  private next = 0;
  private me: string;
  private may: Set<string>;
  /** Who is where, for as long as they say so. It is not a record and it lays nothing out. */
  private whos = new Map<string, { path: string[]; on?: string; point?: { on: string; x: number; y: number } }>();
  private lookers = new Set<() => void>();

  constructor(private tree: Tree, private changed: () => void = () => {}) {
    const dna = part(tree, 'DNA');
    this.me = textOf(tree, 'ME') ?? 'did:me';
    this.shapes = new Map(all(dna, 'SHAPE').map(shapeOf).map((s) => [s.name, s]));
    this.flows = all(dna, 'FLOW').map(flowOf);
    this.may = new Set((dna && part(dna, 'MAY'))?.[3].map((v) => String(v[1])) ?? []);
    this.offers = this.offering();
    for (const g of all(tree, 'GROUP')) for (const r of all(g, 'RECORD')) this.records.set(String(r[1]), {
      of: textOf(g, 'OF')!, tree: ['RECORD', r[1], false, [n('OF', textOf(g, 'OF')!), ...r[3].filter((c) => c[0] !== 'RUN')]],
      runs: all(r, 'RUN').map((x) => ({ flow: textOf(x, 'FLOW')!, state: textOf(x, 'STATE'), votes: all(x, 'VOTE').map((v) => ({ to: textOf(v, 'TO')!, by: textOf(v, 'BY')! })), ...(textOf(x, 'BY') ? { by: textOf(x, 'BY') } : {}), ...(textOf(x, 'AT') ? { at: textOf(x, 'AT') } : {}), ...(textOf(x, 'SAYS') ? { says: textOf(x, 'SAYS') } : {}) })),
    });
    for (const p of all(tree, 'PLACES')) this.places.set(textOf(p, 'AT') ?? '', { arrange: part(p, 'ARRANGE'), at: new Map(all(p, 'PLACE').map((x) => [textOf(x, 'NODE')!, x[3].filter((c) => c[0] !== 'NODE')])) });
  }

  private offering(): Offers {
    const offers = new Offers(this.shapes, this.flows, { create: this.may.has('create'), edit: this.may.has('edit'), delete: this.may.has('delete') });
    offers.carries = all(part(this.tree, 'DNA'), 'CARRIES').map((c) => String(c[1]));
    return offers;
  }

  open(address: string, ask?: Tree): Tree | null {
    if (address === 'around:') return this.aroundTree();
    if (address === SPOTS) return n('GROUP', null, n('NAME', SPOTS), n('OF', 'spot'), ...(this.may.has('place') ? [spotsCan()] : []), ...this.spots.map(spotTree));
    if (address === VIEWS) return n('GROUP', null, n('NAME', VIEWS), n('OF', 'view'), n('COUNT', this.views.length), ...(this.may.has('dna') ? [viewsCan()] : [shutFor(this.why())]), ...this.views.map(versionTree));
    if (ask?.[0] === 'DESCRIBE') return this.describe(address);
    const group = this.groupAt(address);
    if (group) return this.group(address, group.of, group.ids, ask);
    if (address === '') return this.space();
    const held = this.records.get(address);
    return held ? this.placed(address, [...this.plain(held)[3], ...this.standing(held).map(runTree), this.withPlaces(address, this.offers.record(held.of, address, titleOf(held.tree), this.standing(held), this.me))], 'RECORD') : null;
  }

  private standing = (h: Held): Run[] => standingIn(this.flows, h.of, h.tree, h.runs, false);
  private space(): Tree {
    const about = this.tree[3].filter((c) => !['DNA', 'GROUP', 'PLACES', 'KEPT_BY'].includes(c[0]));
    const counts = [...this.shapes.keys()].filter((name) => !this.shapes.get(name)!.connects).filter((name) => this.count(name) || this.offers.creates(name));
    const kids = [...about, ...(part(this.tree, 'ME') ? [] : [n('ME', this.me)]), n('ADDRESS', `memory:${this.tree[1]}`), n('SHAPES', null, ...[...this.shapes.keys()].map((s) => n('VALUE', s))),
      ...counts.map((name) => n('GROUP', null, n('NAME', name), n('OF', name), n('LABEL', this.shapes.get(name)!.label ?? name), n('COUNT', this.count(name)))), this.withPlaces('', this.own(this.offers.space()))];
    return this.placed('', kids, this.tree[0], this.tree[1]);
  }
  private count = (name: string): number => [...this.records.values()].filter((r) => r.of === name).length;
  /** The space's own fields can be written by whoever may write here. */
  private own(can: Tree): Tree {
    if (this.may.has('dna')) can[3].push(shapeCan(), flowCan(), bringCan());
    if (this.may.has('edit') && this.tree[0] !== 'NODE') can[3].unshift(n('ACTION', null, n('NAME', 'edit'), n('KIND', 'edit'), n('LABEL', 'Edit'), n('PARAMS', null, ...this.fields().map((f) => ['PARAM', null, false, f[3]] as Tree))));
    return can;
  }
  private fields = (): Tree[] => [
    n('FIELD', null, n('NAME', 'NAME'), n('LABEL', 'name'), n('TYPE', 'string'), n('REQUIRED'), n('WHAT_FOR', 'What this place is called.')),
    n('FIELD', null, n('NAME', 'WHAT_FOR'), n('LABEL', 'purpose'), n('TYPE', 'string'), n('WHAT_FOR', 'One sentence: what this place is for.')),
    n('FIELD', null, n('NAME', 'COLOUR'), n('LABEL', 'colour'), n('TYPE', 'number'), n('WHAT_FOR', 'Its colour, as a number from 0 to 360 on the wheel of colours.')),
  ];

  /** Why nobody here changes what can be here. */
  private why(): string {
    const said = part(this.tree, 'KEPT_BY');
    return (said && textOf(said, 'WHAT')) ?? NOT_YOURS;
  }
  private describe(address: string): Tree {
    const group = this.groupAt(address);
    if (group) return groupOf(address, group.of, this.shapes, this.flows);
    const held = this.records.get(address);
    if (held) return n('DESCRIPTION', address, ...kindOf(held.of, this.shapes, this.flows));
    if (address) return refusal('not-found', address);
    const keep = ['NAME', 'WHAT_FOR', 'COLOUR', 'KEPT_BY'].flatMap((w) => all(this.tree, w));
    return n('DESCRIPTION', '', n('KIND', this.tree[0]), ...keep, ...(this.tree[0] === 'NODE' ? [] : this.fields()), ...insideOf(this.shapes));
  }

  /** All of a shape, or those tied to one node. */
  private groupAt(address: string): { of: string; ids: string[] } | undefined {
    const [of, tie, to] = this.shapes.has(address) ? [address] : (() => {
      const [name, id] = readInto(address) ?? [];
      const t = name === undefined ? undefined : this.offers.tie(name);
      return t ? [t.of, t, id!] as const : [];
    })();
    if (!of) return undefined;
    const ids = [...this.records].filter(([, r]) => r.of === of).map(([id]) => id).filter((id) => !tie || (tie.held ? this.named(to!, tie.field.name!).includes(id) : this.named(id, tie.field.name!).includes(to!)));
    return { of, ids: ids.sort((a, b) => this.time(b).localeCompare(this.time(a))) };
  }
  private time = (id: string): string => textOf(this.records.get(id)!.tree, 'AT') ?? '';
  /** The records a field names, one or many. */
  private named(id: string, field: string): string[] {
    const t = this.records.get(id)?.tree;
    const g = t && all(t, 'GROUP').find((x) => textOf(x, 'NAME') === field);
    return g ? all(g, 'REF').map((r) => String(r[1])) : t && textOf(t, field) ? [textOf(t, field)!] : [];
  }

  private group(address: string, of: string, ids: string[], ask?: Tree): Tree {
    const held = (w: string) => ask && part(ask, w);
    const left = ['WHERE', 'ORDER', 'TEXT'].filter(held).map((w) => w.toLowerCase());
    const tie = held('TIE');
    if (tie) {
      const [to, list, field] = [textOf(tie, 'NODE')!, textOf(tie, 'LIST'), textOf(tie, 'FIELD')];
      ids = ids.filter((id) => (list ? this.named(to, list).includes(id) : this.named(id, field!).includes(to)));
    }
    const number = (w: string, none: number) => (left.length ? none : Number(held(w)?.[1] ?? none));
    const from = number('FROM', 0);
    const own = address === of;
    const tied = readInto(address);
    const can = own ? this.offers.group(of) : this.offers.into(this.offers.tie(tied![0])!, tied![1]);
    const kids = [n('NAME', address), n('OF', of), n('LABEL', this.shapes.get(of)!.label ?? of), n('COUNT', ids.length), ...(held('FROM') && !left.length ? [n('FROM', from)] : []), ...(left.length ? [n('LEFT', null, ...left.map((w) => n('VALUE', w)))] : []), this.withPlaces(address, can)];
    return this.placed(address, [...kids, ...ids.slice(from, from + number('LIMIT', Infinity)).map((id) => { const r = this.records.get(id)!; const t = this.plain(r); return ['RECORD', id, false, [...t[3], ...this.standing(r).map(runTree), ['CAN', id, true, []] as Tree]] as Tree; })], 'GROUP');
  }
  private plain = (r: Held): Tree => { const by = this.made.get(String(r.tree[1])); return by ? ['RECORD', r.tree[1], false, [...r.tree[3], n('MADE_WITH', by)]] : r.tree; };

  // ---- where the items of a level stand ----

  private withPlaces(address: string, can: Tree): Tree {
    if (!this.may.has('place')) return can;
    const p = (name: string, type: string, ...more: Tree[]) => n('PARAM', null, n('NAME', name), n('TYPE', type), n('LABEL', name), ...more);
    return ['CAN', address, true, [...can[3], n('ACTION', null, n('NAME', 'place'), n('KIND', 'place'), n('LABEL', 'Move'), n('PARAMS', null, p('node', 'string', n('REQUIRED')), p('x', 'number'), p('y', 'number'), p('beside', 'string'), p('angle', 'number'), p('far', 'number'))),
      n('ACTION', null, n('NAME', 'arrange'), n('KIND', 'place'), n('LABEL', 'Arrange'), n('PARAMS', null, p('MODE', 'string'), p('DEPTH', 'number'), p('BY', 'string'), p('ROOM', 'number')))]];
  }
  private placed(address: string, kids: Tree[], symbol: string, value: Tree[1] = address || null): Tree {
    const p = this.places.get(address);
    return [symbol, symbol === 'GROUP' ? null : value, false, p ? [...kids, n('PLACES', null, ...(p.arrange ? [p.arrange] : []), ...[...p.at].map(([id, where]) => n('PLACE', null, n('NODE', id), ...where)))] : kids];
  }

  // ---- writing: what the CAN of the address holds now, and nothing else ----

  act(action: Tree): Tree {
    const op = action[3][0];
    if (action[0] !== 'EMIT' || op?.[0] !== 'OP' || op[1] !== 'act') return refusal('malformed', 'an action is EMIT with one operation');
    const [address, name] = [String(op[3][0]?.[1] ?? ''), String(op[3][1]?.[1] ?? '')];
    const given = new Map<string, unknown>();
    for (const e of treeIn(action) ? [] : (op[3][2]?.[3][0]?.[3] ?? [])) given.set(String(e[3][0][1]), e[3][1]?.[0] === 'LIST' ? e[3][1][3].map((v) => v[1]) : e[3][1]?.[1]);
    if (address === 'around:') return this.aroundAct(name, given);
    if (name === 'back' && this.gone.has(address)) return this.putBack(address);
    const at = this.open(address);
    const offer = (at && part(at, 'CAN'))?.[3].find((a) => a[0] === 'ACTION' && textOf(a, 'NAME') === name);
    if (!offer) return refusal('not-found', `${name || 'This'}: not an action of ${address || 'this space'}`);
    const kind = textOf(offer, 'KIND');
    if (kind === 'rules') return name === 'flow' ? this.flow(treeIn(action, 'FLOW')) : name === 'bring' ? this.bring(treeIn(action, 'BUNDLE')) : this.shape(shapeIn(action));
    const values = valuesFor(offer, given, kind === 'edit');
    if (typeof values === 'string') return refusal('invalid', values);
    if (address === VIEWS) {
      const id = `${this.tree[1]}-view-${++this.next}`;
      const v = nextVersion(keptIn(this.open(VIEWS)), name, values, { id, key: id, by: this.me, at: new Date().toISOString() });
      if (typeof v === 'string') return refusal('invalid', v);
      this.views.push(v);
      this.tell(VIEWS);
      this.changed();
      return n('RECEIPT', id);
    }
    if (address === SPOTS) return this.putSpots(values);
    const id = this.do(address, name, kind!, values, offer);
    this.changed();
    return n('RECEIPT', id);
  }
  private putSpots(values: Record<string, unknown>): Tree {
    const put = putOf(values);
    if (typeof put === 'string') return refusal('invalid', put);
    const ids = new Set(put.to.map((t) => t.id));
    this.spots = latest([...this.spots.filter((s) => !(ids.has(s.id) && s.how === put.how && s.inside === put.inside)), ...put.to.flatMap((t): Spot[] => (t.x === undefined ? [] : [{ id: t.id, how: put.how, inside: put.inside, x: t.x, y: t.y!, by: this.me, at: new Date().toISOString() }]))]);
    this.log.push({ address: SPOTS });
    this.changed();
    return n('RECEIPT', SPOTS);
  }
  private putBack(id: string): Tree {
    const { held, at } = this.gone.get(id)!;
    this.gone.delete(id);
    const all = [...this.records];
    all.splice(at, 0, [id, held]);
    this.records = new Map(all);
    this.tell(id);
    this.changed();
    return n('RECEIPT', id);
  }
  /** A kind that is new here, or one with more fields than before. */
  private shape(t?: Tree): Tree {
    const it = t && editsIn(t);
    const name = t ? textOf(t, 'NAME') ?? '' : '';
    if (it?.edits && it.only) return this.edit(name, it.edits);
    const change = it ? shapeChange(it.rest, this.shapes) : 'A kind is a SHAPE';
    if (typeof change === 'string') return refusal('invalid', change);
    const had = this.shapes.get(change.name);
    this.shapes.set(change.name, grown(change, `#${change.name}`, (f) => `#${change.name}.${f}`));
    if (it?.edits) { const how = this.edit(name, it.edits); if (how[0] === 'REFUSAL') { if (had) this.shapes.set(name, had); else this.shapes.delete(name); } return how; }
    return this.remade(change.name, [change.name]);
  }
  /** Changes of the properties of a kind that is here. */
  private edit(name: string, edits: Edits): Tree {
    const shape = this.shapes.get(name);
    if (!shape) return refusal('not-found', `There is no ${name} here`);
    const things = [...this.records.values()].filter((r) => r.of === name);
    const values = (t: Tree, field: string): unknown[] => t[3].flatMap((c): unknown[] => (c[0] === field ? (c[1] === null ? c[3].map((v) => v[1]) : [c[1]]) : c[0] === 'GROUP' && textOf(c, 'NAME') === field ? c[3].filter((r) => r[0] === 'REF').map((r) => r[1]) : [])).filter((v) => v !== null && v !== '');
    const made: Made = { count: things.length, values: (field) => things.map((r) => values(r.tree, field)) };
    const why = whyNot(edits, shape, made);
    if (why) return refusal('conflict', why);
    this.shapes.set(name, edited(edits, shape));
    return this.remade(name, [name]);
  }
  private flow(t?: Tree): Tree {
    const change = t ? flowChange(t, this.flows, this.shapes) : 'How things move is a FLOW';
    if (typeof change === 'string') return refusal('invalid', change);
    this.flows = change.had ? this.flows.map((f) => (f === change.had ? flowing(change) : f)) : [...this.flows, flowing(change)];
    return this.remade(change.name, [change.of]);
  }
  private bring(t?: Tree): Tree {
    const no = notABundle(t);
    if (no) return refusal('invalid', no);
    const it = bringing(t!, { kinds: [...this.shapes.values()].map((s) => ({ ...s, choices: (field: string) => s.properties.find((p) => p.name === field)?.in?.map((o) => ({ value: o.value, label: o.label ?? o.value })) })), flows: this.flows.map((f) => f.name), means: meansOf(this.offers.space()) });
    for (const s of it.add) this.shapes.set(textOf(s, 'NAME')!, shapeOf(s));
    for (const { kind, fields } of it.more) { const name = textOf(kind, 'NAME')!; const s = this.shapes.get(name)!; this.shapes.set(name, { ...s, properties: s.properties.map((p) => { const f = fields.find((x) => x.name === p.name); return f ? { ...p, in: f.words.map((w) => ({ ...p.in?.find((o) => o.value === w.value), ...w })) } : p; }) }); }
    this.flows = [...this.flows, ...it.flows.map(flowOf)];
    return this.remade(String(t![1]), ofBundle(t!, 'SHAPE').map((s) => textOf(s, 'NAME')!));
  }
  /** What can be here is another: the place says so, and the kinds that are new or changed. */
  private remade(what: string, kinds: string[]): Tree {
    this.offers = this.offering();
    this.log.push({ address: '' }, ...kinds.map((address) => ({ address })));
    this.changed();
    return n('RECEIPT', what);
  }
  /** A model made it, for the person: it says so from now on. */
  mark(ids: string[], by: string): void {
    for (const id of ids) if (this.records.has(id)) this.made.set(id, by), this.tell(id);
    this.changed();
  }
  private do(address: string, name: string, kind: string, values: Record<string, unknown>, offer: Tree): string {
    const held = this.records.get(address);
    if (kind === 'place') {
      const p = this.places.get(address) ?? { at: new Map<string, Tree[]>() };
      this.places.set(address, p);
      if (name === 'arrange') p.arrange = arranged(p.arrange, values);
      else if (values.x === undefined && values.beside === undefined) p.at.delete(String(values.node));
      // The latest word counts, and it is said whose it was.
      else p.at.set(String(values.node), [...(values.beside === undefined ? [n('X', Number(values.x)), n('Y', Number(values.y))] : [n('BESIDE', String(values.beside)), n('ANGLE', Number(values.angle)), n('FAR', Number(values.far))]), n('BY', this.me), n('AT', new Date().toISOString())]);
      return this.tell(address);
    }
    if (kind === 'edit' && !held) {
      for (const [k, v] of Object.entries(values)) this.tree = [this.tree[0], this.tree[1], false, [...this.tree[3].filter((c) => c[0] !== k), ...(v === null ? [] : [n(k, v as Tree[1])])]];
      return this.tell('');
    }
    if (kind === 'edit') {
      // Written by hand it is newer than what anybody said of it.
      held!.runs = held!.runs.filter((r) => { const by = this.flows.find((f) => f.name === r.flow)?.reads?.by; return !by || !(by in values); });
      return this.set(address, values);
    }
    if (kind === 'put' || kind === 'take') {
      const [[field, value]] = Object.entries(values);
      const had = this.named(address, field).filter((v) => v !== value);
      return this.set(address, { [field]: kind === 'put' ? [...had, value] : had });
    }
    if (kind === 'delete') {
      this.gone.set(address, { held: held!, at: [...this.records.keys()].indexOf(address) });
      this.records.delete(address);
      this.log.push({ address, gone: held!.of });
      return address;
    }
    if (kind === 'step') return this.step(address, held!, offer, values);
    // Something new: of a group, or tied to a node.
    const tied = readInto(address) ?? (kind === 'add' ? [name, address || SELF] : undefined);
    const tie = tied && this.offers.tie(tied[0]);
    const of = tie?.of ?? address;
    const id = `${this.tree[1]}-new-${++this.next}`;
    this.records.set(id, { of, tree: ['RECORD', id, false, [n('OF', of), n('BY', this.me), n('AT', new Date().toISOString())]], runs: this.flows.filter((f) => f.of.includes(of) && !f.reads).map((f) => ({ flow: f.name, state: f.states[0].name })) });
    this.set(id, { ...values, ...(tie && !tie.held ? { [tie.field.name!]: tied![1] } : {}) });
    if (tie?.held) this.set(tied![1], { [tie.field.name!]: [...this.named(tied![1], tie.field.name!), id] });
    return id;
  }
  private set(id: string, values: Record<string, unknown>): string {
    const held = this.records.get(id)!;
    const shape = this.shapes.get(held.of)!;
    for (const [field, given] of Object.entries(values)) {
      // A secret is not shown again, not even to who wrote it.
      const v = given !== null && shape.properties.find((p) => p.name === field)?.secret ? 'hidden' : given;
      const relation = Boolean(shape.properties.find((p) => p.name === field)?.relation_kind);
      const now: Tree[] = v === null || (Array.isArray(v) && !v.length) ? [] : relation && Array.isArray(v) ? [n('GROUP', null, n('NAME', field), n('COUNT', v.length), ...v.map((x): Tree => ['REF', String(x), true, []]))] : Array.isArray(v) ? [n(field, null, ...v.map((x) => n('VALUE', x as Tree[1])))] : [[field, v as Tree[1], relation, []]];
      const is = (c: Tree) => c[0] === field || (c[0] === 'GROUP' && textOf(c, 'NAME') === field);
      const at = held.tree[3].findIndex(is);
      const rest = held.tree[3].filter((c) => !is(c));
      rest.splice(at < 0 ? rest.findIndex((c) => c[0] === 'BY') >>> 0 : at, 0, ...now);
      held.tree = ['RECORD', id, false, rest];
    }
    return this.tell(id);
  }
  /** A step is taken when as many people have said so as it needs. */
  private step(id: string, held: Held, offer: Tree, values: Record<string, unknown> = {}): string {
    const [name, to] = [textOf(offer, 'FLOW')!, textOf(offer, 'TO')!];
    const reads = this.flows.find((f) => f.name === name)?.reads;
    if (reads) {
      const from = this.standing(held).find((r) => r.flow === name)!.state!;
      const step = textOf(offer, 'NAME')!.slice(name.length + 1);
      const sets = to === undefined ? reads.ways.find((w) => w.name === step && w.from === from)?.sets : reads.steps[keyOf(from, step)]?.sets;
      if (sets) this.set(id, Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, v === ME ? (values[k] ?? this.me) : v || null])));
      if (to !== undefined && inRun(reads, from, to)) held.runs = [...held.runs.filter((r) => r.flow !== name), { flow: name, state: to, by: this.me, at: new Date().toISOString(), ...(values.says ? { says: String(values.says) } : {}) }];
      return this.tell(id);
    }
    let run = held.runs.find((r) => r.flow === name);
    if (!run) held.runs.push((run = { flow: name }));
    const needs = Number(part(part(offer, 'COUNTS') ?? offer, 'NEEDS')?.[1] ?? 1);
    const votes = [...(run.votes ?? []).filter((v) => !(v.to === to && v.by === this.me)), { to, by: this.me }];
    if (votes.filter((v) => v.to === to).length >= needs) Object.assign(run, { state: to, votes: [] });
    else run.votes = votes;
    return this.tell(id);
  }
  private tell(address: string): string {
    this.log.push({ address });
    const of = this.records.get(address)?.of;
    if (of) this.log.push({ address: of });
    return address;
  }
  changes(since: number): [number, Change[]] {
    return this.log.since(since, (address) => this.open(address));
  }

  /** Who is around changes often, and no page is laid out for it: whoever draws the faces is told here. */
  near(look: () => void): () => void {
    this.lookers.add(look);
    return () => void this.lookers.delete(look);
  }
  private aroundTree(): Tree {
    const rows = [...this.whos].sort(([a], [b]) => (a < b ? -1 : 1)).map(([did, s]): Tree => ['WHO', did, true, [n('PATH', null, ...s.path.map((a) => n('VALUE', a))), ...(s.on ? [n('ON', s.on)] : []), ...(s.point ? [n('POINT', s.point.on, n('X', s.point.x), n('Y', s.point.y))] : [])]]);
    return n('GROUP', null, n('NAME', 'around:'), ...rows);
  }
  /** `did` names somebody else: the page's own word is about whoever holds the space. */
  private aroundAct(name: string, given: Map<string, unknown>): Tree {
    const did = typeof given.get('did') === 'string' ? String(given.get('did')) : this.me;
    if (name === 'leave') this.whos.delete(did);
    else if (name === 'be') {
      const raw = given.get('path');
      const path = (Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []).slice(0, 12);
      const had = this.whos.get(did);
      const same = Boolean(had && had.path.length === path.length && had.path.every((a, i) => a === path[i]));
      this.whos.set(did, { path, ...(typeof given.get('on') === 'string' && given.get('on') ? { on: String(given.get('on')) } : {}), ...(same && had?.point ? { point: had.point } : {}) });
    } else if (name === 'point') {
      const had = this.whos.get(did) ?? { path: [] as string[] };
      const on = given.get('on');
      const [x, y] = [Number(given.get('x')), Number(given.get('y'))];
      this.whos.set(did, { path: had.path, ...(typeof on === 'string' && Number.isFinite(x) && Number.isFinite(y) ? { point: { on, x, y } } : {}) });
    } else return refusal('not-found', `${name || 'This'}: not an action of who is here`);
    for (const f of this.lookers) f();
    return n('RECEIPT', 'around:');
  }
}
