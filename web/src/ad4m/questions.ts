/** What a space asks the host, and the answers it keeps. Ad4mSpace is the page; this is that part of it. */
import { everySpace, type Part } from './space';
import { Answer, ECHOES, FIRST, Group, NAMED, RETRY, TOGETHER, WHOLE, equal, isPart, keyOf, n, ofShape, pending, refusal } from './part';
import { VIEWS } from '../dna';
import { part, type Tree } from '../tree';
import { before, both, type Query, queryOf } from './ask';
import { UNREAD } from '../node/caller';
import { refused } from '../node/source';
import { SPOTS } from '../spots';
import { Offers, SELF } from '../shapes';
import { MARK, MARK_FIELD, SPOT, SPOT_FIELD, VIEW_FIELD } from './kinds';
import { DRESSED } from './dress';
import { EXTRACTED, ONLY, QUIET } from './found';
import { HOME, MESSAGE, ROOT, talkForm, unheard } from './we';
import { SINCE } from '../since';
import { connectsOf, placeShape } from './flows';
import type { RpcError } from '../node/rpc';
import { type LinkSeen, SPACE } from './reader';

export interface Questions {
  queryOf(g: Group, ask?: Tree): Query;
  answer(g: Group, ask?: Tree): Tree;
  ask(key: string, work: () => Promise<void>, retry?: () => void): void;
  wait(key: string, retry?: () => void): void;
  relieve(): void;
  tell(): void;
  loadShapes(): void;
  askCarries(): void;
  count(g: Group): void;
  most(a: Answer): number;
  load(g: Group, key: string, a: Answer, whole?: boolean): void;
  all(g: Group, a: Answer): Promise<void>;
  fitting(a: Answer, ...more: Record<string, unknown>[]): object;
  renew(g: Group, a: Answer): Promise<boolean>;
  listOf(id: string, name: string): Promise<string | undefined>;
  want(id: string): void;
  unanswered(): void;
  keep(id: string, tree: Tree | null, turn: number): void;
  pace(): number;
  missed(): void;
  unknown(): void;
}

export const questions = {
  queryOf(this: Part, g: Group, ask?: Tree): Query {
    const q = queryOf(g.tied ? n('ASK', null, ...(ask?.[3] ?? []), g.tied.tie) : ask, g.shape);
    const quiet = g.tied?.where ? { field: Object.keys(g.tied.where)[0], where: g.tied.where } : g.tied ? undefined : unheard(g.shape);
    if (quiet && !q.reads.has(quiet.field)) (q.whole = !q.where && !g.tied), (q.where = q.where ? both([q.where, quiet.where]) : quiet.where), q.reads.add(quiet.field);
    return q;
  },

  answer(this: Part, g: Group, ask?: Tree): Tree {
    const key = JSON.stringify(ask ?? null);
    let a = g.answers.get(key);
    if (!a) {
      const query = this.queryOf(g, ask);
      g.answers.set(key, (a = { ask, query, left: query.left, stale: true, whole: true, named: new Set(), recount: false, told: false, at: 0, again: new Map() }));
    }
    a.told = false;
    a.at = Date.now();
    // What changed while nobody looked is known by name: only that is asked for.
    if (a.stale) this.load(g, key, a, !a.named.size || a.named.size > NAMED);
    // With mine on top. What the node was not asked for, because it can not be, is left as it was.
    const now = a.ids && this.sent.any ? this.sent.answer(this.nameOf(g.shape), a.query, { ids: a.ids, total: a.total }, (id) => Math.max(a.read ?? 0, a.again.get(id) ?? 0), (id) => { const t = this.shown(id); if (t === undefined) this.want(id); return t; }, before) : { ids: a.ids, total: a.total };
    const tree = this.head(g, a, now.total);
    const problem = this.problems.get(`${g.name} ${key}`);
    if (problem) tree[3].push(problem);
    else if (!a.ids) tree[3].push(pending);
    if (a.left.length) tree[3].push(n('LEFT', null, ...a.left.map((w) => n('VALUE', w))));
    const { from, limit } = a.query;
    if (ask && part(ask, 'FROM') && !a.left.length) tree[3].push(n('FROM', from));
    // As many as were asked for, or as there are: any fewer is said.
    const due = a.left.length ? (now.total ?? 0) : Math.min(limit ?? Infinity, Math.max(0, (now.total ?? 0) - from));
    if (now.ids && now.ids.length < due) tree[3].push(n('PARTIAL', now.total!));
    for (const id of now.ids ?? []) this.push(tree, id);
    return tree;
  },

  // ---- asking ----

  /** One call at a time per question. What it changed is told afterwards, never while the port is being asked. */
  ask(this: Part, key: string, work: () => Promise<void>, retry?: () => void): void {
    if (this.busy.has(key)) return void this.busy.set(key, true);
    this.busy.set(key, false);
    void Promise.resolve()
      .then(work)
      .then(
        () => {
          this.problems.delete(key);
          clearTimeout(this.waits.get(key)?.timer);
          this.waits.delete(key);
        },
        (e: unknown) => {
          // What the node refuses with is a plain `{ code, message }`, and no `Error`.
          const why = String((e as Partial<RpcError> | undefined)?.message || (typeof e === 'string' && e) || 'The node gave no reason');
          console.warn(`AD4M, ${this.handle.name}, ${key}: ${why}`);
          const may = this.writer?.may(this.handle.uuid);
          const blind = may && !may.open && may.kind === 'not-known';
          this.problems.set(key, (e as Partial<RpcError>).code !== 403 ? refusal('unavailable', why.slice(0, 200)) : blind ? refusal('not-known', UNREAD) : refusal('not-allowed', why.slice(0, 200)));
          this.wait(key, retry);
        },
      )
      .then(() => {
        const again = this.busy.get(key);
        this.busy.delete(key);
        // What came back may be older than the change that made somebody ask again.
        if (again) this.ask(key, work, retry);
        else if (key === 'shapes') this.settled();
        this.tell();
      });
  },

  /** Until then the problem stands, and nobody who looks asks. Then whoever looks does. */
  wait(this: Part, key: string, retry?: () => void): void {
    const times = this.waits.get(key)?.times ?? 0;
    clearTimeout(this.waits.get(key)?.timer);
    const timer = setTimeout(() => {
      if (!this.problems.delete(key)) return;
      retry?.();
      this.log.push({ address: '' });
      this.tell();
    }, Math.min(RETRY.most, RETRY.first * 2 ** times));
    this.waits.set(key, { times: times + 1, timer });
  },

  /** The line is another, or nobody is here: no rest of before counts. */
  relieve(this: Part): void {
    for (const { timer } of this.waits.values()) clearTimeout(timer);
    this.waits.clear();
    this.problems.clear();
    this.unanswered();
  },

  /** Answers that come together are told together: each telling lays the page out again. */
  tell(this: Part): void {
    this.telling ||= setTimeout(() => {
      this.telling = 0;
      this.changed();
    }, 8);
  },

  loadShapes(this: Part): void {
    if (this.problems.has('shapes') || (this.busy.has('shapes') && this.shapesAsked === this.shapesNow)) return;
    this.shapesAsked = this.shapesNow;
    // Every link of the space: once when its links begin to be heard. Later ones come by themselves, and a gap asks again.
    const unheard = !this.unwatch;
    this.unwatch ??= this.reader.watch(this.handle.uuid, this.link);
    if (unheard) this.askJudgements();
    everySpace.add(this);
    this.ask('shapes', async () => {
      const read = this.shapesNow;
      const [every, flows] = await Promise.all([this.reader.shapes(this.handle.uuid), this.reader.flows(this.handle.uuid)]);
      const shapes = every.filter((s) => !s.abstract).map((s) => ({ ...s, connects: connectsOf(s) }));
      this.viewsStale = true;
      if (shapes.some((s) => s.cls === MARK)) this.readMarks();
      this.log.push({ address: VIEWS });
      const names = new Map<string, number>();
      for (const s of shapes) names.set(s.name, (names.get(s.name) ?? 0) + 1);
      const old = this.groups;
      this.groups = new Map(
        shapes.map((shape) => {
          const name = names.get(shape.name) === 1 ? shape.name : shape.cls;
          const had = old?.get(name);
          if (had && JSON.stringify(had.shape) !== JSON.stringify(shape)) {
            // Its questions mean something else now.
            for (const a of had.answers.values()) Object.assign(a, { query: this.queryOf({ ...had, shape }, a.ask), stale: true, whole: true });
            had.staleCount = true;
            for (const r of this.records.values()) if (r.tree?.[3][0][1] === name) r.stale = true;
          }
          return [name, had ? Object.assign(had, { shape }) : { name, shape, staleCount: true, answers: new Map() }];
        }),
      );
      const named = [...this.groups].map(([name, g]) => [name, g.shape] as const);
      // A flow names the classes it is for; here a kind has its name in this space.
      const kindOfClass = (c: string) => named.find(([, s]) => s.cls === c || s.name === c)?.[0] ?? c;
      this.flows = flows.map((f) => ({ ...f, of: f.of.map(kindOfClass), ...(f.gives ? { gives: f.gives.map(kindOfClass) } : {}) }));
      this.followed = new Set(this.flows.flatMap((f) => (f.reads ? f.of.flatMap((k) => this.groups!.get(k)?.shape.properties.find((p) => p.name === f.reads!.by)?.path ?? []) : [])));
      this.canvas = placeShape(shapes);
      this.form = talkForm(shapes);
      this.askHome();
      this.askNews();
      this.hung.stale = true;
      void this.empty(!shapes.some((s) => !s.cls.startsWith('ad4m://'))).then(() => this.tell());
      const books = this.books();
      // How it can carry a call does not go by its kinds: what was known stays until it is asked again, or a call pressed meanwhile would be refused.
      const carries = this.offers?.carries ?? [];
      this.offers = new Offers(new Map(named.filter(([name]) => !books.includes(name))), this.flows);
      this.offers.carries = carries;
      this.talkFlags = new Set(this.offers.talks([MESSAGE]).flatMap((t) => t.shape.properties.filter((p) => p.has_value !== undefined).map((p) => p.path)));
      this.places.clear();
      if (this.flows.length) this.readRuns();
      this.shapesRead = read;
      if (this.mine && !this.staleShapes) {
        this.mine = false;
        void this.found?.follow(this.sought, (call, classes) => this.reads(call, true, classes)).catch((e: RpcError) => console.warn('the kinds a call is read for', e.message));
      }
      this.tied.clear();
      if (this.handle.sharedUrl && this.canWrite) this.askCarries();
      // A record that had no shape may have one now, and views may have asked for a shape that was not here.
      for (const r of this.records.values()) if (!r.tree) r.stale = true;
      for (const name of this.groups.keys()) this.log.push({ address: name });
    });
  },

  askCarries(this: Part): void {
    this.ask('carries', async () => void (this.offers!.carries = await this.writer!.carries(this.handle.uuid)), () => this.askCarries());
  },

  count(this: Part, g: Group): void {
    if (this.problems.has(`${g.name} count`)) return;
    g.staleCount = false;
    this.ask(`${g.name} count`, async () => {
      const turn = this.sent.begins();
      try {
        g.count = (await this.reader.query(this.handle.uuid, g.shape.cls, { ...(g.tied ? {} : { where: unheard(g.shape)?.where }), limit: 0, count: true })).total ?? 0;
        g.read = turn;
      } catch (e) {
        g.staleCount = true;
        throw e;
      }
    });
  },

  /** How many records of a question are kept: as many as were asked for, and never more than the most. */
  most(this: Part, a: Answer): number {
    return a.left.length ? WHOLE : Math.min(a.query.limit ?? WHOLE, WHOLE);
  },

  /** Ask for an answer again: all of it, or only what the named records change in it. */
  load(this: Part, g: Group, key: string, a: Answer, whole = true): void {
    if (this.problems.has(`${g.name} ${key}`)) return;
    a.stale = false;
    // A page that does not begin at the start moves with all that is before it.
    a.whole ||= whole || !a.ids || a.query.from > 0;
    this.ask(`${g.name} ${key}`, async () => {
      try {
        if (a.whole || !(await this.renew(g, a))) await this.all(g, a);
      } catch (e) {
        a.whole = a.stale = true;
        throw e;
      }
      if (!isPart(a.query) && a.total !== undefined && a.read! >= (g.read ?? 0)) (g.count = a.total), (g.read = a.read);
      // Also when it is empty, or the same: whoever asked is waiting for the answer.
      a.told = true;
      this.log.push({ address: this.nameOf(g.shape) });
    });
  },

  async all(this: Part, g: Group, a: Answer): Promise<void> {
    const { query } = a;
    const turn = this.sent.begins();
    a.whole = a.recount = false;
    a.named.clear();
    const left = [...query.left];
    if (query.list) {
      // Of a list that belongs to the question it is known which one it is, also while the thing it is of is not made yet.
      a.list = g.tied?.path ?? (await this.listOf(query.list.id, query.list.name));
      if (!a.list) left.push('tie');
    }
    a.left = left;
    // A count alone is asked for with one record: with none AD4M takes a thousand times as long for some conditions.
    const page = left.length ? { limit: WHOLE } : { limit: Math.max(1, this.most(a)), offset: query.from };
    const { rows, total } = await this.reader.query(this.handle.uuid, g.shape.cls, { ...this.fitting(a), order: query.order, ...page, count: true });
    for (const row of rows) this.keep(row.id, this.toTree(g, row), turn);
    a.ids = rows.map((r) => r.id).slice(0, this.most(a));
    a.total = total;
    a.read = turn;
    a.again.clear();
  },

  fitting(this: Part, a: Answer, ...more: Record<string, unknown>[]): object {
    const all = [...(a.query.where ? [a.query.where] : []), ...more];
    return { where: all.length ? both(all) : undefined, parent: a.query.list && a.list ? { id: a.query.list.id, predicate: a.list } : undefined };
  },

  /**
   * An answer after some records changed: the question is asked of those records only, and each one that fits is
   * put where it belongs. False when that leaves a place at the end empty: who comes there only the executor knows.
   */
  async renew(this: Part, g: Group, a: Answer): Promise<boolean> {
    const named = [...a.named];
    const { recount } = a;
    const turn = this.sent.begins();
    a.named.clear();
    a.recount = false;
    if (!named.length) return true;
    const { rows } = await this.reader.query(this.handle.uuid, g.shape.cls, { ...this.fitting(a, { id: named }), order: a.query.order });
    for (const row of rows) this.keep(row.id, this.toTree(g, row), turn);
    const fit = new Set(rows.map((r) => r.id));
    // One that fits no longer may be shown elsewhere.
    for (const id of named) if (!fit.has(id) && this.records.get(id)?.tree) this.want(id);
    const all = a.ids!.length === a.total;
    const ids = a.ids!.filter((id) => !named.includes(id));
    const tree = (id: string) => this.records.get(id)?.tree;
    for (const { id } of rows) {
      const mine = tree(id)!;
      const at = ids.findIndex((other) => { const t = tree(other); return t && before(mine, t, a.query.order); });
      if (at >= 0) ids.splice(at, 0, id);
      // After the last one there may be others that nobody here knows.
      else if (all) ids.push(id);
    }
    if (all) a.total = ids.length;
    else if (recount) a.total = (await this.reader.query(this.handle.uuid, g.shape.cls, { ...this.fitting(a), limit: 1, properties: [], count: true })).total;
    a.ids = ids.slice(0, this.most(a));
    for (const id of named) a.again.set(id, turn);
    return a.ids.length >= Math.min(this.most(a), a.total ?? 0);
  },

  /** The predicate of a list a node has, by the name its own shape gives it. */
  async listOf(this: Part, id: string, name: string): Promise<string | undefined> {
    const known = this.records.get(id)?.tree?.[3][0][1];
    const names = known ? [String(known)] : ((await this.reader.classesOf(this.handle.uuid, [id]))[id] ?? []);
    for (const g of this.groups!.values()) if (names.includes(g.name) || names.includes(g.shape.cls) || names.includes(g.shape.name)) {
      const list = g.shape.properties.find((p) => p.name === name);
      if (list) return list.path;
    }
    return undefined;
  },

  /** Records named by references: all that are asked for in one turn go in one question per shape. */
  want(this: Part, id: string): void {
    // One I am making now nobody knows yet.
    if (!this.groups || this.problems.has('records') || this.sent.makes(id)) return;
    const held = this.records.get(id);
    if (held) held.stale = false;
    else this.records.set(id, { stale: false, told: false, at: Date.now() });
    this.dropped.delete(id);
    this.wanted.add(id);
    this.ask('records', async () => {
      const ids = [...this.wanted];
      const turn = this.sent.begins();
      this.wanted.clear();
      if (!ids.length) return;
      for (const id of ids) this.asking.add(id);
      // Which shape one has is known, unless that may be what changed.
      const of = (id: string) => { const r = this.records.get(id); return r?.tree && !this.unsorted.has(id) ? String(r.tree[3][0][1]) : undefined; };
      const ask = ids.filter((id) => !of(id));
      for (const id of ask) this.unsorted.delete(id);
      const classes = ask.length ? await this.reader.classesOf(this.handle.uuid, ask) : {};
      const byGroup = new Map<Group, string[]>();
      for (const id of ids) {
        const g = (classes[id] ?? [of(id) ?? ''])?.map((c) => this.groups!.get(c) ?? [...this.groups!.values()].find((x) => x.shape.cls === c || x.shape.name === c)).find(Boolean);
        if (g) byGroup.set(g, [...(byGroup.get(g) ?? []), id]);
        else this.keep(id, null, turn);
      }
      await Promise.all(
        [...byGroup].map(async ([g, of]) => {
          const { rows } = await this.reader.query(this.handle.uuid, g.shape.cls, { where: { id: of } });
          const got = new Map(rows.map((r) => [r.id, r]));
          for (const id of of) this.keep(id, got.has(id) ? this.toTree(g, got.get(id)!) : null, turn);
        }),
      );
      for (const id of ids) this.asking.delete(id);
    }, () => this.unanswered());
  },

  unanswered(this: Part): void {
    for (const id of this.asking) if (this.records.has(id)) this.records.get(id)!.stale = true;
    this.asking.clear();
  },

  /** `turn`: when the reading of it began. One that began later and came first says more than this one. */
  keep(this: Part, id: string, tree: Tree | null, turn: number): void {
    const had = this.records.get(id);
    if (had?.tree !== undefined && (had.read ?? 0) > turn) return;
    this.records.set(id, { tree, stale: had?.stale ?? false, told: had?.told ?? false, at: had?.at ?? Date.now(), read: turn });
    if (had?.tree !== undefined && equal(had.tree, tree)) return;
    this.records.get(id)!.told = true;
    if (this.shown(id)) this.log.push({ address: id });
    else this.log.push({ address: id, gone: had?.tree ? String(had.tree[3][0][1]) : '' });
  },

  link(this: Part, link: LinkSeen): void {
    const judged = this.noteVerdict(link);
    // What I write in a shared space is told twice, by my node and again by the link language. The second time nothing is new.
    if (link.author && link.at) {
      const key = keyOf(link);
      if (this.echoed.get(key) === Boolean(link.gone)) {
        if (judged) this.restamp();
        return;
      }
      this.echoed.delete(key);
      this.echoed.set(key, Boolean(link.gone));
      if (this.echoed.size > ECHOES) this.echoed.delete(this.echoed.keys().next().value!);
    }
    this.heard(link);
    this.seen.links.push(link);
    this.seen.timer ||= setTimeout(this.lookAgain, this.pace());
    if (judged) this.restamp();
  },

  pace(this: Part): number {
    return (Date.now() - this.lookedAgain > 5 * TOGETHER ? FIRST : TOGETHER);
  },

  missed(this: Part): void {
    this.seen.all = true;
    this.seen.timer ||= setTimeout(this.lookAgain, this.pace());
    this.askJudgements();
  },

  /**
   * What the new links can have changed is asked for again: the records they name, as far as somebody looks at
   * them, and the questions that one of these records may answer otherwise now.
   */
  lookAgain(this: Part): void {
    const { links, all } = this.seen;
    this.seen = { links: [], all: false, timer: 0 };
    this.lookedAgain = Date.now();
    const failed = all && this.problems.size > 0;
    // Otherwise each problem has its own time: a busy space would ask for it again with every change.
    if (all) this.relieve();
    // Of what came meanwhile nobody knows: whoever looks again gets all of it again.
    if (all) this.unknown(), this.askAfter();
    if (all || links.some(ofShape)) this.shapesNow++;
    if (this.groups && this.flows.length && links.some((l) => l.predicate.startsWith('ad4m://flow/') || l.predicate === 'ad4m://acceptedBy')) {
      this.readRuns();
      // Of a step somebody took elsewhere this node works out the state a moment after it heard of it.
      // Most often that is a few tenths of a second: so it is looked at soon, and once more in the end.
      clearTimeout(this.later);
      const look = ([wait, ...more]: number[]): void => { this.later = setTimeout(() => { this.readRuns(); if (more.length) look(more); }, wait); };
      look([350, 900, 2300]);
    }
    // A field that a flow follows was written: it may be newer than what was said in the run.
    if (this.groups && this.runs.of.size && links.some((l) => this.followed.has(l.predicate))) this.readRuns();
    if (this.canvas) {
      const mine = new Set(this.canvas.shape.properties.map((p) => p.path));
      if (all || links.some((l) => mine.has(l.predicate) && l.predicate.startsWith('we://'))) for (const [level, p] of this.places) (p.stale = true), this.log.push({ address: level === SELF ? '' : level });
    }
    if (this.spots && (all || links.some((l) => l.predicate.startsWith(SPOT_FIELD) || l.target === SPOT))) (this.spots.stale = true), this.log.push({ address: SPOTS });
    this.found?.heard(links, all);
    // What was missed is asked for again, all of it.
    if (this.lately && all) this.lately = undefined;
    if (this.lately) this.log.push({ address: SINCE + this.lately.from });
    if (this.quietRead && (all || links.some((l) => l.predicate === QUIET))) void this.readQuiet();
    if (this.groups && (all || links.some((l) => l.predicate === SPACE.type || l.predicate === this.form?.type[0] || this.talkFlags.has(l.predicate)))) this.askNews();
    if (this.dress && (all || links.some((l) => DRESSED.has(l.predicate) || l.predicate === SPACE.url))) (this.dress.stale = true), this.log.push({ address: '' });
    const { form } = this;
    if (form && (all || links.some((l) => l.predicate === EXTRACTED || l.predicate === ONLY || l.predicate.startsWith('ad4m://interp') || l.predicate === form.type[0] || !form.to.held && l.predicate === form.to.path || this.hung.calls.includes(l.source) || this.hung.kinds.has(l.source)))) this.hung.stale = true, this.guess(links, form), this.log.push({ address: '' });
    for (const l of links) this.proofs.delete(l.source);
    if (form?.we && (all || links.some((l) => l.predicate === ROOT || l.predicate === SPACE.url || (l.source === HOME && l.predicate === SPACE.type)))) this.askHome();
    const of = (field: string) => all || links.some((l) => l.predicate.startsWith(field));
    if (of(VIEW_FIELD)) (this.viewsStale = true), this.log.push({ address: VIEWS });
    if (of(MARK_FIELD) && this.groups) this.readMarks();
    let tell = all || Boolean(this.lately) || this.viewsStale || this.staleShapes || failed || Boolean(this.spots?.stale) || [...this.places.values()].some((p) => p.stale);
    /** Records that are read with an answer they are in. */
    const asked = new Set<string>();
    /** Fields that were taken away, and those that got a word: one that is only in the first lost it, one that is in both has another. */
    const at = (l: LinkSeen) => `${l.source} ${l.predicate}`;
    const given = new Set(links.filter((l) => !l.gone).map(at));
    const only = (l: LinkSeen) => Boolean(l.gone) && !given.has(at(l));
    for (const g of all ? [] : [...(this.groups?.values() ?? []), ...this.tied.values()]) {
      const by = new Map(g.shape.properties.map((p) => [p.path, p]));
      const hit = links.filter((l) => by.has(l.predicate));
      const marked = g.shape.properties.some((p) => p.has_value !== undefined);
      const need = marked ? [] : hit.filter((l) => by.get(l.predicate)!.min_count).map((l) => l.source);
      /**
       * The link says that a record is one of this shape, or is not any more. A shape without a mark of its own has only the field its things
       * can not be without. That comes with a new one and with another word for an old one, and that its record is known does not tell which:
       * what I made is read at once, often before its news. An old one is one that an answer to the whole question has already.
       */
      const listed = (id: string) => [...g.answers.values()].some((a) => !isPart(a.query) && a.ids?.includes(id));
      const flag = (l: LinkSeen) => { const p = by.get(l.predicate)!; return p.has_value !== undefined ? l.target.endsWith(p.has_value) : Boolean(p.min_count) && (!this.records.get(l.source)?.tree || !marked && (only(l) || !g.tied && !listed(l.source))); };
      const came = new Set(hit.filter(flag).map((l) => l.source));
      if (came.size) {
        for (const id of came) if (this.records.has(id)) this.unsorted.add(id);
        tell = g.staleCount = true;
      }
      if (hit.length && this.forgot.delete(g.name)) {
        this.log.push({ address: this.nameOf(g.shape) });
        tell = true;
      }
      for (const [key, a] of g.answers) {
        const named = new Set(came);
        const touches = (fields: Set<string>) => hit.filter((l) => fields.has(by.get(l.predicate)!.name ?? ''));
        const inOrOut = touches(a.query.reads);
        for (const l of [...inOrOut, ...touches(a.query.sorts)]) named.add(l.source);
        // In a list of a node it is the other end that comes or goes.
        const tied = a.list ? links.filter((l) => l.predicate === a.list && l.source === a.query.list?.id) : [];
        for (const l of tied) named.add(l.target);
        // An answer that was read before one was made does not have it, though another one does.
        const lacks = g.tied || a.query.list ? [] : need.filter((id) => !a.ids?.includes(id));
        for (const id of lacks) named.add(id);
        if (!named.size) continue;
        a.recount ||= came.size > 0 || lacks.length > 0 || inOrOut.length > 0 || tied.length > 0;
        if (a.stale) {
          for (const id of named) a.named.add(id);
          continue;
        }
        if (a.told && !this.busy.has(`${g.name} ${key}`)) {
          // It changed before, and nobody came to see. Whoever comes back has to ask.
          a.stale = tell = true;
          for (const id of named) a.named.add(id);
          this.log.push({ address: this.nameOf(g.shape) });
          continue;
        }
        for (const id of named) {
          a.named.add(id);
          if (a.ids?.includes(id)) asked.add(id);
        }
        this.load(g, key, a, false);
      }
    }
    for (const id of new Set(links.map((l) => l.source))) {
      const held = this.records.get(id);
      if (asked.has(id) || held?.stale) continue;
      if (held && !held.told) this.want(id);
      else if (held || this.dropped.delete(id)) {
        if (held) held.stale = true;
        this.log.push({ address: id });
        tell = true;
      }
    }
    this.sweep();
    this.settled();
    if (tell) this.changed();
  },

  /** All of it may be different: what is known stays to be seen until it is asked for again. */
  unknown(this: Part): void {
    for (const r of this.records.values()) r.stale = true;
    for (const g of [...(this.groups?.values() ?? []), ...this.tied.values()]) {
      g.staleCount = true;
      for (const a of g.answers.values()) a.stale = a.whole = true;
    }
    this.log.push({ address: '' });
  },
};
