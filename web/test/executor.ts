/** An executor for the tests: rows in memory, behind the two things a space is given. It counts what it is asked. */
import { Literal, SHACLFlow } from '@coasys/ad4m';

import { NOTE, readNote } from '../src/ad4m/kinds';
import { Ad4mSpace } from '../src/ad4m/space';
import type { Profile } from '../src/ad4m/people';
import type { LinkSeen, Reader, Row } from '../src/ad4m/reader';
import type { Shape } from '../src/kinds/shapes';
import type { RpcError } from '../src/node/rpc';
import type { Writer } from '../src/node/source';
import { node, part, type Tree } from '../src/engine/tree';

export const NS = 't://';
const string = (name: string) => ({ path: NS + name, name, datatype: 'xsd#string', writable: true, max_count: 1 });
const flag = (name: string) => ({ path: `${NS}type`, name: 'type', has_value: NS + name, min_count: 1, max_count: 1 });
export const SHAPES: Shape[] = [
  { name: 'Topic', cls: `${NS}Topic`, parents: [], abstract: false, properties: [flag('Topic'), string('title'), string('state'), { path: `${NS}weight`, name: 'weight', datatype: 'xsd#decimal', writable: true, max_count: 1 }, { path: `${NS}people`, name: 'people', relation_kind: 'hasMany', target_class_name: 'Person', adder: [{}] }] },
  { name: 'Comment', cls: `${NS}Comment`, parents: [], abstract: false, properties: [flag('Comment'), string('text'), { path: `${NS}topic`, name: 'topic', relation_kind: 'hasOne', target_class_name: 'Topic', max_count: 1, adder: [{}] }] },
  { name: 'Person', cls: `${NS}Person`, parents: [], abstract: false, properties: [flag('Person'), string('name')] },
];

type Query = { where?: Record<string, unknown>; order?: [string, string][]; limit?: number; offset?: number; properties?: string[]; parent?: { id: string; predicate: string } };

export class Executor {
  rows = new Map<string, Row & { cls: string }>();
  asked: { cls: string; query: Query }[] = [];
  classes = 0;
  /** No question is answered. */
  silent: boolean | { code: number; message: string } = false;
  /** Rows that went over the line. */
  sent = 0;
  writes: Record<string, unknown>[] = [];
  flows: Awaited<ReturnType<Reader['flows']>> = [];
  /** What the next write is answered with, instead of being done; `after` does it all the same. */
  fails?: RpcError & { after?: boolean };
  private seen = new Set<(l: LinkSeen) => void>();
  private gaps = new Set<() => void>();
  private clock = 0;
  readonly space: Ad4mSpace;
  told = 0;
  /** How often the list of spaces was told that one has another name. */
  renamed = 0;
  watched = () => this.seen.size;

  notes = new Map<string, string>();
  files = new Map<string, string>();
  takesFiles = true;
  profiles = new Map<string, Profile>();
  private asks = new Map<string, number>();
  /** The shapes are read when this is done, and what they are then. */
  shapesWait?: Promise<void>;
  shapes = SHAPES;
  asksOf = (did: string): number => this.asks.get(did) ?? 0;
  memberAsks = 0;
  /** What the question for the members is refused with, as the node says it: a plain object, and no `Error`. */
  noMembers?: RpcError;

  /** `shared`: a neighbourhood with these members beside me. `blind`: this session may not ask who is in it, and may not write. */
  /** What a joined space says it is called, in its own data. */
  named?: string;
  /** Its own record there, as the name was read from it. */
  record?: string;
  looks?: string;
  nameAsks = 0;
  /** Links the host has judged, as `since` gives them back. */
  judged: LinkSeen[] = [];
  /** Each `since`: the time it was asked from. A reconnect is recorded here. */
  sinceFrom: string[] = [];
  constructor(how: { name?: string; shared?: boolean; members?: string[]; blind?: boolean | 'not-known' | 'not-allowed'; identity?: string } = {}) {
    const known = new Map<string, Profile | null>();
    const reader: Reader = {
      me: 'did:me',
      ...(how.identity ? { identity: how.identity } : {}),
      profile: (did, changed) => {
        if (known.has(did)) return known.get(did);
        if (!this.asks.has(did)) setTimeout(() => (known.set(did, this.profiles.get(did) ?? null), changed(did)), 5);
        this.asks.set(did, this.asksOf(did) + (this.asks.has(did) ? 0 : 1));
        return undefined;
      },
      picture: async () => undefined,
      links: async (_, q) => this.stated.filter((l) => (!q.source || l.source === q.source) && (!q.predicate || l.predicate === q.predicate)).map((l) => ({ ...l, target: l.target.startsWith('literal:') ? String(Literal.fromUrl(l.target).get()) : l.target })),
      spaces: () => {},
      shapes: async () => (await this.shapesWait, this.shapes.map((x) => ({ ...x, ...readNote(this.notes.get(x.uri ?? '') ?? '') }))),
      query: async (_, cls, query) => {
        this.asked.push({ cls, query: query as Query });
        if (this.silent) throw this.silent === true ? new Error('timeout') : Object.assign(new Error(this.silent.message), this.silent);
        const q = JSON.parse(JSON.stringify(query)) as Query;
        let rows = [...this.rows.values()].filter((r) => r.cls === cls && this.fits(r, q.where ?? {}));
        if (q.parent) { const { id, predicate } = q.parent; rows = rows.filter((r) => (this.rows.get(id)?.[predicate.slice(NS.length)] as string[] | undefined)?.includes(r.id)); }
        for (const [key, dir] of [...(q.order ?? [])].reverse()) rows.sort((a, b) => { const [x, y] = [a, b].map((r) => String(r[key === 'timestamp' ? 'createdAt' : key] ?? '')); return (x < y ? -1 : x > y ? 1 : 0) * (dir === 'DESC' ? -1 : 1); });
        return { rows: rows.slice(q.offset ?? 0, (q.offset ?? 0) + (q.limit ?? Infinity)).map((r) => (this.sent++, q.properties ? { id: r.id } : { ...r })), total: rows.length };
      },
      spaceName: async () => (this.nameAsks++, { name: this.named, record: this.record }),
      spaceLook: async () => this.looks,
      kinds: async () => ({ all: 0, unchecked: 0 }),
      flows: async () => [...this.flows, ...this.said()],
      flowStates: async () => ({}),
      file: async (at) => { const f = this.files.get(at); if (f === undefined) throw new Error('no such file'); return f; },
      proof: async (_, id) => (this.rows.has(id) ? 'valid' : 'unknown'),
      classesOf: async (_, ids) => { if (this.silent) throw this.silent === true ? new Error('timeout') : Object.assign(new Error(this.silent.message), this.silent); return (this.classes++, Object.fromEntries(ids.map((i) => [i, this.rows.has(i) ? [this.rows.get(i)!.cls] : []]))); },
      since: async (_uuid, from) => (this.sinceFrom.push(from), this.judged),
      watch: (_, seen) => (this.seen.add(seen), () => this.seen.delete(seen)),
      onGap: (missed) => (this.gaps.add(missed), () => this.gaps.delete(missed)),
      onRefused: () => () => {},
      again: () => {},
      renew: () => {},
      close: () => {},
    };
    const writer: Writer = {
      renames: () => false,
      rename: async () => null,
      begin: async () => 'run',
      step: async () => null,
      may: () => (how.blind ? { open: false, kind: how.blind === true ? 'not-allowed' : how.blind, what: 'no' } : { open: true }),
      knows: () => !how.blind,
      members: async () => { this.memberAsks++; if (this.noMembers) throw this.noMembers; return how.members ?? []; },
      online: async () => [],
      ownStatus: async () => [],
      setStatus: async () => {},
      carries: async () => [],
      shapes: () => !how.blind,
      shapesNow: async () => new Map(this.shapes.map((s) => [s.cls, { target_class: s.cls, node_shape_uri: `${s.cls}Shape`, properties: s.properties }])),
      register: async (_, list) => { for (const j of list as { target_class: string; interpretation_hint?: string; properties: Shape['properties'] }[]) { const name = j.target_class.replace(/^.*[/:]/, ''); this.shapes = [...this.shapes.filter((s) => s.cls !== j.target_class), { name, cls: j.target_class, uri: `${j.target_class}Shape`, hint: j.interpretation_hint, parents: [], abstract: false, properties: j.properties }]; } this.shape(); },
      state: async (_, links) => { this.stated.push(...(links as LinkSeen[])); for (const l of links as LinkSeen[]) { if (l.predicate === NOTE) this.notes.set(l.source, l.target); this.link(l); } },
      note: async (_, at, __, change) => { this.notes.set(at, change(this.notes.get(at))); this.shape(); },
      file: async (data) => { if (!this.takesFiles) return undefined; const at = `file://${this.files.size}`; this.files.set(at, atob((data as { data_base64: string }).data_base64)); return at; },
      finder: () => ({ overlays: async () => [], judge: async () => {}, lacks: async () => '', stop: async () => {} }) as never,
      write: async (_, ops) => {
        this.writes.push(...(ops as Record<string, unknown>[]));
        const no = this.fails;
        this.fails = undefined;
        if (no && !no.after) throw no;
        for (const op of ops as { op: string; class: string; id: string; values?: object; set?: object }[]) {
          if (op.op === 'create' && this.rows.has(op.id)) throw { code: 409, message: `op 0: A ${op.class} instance already exists at '${op.id}'` };
          if (op.op === 'delete') this.drop(op.id);
          else this.put(op.class.replace(NS, ''), op.id, { ...op.values, ...op.set });
        }
        if (no) throw no;
      },
    };
    this.space = new Ad4mSpace(reader, { uuid: 'u', name: how.name ?? 'Test', sharedUrl: how.shared ? 'neighbourhood://test' : undefined }, () => this.told++, writer, () => this.renamed++);
  }

  /** Statements that were added as they are, and the flows they make. */
  stated: LinkSeen[] = [];
  private said = (): Awaited<ReturnType<Reader['flows']>> => [...new Set(this.stated.filter((l) => l.predicate === 'ad4m://flow_uri').map((l) => l.target))].map((uri) => {
    const f = SHACLFlow.fromLinks(this.stated as never, uri);
    return { uri, name: f.name, of: f.inputTypes, hint: f.interpretationHint, states: f.states.map((s) => ({ name: s.name })), steps: f.transitions.map((t) => ({ name: t.actionName, from: t.fromState, to: t.toState, needs: f.states.find((s) => s.name === t.toState)?.consensusRule?.n ?? 1 })) };
  });
  private fits(r: Row, where: Record<string, unknown>): boolean {
    return Object.entries(where).every(([k, c]) => {
      if (k === 'OR') return (c as object[]).some((w) => this.fits(r, w as never));
      if (k === 'AND') return (c as object[]).every((w) => this.fits(r, w as never));
      if (k === 'NOT') return !this.fits(r, c as never);
      const v = r[k];
      if (Array.isArray(c)) return c.includes(v);
      if (c && typeof c === 'object') return 'contains' in c ? typeof v === 'string' && v.toLowerCase().includes(String(c.contains).toLowerCase()) : 'gt' in c ? Number(v) > Number(c.gt) : false;
      return v === c;
    });
  }
  /** Somebody writes a record: its links are told, unless `quiet`. */
  put(cls: string, id: string, values: object, quiet = false): void {
    const had = this.rows.get(id);
    this.rows.set(id, { createdAt: new Date(1e12 + ++this.clock * 1000).toISOString(), author: 'did:other', ...had, ...values, id, cls: cls.includes('://') ? cls : NS + cls });
    const own = (k: string) => this.shapes.find((s) => s.cls === cls)?.properties.find((p) => p.name === k)?.path;
    if (!quiet) for (const f of this.seen) for (const [k, v] of Object.entries(had ? values : { type: cls, ...values })) f({ source: id, predicate: own(k) ?? NS + k, target: NS + String(v) });
  }
  drop(id: string): void {
    const had = this.rows.get(id)!;
    this.rows.delete(id);
    for (const f of this.seen) for (const k of ['type']) f({ source: id, predicate: NS + k, target: had.cls });
  }
  tell(source: string, field: string, target: string): void { for (const f of this.seen) f({ source, predicate: NS + field, target }); }
  /** Somebody changed a shape. */
  link(l: LinkSeen): void { for (const f of this.seen) f(l); }
  shape(): void { for (const f of this.seen) f({ source: 't://TopicShape', predicate: 'sh://property', target: 't://p' }); }
  gap(away = 0): void { for (const f of this.gaps) f(away); }
}

export const settle = (ms = 30): Promise<void> => new Promise((r) => setTimeout(r, ms));
/** Longer than changes are collected for. */
export const LOOK = 260;
export const ids = (t: Tree | null): string[] => (t?.[3] ?? []).filter((c) => c[0] === 'RECORD').map((c) => String(c[1]));
export const act = (address: string, action: string, values: Record<string, unknown>): Tree =>
  node('EMIT', null, node('OP', 'act', node('ARG', address), node('ARG', action), node('ARG', null, node('OBJECT', null, ...Object.entries(values).map(([k, v]) => node('ENTRY', null, node('NAME', k), node('VALUE', v as string)))))));
export const has = (t: Tree | null, word: string): boolean => Boolean(t && part(t, word));
