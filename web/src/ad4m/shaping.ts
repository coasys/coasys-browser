/** Kinds, flows, views, spots, and where things stand. Ad4mSpace is the page; this is that part of it. */
import type { Part } from './space';
import { Promised, keyOf, n, newId, pending, refusal } from './part';
import { keptByWe } from '../builtin';
import { bringing, type More, flowChange, keptIn, meansOf, nextVersion, notABundle, shapeChange, shutFor, versionTree, VIEWS, viewsCan, WE_KEEPS } from '../dna';
import { type Change, part, textOf, type Tree } from '../tree';
import { before, both } from './ask';
import { latest, putOf, SPOTS, spotsCan, spotTree } from '../spots';
import { Literal } from '@coasys/ad4m';
import { aspectsOf, type Beside, besideOf, type Edit, type Edits, editsIn, type Made, ofNote, ofShape as inShape, reshaped, whyNot, type Word } from '../dna-edit';
import type { Flow, PropertyShape, Shape } from '../shapes';
import { fileOf, type Json, marksOf, SPOT, SPOT_FIELD, SPOT_SHAPE, spotOps, spotsOf, NOTE, noteOf, noteTarget, shapeJson, TUNED, VIEW, VIEW_SHAPE, viewsOf } from './kinds';
import { bundleDna, className, sayOf as sayIn, flowMore, READY, readyDna } from './dna';
import { inRun, keyOf as stepKey, ME, wayTo } from '../stages';
import { MESSAGE } from './we';
import { sinceTree } from './since';
import { SINCE } from '../since';
import { FLOW_GIVES, FLOW_MANY, FLOW_READS, FLOW_SAYS, FLOW_TAKES, givesTarget, runsOf } from './flows';
import type { RpcError } from '../node/rpc';
import type { LinkSeen, Row } from './reader';
import type { Mark } from './found';

export interface Shaping {
  maybe(id: string): Mark | undefined;
  brings(): Tree;
  fetch(at: string): void;
  need(shape: Json): Promise<void>;
  install(name: string, values: Record<string, unknown>, as?: Promised): Tree;
  fixed(): string;
  readonly known: string;
  kindsNow(): Map<string, Shape>;
  registered(make: () => Promise<Json[]>): Promise<Map<string, Json>>;
  reshape(): void;
  kind(t?: Tree, as?: { ticket?: number }): Tree;
  edit(name: string, edits: Edits, cls?: string | undefined): Promise<void>;
  madeOf(cls: string): Promise<Made>;
  bring(t?: Tree, as?: { ticket?: number }): Tree;
  widen({ kind, fields }: More): Promise<void>;
  flow(t?: Tree, as?: { ticket?: number }): Tree;
  spotted(): Tree;
  putSpots(values: Record<string, unknown>, as?: { ticket?: number }): Tree;
  since(from: string): Tree;
  heard(l: LinkSeen): void;
  move(level: string, node: string, x: number, y: number): void;
  step(id: string, offer: Tree, values?: Record<string, unknown>): Promise<unknown>;
  follow(id: string, flow: Flow & { uri: string }, offer: Tree, values: Record<string, unknown>): Promise<unknown>;
  readMarks(): void;
  readRuns(): void;
}

export const shaping = {
  /** What is only suggested, as far as I have not said yes or no to it. */
  maybe(this: Part, id: string) {
    return (this.judged.has(id) ? undefined : this.found!.mark(id));
  },

  // ---- what it is made of: its views and its kinds ----

  /** The views of the space, with the text of each as far as it is here. */
  brings(this: Part): Tree {
    const shape = [...(this.groups?.values() ?? [])].some((g) => g.shape.cls === VIEW);
    if (shape && this.viewsStale && !this.problems.has(VIEWS)) {
      this.viewsStale = false;
      this.ask(VIEWS, async () => {
        this.views = await viewsOf(this.reader, this.handle.uuid);
        this.log.push({ address: VIEWS });
      }, () => { this.viewsStale = true; });
    }
    const tree = n('GROUP', null, n('NAME', VIEWS), n('OF', 'view'));
    if (!this.groups || (shape && !this.views)) tree[3].push(this.problems.get(VIEWS) ?? pending);
    const no = this.fixed();
    tree[3].push(no ? shutFor(no) : viewsCan());
    for (const v of shape ? (this.views ?? []) : []) {
      const body = v.body ?? this.files.get(v.file!);
      if (body === undefined) this.fetch(v.file!);
      tree[3].push(versionTree({ ...v, body }));
    }
    tree[3].push(...(this.last.get(VIEWS) ?? []));
    return tree;
  },

  /** A file is what it is for ever: it is read once. */
  fetch(this: Part, at: string): void {
    const key = `file ${at}`;
    if (this.busy.has(key) || this.problems.has(key)) return;
    this.ask(key, async () => {
      this.files.set(at, await this.reader.file(at));
      this.log.push({ address: VIEWS });
    });
  },

  /** Our own shapes come into a space with the first thing that needs them. */
  async need(this: Part, shape: Json): Promise<void> {
    if ([...this.groups!.values()].some((g) => g.shape.cls === shape.target_class)) return;
    await this.writer!.register(this.handle.uuid, [shape]);
    this.shapesNow++;
  },

  install(this: Part, name: string, values: Record<string, unknown>, as?: Promised): Tree {
    const id = as?.id ?? newId();
    const v = nextVersion(keptIn(this.brings()), name, values, { id, key: id, by: this.reader.me, at: new Date().toISOString() });
    if (typeof v === 'string') return refusal('invalid', v);
    if ([...this.groups!.values()].some((g) => g.shape.cls === VIEW) && !this.views) return refusal('unavailable', 'The views of this space are being read: try once more in a moment');
    return this.steps(VIEWS, name === 'remove' ? 'Take a view away' : 'Put a view in', name, id, as, async () => {
      await this.need(VIEW_SHAPE);
      // Without a language for files the text stands in the record.
      const file = v.body ? await this.writer!.file(fileOf(v.name, v.body)).catch((e: RpcError) => (console.warn('a file for a view', e.message), undefined)) : undefined;
      if (file) this.files.set(file, v.body!);
      await this.writer!.write(this.handle.uuid, [{ op: 'create', class: VIEW, id, values: { name: v.name, key: v.key, version: v.version, ...(v.whatFor ? { whatFor: v.whatFor } : {}), ...(file ? { file } : v.body ? { body: v.body } : {}), ...(v.gone ? { gone: true } : {}), ...(v.madeWith ? { madeWith: v.madeWith } : {}) } }]);
      this.views = [{ ...v, ...(file ? { file, body: undefined } : {}) }, ...(this.views ?? [])];
      this.viewsStale = true;
    });
  },

  /** Why this session can not change what can be here, or nothing. */
  fixed(this: Part): string {
    const may = this.writer?.may(this.handle.uuid);
    if (!may) return 'This page has no line to your node that could change something: it can only read here';
    if (!may.open) return 'You connected to look only, or your node lets you do no more here: what can be here can not be changed with this connection';
    return this.writer!.shapes(this.handle.uuid) ? '' : 'You may write things here. This connection was not given the right to change what can be here';
  },

  /** What everybody in it knows this space by: a kind somebody makes has the same address on every node. */
  known(this: Part): string {
    return this.handle.sharedUrl?.replace(/^\w+:\/\//, '') ?? this.handle.uuid;
  },

  kindsNow(this: Part) {
    return new Map([...this.groups!].map(([name, g]) => [name, g.shape]));
  },

  /**
   * Shapes are written whole. Somebody else may write one between our reading and our writing, and then the field one of us
   * added is gone: so it is looked again a moment later whether ours are there, and if not they are added to what is there now.
   */
  async registered(this: Part, make: () => Promise<Json[]>): Promise<Map<string, Json>> {
    const { uuid } = this.handle;
    for (let left = 4; ; left--) {
      const wanted = await make();
      if (wanted.length) await this.writer!.register(uuid, wanted);
      if (wanted.length) await new Promise((r) => setTimeout(r, 250 + Math.random() * 150));
      const now = (await this.writer!.shapesNow(uuid)) as Map<string, Json>;
      const names = (j?: Json) => new Set((j?.properties as { name?: string }[] | undefined)?.map((p) => p.name));
      if (wanted.every((w) => { const has = names(now.get(w.target_class)); return [...names(w)].every((x) => has.has(x)); })) return now;
      if (!left) throw { code: 409, message: 'Somebody else changes the same kind at this moment. Look what is there now, and try once more' };
    }
  },

  /** The shapes are others now: whoever looks gets them. */
  reshape(this: Part): void {
    this.mine = true;
    this.shapesNow++;
    this.loadShapes();
  },

  /** A new kind, or more fields for one. What was there stays as the node has it. */
  kind(this: Part, t?: Tree, as?: { ticket?: number }): Tree {
    const it = t && editsIn(t);
    const edits = it?.edits;
    const name = t ? textOf(t, 'NAME') ?? '' : '';
    if (edits && it.only) return this.steps('', 'Change a model', 'shape', name, as, async () => { await this.edit(name, edits); this.reshape(); });
    const change = it ? shapeChange(it.rest, this.kindsNow(), this.books()) : 'A kind is a SHAPE';
    if (typeof change === 'string') return refusal('invalid', change);
    const ofWe = change.had && keptByWe(change.had.cls);
    if (ofWe && change.add.length) return refusal('invalid', `“${change.label || change.name}” ${WE_KEEPS}`);
    const { uuid } = this.handle;
    return this.steps('', 'New kind of thing', 'shape', change.name, as, async () => {
      const other = !change.had || change.add.length || change.whatFor !== (change.had.hint ?? '');
      const cls = change.had?.cls;
      const now = await this.registered(async () => {
        if (!other) return [];
        const had = cls ? ((await this.writer!.shapesNow(uuid)).get(cls) as Json | undefined) : undefined;
        if (cls && !had) throw { code: 409, message: `${change.name} is another one meanwhile` };
        const there = new Set((had?.properties as { name?: string }[] | undefined)?.map((p) => p.name));
        return [shapeJson({ ...change, add: change.add.filter((f) => !there.has(f.name)) }, this.known, had)];
      });
      const at = now.get(cls ?? shapeJson(change, this.known).target_class)?.node_shape_uri;
      const note = { ...(change.icon ? { icon: change.icon } : {}), ...(change.label ? { label: change.label } : {}), ...(change.colour === undefined ? {} : { colour: change.colour }),
        // Other words for the kind are for both, people and model.
        ...(change.had?.say?.[''] && change.whatFor !== (change.had.hint ?? '') ? { say: Object.fromEntries(Object.entries(change.had.say).filter(([k]) => k)) } : {}) };
      if (at && Object.keys(note).length) await this.writer!.note(uuid, at, NOTE, (was) => noteTarget({ ...(was ? noteOf(was) : {}), ...note }));
      if (at && ofWe && other) await this.writer!.note(uuid, at, TUNED, () => 'literal:string:true');
      if (edits) await this.edit(name, edits, cls ?? shapeJson(change, this.known).target_class);
      this.reshape();
    });
  },

  /**
   * Changes of the properties of a kind that is here. They are looked at with what is there at this moment, and looked for again when they are
   * written: somebody else may write the whole shape between our reading and our writing.
   */
  async edit(this: Part, name: string, edits: Edits, cls = this.groups?.get(name)?.shape.cls): Promise<void> {
    const { uuid } = this.handle;
    const no = (message: string) => { throw { code: 409, message }; };
    if (!cls) return no(`There is no ${name} here`);
    const read = async (): Promise<Shape> => (await this.reader.shapes(uuid)).find((s) => s.cls === cls) ?? no(`${name} is not here any more`);
    let made: Made | undefined;
    const structural = edits.gone.length > 0 || edits.fields.some((f) => inShape(f.to));
    for (let left = 4; ; left--) {
      const now = await read();
      made ??= await this.madeOf(cls);
      const why = whyNot(edits, now, made);
      if (why) return no(why);
      if (!structural) break;
      if (keptByWe(cls)) return no(`“${now.label ?? name}” ${WE_KEEPS}`);
      const had = ((await this.writer!.shapesNow(uuid)).get(cls) as Json | undefined) ?? no(`${name} is not here any more`);
      const properties = (had.properties as PropertyShape[]).filter((p) => !edits.gone.includes(p.name ?? '')).map((p) => { const f = edits.fields.find((x) => x.name === p.name); return f ? reshaped(p, f.to) : p; });
      await this.writer!.register(uuid, [{ ...had, properties }]);
      await new Promise((r) => setTimeout(r, 250 + Math.random() * 150));
      const after = await read();
      const holds = (f: Edit) => { const p = after.properties.find((x) => x.name === f.name); const is = p && aspectsOf(p); const bare = (l?: Word[]) => JSON.stringify(l?.map(({ value, label }) => [value, label])); return Boolean(is) && (['needed', 'many', 'type'] as const).every((k) => f.to[k] === undefined || is![k] === f.to[k]) && (!f.to.words || bare(is!.words) === bare(f.to.words)); };
      if (edits.fields.every(holds) && !after.properties.some((p) => edits.gone.includes(p.name ?? ''))) break;
      if (!left) return no('Somebody else changes the same model at this moment. Look what is there now, and try once more');
    }
    const at = (await read()).uri;
    // Each property has a note of its own, so that two who change two of them do not meet. Written again when somebody wrote over it at the same moment.
    for (const f of edits.fields.filter((x) => ofNote(x.to))) for (let left = 3; left; left--) {
      const node = `${cls}.${f.name}`;
      await this.writer!.note(uuid, node, NOTE, (was) => { const all = was ? noteOf(was) : {}; return noteTarget({ ...all, beside: besideOf((all.beside ?? {}) as Beside, f.to) }); });
      await new Promise((r) => setTimeout(r, 150));
      const p = (await read()).properties.find((x) => x.name === f.name);
      const is = p && aspectsOf(p);
      if (is && (['label', 'hide', 'is'] as const).every((k) => f.to[k] === undefined || is[k] === (typeof f.to[k] === 'string' ? (f.to[k] as string).trim() : f.to[k]))) break;
    }
    if (edits.order && at) await this.writer!.note(uuid, at, NOTE, (was) => noteTarget({ ...(was ? noteOf(was) : {}), order: edits.order!.to }));
  },

  /** What is made of a kind, as far as it can be looked at: what each of them has in a field. */
  async madeOf(this: Part, cls: string): Promise<Made> {
    const [MOST_ROWS, PAGE] = [5000, 1000];
    const rows: Row[] = [];
    let total: number | undefined;
    for (let offset = 0; offset < MOST_ROWS; offset += PAGE) {
      const got = await this.reader.query(this.handle.uuid, cls, { limit: PAGE, ...(offset ? { offset } : {}), count: true });
      rows.push(...got.rows);
      total ??= got.total;
      if (got.rows.length < PAGE) { total = rows.length; break; }
    }
    const all = total !== undefined && rows.length >= total;
    return { count: total ?? rows.length, values: (field) => (all ? rows.map((r) => [r[field] ?? []].flat().filter((v) => v !== null && v !== '')) : undefined) };
  },

  /** What of a bundle is not here yet. The same for everybody, so two who bring it at once bring one of each. */
  bring(this: Part, t?: Tree, as?: { ticket?: number }): Tree {
    const no = notABundle(t);
    if (no) return refusal('invalid', no);
    const { uuid } = this.handle;
    return this.steps('', 'Bring in a set of kinds', 'bring', String(t![1]), as, async () => {
      // What is here at this moment, and not what the page read some time ago.
      const [now, flows] = [(await this.writer!.shapesNow(uuid)) as Map<string, Json>, await this.reader.flows(uuid)];
      const choices = (cls: string) => (field: string) => (now.get(cls)?.properties as PropertyShape[] | undefined)?.find((p) => p.name === field)?.in?.map((o) => ({ value: o.value, label: o.label ?? o.value }));
      const it = bringing(t!, { kinds: [...now.keys()].map((cls) => ({ cls, name: className(cls), choices: choices(cls) })), flows: flows.map((f) => f.name), means: meansOf(this.canHere()) });
      const ready = textOf(t!, 'READY');
      const { shapes, links } = ready && READY[ready] ? readyDna(ready, it.add, it.flows, (cls) => now.has(cls)) : bundleDna(it.add, it.flows, (k) => [...now.keys()].find((cls) => cls.endsWith(`/${k}`)), it.here);
      // First what a thing can be, and then the flows that need it.
      for (const m of it.more) await this.widen(m);
      // What is said about a kind goes first: whoever hears of the kind has its name, its icon and its way at once.
      if (links.length) await this.writer!.state(uuid, links);
      await this.registered(async () => shapes as Json[]);
      this.reshape();
    });
  },

  /** A kind that is here gets the values its set has by now, and the words for them. What is said here in other words stays, and no thing changes. */
  async widen(this: Part, { kind, fields }: More): Promise<void> {
    const { uuid } = this.handle;
    const cls = textOf(kind, 'ADDRESS')!;
    const words = (at: Tree) => { const [is, was] = [textOf(at, 'MODEL') ?? textOf(at, 'WHAT_FOR'), at[3].filter((c) => c[0] === 'WAS').map((c) => String(c[1]))]; return (had?: string) => (is && had !== undefined && was.includes(had) ? is : had); };
    const changed = (json: Json): Json => ({ ...json, ...(json.interpretation_hint === undefined ? {} : { interpretation_hint: words(kind)(json.interpretation_hint as string) }), properties: (json.properties as PropertyShape[]).map((p) => {
      const [at, to] = [kind[3].find((c) => ['PROPERTY', 'RELATION'].includes(c[0]) && textOf(c, 'NAME') === p.name), fields.find((f) => f.name === p.name)];
      const hint = at && words(at)(p.interpretation_hint);
      return { ...p, ...(hint === undefined ? {} : { interpretation_hint: hint }), ...(to ? { in: to.words.map(({ value, label }) => ({ value, ...(label !== value ? { label } : {}) })) } : {}) };
    }) });
    for (let left = 4; ; left--) {
      const had = (await this.writer!.shapesNow(uuid)).get(cls) as Json | undefined;
      const has = (f: More['fields'][number]) => f.words.every((w) => (had?.properties as PropertyShape[] | undefined)?.find((p) => p.name === f.name)?.in?.some((o) => o.value === w.value));
      if (!had || fields.every(has)) return;
      if (!left) throw { code: 409, message: 'Somebody else changes the same model at this moment. Look what is there now, and try once more' } satisfies RpcError;
      const next = changed(had);
      await this.writer!.register(uuid, [next]);
      const [say, at] = [sayIn(kind), had.node_shape_uri as string | undefined];
      if (say && at && next.interpretation_hint !== had.interpretation_hint) await this.writer!.note(uuid, at, NOTE, (was) => { const all = was ? noteOf(was) : {}; return noteTarget({ ...all, say: { ...(all.say as Record<string, string> | undefined), ...say } }); });
      await new Promise((r) => setTimeout(r, 250 + Math.random() * 150));
    }
  },

  /** A new way for things of a kind to move, or more states and steps. */
  flow(this: Part, t?: Tree, as?: { ticket?: number }): Tree {
    const change = t ? flowChange(t, this.flows, this.kindsNow()) : 'How things move is a FLOW';
    if (typeof change === 'string') return refusal('invalid', change);
    const { uuid } = this.handle;
    const uri = this.flows.find((f) => f.name === change.name)?.uri;
    return this.steps('', 'How things move', 'flow', change.name, as, async () => {
      const of = (source: string, predicate: string) => this.reader.links(uuid, { source, predicate });
      const states = uri ? await Promise.all([...new Set((await of(uri, 'ad4m://hasState')).map((l) => l.target))].map(async (at) => ({ uri: at, name: (await of(at, 'ad4m://stateName'))[0]?.target ?? '', value: Number((await of(at, 'ad4m://stateValue'))[0]?.target) }))) : [];
      const cls = (kind: string) => this.groups!.get(kind)?.shape.cls ?? kind;
      const facts = change.facts && { ...change.facts, ...(change.facts.gives ? { gives: change.facts.gives.map(cls) } : {}) };
      const links = change.states.length || change.steps.length || !uri ? flowMore({ ...change, facts }, cls(change.of), uri ? { uri, states } : undefined) : [];
      if (links.length) await this.writer!.state(uuid, links);
      // Said anew of a flow that is there: one statement in place of the one before.
      if (uri && facts?.many) await this.writer!.note(uuid, uri, FLOW_MANY, () => Literal.from(facts.many!).toUrl());
      if (uri && facts?.says) await this.writer!.note(uuid, uri, FLOW_SAYS, () => Literal.from(facts.says!).toUrl());
      if (uri && facts?.reads) await this.writer!.note(uuid, uri, FLOW_READS, () => Literal.from(JSON.stringify(facts.reads!)).toUrl());
      if (uri && change.mend) await this.writer!.note(uuid, uri, FLOW_TAKES, () => givesTarget(change.had!.of.map((k) => className(cls(k)))));
      if (uri && facts?.gives) await this.writer!.note(uuid, uri, FLOW_GIVES, () => givesTarget(facts.gives!));
      this.reshape();
    });
  },

  spotted(this: Part): Tree {
    const shape = this.ofClass(SPOT);
    if (shape && (!this.spots || this.spots.stale) && !this.problems.has(SPOTS)) {
      if (this.spots) this.spots.stale = false;
      this.ask(SPOTS, async () => {
        for (let turn = -1; turn !== this.spotting; ) (turn = this.spotting), (this.spots = { list: await spotsOf(this.reader, this.handle.uuid), stale: false });
        this.log.push({ address: SPOTS });
      }, () => { if (this.spots) this.spots.stale = true; });
    }
    const tree = n('GROUP', null, n('NAME', SPOTS), n('OF', 'spot'));
    if (this.canWrite && (shape || this.writer!.shapes(this.handle.uuid))) tree[3].push(spotsCan());
    if (!this.groups || (shape && !this.spots && !this.problems.has(SPOTS))) tree[3].push(pending);
    tree[3].push(...latest(this.spots?.list ?? []).map(spotTree), ...(this.last.get(SPOTS) ?? []));
    return tree;
  },

  putSpots(this: Part, values: Record<string, unknown>, as?: { ticket?: number }): Tree {
    const put = putOf(values);
    if (typeof put === 'string') return refusal('invalid', put);
    return this.steps(SPOTS, 'Move', 'spots', SPOTS, as, async () => {
      await this.need(SPOT_SHAPE);
      // What is there at this moment: somebody else may have put it somewhere since.
      const ops = spotOps(this.ofClass(SPOT) ? await spotsOf(this.reader, this.handle.uuid) : [], put, newId);
      if (ops.length) await this.writer!.write(this.handle.uuid, ops);
      this.spotting++;
      if (this.spots) this.spots.stale = true;
      this.log.push({ address: SPOTS });
    });
  },

  since(this: Part, from: string): Tree {
    const address = SINCE + from;
    if (this.groups && this.lately?.from !== from) {
      const held = { from, links: new Map<string, LinkSeen>(), ready: false as boolean, spots: new Map<string, string>(), turn: 0 };
      this.lately = held;
      const read = (): void => this.ask(address, async () => {
        const list = await this.reader.since(this.handle.uuid, from);
        // What came as news while this was asked for is kept too.
        for (const l of list) held.links.set(keyOf(l), l);
        if (this.ofClass(SPOT)) for (const s of await spotsOf(this.reader, this.handle.uuid)) held.spots.set(s.row, s.id);
        held.ready = true;
        held.turn++;
        this.log.push({ address });
      }, read);
      read();
    }
    // Thousands of statements are not gone through again for each who asks: only when one of them, or what they are read by, is another.
    const of = this.lately?.from === from ? this.lately : undefined;
    const key = `${of?.turn} ${this.shapesRead} ${[...this.runs.of.values()].reduce((n, l) => n + l.length, 0)} ${this.problems.has(address)}`;
    if (of?.ready && of.made?.[0] === key) return of.made[1];
    const tree = n('GROUP', null, n('NAME', SINCE));
    const problem = this.problems.get(address);
    if (problem) tree[3].push(problem);
    else if (!this.lately?.ready || this.lately.from !== from) tree[3].push(pending);
    if (this.lately?.ready && this.lately.from === from) {
      const shapes = [...this.groups!.values()].map((g) => g.shape);
      const runs = new Map([...this.runs.of].flatMap(([id, list]) => list.map((r): [string, string] => [r.instance, id])));
      tree[3].push(...sinceTree(this.lately.links.values(), { me: this.reader.me, shapes, form: this.form, messages: this.offers!.talks([MESSAGE]).map((t) => t.shape), runs, spots: this.lately.spots }));
      this.lately.made = [key, tree];
    }
    return tree;
  },

  /** One that came, or went, while the statements of a time are held. */
  heard(this: Part, l: LinkSeen): void {
    const held = this.lately;
    if (!held || !l.author || !l.at) return;
    if (l.gone) held.links.delete(keyOf(l));
    else if (l.at >= held.from) held.links.set(keyOf(l), l);
    else return;
    held.turn++;
    // A thing that somebody put somewhere for the first time: its spot says which thing it is of.
    if (!l.gone && l.predicate === `${SPOT_FIELD}thing`) held.spots.set(l.source, l.target);
  },

  /** On the screen at once; the executor's answer is read after. */
  move(this: Part, level: string, node: string, x: number, y: number): void {
    const list = this.places.get(level)?.list ?? [];
    const had = list.find((p) => p.node === node);
    this.places.set(level, { list: had ? list.map((p) => (p === had ? { ...p, x, y, by: this.reader.me, at: new Date().toISOString() } : p)) : list, stale: false });
  },

  /** A run is begun with its first step. Whether a step is taken or waits for others the executor works out. */
  async step(this: Part, id: string, offer: Tree, values: Record<string, unknown> = {}): Promise<unknown> {
    const flow = this.flows.find((f) => f.name === part(offer, 'FLOW')![1])!;
    if (flow.reads) return this.follow(id, flow, offer, values);
    const run = this.runs.of.get(id)?.find((r) => r.flow === flow.name);
    const instance = run?.instance ?? await this.writer!.begin(this.handle.uuid, flow.uri, id);
    // Where We installed the flow a thing is first put where it is seen to be, and moved from there.
    if (flow.entry && (!run || run.unplaced)) await this.writer!.step(this.handle.uuid, instance, flow.states[0]!.name).catch((e: RpcError) => console.warn('putting it into its flow', e.message));
    const out = await this.writer!.step(this.handle.uuid, instance, String(part(offer, 'TO')![1]));
    this.readRuns();
    return out;
  },

  /**
   * A step in a flow that follows a field: the field first, for that is what everybody goes by, and then the word in the run, where the step is one that
   * only the run knows. The run may be behind, for nobody has to move it: it is led to where the thing is seen to be before.
   */
  async follow(this: Part, id: string, flow: Flow & { uri: string }, offer: Tree, values: Record<string, unknown>): Promise<unknown> {
    const { uuid } = this.handle;
    const [name, to] = [String(textOf(offer, 'NAME')).slice(flow.name.length + 1), textOf(offer, 'TO')];
    const now = this.shown(id);
    const from = this.standing(id, String(now && textOf(now, 'OF'))).find((r) => r.flow === flow.name)?.state;
    if (!now || from === undefined) throw { code: 409, message: 'It stands somewhere else by now. Look once more' } satisfies RpcError;
    const sets = to === undefined ? flow.reads!.ways.find((w) => w.name === name && w.from === from)?.sets : flow.reads!.steps[stepKey(from, name)]?.sets;
    const set = Object.fromEntries(Object.entries(sets ?? {}).map(([k, v]) => [k, v === ME ? (values[k] ?? this.reader.me ?? null) : v || null]));
    const cls = this.groups!.get(String(textOf(now, 'OF')))!.shape.cls;
    if (Object.keys(set).length) await this.writer!.write(uuid, [{ op: 'update', class: cls, id, set }]);
    if (to !== undefined && inRun(flow.reads!, from, to)) {
      try {
        const run = (this.runs.of.get(id) ?? []).find((r) => r.flow === flow.name);
        const instance = run?.instance ?? await this.writer!.begin(uuid, flow.uri, id);
        const at = run?.state ?? flow.states[0]!.name;
        for (const s of at === from ? [] : wayTo(flow, at, from) ?? []) await this.writer!.step(uuid, instance, s);
        await this.writer!.step(uuid, instance, to, String(values.says ?? '') || undefined);
      } catch (e) {
        // The field says it already, and has the last word: the run is only behind.
        if (!Object.keys(set).length) throw e;
        console.warn('the run of a flow', (e as RpcError).message);
      }
    }
    this.want(id);
    this.readRuns();
    return undefined;
  },

  readMarks(this: Part): void {
    this.ask('marks', async () => {
      const now = await marksOf(this.reader, this.handle.uuid);
      for (const id of now.keys()) if (!this.made.has(id)) this.log.push({ address: id });
      this.made = now;
    });
  },

  readRuns(this: Part): void {
    this.ask('runs', async () => {
      const had = this.runs.of;
      this.runs = await runsOf(this.reader, this.handle, this.flows, [...this.groups!.values()].map((g) => g.shape));
      const now = this.runs.of;
      // Told of those that are another now, and of the lists they are in: these say it too.
      const moved = [...new Set([...had.keys(), ...now.keys()])].filter((id) => JSON.stringify(had.get(id)) !== JSON.stringify(now.get(id)));
      for (const id of moved) this.log.push({ address: id });
      if (moved.length) for (const name of new Set(this.flows.flatMap((f) => f.of))) this.log.push({ address: name });
    });
  },
};
