/**
 * An AD4M executor behind the engine's port, as one more source: "this node". Its tree is made from the
 * handler map (`map.json`, generated) and the overlay (`overlay.ts`, by hand), for the caller who asks.
 *
 *   ""              NODE ( NAME, ADDRESS, GROUP … )            what this caller may list
 *   "Perspective"   GROUP ( COUNT, CAN ( ACTION … ), RECORD … )
 *   "Perspective/<uuid>"   RECORD ( OF, fields, CAN ( ACTION …, CLOSED … ), LAST )
 *
 * `act` takes `EMIT ( OP act ( ARG <address>, ARG <action name>, ARG ( OBJECT … ) ) )`. It sends only an
 * action that the CAN of that address holds, open, at that moment. The executor answers later, so the
 * receipt says "sent", and the answer is the `LAST` of the address, with a change.
 */
import { Log } from '../log';
import { type Change, type PageSource, part, type Tree } from '../tree';
import { may, UNKNOWN, unknown, UNREAD, whoIs, type Caller, type Method, type Verdict } from './caller';
import generated from './map.json';
import { CALLS, CARRIES, NODE_NAME, NOUNS, PEOPLE, WRITE, type ActionMeta, type NounMeta } from './overlay';
import { Rpc, type RpcError } from './rpc';

interface Field { name: string; type: string; optional?: boolean; doc?: string }
interface TypeInfo { fields?: Field[]; oneOf?: string[]; is?: string; doc?: string }
const MAP = generated as unknown as { commit: string; methods: Record<string, Method>; types: Record<string, TypeInfo>; events: Record<string, unknown> };

export interface NodeOptions {
  /** Also every other call the map has for a thing, with a form made from its params alone. */
  all: boolean;
  /** Also what this caller may not do, with the reason. Without it, that is absent. */
  closed: boolean;
}

type Row = Record<string, unknown>;
interface Noun { name: string; meta: NounMeta; rows?: Row[]; refusal?: Tree; busy: boolean; again: boolean }
/** Writing records of a space, over the same line and with the same forecast as the node's own actions. */
export interface Writer {
  may(uuid: string): Verdict;
  write(uuid: string, ops: object[]): Promise<unknown>;
  /** What a call can go by in this space, for this caller. */
  carries(uuid: string): Promise<string[]>;
  /** Whether this caller may know who is in it. */
  knows(uuid: string): boolean;
  /** The DIDs of the others in it, as far as this executor knows them. */
  members(uuid: string): Promise<string[]>;
  /** The online status of its agents, as links. */
  online(uuid: string): Promise<{ did: string; links: Status[] }[]>;
  ownStatus(uuid: string): Promise<Status[]>;
  setStatus(uuid: string, links: Status[]): Promise<unknown>;
}
export interface Status { source: string; predicate?: string | null; target: string }
interface Offer { name: string; meta: ActionMeta; method?: Method; idParam?: string; verdict: Verdict; fields: Field[] }

const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
const refusal = (kind: string, what: string): Tree => n('REFUSAL', null, n('KIND', kind), n('WHAT', what));
const clip = (s: string, most = 400): string => (s.length > most ? `${s.slice(0, most)}…` : s);
const at = (row: unknown, path?: string): unknown => path?.split('.').reduce<unknown>((v, k) => (v as Row | null)?.[k], row);
const words = (s: string): string => s.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (c) => c.toUpperCase());
const KINDS: Record<number, string> = { 400: 'invalid', 401: 'not-allowed', 403: 'not-allowed', 404: 'not-found', 408: 'timeout', 409: 'already-exists', 422: 'invalid', 501: 'not-supported', 504: 'timeout' };
export const LOST = 'The connection broke: it is not known if this was saved';
/** An error as the outcome of an action. */
export const refused = (e: RpcError): Tree => (e.lost ? n('UNKNOWN', null, n('WHAT', LOST)) : refusal(KINDS[e.code] ?? 'unavailable', clip(e.message, 240)));
const linksOf = (status?: Row | null): Status[] => ((at(status, 'data.links') ?? []) as { data: Status }[]).map((l) => l.data);
const SECRET = /pass(phrase|word)|secret|credential|token|private.?key|mnemonic/i;

export class NodeSource implements PageSource {
  private nouns = new Map<string, Noun>();
  private last = new Map<string, Tree>();
  private ticket = 0;
  private log = new Log();
  private timer: ReturnType<typeof setTimeout> | 0 = 0;
  /** Reads the forecast called open and the executor refused: for the check. */
  readonly misses: string[] = [];
  /** What the caller may do is another now. */
  onRights?: () => void;
  private asks = 0;

  private constructor(readonly rpc: Rpc, readonly caller: Caller, private changed: () => void, private opt: NodeOptions) {
    for (const [name, meta] of Object.entries(NOUNS)) this.nouns.set(name, { name, meta, busy: false, again: false });
    const live = [...new Set(Object.values(NOUNS).flatMap((m) => m.live ?? []))].filter((e) => e in MAP.events);
    rpc.on((type) => {
      for (const noun of this.nouns.values()) if (noun.meta.live?.includes(type) && noun.rows) this.load(noun);
    });
    const watch = () => caller.role !== 'anonymous' && void rpc.call('events.watch', Object.fromEntries(live.map((e) => [e, null]))).catch(() => {});
    watch();
    rpc.onBack(() => {
      watch();
      for (const noun of this.nouns.values()) if (noun.rows) this.load(noun);
      void this.askRights();
    });
  }
  /** The next line opens with this token. What it may do is asked now, and again on that line. */
  renew(token: string): void {
    this.rpc.renew(token);
    void this.askRights();
  }
  private async askRights(): Promise<void> {
    const turn = ++this.asks;
    const now = await whoIs(this.rpc, NOUNS.Session.read, MAP.methods).catch(() => undefined);
    if (!now || turn !== this.asks || JSON.stringify(now) === JSON.stringify({ ...this.caller })) return;
    Object.assign(this.caller, { holds: undefined }, now);
    for (const noun of this.nouns.values()) if (noun.rows || noun.refusal) (noun.refusal = undefined), this.load(noun);
    this.log.push({ address: '' });
    this.tell();
    this.onRights?.();
  }

  static async open(url: string, token: string | undefined, changed: () => void, opt: NodeOptions): Promise<NodeSource> {
    const rpc = new Rpc(url, token);
    try {
      return new NodeSource(rpc, await whoIs(rpc, NOUNS.Session.read, MAP.methods), changed, opt);
    } catch (e) {
      rpc.close();
      throw new Error((e as RpcError).message ?? String(e));
    }
  }
  readonly records: Writer = {
    may: (uuid) => (MAP.methods[WRITE] ? may(WRITE, MAP.methods[WRITE], this.caller, uuid) : { open: false, kind: 'not-supported', what: 'this node has no such call' }),
    carries: async (uuid) => {
      const can = (name: string) => Boolean(MAP.methods[name]) && may(name, MAP.methods[name], this.caller, uuid).open;
      if (!can(CALLS)) return [];
      const have = await Promise.all(Object.entries(CARRIES).map(async ([by, read]) => (can(read) && (await this.rpc.call(read, { uuid }).catch(() => false)) === true ? by : '')));
      return have.filter(Boolean);
    },
    write: (uuid, ops) => this.rpc.call(WRITE, { uuid, ops }),
    knows: (uuid) => [PEOPLE.members, PEOPLE.online].every((name) => Boolean(MAP.methods[name]) && may(name, MAP.methods[name], this.caller, uuid).open),
    members: async (uuid) => {
      // Who is online belongs to it too: the list of members holds one agent of each other executor only.
      const [list, online] = await Promise.all([this.rpc.call(PEOPLE.members, { uuid }) as Promise<string[]>, this.records.online(uuid).catch(() => [])]);
      return [...new Set([...list, ...online.map((o) => o.did)])];
    },
    online: async (uuid) => ((await this.rpc.call(PEOPLE.online, { uuid })) as { did: string; status?: Row }[]).map((a) => ({ did: a.did, links: linksOf(a.status) })),
    ownStatus: async (uuid) => linksOf((await this.rpc.call(PEOPLE.own, { uuid })) as Row | null),
    setStatus: (uuid, links) => this.rpc.call(PEOPLE.set, { uuid, status: { links }, signed: false }),
  };
  close(): void {
    clearTimeout(this.timer);
    this.rpc.close();
  }
  /** The commit of the executor the map was read from. */
  static readonly madeFrom = MAP.commit;

  // ---- the port ----

  open(address: string, ask?: Tree): Tree | null {
    if (address === '') return this.node();
    const [name, id] = address.split(/\/(.*)/s);
    const noun = this.nouns.get(name);
    if (!noun || (!this.readable(noun) && !this.opt.closed)) return null;
    if (id === undefined) return this.group(noun, ask);
    const row = this.rows(noun)?.find((r) => this.idOf(noun, r) === id);
    if (row) return this.record(noun, row);
    return noun.rows || noun.refusal ? null : n('RECORD', address, n('PENDING'));
  }

  act(action: Tree): Tree {
    const op = action[3][0];
    if (action[0] !== 'EMIT' || op?.[0] !== 'OP' || op[1] !== 'act') return refusal('not-supported', 'this node takes EMIT ( OP act ( ARG address, ARG action, ARG values ) )');
    const [address, name] = [String(op[3][0]?.[1] ?? ''), String(op[3][1]?.[1] ?? '')];
    const values: Row = {};
    for (const entry of op[3][2]?.[3][0]?.[3] ?? []) values[String(entry[3][0][1])] = entry[3][1]?.[1];
    const [nounName, id] = address.split(/\/(.*)/s);
    const noun = this.nouns.get(nounName);
    const row = id === undefined ? undefined : noun && this.rows(noun)?.find((r) => this.idOf(noun, r) === id);
    const offer = noun && (id === undefined || row) ? this.offers(noun, row).find((o) => o.name === name) : undefined;
    // A host may hide actions; it may not add one. Neither may a view.
    if (!offer) return refusal('not-found', `${name}: not an action of ${address || 'this node'}`);
    if (!offer.verdict.open) return refusal(offer.verdict.kind, `${offer.meta.label}: ${offer.verdict.what}`);
    const map = offer.meta.map;
    const params: Row = offer.idParam && row ? { [offer.idParam]: this.idOf(noun!, row) } : {};
    for (const f of offer.fields) {
      const v = values[f.name];
      if (map && (v === null || v === '')) (params[map.unset] ??= []) && (params[map.unset] as string[]).push(f.name);
      if (v === undefined || v === null || v === '') {
        if (!f.optional) return refusal('invalid', `${offer.meta.labels?.[f.name] ?? words(f.name)} is needed`);
        continue;
      }
      const type = this.typeOf(f);
      try {
        params[f.name] = type === 'number' ? Number(v) : type === 'boolean' ? v === true || v === 'true' : type === 'json' ? JSON.parse(String(v)) : v;
      } catch {
        return refusal('invalid', `${words(f.name)} is not JSON`);
      }
      if (type === 'number' && Number.isNaN(params[f.name])) return refusal('invalid', `${words(f.name)} is not a number`);
    }
    if (map) {
      const set = Object.fromEntries(offer.fields.filter((f) => f.name in params).map((f) => [f.name, params[f.name]]));
      for (const name of Object.keys(set)) delete params[name];
      params[map.set] = set;
    }
    const ticket = ++this.ticket;
    this.last.set(address, n('LAST', null, n('ACTION', offer.meta.label), n('TICKET', ticket), n('PENDING')));
    this.log.push({ address });
    void this.rpc.call(offer.meta.method, params).then(
      (result) => {
        const no = (offer.meta.refusals && (at(result, offer.meta.refusals) as Row[] | undefined)?.[0]) || undefined;
        this.done(address, offer, ticket, no ? refusal(String(no.reason), String(no.detail ?? no.key)) : n('OK'), no ? undefined : result);
      },
      (e: RpcError) => this.done(address, offer, ticket, refused(e)),
    );
    return n('RECEIPT', address, n('TICKET', ticket));
  }

  changes(since: number): [number, Change[]] {
    return this.log.since(since, (address) => this.open(address));
  }

  // ---- trees ----

  private node(): Tree {
    const tree = n('NODE', this.rpc.url, n('NAME', NODE_NAME), n('ADDRESS', this.rpc.url), n('asking', this.caller.role));
    if (this.caller.did) tree[3].push(n('agent', this.caller.did), n('ME', this.caller.did));
    if (unknown(this.caller)) tree[3].push(n('writing', UNKNOWN));
    let pending = false;
    for (const noun of this.nouns.values()) {
      if (!this.readable(noun) && !this.opt.closed) continue;
      if (!this.rows(noun) && !noun.refusal) pending = true;
      else tree[3].push(this.head(noun));
    }
    if (pending) tree[3].push(n('PENDING'));
    return tree;
  }

  private head(noun: Noun): Tree {
    const tree = n('GROUP', null, n('NAME', noun.name), n('OF', noun.name), n('LABEL', noun.meta.label));
    if (noun.rows) tree[3].push(n('COUNT', noun.rows.length));
    if (noun.refusal) tree[3].push(noun.refusal);
    return tree;
  }

  private group(noun: Noun, ask?: Tree): Tree {
    const rows = this.rows(noun);
    const tree = this.head(noun);
    // All of it is here: whatever is more than a page is left to whoever asks.
    const left = ['WHERE', 'ORDER', 'TEXT', 'TIE'].filter((w) => ask && part(ask, w)).map((w) => w.toLowerCase());
    const number = (w: string) => (ask && !left.length ? (part(ask, w)?.[1] as number | undefined) : undefined);
    const from = number('FROM');
    if (from !== undefined) tree[3].push(n('FROM', from));
    if (left.length) tree[3].push(n('LEFT', null, ...left.map((w) => n('VALUE', w))));
    if (!rows && !noun.refusal) tree[3].push(n('PENDING'));
    const can = this.can(noun.name, this.offers(noun));
    if (can) tree[3].push(can);
    const done = this.last.get(noun.name);
    if (done) tree[3].push(done);
    for (const row of rows?.slice(from ?? 0, (from ?? 0) + (number('LIMIT') ?? Infinity)) ?? []) tree[3].push(this.record(noun, row));
    return tree;
  }

  private record(noun: Noun, row: Row): Tree {
    const address = `${noun.name}/${this.idOf(noun, row)}`;
    const tree = n('RECORD', address, n('OF', noun.name));
    const title = at(row, noun.meta.title);
    tree[3].push(n('NAME', title === undefined || title === null ? noun.meta.label : String(title)));
    const fields = noun.meta.fields;
    for (const [key, value] of Object.entries(fields ? { ...(at(row, fields.values) as Row), ...Object.fromEntries(Object.entries(row).filter(([k]) => k !== fields.values && k !== fields.keys)) } : row)) {
      if (value === null || value === undefined || value === '') continue;
      if (Array.isArray(value) && value.every((v) => typeof v !== 'object')) tree[3].push(n(key, null, ...value.map((v) => n('VALUE', v as Tree[1]))));
      else if (typeof value === 'object') tree[3].push(n(key, clip(JSON.stringify(value))));
      else tree[3].push(n(key, value as Tree[1]));
    }
    const can = this.can(address, this.offers(noun, row), String(title ?? ''));
    if (can) tree[3].push(can);
    const done = this.last.get(address);
    if (done) tree[3].push(done);
    return tree;
  }

  // ---- what can be done ----

  /** The actions of a collection, or of one row: those of the overlay, then (with `all`) every other write of the map on that kind of thing. */
  private offers(noun: Noun, row?: Row): Offer[] {
    const listed = Object.entries((row ? noun.meta.item : noun.meta.make) ?? {});
    if (this.opt.all && row && noun.meta.owner) {
      const have = new Set(listed.map(([, a]) => a.method));
      for (const [method, m] of Object.entries(MAP.methods))
        if (!m.read && !have.has(method) && m.guard.kind === 'Owns' && m.guard.owner === noun.meta.owner) listed.push([method, { method, label: words(method.split('.')[1]), kind: 'start' }]);
    }
    return listed.map(([name, meta]) => {
      const method = MAP.methods[meta.method];
      // The node may be older or newer than the overlay.
      if (!method) return { name, meta, verdict: { open: false, kind: 'not-supported', what: 'this node has no such call' }, fields: [] };
      const all = MAP.types[method.params]?.fields ?? [];
      const named = method.guard.kind === 'Owns' ? method.guard.id! : noun.meta.id;
      const idParam = row && !noun.meta.one ? all.find((f) => named?.split(' or ').includes(f.name))?.name : undefined;
      const fields = meta.map ? this.keys(noun, row!, meta.map) : all.filter((f) => f.name !== idParam);
      let verdict = may(meta.method, method, this.caller, row && !noun.meta.one ? this.idOf(noun, row) : undefined);
      if (verdict.open && meta.needs && !row?.[meta.needs.field]) verdict = { open: false, kind: 'wrong-state', what: meta.needs.why };
      if (verdict.open && row && !noun.meta.one && !idParam) verdict = { open: false, kind: 'not-supported', what: `where its address goes is not a plain field (${named})` };
      return { name, meta, method, idParam, verdict, fields };
    });
  }

  /** The fields the executor says there are, but those that a flag of its start holds or only its own machine may write. */
  private keys(noun: Noun, row: Row, map: NonNullable<ActionMeta['map']>): Field[] {
    const here = this.caller.local && ['credential', 'loopback'].includes(this.caller.operatorSource ?? '');
    return ((at(row, noun.meta.fields?.keys) ?? []) as { key: string; class: string; pinned?: string }[])
      .filter((k) => k.key in map.types && !k.pinned && (k.class !== 'machine' || here))
      .map((k) => ({ name: k.key, type: map.types[k.key], optional: true, doc: map.hint }));
  }
  private typeOf(f: Field): string {
    const type = f.type.replace(/ \| null$/, '');
    if (['string', 'boolean', 'number'].includes(type)) return type;
    if (type === 'bigint') return 'number';
    return MAP.types[type]?.oneOf ? 'choice' : 'json';
  }

  private can(address: string, offers: Offer[], title = ''): Tree | undefined {
    const tree: Tree = ['CAN', address, true, []];
    for (const o of offers) {
      const head = [n('NAME', o.name), n('KIND', o.meta.kind), n('LABEL', o.meta.label)];
      if (!o.verdict.open) {
        if (this.opt.closed) tree[3].push(n('CLOSED', null, ...head, n('REASON', null, n('KIND', o.verdict.kind), n('WHAT', o.verdict.what))));
        continue;
      }
      const params = o.fields.map((f) => {
        const type = this.typeOf(f);
        const p = n('PARAM', null, n('NAME', f.name), n('TYPE', type), n('LABEL', o.meta.labels?.[f.name] ?? words(f.name)));
        if (!f.optional) p[3].push(n('REQUIRED'));
        if (o.meta.secret?.includes(f.name) || SECRET.test(f.name)) p[3].push(n('SECRET'));
        if (f.doc) p[3].push(n('HINT', clip(f.doc, 200)));
        if (type === 'choice') p[3].push(n('ONE_OF', null, ...MAP.types[f.type.replace(/ \| null$/, '')].oneOf!.map((v) => n('VALUE', v))));
        if (type === 'json') p[3].push(n('HINT', clip(`JSON: ${f.type}`, 120)));
        return p;
      });
      const action = n('ACTION', null, ...head, n('PARAMS', null, ...params));
      if (o.meta.confirm) action[3].push(n('CONFIRM', o.meta.confirm.replace('{title}', title)));
      if (o.method?.long) action[3].push(n('LONG'));
      tree[3].push(action);
    }
    return tree[3].length ? tree : undefined;
  }

  // ---- asking ----

  private readable(noun: Noun): boolean {
    const method = MAP.methods[noun.meta.read];
    return Boolean(method) && may(noun.meta.read, method, this.caller).open;
  }
  private idOf(noun: Noun, row: Row): string {
    return noun.meta.one ? '-' : String(at(row, noun.meta.id));
  }

  /** What is known, and a question for what is not. */
  private rows(noun: Noun): Row[] | undefined {
    if (!noun.rows && !noun.refusal) this.load(noun);
    return noun.rows;
  }

  private load(noun: Noun): void {
    if (noun.busy) return void (noun.again = true);
    const method = MAP.methods[noun.meta.read];
    const verdict: Verdict = method ? may(noun.meta.read, method, this.caller) : { open: false, kind: 'not-supported', what: 'this node has no such call' };
    if (!verdict.open) {
      noun.refusal = refusal(verdict.kind, verdict.what);
      return;
    }
    noun.busy = true;
    void this.rpc
      .call(noun.meta.read)
      .then(
        (result) => {
          const before = new Set(noun.rows?.map((r) => this.idOf(noun, r)));
          noun.rows = noun.meta.one ? [result as Row] : (result as Row[]);
          noun.refusal = undefined;
          for (const r of noun.rows) before.delete(this.idOf(noun, r)), this.log.push({ address: `${noun.name}/${this.idOf(noun, r)}` });
          for (const id of before) this.log.push({ address: `${noun.name}/${id}`, gone: noun.name });
        },
        (e: RpcError) => {
          // The forecast said yes and the executor said no.
          if (e.code === 403) this.misses.push(noun.meta.read);
          noun.rows = undefined;
          noun.refusal = e.code === 403 && unknown(this.caller) ? refusal('not-known', UNREAD) : refused(e);
        },
      )
      .then(() => {
        noun.busy = false;
        this.log.push({ address: noun.name });
        if (noun.again) (noun.again = false), this.load(noun);
        this.tell();
      });
  }

  private done(address: string, offer: Offer, ticket: number, outcome: Tree, result?: unknown): void {
    const tree = n('LAST', null, n('ACTION', offer.meta.label), n('TICKET', ticket), outcome);
    if (result !== undefined && typeof result !== 'boolean') tree[3].push(n('RESULT', clip(typeof result === 'string' ? result : JSON.stringify(result), 300)));
    this.last.set(address, tree);
    this.log.push({ address, last: tree }, { address });
    // Whatever it did, the lists may be others now.
    for (const noun of this.nouns.values()) if (noun.rows || noun.refusal) (noun.refusal = undefined), this.load(noun);
    this.tell();
  }

  private tell(): void {
    this.timer ||= setTimeout(() => {
      this.timer = 0;
      this.changed();
    }, 8);
  }
}
