/**
 * One AD4M perspective behind the engine's port. The port is asked and answers at once, an executor
 * does not: `open` gives what is known, marked `PENDING` while something is missing, asks for the rest,
 * and reports a change when it is there.
 *
 * What it asks for is what somebody looks at: a count per shape for the space, 18 records for a page,
 * the named records for a reference. Only a view that asks for a whole shape gets one, up to `WHOLE`.
 */
import type { PageSource, Tree } from '../engine';
import type { Handle, PropertyShape, Reader, Row, Shape } from './reader';

/** The most records of one shape a view gets, newest first. */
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
  /** By where it starts and how long it is. Without `ids` it is on its way. */
  pages: Map<string, { ids?: string[]; stale: boolean }>;
  whole?: string[];
}

const isReference = (p: PropertyShape): boolean => !p.datatype && Boolean(p.relation_kind || p.class || p.target_class_name || p.node_kind === 'IRI');

export class Ad4mSpace implements PageSource {
  private groups?: Map<string, Group>;
  private staleShapes = false;
  /** A record's tree, null when the space has none of a known shape there, undefined while it is on its way. */
  private records = new Map<string, { tree?: Tree | null; text: string; stale: boolean }>();
  private wanted = new Set<string>();
  /** Questions under way, and whether each was asked again meanwhile. */
  private busy = new Map<string, boolean>();
  private problems = new Map<string, string>();
  private log: { address: string; gone?: string }[] = [];
  private unwatch?: () => void;
  private seen = { predicates: new Set<string>(), sources: new Set<string>(), all: false, timer: 0 as unknown as ReturnType<typeof setTimeout> | 0 };
  /** Views that read whole shapes are open on it. */
  views = 0;

  constructor(private reader: Reader, public handle: Handle, private changed: () => void) {
    // Another person's client may have written while this one was away.
    reader.onGap(() => this.unwatch && this.missed());
  }

  get address(): string {
    return this.handle.sharedUrl ?? `ad4m://perspective/${this.handle.uuid}`;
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

  open(address: string, from?: number, many?: number): Tree | null {
    if (!this.groups || this.staleShapes) this.loadShapes();
    if (address === '') return this.space();
    const group = this.groups?.get(address);
    if (group) return many === undefined ? this.whole(group) : this.page(group, from ?? 0, many);
    return this.record(address);
  }

  act(action: Tree): Tree {
    const what = action[3][0];
    return refusal('read-only', `${what ? `${what[0]} ${String(what[1] ?? '')}` : 'This'}: “${this.handle.name}” is open for reading only`);
  }

  changes(since: number): [number, ([string, Tree] | [string, null, string])[]] {
    const last = new Map(this.log.slice(since).map((c) => [c.address, c]));
    const list = [...last.values()].map((c): [string, Tree] | [string, null, string] => {
      const tree = this.records.get(c.address)?.tree;
      return c.gone !== undefined ? [c.address, null, c.gone] : [c.address, tree ?? n('GROUP', null, n('NAME', c.address), n('OF', c.address))];
    });
    return [this.log.length, list];
  }

  // ---- what is known, as trees ----

  private space(): Tree {
    const { name, uuid, sharedUrl, state } = this.handle;
    const tree = n(sharedUrl ? 'NEIGHBOURHOOD' : 'PERSPECTIVE', uuid, n('NAME', name), n('ADDRESS', this.address));
    if (state) tree[3].push(n('STATE', state));
    const problem = this.problems.get('shapes');
    if (problem) tree[3].push(refusal('unavailable', problem));
    else if (!this.groups) tree[3].push(pending);
    let counting = false;
    for (const g of this.groups?.values() ?? []) {
      if (g.staleCount) this.count(g);
      // A shape nobody has used yet is not something to go into.
      if (g.count === 0) continue;
      const head = this.head(g);
      const why = this.problems.get(`${g.name} count`);
      if (g.count === undefined && why) head[3].push(refusal('unavailable', why));
      if (g.count === undefined && !why) counting = true;
      else tree[3].push(head);
    }
    // Not a group yet: it would be asked for its records before it is known to have any.
    if (counting) tree[3].push(pending);
    return tree;
  }

  private head(g: Group): Tree {
    const tree = n('GROUP', null, n('NAME', g.name), n('OF', g.name));
    if (g.count !== undefined) tree[3].push(n('COUNT', g.count));
    return tree;
  }

  private page(g: Group, from: number, many: number): Tree {
    const key = `${from}+${many}`;
    const page = g.pages.get(key);
    const tree = this.head(g);
    tree[3].push(n('FROM', from));
    const problem = this.problems.get(`${g.name} ${key}`);
    if (!page || page.stale) this.loadPage(g, from, many, key);
    if (problem) tree[3].push(refusal('unavailable', problem));
    else if (!page?.ids) tree[3].push(pending);
    for (const id of page?.ids ?? []) this.push(tree, id);
    return tree;
  }

  private whole(g: Group): Tree {
    const tree = this.head(g);
    if (!g.whole) {
      if (!this.busy.has(`${g.name} whole`)) this.loadWhole(g);
      tree[3].push(this.problems.has(`${g.name} whole`) ? refusal('unavailable', this.problems.get(`${g.name} whole`)!) : pending);
    }
    for (const id of g.whole ?? []) this.push(tree, id);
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
    const tree = n('RECORD', row.id, n('OF', g.name));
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
    // Nothing may be done here.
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
          return [name, had ? Object.assign(had, { shape }) : { name, shape, staleCount: true, pages: new Map() }];
        }),
      );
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

  private loadPage(g: Group, from: number, many: number, key: string): void {
    if (this.problems.has(`${g.name} ${key}`)) return;
    g.pages.set(key, { ids: g.pages.get(key)?.ids, stale: false });
    this.ask(`${g.name} ${key}`, async () => {
      const { rows, total } = await this.reader.query(this.handle.uuid, g.shape.cls, { limit: many, offset: from, order: [['timestamp', 'DESC']], count: true });
      for (const row of rows) this.keep(row.id, this.toTree(g, row));
      g.count = total ?? g.count;
      // It may have become stale again on the way.
      g.pages.set(key, { ids: rows.map((r) => r.id), stale: g.pages.get(key)?.stale ?? false });
    });
  }

  private loadWhole(g: Group): void {
    if (this.problems.has(`${g.name} whole`)) return;
    this.ask(`${g.name} whole`, async () => {
      const { rows, total } = await this.reader.query(this.handle.uuid, g.shape.cls, { limit: WHOLE, order: [['timestamp', 'DESC']], count: true });
      if ((total ?? 0) > WHOLE) console.info(`${g.name}: a view gets the newest ${WHOLE} of ${total}`);
      for (const row of rows) this.keep(row.id, this.toTree(g, row));
      const ids = new Set(rows.map((r) => r.id));
      for (const id of g.whole ?? []) if (!ids.has(id)) this.log.push({ address: id, gone: g.name });
      g.whole = [...ids];
      g.count = total ?? g.count;
      // Also when it is empty: whoever asked is waiting for the answer.
      this.log.push({ address: g.name });
    });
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
    for (const g of this.groups?.values() ?? []) {
      if (!all && !g.shape.properties.some((p) => predicates.has(p.path))) continue;
      g.staleCount = true;
      for (const [key, page] of g.pages) {
        if (page.stale) g.pages.delete(key); // Nobody looked since the last time.
        else page.stale = true;
      }
      if (g.whole && this.views) this.loadWhole(g);
      else g.whole = undefined;
    }
    this.changed();
  };
}
