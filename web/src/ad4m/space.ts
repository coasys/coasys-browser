/**
 * One AD4M perspective behind the engine's port. The port is asked and answers at once, an executor
 * does not: `open` gives what is known, marked `PENDING` while something is missing, asks for the rest,
 * and reports a change when it is there.
 *
 * What it asks for is what somebody looks at: a count per shape for the space, the records that answer a
 * question (`ask.ts`), the named records for a reference. Whoever asks for more than `WHOLE` records gets
 * so many and `PARTIAL`, with how many there are.
 *
 * `act` takes the same `EMIT ( OP act ( ARG address, ARG action, ARG values ) )` as the node, and the
 * `CREATE`, `UPDATE` and `DELETE` a view sends, which are three of those actions. It sends only what the
 * CAN of that address holds at that moment, over the line it was given for writing. The executor answers
 * later: that is a `LAST` at the address, with the `TICKET` of the receipt.
 */
import { type PageSource, part, type Tree } from '../tree';
import { type Query, queryOf } from './ask';
import { refused, type Writer } from '../node/source';
import { intoOf, isReference, Offers, readInto, SELF, type Tie, valuesFor } from './can';
import { clip, titleOf } from '../names';
import type { RpcError } from '../node/rpc';
import type { Handle, Reader, Row, Shape } from './reader';

/** The most records one question is answered with. */
export const WHOLE = 1000;
/** Changes of this long are looked at together. */
const TOGETHER = 200;

const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
const ref = (symbol: string, id: string): Tree => [symbol, id, true, []];
const pending = n('PENDING');
const refusal = (kind: string, what: string): Tree => n('REFUSAL', null, n('KIND', kind), n('WHAT', what));

interface Group {
  /** Its name in the space: the shape's, or the whole class address when two shapes share a name. */
  name: string;
  shape: Shape;
  count?: number;
  staleCount: boolean;
  /** By question. */
  answers: Map<string, Answer>;
  /** Only the records tied to one node: the part of a question that says so, and the predicate it hangs on. */
  tied?: { tie: Tree; path: string };
}
/** Which records answer a question. Without `ids` it is on its way. */
interface Answer { query: Query; ids?: string[]; total?: number; left: string[]; stale: boolean }

export class Ad4mSpace implements PageSource {
  private groups?: Map<string, Group>;
  private offers?: Offers;
  /** The records tied to a node, by the address its CAN gives for them. */
  private tied = new Map<string, Group>();
  private last = new Map<string, Tree[]>();
  private ticket = 0;
  private staleShapes = false;
  /** A record's tree, null when the space has none of a known shape there, undefined while it is on its way. */
  private records = new Map<string, { tree?: Tree | null; text: string; stale: boolean }>();
  private wanted = new Set<string>();
  /** Questions under way, and whether each was asked again meanwhile. */
  private busy = new Map<string, boolean>();
  private problems = new Map<string, string>();
  /** Creates nobody knows the end of: the same one sent again has the same id, so there can not be two of it. */
  private unsure = new Map<string, string>();
  private log: { address: string; gone?: string; last?: Tree }[] = [];
  private unwatch?: () => void;
  private seen = { predicates: new Set<string>(), sources: new Set<string>(), all: false, timer: 0 as unknown as ReturnType<typeof setTimeout> | 0 };

  constructor(private reader: Reader, public handle: Handle, private changed: () => void, private writer?: Writer) {
    // Another person's client may have written while this one was away.
    reader.onGap(() => this.unwatch && this.missed());
  }

  get address(): string {
    return this.handle.sharedUrl ?? `ad4m://perspective/${this.handle.uuid}`;
  }
  get kind(): string {
    return this.handle.sharedUrl ? 'Neighbourhood' : 'Perspective';
  }
  /** The names of its shapes, as far as they are known. */
  shapeNames(): Set<string> {
    return new Set(this.groups?.keys());
  }
  dispose(): void {
    this.unwatch?.();
    clearTimeout(this.seen.timer);
    clearTimeout(this.telling);
  }

  // ---- the port ----

  open(address: string, ask?: Tree): Tree | null {
    if (address === '' && ask && part(ask, 'LIMIT')?.[1] === 0) return this.itself();
    if (!this.groups || this.staleShapes) this.loadShapes();
    if (address === '') return this.space();
    const group = this.groups?.get(address) ?? this.into(address);
    if (group) {
      const tree = this.answer(group, ask);
      const can = this.canOf(address);
      if (can && this.canWrite) tree[3].splice(2, 0, can);
      tree[3].push(...(this.last.get(address) ?? []));
      return tree;
    }
    const record = this.record(address);
    const of = record?.[3].find((c) => c[0] === 'OF')?.[1];
    if (!record || !this.canWrite || !of) return record;
    return ['RECORD', address, false, [...record[3].filter((c) => c[0] !== 'CAN'), this.offers!.record(String(of), address, clip(titleOf(record), 80)), ...(this.last.get(address) ?? [])]];
  }

  private get canWrite(): boolean {
    return Boolean(this.offers && this.writer?.may(this.handle.uuid).open);
  }

  act(action: Tree): Tree {
    const what = action[3][0];
    const may = this.writer?.may(this.handle.uuid);
    if (!may?.open) return refusal('read-only', `${what ? `${what[0]} ${String(what[1] ?? '')}` : 'This'}: ${may ? `${may.what}, ` : ''}“${this.handle.name}” is open for reading only`);
    if (action[0] !== 'EMIT' || !what) return refusal('malformed', 'an action is EMIT with one operation');
    let [address, name] = [String(what[1] ?? ''), { CREATE: 'create', UPDATE: 'edit', DELETE: 'delete' }[what[0]]];
    const given = new Map<string, unknown>();
    if (name) for (const f of what[3]) given.set(f[0], f[1] ?? f[3].map((v) => v[1]));
    else if (what[0] === 'OP' && what[1] === 'act') {
      [address, name] = [String(what[3][0]?.[1] ?? ''), String(what[3][1]?.[1] ?? '')];
      for (const e of what[3][2]?.[3][0]?.[3] ?? []) given.set(String(e[3][0][1]), e[3][1]?.[0] === 'LIST' ? e[3][1][3].map((v) => v[1]) : e[3][1]?.[1]);
    }
    const offer = name && this.canOf(address)?.[3].find((a) => a[0] === 'ACTION' && a[3][0][1] === name);
    if (!offer) return refusal('not-found', `${name ?? `${what[0]} ${String(what[1] ?? '')}`}: not an action of ${address || 'this space'}`);
    const values = valuesFor(offer, given, name === 'edit');
    if (typeof values === 'string') return refusal('invalid', values);
    const same = JSON.stringify([address, name, values]);
    const again = this.unsure.get(same);
    const id = ['edit', 'delete', 'put', 'take'].includes(String(offer[3][1][1])) ? address : again ?? `ad4m://obj/${Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => 'abcdefghijklmnopqrstuvwxyz'[b % 26]).join('')}`;
    const label = String(offer[3].find((c) => c[0] === 'LABEL')![1]);
    const of = (g?: string) => this.groups!.get(g ?? '')!.shape.cls;
    const kind = String(this.records.get(address)?.tree?.[3][0][1] ?? '');
    const [through, to] = readInto(address) ?? [name!, address || SELF];
    const tie = this.offers!.tie(through);
    const op =
      through === name && /\.(put|take)$/.test(name!) && !tie ? { op: 'update', class: of(kind), id: address, [name!.endsWith('put') ? 'add' : 'remove']: Object.fromEntries(Object.entries(values).map(([k, v]) => [k, [v]])) }
      : name === 'delete' ? { op: 'delete', class: of(kind), id }
      : name === 'edit' ? { op: 'update', class: of(kind), id, set: values }
      : !tie ? { op: 'create', class: of(address), id, values }
      : tie.held ? { op: 'create', class: of(tie.of), id, values, parent: { id: to, relation: tie.field.name, model: of(tie.name.slice(0, tie.name.lastIndexOf('.'))) } }
      : { op: 'create', class: of(tie.of), id, values: { ...values, [tie.field.name!]: to } };
    const ticket = ++this.ticket;
    const say = (outcome: Tree) => {
      const had = (this.last.get(address) ?? []).filter((l) => l[3][2][1] !== ticket && (l[3][3][0] === 'PENDING' || (l[3][3][0] !== 'OK' && l[3][1][1] !== name))).slice(0, 4);
      const last = n('LAST', null, n('ACTION', label), n('NAME', name!), n('TICKET', ticket), outcome);
      this.last.set(address, [last, ...had]);
      this.log.push({ address, last }, { address });

    };
    say(pending);
    void this.writer!.write(this.handle.uuid, [op]).then(
      () => (this.unsure.delete(same), say(n('OK'))),
      (e: RpcError) => {
        if (e.lost && id !== address) this.unsure.set(same, id);
        // Without a line it was not sent: the first try is as open as before.
        else if (e.code) this.unsure.delete(same);
        // Sent again, and it is there: the first one was saved.
        say(e.code === 409 && again ? n('OK') : refused({ ...e, message: e.message.replace(/^op \d+: /, '') }));
      },
    ).then(() => this.tell());
    return n('RECEIPT', id, n('TICKET', ticket));
  }

  /** What may be done at an address now. Nothing for a record that is not known to be there. */
  private canOf(address: string): Tree | undefined {
    if (address === '') return this.offers?.space();
    if (this.groups?.has(address)) return this.offers?.group(address);
    const [through, to] = readInto(address) ?? [];
    const tie = through === undefined ? undefined : this.offers?.tie(through);
    if (tie) return this.offers!.into(tie, to!);
    const of = this.records.get(address)?.tree?.[3][0][1];
    return of ? this.offers?.record(String(of), address, '') : undefined;
  }

  /** The records tied to one node, as a group of their own. */
  private into(address: string): Group | undefined {
    const had = this.tied.get(address);
    if (had) return had;
    const [name, id] = readInto(address) ?? [];
    const tie: Tie | undefined = name === undefined ? undefined : this.offers?.tie(name);
    if (!tie) return undefined;
    const group: Group = { name: intoOf(tie, id!), shape: tie.shape, staleCount: true, answers: new Map(), tied: { tie: n('TIE', null, ref('NODE', id!), n(tie.held ? 'LIST' : 'FIELD', tie.field.name!)), path: tie.field.path } };
    this.tied.set(address, group);
    return group;
  }

  changes(since: number): [number, ([string, Tree] | [string, null, string])[]] {
    const log = this.log.slice(since);
    // Each answer to a ticket is told; of an address only what it is now.
    const last = new Map(log.filter((c) => !c.last).map((c) => [c.address, c]));
    const list = [...log.filter((c) => c.last), ...last.values()].map((c): [string, Tree] | [string, null, string] => {
      if (c.last) return [c.address, c.last];
      const tree = this.records.get(c.address)?.tree;
      return c.gone !== undefined ? [c.address, null, c.gone] : [c.address, tree ?? n('GROUP', null, n('NAME', c.address), n('OF', c.address))];
    });
    return [this.log.length, list];
  }

  // ---- what is known, as trees ----

  /** What it is, without its content. */
  private itself(): Tree {
    const { name, uuid, sharedUrl, state } = this.handle;
    const tree = n(sharedUrl ? 'NEIGHBOURHOOD' : 'PERSPECTIVE', uuid, n('NAME', name), n('ADDRESS', this.address));
    if (state) tree[3].push(n('STATE', state));
    return tree;
  }
  private space(): Tree {
    const tree = this.itself();
    const problem = this.problems.get('shapes');
    if (problem) tree[3].push(refusal('unavailable', problem));
    else if (!this.groups) tree[3].push(pending);
    let counting = false;
    for (const g of this.groups?.values() ?? []) {
      if (g.staleCount) this.count(g);
      // A shape nobody has used yet is not something to go into.
      if (g.count === 0 && !(this.canWrite && this.offers!.creates(g.name))) continue;
      const head = this.head(g);
      const why = this.problems.get(`${g.name} count`);
      if (g.count === undefined && why) head[3].push(refusal('unavailable', why));
      if (g.count === undefined && !why) counting = true;
      else tree[3].push(head);
    }
    // Not a group yet: it would be asked for its records before it is known to have any.
    if (counting) tree[3].push(pending);
    if (this.canWrite) tree[3].push(this.offers!.space());
    tree[3].push(...(this.last.get('') ?? []));
    return tree;
  }

  /** Its count is of the records that answer the question. */
  private head(g: Group, a?: Answer): Tree {
    const tree = n('GROUP', null, n('NAME', g.name), n('OF', g.tied ? this.nameOf(g.shape) : g.name));
    const count = a ? (a.total ?? (a.query.where || a.query.list ? undefined : g.count)) : g.count;
    if (count !== undefined) tree[3].push(n('COUNT', count));
    return tree;
  }

  private nameOf(shape: Shape): string {
    return this.groups?.has(shape.name) ? shape.name : shape.cls;
  }

  private answer(g: Group, ask?: Tree): Tree {
    const key = JSON.stringify(ask ?? null);
    let a = g.answers.get(key);
    if (!a) {
      const query = queryOf(g.tied ? n('ASK', null, ...(ask?.[3] ?? []), g.tied.tie) : ask, g.shape);
      g.answers.set(key, (a = { query, left: query.left, stale: true }));
    }
    if (a.stale) this.load(g, key, a);
    const tree = this.head(g, a);
    const problem = this.problems.get(`${g.name} ${key}`);
    if (problem) tree[3].push(refusal('unavailable', problem));
    else if (!a.ids) tree[3].push(pending);
    if (a.left.length) tree[3].push(n('LEFT', null, ...a.left.map((w) => n('VALUE', w))));
    const { from, limit } = a.query;
    if (ask && part(ask, 'FROM') && !a.left.length) tree[3].push(n('FROM', from));
    // As many as were asked for, or as there are: any fewer is said.
    const due = a.left.length ? (a.total ?? 0) : Math.min(limit ?? Infinity, Math.max(0, (a.total ?? 0) - from));
    if (a.ids && a.ids.length < due) tree[3].push(n('PARTIAL', a.total!));
    for (const id of a.ids ?? []) this.push(tree, id);
    return tree;
  }

  private push(tree: Tree, id: string): void {
    const record = this.records.get(id)?.tree;
    if (record) tree[3].push(record);
  }

  private record(id: string): Tree | null {
    const held = this.records.get(id);
    if (!held || held.stale) this.want(id);
    if (held?.tree !== undefined) return held.tree;
    const problem = this.problems.get('records');
    return n('RECORD', id, problem ? refusal('unavailable', problem) : pending);
  }

  /** A row as the client hydrated it, as a record. */
  private toTree(g: Group, row: Row): Tree {
    const tree = n('RECORD', row.id, n('OF', this.nameOf(g.shape)));
    const text = (v: unknown): Tree[1] => (typeof v === 'object' ? JSON.stringify(v) : (v as Tree[1]));
    for (const p of g.shape.properties) {
      const field = p.name;
      const value = field ? row[field] : undefined;
      // A fixed value only says which shape this is.
      if (!field || p.has_value !== undefined || value === undefined || value === null || value === '') continue;
      if (isReference(p)) {
        if (Array.isArray(value)) tree[3].push(n('GROUP', null, n('NAME', field), n('COUNT', value.length), ...value.map((v) => ref('REF', String(v)))));
        else tree[3].push(ref(field, String(value)));
      } else if (Array.isArray(value)) tree[3].push(n(field, null, ...value.map((v) => n('VALUE', text(v)))));
      else tree[3].push(n(field, text(value)));
    }
    if (row.author) tree[3].push(n('BY', String(row.author)));
    if (row.createdAt) tree[3].push(n('AT', String(row.createdAt)));
    // What may be done comes with the record itself, not with every one of a list.
    tree[3].push(ref('CAN', row.id));
    return tree;
  }

  // ---- asking ----

  /** One call at a time per question. What it changed is told afterwards, never while the port is being asked. */
  private ask(key: string, work: () => Promise<void>): void {
    if (this.busy.has(key)) return void this.busy.set(key, true);
    this.busy.set(key, false);
    void Promise.resolve()
      .then(work)
      .then(
        () => void this.problems.delete(key),
        (e: unknown) => {
          const why = e instanceof Error ? e.message : String(e);
          console.warn(`AD4M, ${this.handle.name}, ${key}: ${why}`);
          this.problems.set(key, why.slice(0, 200));
        },
      )
      .then(() => {
        const again = this.busy.get(key);
        this.busy.delete(key);
        // What came back may be older than the change that made somebody ask again.
        if (again) this.ask(key, work);
        this.tell();
      });
  }

  /** Answers that come together are told together: each telling lays the page out again. */
  private tell(): void {
    this.telling ||= setTimeout(() => {
      this.telling = 0;
      this.changed();
    }, 8);
  }
  private telling: ReturnType<typeof setTimeout> | 0 = 0;

  private loadShapes(): void {
    if (this.problems.has('shapes') || (this.busy.has('shapes') && !this.staleShapes)) return;
    this.staleShapes = false;
    this.unwatch ??= this.reader.watch(this.handle.uuid, this.link);
    this.ask('shapes', async () => {
      const shapes = (await this.reader.shapes(this.handle.uuid)).filter((s) => !s.abstract);
      const names = new Map<string, number>();
      for (const s of shapes) names.set(s.name, (names.get(s.name) ?? 0) + 1);
      const old = this.groups;
      this.groups = new Map(
        shapes.map((shape) => {
          const name = names.get(shape.name) === 1 ? shape.name : shape.cls;
          const had = old?.get(name);
          return [name, had ? Object.assign(had, { shape }) : { name, shape, staleCount: true, answers: new Map() }];
        }),
      );
      this.offers = new Offers(new Map([...this.groups].map(([name, g]) => [name, g.shape])));
      this.tied.clear();
      if (this.handle.sharedUrl && this.canWrite) this.ask('carries', async () => void (this.offers!.carries = await this.writer!.carries(this.handle.uuid)));
      // A record that had no shape may have one now, and views may have asked for a shape that was not here.
      for (const r of this.records.values()) r.stale = true;
      for (const name of this.groups.keys()) this.log.push({ address: name });
    });
  }

  private count(g: Group): void {
    g.staleCount = false;
    this.ask(`${g.name} count`, async () => {
      g.count = (await this.reader.query(this.handle.uuid, g.shape.cls, { limit: 0, count: true })).total ?? 0;
    });
  }

  private load(g: Group, key: string, a: Answer): void {
    if (this.problems.has(`${g.name} ${key}`)) return;
    a.stale = false;
    this.ask(`${g.name} ${key}`, async () => {
      const { query } = a;
      const left = [...query.left];
      let parent: object | undefined;
      if (query.list) {
        const predicate = await this.listOf(query.list.id, query.list.name);
        if (predicate) parent = { id: query.list.id, predicate };
        else left.push('tie');
      }
      const page = left.length ? { limit: WHOLE } : { limit: Math.min(query.limit ?? WHOLE, WHOLE), offset: query.from };
      const { rows, total } = await this.reader.query(this.handle.uuid, g.shape.cls, { where: query.where, parent, order: query.order, ...page, count: true });
      for (const row of rows) this.keep(row.id, this.toTree(g, row));
      Object.assign(a, { ids: rows.map((r) => r.id), total, left });
      if (!query.where && !query.list) g.count = total ?? g.count;
      // Also when it is empty, or the same: whoever asked is waiting for the answer.
      this.log.push({ address: this.nameOf(g.shape) });
    });
  }

  /** The predicate of a list a node has, by the name its own shape gives it. */
  private async listOf(id: string, name: string): Promise<string | undefined> {
    const known = this.records.get(id)?.tree?.[3][0][1];
    const names = known ? [String(known)] : ((await this.reader.classesOf(this.handle.uuid, [id]))[id] ?? []);
    for (const g of this.groups!.values()) if (names.includes(g.name) || names.includes(g.shape.cls) || names.includes(g.shape.name)) {
      const list = g.shape.properties.find((p) => p.name === name);
      if (list) return list.path;
    }
    return undefined;
  }

  /** Records named by references: all that are asked for in one turn go in one question per shape. */
  private want(id: string): void {
    if (!this.groups || this.problems.has('records')) return;
    const held = this.records.get(id);
    if (held) held.stale = false;
    else this.records.set(id, { text: '', stale: false });
    this.wanted.add(id);
    this.ask('records', async () => {
      const ids = [...this.wanted];
      this.wanted.clear();
      if (!ids.length) return;
      const classes = await this.reader.classesOf(this.handle.uuid, ids);
      const byGroup = new Map<Group, string[]>();
      for (const id of ids) {
        const g = classes[id]?.map((c) => this.groups!.get(c) ?? [...this.groups!.values()].find((x) => x.shape.cls === c || x.shape.name === c)).find(Boolean);
        if (g) byGroup.set(g, [...(byGroup.get(g) ?? []), id]);
        else this.keep(id, null);
      }
      await Promise.all(
        [...byGroup].map(async ([g, of]) => {
          const { rows } = await this.reader.query(this.handle.uuid, g.shape.cls, { where: { id: of } });
          const got = new Map(rows.map((r) => [r.id, r]));
          for (const id of of) this.keep(id, got.has(id) ? this.toTree(g, got.get(id)!) : null);
        }),
      );
    });
  }

  private keep(id: string, tree: Tree | null): void {
    const text = JSON.stringify(tree);
    const had = this.records.get(id);
    this.records.set(id, { tree, text, stale: had?.stale ?? false });
    if (had?.text === text) return;
    if (tree) this.log.push({ address: id });
    else if (had?.tree) this.log.push({ address: id, gone: String(had.tree[3][0][1]) });
    else this.log.push({ address: id, gone: '' });
  }

  // ---- others write ----

  private link = (link: { source: string; predicate: string }): void => {
    this.seen.predicates.add(link.predicate);
    this.seen.sources.add(link.source);
    this.seen.timer ||= setTimeout(this.lookAgain, TOGETHER);
  };
  private missed(): void {
    this.seen.all = true;
    this.seen.timer ||= setTimeout(this.lookAgain, TOGETHER);
  }

  /** Mark what the new links can have changed. It is asked for again when somebody looks at it. */
  private lookAgain = (): void => {
    const { predicates, sources, all } = this.seen;
    this.seen = { predicates: new Set(), sources: new Set(), all: false, timer: 0 };
    this.problems.clear();
    // A shape is links too: `sh://` ones, on the shape's own address.
    if (all || [...predicates].some((p) => p.startsWith('sh://') || p.startsWith('http://www.w3.org/ns/shacl#') || p === 'ad4m://shape' || p === 'ad4m://has_shape')) this.staleShapes = true;
    for (const id of all ? this.records.keys() : sources) {
      const r = this.records.get(id);
      if (r) r.stale = true;
    }
    for (const g of [...(this.groups?.values() ?? []), ...this.tied.values()]) {
      if (!all && !g.shape.properties.some((p) => predicates.has(p.path)) && !predicates.has(g.tied?.path ?? '')) continue;
      g.staleCount = true;
      for (const [key, a] of g.answers) {
        if (a.stale) g.answers.delete(key); // Nobody looked since the last time.
        else a.stale = true;
      }
      if (g.tied && !g.answers.size) this.tied.delete(g.name);
      this.log.push({ address: this.nameOf(g.shape) });
    }
    this.changed();
  };
}
