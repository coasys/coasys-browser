/** The records a space holds, a row turned into a tree, and letting go of what nobody looks at. Ad4mSpace is the page; this is that part of it. */
import { everySpace, type Part } from './space';
import { AROUND, Answer, FOUND, Group, HERE, KEEP, PEOPLE, REST, isDid, isPart, n, pending, ref } from './part';
import { type Change, part, textOf, type Tree } from '../tree';
import { before } from './ask';
import { isReference, readInto, type Run, runTree, type Shape } from '../shapes';
import { standingIn } from '../stages';
import { LINE } from './we';
import { clip, titleOf } from '../names';
import { authorOf } from '../botof';
import type { LinkSeen, Row } from './reader';

export interface Records {
  shown(id: string): Tree | null | undefined;
  changes(since: number): [number, Change[]];
  byTime(shape: Shape, record: Tree): Tree[];
  marked(id: string, record: Tree): Tree[];
  head(g: Group, a?: Answer, total?: number | undefined): Tree;
  nameOf(shape: Shape): string;
  push(tree: Tree, id: string): void;
  standing(id: string, kind: string, begins?: boolean): Run[];
  record(id: string): Tree | null;
  toTree(g: Group, row: Row): Tree;
  botPerson(link: LinkSeen): string | undefined;
  noteDevice(link: LinkSeen): boolean;
  noteVerdict(link: LinkSeen): boolean;
  ofRecord(id: string, author: string | undefined): string | undefined;
  botNode(did: string): Tree[];
  stamp(tree: Tree, person: string | undefined): boolean;
  restamp(): void;
  askJudgements(): void;
  sweep(): void;
  rest(): void;
  readonly held: { records: number; answers: number; log: number; watched: boolean };
}

export const records = {
  /** A record as it is with mine on it. */
  shown(this: Part, id: string): Tree | null | undefined {
    const held = this.records.get(id);
    return this.sent.any ? this.sent.over(id, held?.tree, held?.read ?? 0) : held?.tree;
  },

  changes(this: Part, since: number): [number, Change[]] {
    this.looked = Date.now();
    return this.log.since(since, (address) => {
      if (isDid(address)) return this.person(address);
      const held = this.records.get(address);
      const tree = this.shown(address);
      // One that has to be read again is on its way: whoever shows it asks for it.
      if (tree && !held?.stale) return tree;
      return !held?.tree && this.groups?.has(address) || readInto(address) || address === PEOPLE || address.startsWith(HERE) || address.startsWith(FOUND) ? n('GROUP', null, n('NAME', address), n('OF', address)) : n('RECORD', address, pending);
    });
  },

  /**
   * A call nobody gave a name is named by when it began. Where the map says that itself it is left to it: of a call that is
   * called “call”, has somebody on its list and can be read for suggestions it also says how many came.
   */
  byTime(this: Part, shape: Shape, record: Tree): Tree[] {
    if (['NAME', 'title', 'name'].some((f) => textOf(record, f))) return [];
    const came = record[3].some((g) => g[0] === 'GROUP' && g[3].some((r) => r[0] === 'REF' && isDid(String(r[1]))));
    if (this.finds && came && titleOf(record).toLowerCase() === 'call') return [];
    const started = shape.properties.find((p) => p.anchor?.endsWith('Call.started'))?.name;
    const at = new Date((started && textOf(record, started)) || textOf(record, 'AT') || '');
    if (Number.isNaN(at.getTime())) return [];
    return [n('NAME', `Call, ${at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`)];
  },

  /** What stands beside the fields of a record: that it is a suggestion, how much was said about it, and of a call what was found in it. */
  marked(this: Part, id: string, record: Tree): Tree[] {
    const of = this.groups!.get(String(part(record, 'OF')![1]))?.shape;
    const call = of && of.cls === this.form?.call && (!this.form.we || part(record, 'kind')?.[1] === 'call') ? [n('TRANSCRIPT')] : [];
    // A call of a kind with its own shape may have no lines anybody could write: it is a call all the same.
    const name = of && (call.length || of.parents.some((i) => i.endsWith('#CallShape'))) ? this.byTime(of, record) : [];
    if (!this.finds) return [...name, ...call];
    const mark = this.maybe(id);
    const said = this.found!.said(id, titleOf(record), textOf(record, 'AT'));
    const shape = of;
    const how = mark?.kind === 'update' && of ? this.saysHow(String(part(record, 'OF')![1])) : undefined;
    const changes = mark?.kind === 'update' ? mark.values.flatMap(([path, value]) => {
      if (how && path === how.path && !how.may(value)) return [];
      const p = shape?.properties.find((x) => x.path === path);
      const now = p?.name ? part(record, p.name)?.[1] : undefined;
      const text = (v: unknown): string => { const plain = v && typeof v === 'object' && 'data' in v ? (v as { data: unknown }).data : v; return typeof plain === 'object' ? JSON.stringify(plain) : String(plain ?? ''); };
      return p?.name && text(value) !== String(now ?? '') ? [n('CHANGE', null, n('NAME', p.name), n('TO', text(value)))] : [];
    }) : [];
    return [...name, ...call, ...(mark && (mark.kind === 'create' || changes.length) ? [n('SUGGESTED', mark.kind, ...changes, ...(said?.by ? [n('BY', said.by), n('SAID_AT', said.at), n('LINE', clip(said.line, 200))] : []), ...(mark.run ? [n('RUN_OF', mark.run)] : []))] : []), ...(said?.n ? [n('SAID', said.n, n('BY', said.by))] : []), ...(call.length ? [ref('FOUND', FOUND + id)] : [])];
  },

  /** Its count is of the records that answer the question. */
  head(this: Part, g: Group, a?: Answer, total = a?.total): Tree {
    const tree = n('GROUP', null, n('NAME', g.name), n('OF', g.tied ? this.nameOf(g.shape) : g.name));
    const all = g.count === undefined ? undefined : g.count + (g.tied ? 0 : this.sent.more(g.name, g.read ?? 0));
    const count = a ? (total ?? (isPart(a.query) ? undefined : all)) : all;
    if (count !== undefined) tree[3].push(n('COUNT', count));
    // Said of the kind itself, and not of the answer to a question.
    const hangs = g.tied || a && isPart(a.query) ? [] : this.hanging(g);
    if (hangs.length) tree[3].push(n('HANGS', hangs.length, ...hangs.map((id) => ref('REF', id))), ...(g.shape.cls === this.form?.call ? [n('CALLS', hangs.filter((id) => this.hung.calls.includes(id)).length, ...this.callRefs())] : []));
    // One that is still going on hangs on nothing, and is a call all the same.
    else if (!g.tied && g.shape.cls === this.form?.call && this.hung.calls.length) tree[3].push(n('CALLS', 0, ...this.callRefs()));
    return tree;
  },

  nameOf(this: Part, shape: Shape): string {
    return this.groups?.has(shape.name) ? shape.name : shape.cls;
  },

  push(this: Part, tree: Tree, id: string): void {
    const held = this.records.get(id);
    if (!held?.tree || held.stale) this.want(id);
    const now = this.shown(id);
    if (!now) return;
    if (held) (held.told = false), (held.at = Date.now());
    const runs = this.standing(id, String(part(now, 'OF')?.[1]));
    tree[3].push(runs.length ? ['RECORD', id, false, [...now[3], ...runs.map(runTree)]] : now);
  },

  /** Where a thing is in each of the flows of its kind. One that nobody has moved yet is where the flow begins. */
  standing(this: Part, id: string, kind: string, begins = true): Run[] {
    return this.flows.length ? standingIn(this.flows, kind, this.shown(id) ?? n('RECORD', id), this.runs.of.get(id) ?? [], begins) : [];
  },

  record(this: Part, id: string): Tree | null {
    const held = this.records.get(id);
    if (held) (held.told = false), (held.at = Date.now());
    if (!held || held.stale) this.want(id);
    const now = this.shown(id);
    if (now !== undefined) return now;
    const problem = this.problems.get('records');
    return n('RECORD', id, problem ? problem : pending);
  },

  /** A row as the client hydrated it, as a record. */
  toTree(this: Part, g: Group, row: Row): Tree {
    const tree = n('RECORD', row.id, n('OF', this.nameOf(g.shape)));
    const text = (v: unknown): Tree[1] => (typeof v === 'object' ? JSON.stringify(v) : (v as Tree[1]));
    for (const p of g.shape.properties) {
      const field = p.name;
      const value = field ? row[field] : undefined;
      // A fixed value only says which shape this is.
      if (!field || field === 'BOT_OF' || p.has_value !== undefined || value === undefined || value === null || value === '') continue;
      if (isReference(p)) {
        if (Array.isArray(value)) tree[3].push(n('GROUP', null, n('NAME', field), n('COUNT', value.length), ...value.map((v) => ref('REF', String(v)))));
        else tree[3].push(ref(field, String(value)));
      } else if (Array.isArray(value)) tree[3].push(n(field, null, ...value.map((v) => n('VALUE', text(v)))));
      else tree[3].push(n(field, text(value)));
    }
    if (row.author) tree[3].push(n('BY', String(row.author)));
    if (row.createdAt) tree[3].push(n('AT', String(row.createdAt)));
    const owner = this.ofRecord(String(row.id), row.author ? String(row.author) : undefined);
    if (owner) tree[3].push(n('BOT_OF', owner));
    // What may be done comes with the record itself, not with every one of a list.
    tree[3].push(ref('CAN', row.id));
    return tree;
  },

  /** The person, when the helper says this link is a bot. */
  botPerson(this: Part, link: LinkSeen): string | undefined {
    return authorOf(link, () => 'named').kind === 'bot' ? link.person!.trim() : undefined;
  },

  /** A valid link by a person records which device key speaks for that did:scid. A bot's key is not that. */
  noteDevice(this: Part, link: LinkSeen): boolean {
    if (link.verdict?.kind !== 'valid' || this.botPerson(link)) return false;
    const person = link.person?.trim() ?? '';
    const author = link.author;
    if (!person || !author || person === author) return false;
    const had = this.deviceOf.get(person);
    if (had === author || (had && author !== this.reader.me)) {
      this.said(had ?? author);
      return false;
    }
    this.deviceOf.set(person, author);
    this.said(author);
    return true;
  },

  noteVerdict(this: Part, link: LinkSeen): boolean {
    if (!link.author || !link.verdict?.kind || link.gone) return false;
    const deviceChanged = this.noteDevice(link);
    const author = link.author;
    const items = this.itemBot.get(link.source) ?? new Map();
    this.itemBot.set(link.source, items);
    const before = items.get(author);
    const person = this.botPerson(link);
    const next = { bot: person || before?.bot };
    items.set(author, next);
    let authorChanged = false;
    if (link.verdict.kind === 'valid') {
      const at = link.at ?? '';
      if ((this.botAt.get(author) ?? '') <= at) {
        this.botAt.set(author, at);
        const was = this.botOf.get(author);
        if (person) {
          if (was !== person) authorChanged = true;
          this.botOf.set(author, person);
          this.said(person);
        } else if (was !== undefined) {
          this.botOf.delete(author);
          authorChanged = true;
        }
      }
    }
    return authorChanged || deviceChanged || before?.bot !== next.bot;
  },

  /** The person an item was written by a bot of, once a verdict for that item was seen. No verdict: nothing is invented. */
  ofRecord(this: Part, id: string, author: string | undefined): string | undefined {
    if (!author) return undefined;
    return this.itemBot.get(id)?.get(author)?.bot;
  },

  botNode(this: Part, did: string): Tree[] {
    const owner = this.botOf.get(did);
    if (owner) this.said(owner);
    return owner ? [n('BOT_OF', owner)] : [];
  },

  stamp(this: Part, tree: Tree, person: string | undefined): boolean {
    const had = textOf(tree, 'BOT_OF');
    if ((person ?? '') === (had ?? '')) return false;
    tree[3] = tree[3].filter((c) => c[0] !== 'BOT_OF');
    if (person) tree[3].push(n('BOT_OF', person));
    return true;
  },

  /** What is already held is marked again. Faces and counts are built when they are asked for. */
  restamp(this: Part): void {
    const touched = [''];
    for (const [id, held] of this.records) {
      const tree = held.tree;
      if (!tree || tree[0] !== 'RECORD') continue;
      if (this.stamp(tree, this.ofRecord(id, textOf(tree, 'BY')))) touched.push(id);
    }
    touched.push(PEOPLE, AROUND);
    this.log.push(...touched.map((address) => ({ address })));
    for (const f of this.lookers) f();
    this.tell();
  },

  /** Links already in the space. The model of a record does not carry the verdict, so it is read from the links. */
  askJudgements(this: Part): void {
    const since = this.reader.since;
    if (!since) return;
    const pull = (): void => {
      void since(this.handle.uuid, new Date(0).toISOString()).then((links) => {
        let changed = false;
        for (const l of links) if (this.noteVerdict(l)) changed = true;
        if (changed) this.restamp();
      }).catch(() => {});
    };
    pull();
    if (!this.judgedOnce) {
      this.judgedOnce = true;
      setTimeout(pull, 4000);
    }
  },

  /** Let go of what nobody looks at. Only here, after a change: without one nothing grows. */
  sweep(this: Part): void {
    const now = Date.now();
    if (now - this.swept < REST.after / 3) return;
    this.swept = now;
    const late = <T extends { at: number }>(m: Map<string, T>) => [...m].sort(([, a], [, b]) => b.at - a.at).slice(KEEP).map(([k]) => k);
    for (const g of [...(this.groups?.values() ?? []), ...this.tied.values()])
      for (const key of late(g.answers)) {
        g.answers.delete(key);
        this.forgot.add(g.name);
      }
    for (const [address, g] of [...this.tied].slice(0, -KEEP)) if (!g.answers.size) this.tied.delete(address);
    for (const [address, last] of [...this.last].slice(0, -KEEP)) if (!last.some((l) => part(l, 'PENDING'))) this.last.delete(address);
    const shown = new Set([...(this.groups?.values() ?? []), ...this.tied.values()].flatMap((g) => [...g.answers.values()].flatMap((a) => a.ids ?? [])));
    for (const [id, r] of this.records) {
      if (shown.has(id) || now - r.at < REST.after) continue;
      this.records.delete(id);
      this.dropped.add(id);
    }
    if (this.dropped.size > 5000) {
      this.dropped.clear();
      this.log.push({ address: '' });
      this.changed();
    }
    // Those who show something of it ask for the changes when they are told of one. Nobody did, for long.
    if (now - this.looked < REST.after) return;
    this.changed();
    setTimeout(() => {
      if (this.looked >= now) return;
      let held = [...everySpace].reduce((n, s) => n + s.records.size, 0);
      for (const s of [...everySpace].filter((s) => Date.now() - s.looked >= REST.after).sort((a, b) => a.looked - b.looked)) {
        if (held <= REST.most) break;
        held -= s.records.size;
        s.rest();
      }
    }, 1000);
  },

  /** Nobody is here. The next one who asks finds it as at the start. */
  rest(this: Part): void {
    this.relieve();
    this.unwatch?.();
    this.unwatch = undefined;
    everySpace.delete(this);
    this.groups = this.offers = undefined;
    this.shapesRead = 0;
    this.flows = [];
    this.places.clear();
    this.spots = undefined;
    this.proofs.clear();
    this.views = undefined;
    this.viewsStale = true;
    this.files.clear();
    this.made.clear();
    this.lately = undefined;
    this.tied.clear();
    this.records.clear();
    this.sent.clear();
    this.judged.clear();
    this.dropped.clear();
    this.forgot.clear();
    this.log.clear();
  },

  /** What it holds at the moment, for the check. */
  held(this: Part): { records: number; answers: number; log: number; watched: boolean } {
    return { records: this.records.size, answers: [...(this.groups?.values() ?? [])].reduce((s, g) => s + g.answers.size, 0), log: this.log.length, watched: Boolean(this.unwatch) };
  },
};
