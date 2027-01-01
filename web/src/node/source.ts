/**
 * An AD4M executor behind the engine's port, as one more source: "this node". Its tree is made from the
 * handler map (`map.json`, generated) and from what it says about itself (`description.json`), for the caller who asks.
 *
 *   ""              NODE ( NAME, ADDRESS, GROUP … )            what this caller may list
 *   "Perspective"   GROUP ( COUNT, CAN ( ACTION … ), RECORD … )
 *   "Perspective/<uuid>"   RECORD ( OF, fields, CAN ( ACTION …, CLOSED … ), LAST )
 *
 * `act` takes `EMIT ( OP act ( ARG <address>, ARG <action name>, ARG ( OBJECT … ) ) )`. It sends only an
 * action that the CAN of that address holds, open, at that moment. The executor answers later, so the
 * receipt says "sent", and the answer is the `LAST` of the address, with a change.
 */
import { addressIn } from '../workspace/goto';
import { AI_BY_CONNECT, ASK_AI, NO_AI } from './byConnect';
import { Log } from '../engine/log';
import { type Change, type PageSource, part, textOf, type Tree } from '../engine/tree';
import { ASK } from '../ad4m/asks';
import { type Because, may, UNKNOWN, unknown, UNREAD, whoIs, type Caller, type Method, type Verdict } from './caller';
import generated from './map.json';
import { linkLanguage } from './links';
import { type ActionMeta, AIR, CALLS, FIND, SPEECH, CARRIES, SERVES, DNA, type FieldMeta, NODE, asHost, NOUNS, type NounMeta, PASSES, PEOPLE, RENAME, SELF, SHARE, STEP, WRITE, JOIN } from './description';
import { DEEDS, EVENTS, heard, type Own, READS } from './own';
import type { Finder, Step } from '../ad4m/found';
import type { Agents } from '../agent/port';
import { sayName, dressNew } from '../ad4m/dna';
import { type Passing, shut } from './passes';
import { Rpc, type RpcError } from './rpc';
import { sessions } from './sessions';

interface Field { name: string; type: string; optional?: boolean; doc?: string; oneOf?: string[]; label?: string; options?: { value: string; label: string }[]; many?: boolean; secret?: boolean; now?: string; file?: string }
interface TypeInfo { fields?: Field[]; oneOf?: string[]; is?: string; doc?: string }
const MAP = generated as unknown as { commit: string; methods: Record<string, Method>; types: Record<string, TypeInfo>; events: Record<string, unknown> };

export interface NodeOptions {
  /** Also every other call the map has for a thing, with a form made from its params alone. */
  all: boolean;
  /** Also what this caller may not do, with the reason. Without it, that is absent. */
  closed: boolean;
  /** What the program around this page measures of the node's process. */
  load?: Own['load'];
  /** What it can do for the AI on this computer, and what it kept of a profile. */
  chooser?: Own['chooser'];
}

type Row = Record<string, unknown>;
interface Noun { name: string; meta: NounMeta; rows?: Row[]; refusal?: Tree; busy: boolean; again: boolean; at: number }
/** Writing records of a space, over the same line and with the same forecast as the node's own actions. */
export interface Writer {
  may(uuid: string): Verdict;
  write(uuid: string, ops: object[]): Promise<unknown>;
  /** What a space is called is the node's to write. */
  renames(uuid: string): boolean;
  rename(uuid: string, name: string): Promise<unknown>;
  /** A run of a flow on one record: begun, then moved. A step others have to agree to is a vote. */
  begin(uuid: string, flow: string, about: string): Promise<string>;
  step(uuid: string, run: string, to: string, /** Words that go with it. */ says?: string): Promise<unknown>;
  /** What a call can go by in this space, for this caller. */
  carries(uuid: string): Promise<string[]>;
  /** Whether this node can pass on a call of these agents. A node that can not be asked says yes: `carries` then went by all members. It throws where there was no answer. */
  serves(uuid: string, dids: string[]): Promise<boolean>;
  /** Whether this caller may know who is in it. */
  knows(uuid: string): boolean;
  /**
   * What the executor holds of one space (`perspective.status`): its sync, the outbound queue
   * and the link language's report. Absent when this caller may not read it.
   */
  status?(uuid: string): Promise<unknown>;
  /** What its link language wrote, after a line one has. Absent when this caller may not read it. */
  wrote?(uuid: string, after?: number): Promise<unknown>;
  /** What Holochain says of its network at this node, or why that is not to be had. */
  holochain?(): Promise<{ metrics: string; infos: string[] } | { no: string }>;
  /** The DIDs of the others in it, as far as this executor knows them. */
  members(uuid: string): Promise<string[]>;
  /** The online status of its agents, as links. */
  online(uuid: string): Promise<{ did: string; links: Status[] }[]>;
  ownStatus(uuid: string): Promise<Status[]>;
  setStatus(uuid: string, links: Status[]): Promise<unknown>;
  /** Whether this caller may change what the space can hold. */
  shapes(uuid: string): boolean;
  /** The shapes as the node has them, whole, by their class. */
  shapesNow(uuid: string): Promise<Map<string, unknown>>;
  register(uuid: string, shapes: object[]): Promise<unknown>;
  /** Statements as they are, beside the shapes: a flow is made of them. */
  state(uuid: string, links: object[]): Promise<unknown>;
  /** The note at a shape: `change` gets what stands there. */
  note(uuid: string, at: string, predicate: string, change: (had: string | undefined) => string): Promise<unknown>;
  /** All statements a record is made of and that lead to it, as they were signed. Nothing where this caller could not write them again. */
  around(uuid: string, id: string): Promise<Signed[] | undefined>;
  /** Statements that were there, as they were signed then: who said them and when stays. `gone`: these go. */
  again(uuid: string, links: Signed[], gone?: Signed[]): Promise<unknown>;
  /** A file on this node, and its address. Undefined when it has no language for files, or this caller may not. */
  file(data: object): Promise<string | undefined>;
  /** Said to everybody who is in it now, and kept by nobody. */
  broadcast(uuid: string, links: Status[]): Promise<unknown>;
  /** Whether this node can write down what somebody says, and if not, why. */
  hears(): Promise<{ model?: string; name?: string; why?: string }>;
  /** One stream of speech: a piece of sound in, its text out. */
  transcribe(model: string, text: (t: string) => void): Promise<{ feed(sound: Float32Array): Promise<void>; close(): Promise<unknown> }>;
  /** What a model finds in a space, and `told` what it does at the moment. */
  finder(uuid: string, told: (step: Step) => void): Finder;
  /** What others say that way. `back`: the line was broken and is there again. */
  hear(uuid: string, heard: (author: string, links: Status[]) => void, back: () => void): () => void;
}
export interface Signed { author: string; timestamp: string; data: Status; status?: string; [proof: string]: unknown }
export interface Status { source: string; predicate?: string | null; target: string }
interface Offer { name: string; meta: ActionMeta; method?: Method; idParam?: string; verdict: Verdict; fields: Field[] }

const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
const refusal = (kind: string, what: string): Tree => n('REFUSAL', null, n('KIND', kind), n('WHAT', what));
const clip = (s: string, most = 400): string => (s.length > most ? `${s.slice(0, most)}…` : s);
const at = (row: unknown, path?: string): unknown => path?.split('.').reduce<unknown>((v, k) => (v as Row | null)?.[k], row);
const words = (s: string): string => s.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (c) => c.toUpperCase());
const KINDS: Record<number, string> = { 400: 'invalid', 401: 'not-allowed', 403: 'not-allowed', 404: 'not-found', 408: 'timeout', 409: 'already-exists', 422: 'invalid', 501: 'not-supported', 504: 'timeout' };
export const LOST = 'The connection broke: it is not known if this was saved';
/** What the node says of a link, in words for who was sent one. */
const PLAIN: [RegExp, string][] = [
  [/^Could not find neighbourhood with URL/, 'No place is found at this link. Perhaps a part of it is missing: ask to be sent it once more.'],
  [/^Couldn't parse string as expression URL or DID/, 'This is not a link to a place. Paste the whole link you were sent.'],
];
/** The host knows the question and did not manage to answer it: it may the next time. */
const busy = (e: RpcError): boolean => e.code === 408 || e.code === 429 || e.code >= 500;
/** An error as the outcome of an action. */
export const refused = (e: RpcError): Tree => {
  const plain = PLAIN.find(([p]) => p.test(e.message ?? ''))?.[1];
  return e.lost ? n('UNKNOWN', null, n('WHAT', LOST)) : plain ? refusal('said', plain) : refusal(KINDS[e.code] ?? 'unavailable', clip(asHost(e.message), 240));
};
const plainId = (id: string): string => (id.length > 48 ? `${id.slice(0, 24)}…${id.slice(-8)}` : id);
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
  private finders = new Map<string, (step: Step) => void>();
  private streams = new Map<string, (text: string) => void>();
  private air = new Map<string, Set<{ heard: (author: string, links: Status[]) => void; back: () => void }>>();
  /** What the caller may do is another now. */
  onRights?: () => void;
  private asks = 0;
  private own: Own;
  private over = false;

  private constructor(readonly rpc: Rpc, readonly caller: Caller, private changed: () => void, private opt: NodeOptions) {
    for (const [name, meta] of Object.entries(NOUNS)) this.nouns.set(name, { name, meta, busy: false, again: false, at: 0 });
    this.own = { rpc, allows: this.allows, kept: new Map(), load: opt.load, chooser: opt.chooser, again: (name) => { const noun = this.nouns.get(name); if (noun?.rows) this.load(noun); } };
    let told = '';
    opt.chooser?.changed(() => { const now = JSON.stringify([opt.chooser!.now(), opt.chooser!.was()?.did]); if (now !== told && !this.over) (told = now), this.own.again('LocalAi'); });
    const live = [...new Set([...Object.values(NOUNS).flatMap((m) => m.live ?? []), ...EVENTS])].filter((e) => e in MAP.events);
    rpc.on((type, frame) => {
      if (type === SPEECH.text) return void (frame.text && this.streams.get(String(frame.streamId))?.(String(frame.text)));
      if (type === FIND.mine || type === FIND.theirs) {
        const theirs = type === FIND.theirs;
        // Of my own work the finer steps are told.
        if (theirs && frame.claimantDid === caller.did) return;
        const step = theirs ? (frame.phase === 'finished' ? 'processedThere' : String(frame.phase)) : String(frame.step);
        this.finders.get(String(frame.perspectiveUuid))?.({ processor: String(frame.processorId), step, by: String((theirs ? frame.claimantDid : frame.agentDid) ?? ''), bases: ((frame.bases ?? []) as unknown[]).map(String), items: ((frame.itemIds ?? []) as unknown[]).map(String), detail: String(frame.detail ?? '') });
        return;
      }
      if (type === AIR.heard) {
        const { author, data } = (frame.signal ?? {}) as { author?: string; data?: { links?: { data: Status }[] } };
        // Whose it is the executor says, and not the message.
        if (author) for (const f of this.air.get(String(frame.perspectiveUuid)) ?? []) f.heard(author, (data?.links ?? []).map((l) => l.data));
        return;
      }
      if (['ai-local-progress', 'model-status', 'ai-endpoint-status'].includes(type)) this.own.again('AiSetup');
      const about = heard(this.own, type, frame);
      if (about) this.own.again(about);
      for (const noun of this.nouns.values()) if (noun.meta.live?.includes(type) && noun.name !== about && noun.rows) this.load(noun);
    });
    if (caller.role !== 'anonymous') rpc.watch('source', [...live, AIR.heard, SPEECH.text, FIND.mine, FIND.theirs]);
    rpc.onBack(() => {
      for (const of of this.air.values()) for (const f of of) f.back();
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
      throw Object.assign(new Error((e as RpcError).message ?? String(e)), { code: (e as RpcError).code });
    }
  }
  /** Conversations with the agent of this node. */
  get agents(): Agents {
    return (this.talks ??= sessions(this.rpc, this.caller, MAP.methods));
  }
  private talks?: Agents;
  readonly records: Writer = {
    may: (uuid) => (MAP.methods[WRITE] ? may(WRITE, MAP.methods[WRITE], this.caller, uuid) : { open: false, kind: 'not-supported', what: 'this host has no such call' }),
    carries: async (uuid) => {
      const can = (name: string) => Boolean(MAP.methods[name]) && may(name, MAP.methods[name], this.caller, uuid).open;
      if (!can(CALLS)) return [];
      const yes = async (read: string, params: Record<string, unknown>) => can(read) && (await this.rpc.call(read, params).catch(() => false)) === true;
      const signals = await yes(CARRIES.signals, { uuid });
      // Where one hears who is in a call, the call goes by them (`serves`), and here it is enough that the node can carry for me. A
      // node that can not be asked that, and a space without signals, go by all members. One that knows the question and fails at it is
      // asked again by each call, which waits for the answer: one mistake while the page loads is not to hold for as long as it is open.
      const forMe = signals && this.caller.did && can(SERVES) ? await this.rpc.call(SERVES, { uuid, dids: [this.caller.did] }).then((r) => r === true, (e: RpcError) => (busy(e) ? true : undefined)) : undefined;
      const have = [signals ? 'signals' : '', (forMe ?? (await yes(CARRIES.relay, { uuid }))) ? 'relay' : ''];
      // Everybody is at this node, and it can not pass their call on: they go from person to person.
      if (have.includes('relay') && (await this.rpc.call(PASSES, {}).then((s) => shut(s as Passing, this.rpc.url), () => false))) have[have.indexOf('relay')] = 'shut';
      return have.filter(Boolean);
    },
    serves: async (uuid, dids) => {
      if (!MAP.methods[SERVES] || !may(SERVES, MAP.methods[SERVES], this.caller, uuid).open) return true;
      return this.rpc.call(SERVES, { uuid, dids }).then((r) => r === true, (e: RpcError) => {
        // No answer is not a no: it is asked again.
        if (e.lost || busy(e)) throw e;
        // An older host. Anything else that goes wrong is no yes.
        return /unknown type/i.test(e.message ?? '');
      });
    },
    renames: (uuid) => Boolean(MAP.methods[RENAME]) && may(RENAME, MAP.methods[RENAME], this.caller, uuid).open,
    rename: (uuid, name) => this.rpc.call(RENAME, { uuid, name }),
    begin: async (uuid, flowUri, subject) => {
      const id = `ad4m://flow/instance/${crypto.randomUUID()}`;
      await this.rpc.call(WRITE, { uuid, ops: [{ op: 'create', class: 'FlowInstance', id, values: { flowUri, subject } }] });
      return id;
    },
    step: (uuid, instanceUri, toState, rationale) => this.rpc.call(STEP, { uuid, instanceUri, toState, ...(rationale ? { rationale } : {}) }),
    write: (uuid, ops) => this.rpc.call(WRITE, { uuid, ops }),
    shapes: (uuid) => [DNA.register, DNA.add].every((m) => this.allows(m, uuid)),
    shapesNow: async (uuid) => new Map(((await this.rpc.call(DNA.shapes, { uuid })) as { shape: { target_class: string } }[]).map((s) => [s.shape.target_class, s.shape])),
    register: (uuid, shapes) => this.rpc.call(DNA.register, { uuid, shapes }),
    state: (uuid, links) => this.rpc.call(DNA.add, { uuid, links }),
    note: async (uuid, at, predicate, change) => {
      const had = ((await this.rpc.call(DNA.links, { uuid, source: at, predicate })) as { timestamp?: string; data: Status }[]).sort((a, b) => String(a.timestamp ?? '').localeCompare(String(b.timestamp ?? '')));
      const target = change(had.at(-1)?.data.target);
      // An empty one only takes away what was there.
      if (target) await this.rpc.call(DNA.add, { uuid, links: [{ source: at, predicate, target }] });
      if (had.length && this.allows(DNA.remove, uuid)) await this.rpc.call(DNA.remove, { uuid, links: had });
    },
    around: async (uuid, id) => {
      if (!this.allows(DNA.again, uuid) || !this.allows(DNA.links, uuid)) return undefined;
      const [of, to] = (await Promise.all([this.rpc.call(DNA.links, { uuid, source: id }), this.rpc.call(DNA.links, { uuid, target: id })])) as [Signed[], Signed[]];
      return [...of, ...to];
    },
    again: async (uuid, links, gone = []) => {
      if (gone.length) await this.rpc.call(DNA.remove, { uuid, links: gone.map(({ status, ...link }) => link) });
      await Promise.all(links.map(({ status, ...link }) => this.rpc.call(DNA.again, { uuid, link, status: String(status ?? 'shared').toLowerCase() })));
    },
    file: async (data) => {
      if (!this.allows(DNA.languages) || !this.allows(DNA.file)) return undefined;
      const files = ((await this.rpc.call(DNA.languages, {})) as { name: string; address: string }[]).find((l) => /file-?_?stor/i.test(l.name));
      return files && String(await this.rpc.call(DNA.file, { content: JSON.stringify(data), languageAddress: files.address }));
    },
    knows: (uuid) => [PEOPLE.members, PEOPLE.online].every((name) => Boolean(MAP.methods[name]) && may(name, MAP.methods[name], this.caller, uuid).open),
    status: (uuid) => (this.allows('perspective.status', uuid) ? this.rpc.call('perspective.status', { uuid }) : Promise.resolve(undefined)),
    wrote: (uuid, after) => (this.allows('perspective.languageLog', uuid) ? this.rpc.call('perspective.languageLog', { uuid, minLevel: 'trace', ...(after === undefined ? {} : { after }) }) : Promise.resolve(undefined)),
    holochain: async () => {
      const no = 'This sign-in may not read what Holochain says of its network. Whoever runs this host can.';
      if (!this.allows('runtime.networkMetrics') || !this.allows('runtime.hcAgentInfos')) return { no };
      try {
        const [metrics, infos] = await Promise.all([this.rpc.call('runtime.networkMetrics'), this.rpc.call('runtime.hcAgentInfos')]);
        return { metrics: String(metrics ?? ''), infos: ((infos ?? []) as unknown[]).map(String) };
      } catch (e) {
        const { code, message = '' } = e as RpcError;
        return { no: /disabled/i.test(message) ? 'Holochain is not running at this host.' : [401, 403].includes(code) ? no : 'Holochain at this host did not answer.' };
      }
    },
    members: async (uuid) => {
      // Who is online belongs to it too: the list of members holds one agent of each other executor only.
      const [list, online] = await Promise.all([this.rpc.call(PEOPLE.members, { uuid }) as Promise<string[]>, this.records.online(uuid).catch(() => [])]);
      return [...new Set([...list, ...online.map((o) => o.did)])];
    },
    online: async (uuid) => ((await this.rpc.call(PEOPLE.online, { uuid })) as { did: string; status?: Row }[]).map((a) => ({ did: a.did, links: linksOf(a.status) })),
    ownStatus: async (uuid) => linksOf((await this.rpc.call(PEOPLE.own, { uuid })) as Row | null),
    setStatus: (uuid, links) => this.rpc.call(PEOPLE.set, { uuid, status: { links }, signed: false }),
    broadcast: (uuid, links) => this.rpc.call(AIR.tell, { uuid, payload: { links }, signed: false, loopback: true }),
    finder: (uuid, told) => {
      this.finders.set(uuid, told);
      const text = (v: unknown): string => String(v ?? '');
      return {
        overlays: async () => ((await this.rpc.call(FIND.list, { uuid })) as Row[]).map((o) => ({ base: text(o.base), kind: o.kind === 'update' ? 'update' : 'create', run: o.run ? text(o.run) : undefined, values: (o.inferred ?? []) as [string, unknown][] })),
        judge: async (base, keep, path) => {
          // Somebody else was faster: then it is decided.
          await this.rpc.call(keep ? FIND.keep : FIND.skip, { uuid, base, ...(path ? { property: path } : {}) }).catch((e: RpcError) => { if (!/no overlay on/.test(e.message)) throw e; });
        },
        start: (config) => this.rpc.call(FIND.start, { uuid, ...config }),
        stop: (processorId) => this.rpc.call(FIND.stop, { uuid, processorId }),
        lacks: async () => {
          if (!may(SPEECH.models, MAP.methods[SPEECH.models], this.caller, '').open) return '';
          const list = ((await this.rpc.call(SPEECH.models)) as Row[]).filter((m) => m.modelType === FIND.kind);
          if (!list.length) return 'This host has no language model.';
          return at(list[0], 'status.state') === 'ENDPOINT_DOWN' ? 'The language model of this host does not answer.' : '';
        },
      };
    },
    hears: async () => {
      const can = (name: string) => Boolean(MAP.methods[name]) && may(name, MAP.methods[name], this.caller, '').open;
      if (!can(SPEECH.models) || !can(SPEECH.open)) return { why: AI_BY_CONNECT ? ASK_AI : NO_AI };
      const list = ((await this.rpc.call(SPEECH.models)) as Row[]).filter((m) => m.modelType === SPEECH.kind);
      if (!list.length) return { why: 'This host has no speech model yet.' };
      const wish = (await this.rpc.call(SPEECH.preferred, { modelType: SPEECH.kind }).catch(() => null)) as Row | null;
      const one = list.find((m) => m.id === wish?.id) ?? list[0];
      const state = at(one, 'status.state');
      const said: Record<string, string> = { PULLING: 'The speech model is still being fetched.', MISSING: 'The speech server does not have the model it was set up with.', ENDPOINT_DOWN: 'The speech server of this host does not answer.' };
      return { model: String(one.id), name: String(one.name ?? ''), ...(said[String(state)] ? { why: said[String(state)] } : {}) };
    },
    transcribe: async (model, text) => {
      const id = String(await this.rpc.call(SPEECH.open, { modelId: model }));
      this.streams.set(id, text);
      return {
        feed: (sound) => this.rpc.post(SPEECH.sound, sound.slice().buffer as ArrayBuffer, { 'X-Stream-Ids': id }),
        close: () => (this.streams.delete(id), this.rpc.call(SPEECH.close, { streamId: id }).catch(() => {})),
      };
    },
    hear: (uuid, heard, back) => {
      const one = { heard, back };
      const of = this.air.get(uuid) ?? this.air.set(uuid, new Set()).get(uuid)!;
      of.add(one);
      return () => void of.delete(one);
    },
  };
  private allows = (method: string, uuid?: string): boolean => Boolean(MAP.methods[method]) && may(method, MAP.methods[method], this.caller, uuid).open;
  close(): void {
    this.over = true;
    clearTimeout(this.timer);
    this.rpc.close();
  }
  /** The commit of the executor the map was read from. */
  static readonly madeFrom = MAP.commit;

  // ---- the port ----

  open(address: string, ask?: Tree): Tree | null {
    if (ask?.[0] === 'DESCRIBE') return this.describe(address);
    if (address === '') return this.node();
    const [name, id] = address.split(/\/(.*)/s);
    // A view over the same live grants as App, independent of AI read permission.
    if (address === 'ConnectedApps/-') {
      const apps = this.nouns.get('App')!;
      return this.readable(apps) ? this.connectedApps(apps) : null;
    }
    const noun = this.nouns.get(name);
    if (!noun || (!this.readable(noun) && !this.opt.closed)) return null;
    if (id === undefined) return this.group(noun, ask);
    const row = this.rows(noun)?.find((r) => this.idOf(noun, r) === id);
    if (row) return this.record(noun, row);
    return noun.rows || noun.refusal ? null : n('RECORD', address, n('PENDING'));
  }

  act(action: Tree): Tree {
    const op = action[3][0];
    if (action[0] !== 'EMIT' || op?.[0] !== 'OP' || op[1] !== 'act') return refusal('not-supported', 'this host takes EMIT ( OP act ( ARG address, ARG action, ARG values ) )');
    const [address, name] = [String(op[3][0]?.[1] ?? ''), String(op[3][1]?.[1] ?? '')];
    const values: Row = {};
    for (const entry of op[3][2]?.[3][0]?.[3] ?? []) values[String(entry[3][0][1])] = entry[3][1]?.[0] === 'LIST' ? entry[3][1][3].map((v) => v[1]) : entry[3][1]?.[1];
    const [nounName, id] = address.split(/\/(.*)/s);
    const noun = this.nouns.get(nounName);
    const row = id === undefined ? undefined : noun && this.rows(noun)?.find((r) => this.idOf(noun, r) === id);
    const offer = noun && (id === undefined || row) ? this.offers(noun, row).find((o) => o.name === name) : undefined;
    // A host may hide actions; it may not add one. Neither may a view.
    if (!offer) return refusal('not-found', `${name}: not an action of ${address || 'this host'}`);
    if (!offer.verdict.open) return refusal(offer.verdict.kind, `${offer.meta.label}: ${offer.verdict.what}`);
    // Money and the wallet: shown and asked about, and never sent from here.
    if (offer.meta.held) return refusal('not-supported', `${offer.meta.label}: ${offer.meta.held}`);
    const map = offer.meta.map;
    const params: Row = { ...offer.meta.fixed, ...(offer.idParam && row ? { [offer.idParam]: this.idOf(noun!, row) } : {}) };
    for (const f of offer.fields) {
      const had = offer.meta.whole && row && row[f.name] !== null ? row[f.name] : undefined;
      // Emptied on purpose: who takes several calls is told so.
      if (offer.meta.by && f.optional && f.name in values && (values[f.name] === '' || values[f.name] === null)) { params[f.name] = f.many ? [] : ''; continue; }
      const v = f.name in values ? values[f.name] : typeof had === 'object' ? JSON.stringify(had) : had;
      if (map && (v === null || v === '')) (params[map.unset] ??= []) && (params[map.unset] as string[]).push(f.name);
      if (v === undefined || v === null || v === '') {
        if (!f.optional) return refusal('invalid', `${offer.meta.labels?.[f.name] ?? words(f.name)} is needed`);
        continue;
      }
      const type = this.typeOf(f);
      if (f.many) { params[f.name] = [v].flat(); continue; }
      try {
        params[f.name] = type === 'number' ? Number(v) : type === 'boolean' ? v === true || v === 'true' : type === 'json' ? JSON.parse(String(v)) : v;
      } catch {
        return refusal('invalid', `${words(f.name)} is not JSON`);
      }
      if (type === 'number' && Number.isNaN(params[f.name])) return refusal('invalid', `${words(f.name)} is not a number`);
    }
    for (const name of offer.meta.wrap ?? []) if (name in params) params[name] = [params[name]];
    if (map) {
      const set = Object.fromEntries(offer.fields.filter((f) => f.name in params).map((f) => [f.name, params[f.name]]));
      for (const name of Object.keys(set)) delete params[name];
      this.whole(noun!, row!, set, (params[map.unset] ??= []) as string[]);
      params[map.set] = set;
    }
    if (offer.meta.nest) {
      const inner = Object.fromEntries(offer.fields.filter((f) => f.name in params).map((f) => [f.name, params[f.name]]));
      for (const name of Object.keys(inner)) delete params[name];
      params[offer.meta.nest] = inner;
    }
    const ticket = ++this.ticket;
    this.last.set(address, n('LAST', null, n('ACTION', offer.meta.label), n('TICKET', ticket), n('PENDING')));
    this.log.push({ address });
    if (offer.meta.method.startsWith('ai.')) {
      const pending = (this.own.kept.get('aiPending') as Map<number, string> | undefined) ?? new Map<number, string>();
      pending.set(ticket, offer.meta.by ?? offer.name);
      this.own.kept.set('aiPending', pending);
      this.own.kept.set('aiError', '');
      this.own.again('AiSetup');
    }
    // What was pasted may be a link of the app: the node takes the address in it.
    if (offer.meta.method === JOIN && typeof params.url === 'string') params.url = addressIn(params.url);
    const going = offer.meta.then === 'share' ? this.share(offer.meta.method === SHARE.publish ? { uuid: this.idOf(noun!, row!), name: String(at(row, noun!.meta.title) ?? '') } : { made: this.rpc.call(offer.meta.method, params), name: String(params.name ?? '') }) : offer.meta.by ? DEEDS[offer.meta.by](this.own, params, row) : this.rpc.call(offer.meta.method, params);
    void going.finally(() => { if (offer.meta.method.startsWith('ai.')) this.own.again('AiSetup'); }).catch(() => {});
    void going.then(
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
  /**
   * A space gets a link language of its own, made from the one that was chosen (`links.ts`), and is published with it. A new space whose sharing fails is there all the same, only mine, and the answer says why.
   */
  private async share(of: { uuid: string; name: string } | { made: Promise<unknown>; name: string }): Promise<unknown> {
    const uuid = 'uuid' in of ? of.uuid : String(((await of.made) as Row).uuid);
    let url: string;
    try {
      const address = await linkLanguage(this.rpc, `${of.name} links`);
      url = (await this.rpc.call(SHARE.publish, { perspectiveUuid: uuid, linkLanguage: address, meta: { links: [] } })) as string;
    } catch (e) {
      if ('uuid' in of || (e as RpcError).lost) throw e;
      throw { ...(e as RpcError), message: `“${of.name}” is made, and it is only yours: it could not be shared. ${(e as RpcError).message}` };
    }
    await sayName(this.rpc, uuid, url, of.name, 'made' in of);
    if ('made' in of) await dressNew(this.rpc, uuid, url, of.name);
    return url;
  }

  // ---- what it says about itself ----

  /** The node, one of its lists, or one thing of a list: all of it from `description.json`, for this caller. */
  private describe(address: string): Tree {
    if (address === '') {
      const seen = [...this.nouns.values()].filter((x) => !x.meta.viewOnly && this.readable(x));
      // Who may not read what stands in front of a page finds the rest among the others.
      const front = (page: string) => [...this.nouns.values()].find((x) => x.meta.page === page);
      return n('DESCRIPTION', '', n('KIND', 'NODE'), n('NAME', NODE.name), n('WHAT_FOR', NODE.whatFor), n('KEPT_BY', NODE.keptBy, n('WHAT', NODE.keptWhat)),
        ...seen.map(({ name, meta }) => n('INSIDE', null, n('NAME', name), n('KIND', 'GROUP'), n('LABEL', meta.label), n('WHAT_FOR', meta.whatFor), n('SECTION', meta.section), ...(meta.page && seen.some((x) => x === front(meta.page!)) ? [n('PAGE', meta.page)] : []), ...(meta.urgent ? [n('URGENT', meta.urgent)] : []), ...(meta.one ? [n('ONE')] : []))));
    }
    const [name, id] = address.split(/\/(.*)/s);
    const noun = this.nouns.get(name);
    if (!noun || !this.readable(noun)) return refusal('not-found', address);
    const row = noun.meta.one ? noun.rows?.[0] : id === undefined ? undefined : noun.rows?.find((r) => this.idOf(noun, r) === id);
    const known = new Set((at(row, noun.meta.values?.keys) as { key: string }[] | undefined)?.map((k) => k.key));
    const pinned = new Set((at(row, noun.meta.values?.keys) as { key: string; pinned?: string }[] | undefined)?.filter((k) => k.pinned).map((k) => k.key));
    const fields = Object.entries(noun.meta.fields ?? {}).filter(([k]) => (!known.size || known.has(k.split('.')[0])) && !noun.meta.fields![k].hide);
    // The executor may know a setting that this description does not: it is there too, with what is known of it.
    for (const k of known) if (!noun.meta.fields?.[k] && !fields.some(([f]) => f.startsWith(`${k}.`))) fields.push([k, { type: 'json', restart: true }]);
    const kids = [n('KIND', noun.meta.core ?? 'RECORD'), n('NAME', name), n('LABEL', noun.meta.one_label ?? noun.meta.label), n('WHAT_FOR', noun.meta.whatFor),
      ...fields.map(([k, f]) => n('FIELD', null, n('NAME', k), n('LABEL', f.label ?? asHost(words(k).toLowerCase())), n('TYPE', f.type ?? 'json'), ...(f.whatFor ? [n('WHAT_FOR', f.whatFor)] : []), ...(f.section ? [n('SECTION', f.section)] : []),
        ...(f.oneOf ? [n('ONE_OF', null, ...f.oneOf.map((v) => n('VALUE', v, ...(f.words?.[v] ? [n('LABEL', f.words[v])] : []))))] : []), ...(f.restart ? [n('RESTART')] : []), ...(f.secret ? [n('SECRET')] : []), ...(pinned.has(k.split('.')[0]) ? [n('FIXED')] : []))),
      ...Object.entries({ ...noun.meta.make, ...noun.meta.item }).map(([k, a]) => n('ACTION', null, n('NAME', k), n('LABEL', a.label), ...(a.confirm ? [n('CONFIRM', a.confirm)] : []), ...(a.held ? [n('HELD', a.held)] : []))),
      ...(noun.meta.missing ?? []).map((m) => n('MISSING', m))];
    return id === undefined ? n('DESCRIPTION', address, n('KIND', 'GROUP'), n('NAME', name), n('LABEL', noun.meta.label), n('WHAT_FOR', noun.meta.whatFor), n('EACH', null, ...kids)) : n('DESCRIPTION', address, ...kids);
  }

  // ---- trees ----

  private node(): Tree {
    const tree = n('NODE', this.rpc.url, n('NAME', NODE.name), n('ADDRESS', this.rpc.url), n('asking', this.caller.role));
    if (this.caller.did) tree[3].push(n('agent', this.caller.did), n('ME', this.caller.did));
    const me = this.nouns.get(SELF)?.rows?.[0];
    if (me?.name) tree[3].push(n('CALLED', [me.name, me.last].filter(Boolean).join(' ')), ...(me.picture ? [n('PICTURE', String(me.picture))] : []));
    if (unknown(this.caller)) tree[3].push(n('writing', UNKNOWN));
    let pending = false;
    for (const noun of this.nouns.values()) {
      if (noun.meta.viewOnly) continue;
      if (!this.readable(noun) && !this.opt.closed) continue;
      // What costs the node something is asked for when somebody looks at it.
      if (noun.meta.lazy && !noun.rows) tree[3].push(this.head(noun));
      else if (!this.rows(noun) && !noun.refusal) pending = true;
      else tree[3].push(this.head(noun));
    }
    if (pending) tree[3].push(n('PENDING'));
    return tree;
  }

  private head(noun: Noun): Tree {
    const tree = n('GROUP', null, n('NAME', noun.name), n('OF', noun.name), n('LABEL', noun.meta.label));
    if (noun.meta.helps) tree[3].push(n('HELPS', noun.meta.helps));
    if (noun.rows) tree[3].push(n('COUNT', noun.rows.length));
    if (noun.refusal) tree[3].push(noun.refusal);
    return tree;
  }

  private connectedApps(noun: Noun): Tree {
    const rows = noun.busy ? noun.rows : this.rows(noun);
    const apps = rows?.map(row => ({
      address: `App/${this.idOf(noun, row)}`,
      name: at(row, noun.meta.title) || plainId(this.idOf(noun, row)),
      detail: [at(row, 'auth.appDesc') || row.description, at(row, 'auth.appUrl') || row.url].filter(Boolean).join(' · '),
      revoked: row.revoked === true,
      actions: this.offers(noun, row).filter(o => o.verdict.open).map(o => ({ name: o.name, label: o.meta.label })),
    }));
    return n('RECORD', 'ConnectedApps/-', n('OF', 'ConnectedApps'),
      n('settings', JSON.stringify({ apps: apps ?? [], loading: !rows && !noun.refusal, failed: Boolean(noun.refusal) })));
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
    const can = this.can(noun, noun.name, this.offers(noun));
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
    tree[3].push(n('NAME', title === undefined || title === null || title === '' ? (noun.meta.one ? noun.meta.label : plainId(this.idOf(noun, row))) : String(title)));
    const fields = noun.meta.values;
    for (const [key, value] of Object.entries(fields ? { ...(at(row, fields.values) as Row), ...Object.fromEntries(Object.entries(row).filter(([k]) => k !== fields.values && k !== fields.keys)), ...Object.fromEntries(Object.keys(noun.meta.fields ?? {}).filter((k) => k.includes('.')).map((k) => [k, at(at(row, fields.values), k)])) } : row)) {
      if (key.startsWith('_') || noun.meta.fields?.[key]?.hide) continue;
      if (value === null || value === undefined || value === '') continue;
      if (noun.meta.fields?.[key]?.secret) { tree[3].push(n(key, 'hidden')); continue; }
      if (Array.isArray(value) && value.every((v) => typeof v !== 'object')) tree[3].push(n(key, null, ...value.map((v) => n('VALUE', v as Tree[1]))));
      else if (typeof value === 'object') tree[3].push(n(key, noun.name === 'AiSetup' ? JSON.stringify(value) : clip(JSON.stringify(value), 4000)));
      else tree[3].push(n(key, value as Tree[1]));
    }
    const can = this.can(noun, address, this.offers(noun, row), String(title ?? ''), row);
    if (can) tree[3].push(can);
    const done = this.last.get(address);
    if (done) tree[3].push(done);
    return tree;
  }

  // ---- what can be done ----

  /** The actions of a collection, or of one row: those of the description, then (with `all`) every other write of the map on that kind of thing. */
  private offers(noun: Noun, row?: Row): Offer[] {
    const listed = Object.entries((row ? noun.meta.item : noun.meta.make) ?? {});
    if (this.opt.all && row && noun.meta.owner) {
      const have = new Set(listed.map(([, a]) => a.method));
      for (const [method, m] of Object.entries(MAP.methods))
        if (!m.read && !have.has(method) && m.guard.kind === 'Owns' && m.guard.owner === noun.meta.owner) listed.push([method, { method, label: words(method.split('.')[1]), kind: 'start', guard: 'rights' }]);
    }
    return listed.map(([name, meta]) => {
      const method = MAP.methods[meta.method];
      // The node may be older or newer than the description.
      if (!method) return { name, meta, verdict: { open: false, kind: 'not-supported', what: 'this host has no such call' }, fields: [] };
      const outer = MAP.types[method.params]?.fields ?? [];
      const all = meta.params ? meta.params.map((p): Field => ({ name: p.name, type: p.type, optional: p.optional, doc: p.whatFor, label: p.label, options: p.from ? ((row?.[p.from] as { value: string; label: string }[] | undefined) ?? []) : p.oneOf, many: p.many, secret: p.secret, now: p.now, file: p.file })) : meta.nest ? [...outer.filter((f) => f.name !== meta.nest), ...(MAP.types[outer.find((f) => f.name === meta.nest)?.type ?? '']?.fields ?? [])] : outer;
      const named = method.guard.kind === 'Owns' ? method.guard.id! : noun.meta.id;
      const idParam = row && !noun.meta.one ? (meta.idParam ?? (meta.by ? undefined : all.find((f) => named?.split(' or ').includes(f.name))?.name)) : undefined;
      const own = meta.map ? this.keys(noun, row!, meta.map) : all.filter((f) => f.name !== idParam && !(f.name in (meta.fixed ?? {})));
      const fields = meta.wrap ? own.map((f) => (meta.wrap!.includes(f.name) ? { ...f, type: 'string' } : f)) : own;
      let verdict = may(meta.method, method, this.caller, row && !noun.meta.one ? this.idOf(noun, row) : undefined);
      if (verdict.open && meta.needs && !row?.[meta.needs.field]) verdict = { open: false, kind: 'wrong-state', what: meta.needs.why };
      if (verdict.open && meta.unless && row?.[meta.unless.field]) verdict = { open: false, kind: 'wrong-state', what: meta.unless.why };
      if (meta.then) {
        // Every call it needs has to be allowed. The space it is about is its own, and there is nothing to fill in for it.
        for (const m of Object.values(SHARE)) if (verdict.open) verdict = MAP.methods[m] ? may(m, MAP.methods[m], this.caller, row && m === SHARE.publish ? this.idOf(noun, row) : undefined) : { open: false, kind: 'not-supported', what: 'this host has no such call' };
        return { name, meta, method, idParam: undefined, verdict, fields: row ? [] : fields };
      }
      if (verdict.open && row && !noun.meta.one && !idParam && !meta.same && !meta.by) verdict = { open: false, kind: 'not-supported', what: `where its address goes is not a plain field (${named})` };
      return { name, meta, method, idParam, verdict, fields };
    });
  }

  /** The fields the executor says there are, but those that a flag of its start holds or only its own machine may write. */
  private keys(noun: Noun, row: Row, map: NonNullable<ActionMeta['map']>): Field[] {
    const here = this.caller.local && ['credential', 'loopback'].includes(this.caller.operatorSource ?? '');
    const parts = Object.keys(noun.meta.fields ?? {}).filter((k) => k.includes('.'));
    return ((at(row, noun.meta.values?.keys) ?? []) as { key: string; class: string; pinned?: string }[])
      .filter((k) => !k.pinned && (k.class !== 'machine' || here))
      .flatMap((k) => { const own = parts.filter((p) => p.startsWith(`${k.key}.`)); return own.length ? own.map((key) => ({ ...k, key })) : [k]; })
      .map((k) => { const f: FieldMeta = noun.meta.fields?.[k.key] ?? {}; return { name: k.key, type: f.type ?? 'json', optional: true, doc: map.hint, oneOf: f.oneOf }; });
  }
  /** A part of a setting is written with all that is around it: the executor takes the setting whole. */
  private whole(noun: Noun, row: Row, set: Row, unset: string[]): void {
    const parts = [...Object.keys(set), ...unset].filter((k) => k.includes('.'));
    for (const name of parts) {
      const [root, ...way] = name.split('.');
      const had = set[root] ?? at(at(row, noun.meta.values?.values), root);
      const all = structuredClone({ ...noun.meta.fields?.[name]?.base, ...((had as Row | undefined) ?? {}) });
      let to: Row = all;
      for (const step of way.slice(0, -1)) to = (to[step] ??= {}) as Row;
      if (name in set) to[way.at(-1)!] = set[name];
      else delete to[way.at(-1)!];
      delete set[name];
      set[root] = all;
    }
    for (const name of parts) if (unset.includes(name)) unset.splice(unset.indexOf(name), 1);
  }
  private typeOf(f: Field): string {
    if (f.options) return 'choice';
    if (['file', 'picture'].includes(f.type)) return f.type;
    if (f.oneOf) return 'choice';
    const type = f.type.replace(/ \| null$/, '');
    if (['string', 'boolean', 'number'].includes(type)) return type;
    if (type === 'bigint') return 'number';
    return MAP.types[type]?.oneOf ? 'choice' : 'json';
  }

  private can(noun: Noun, address: string, offers: Offer[], title = '', row?: Row): Tree | undefined {
    const tree: Tree = ['CAN', address, true, []];
    for (const o of offers) {
      const head = [n('NAME', o.name), n('KIND', o.meta.kind), n('LABEL', o.meta.label)];
      if (!o.verdict.open) {
        if (this.opt.closed) tree[3].push(n('CLOSED', null, ...head, n('REASON', null, n('KIND', o.verdict.kind), n('WHAT', o.verdict.what))));
        continue;
      }
      const params = o.fields.map((f) => {
        const type = this.typeOf(f);
        const list = o.meta.lists?.[f.name];
        const p = n('PARAM', null, n('NAME', f.name), n('TYPE', list ? 'ref' : type), n('LABEL', o.meta.labels?.[f.name] ?? f.label ?? words(f.name)), ...(f.file ? [n('FILE', f.file)] : []), ...(f.many ? [n('MANY')] : []), ...(list ? [n('OF', list)] : []));
        if (!f.optional) p[3].push(n('REQUIRED'));
        if (f.secret || o.meta.secret?.includes(f.name) || SECRET.test(f.name)) p[3].push(n('SECRET'));
        if (f.now !== undefined) p[3].push(n('NOW', f.now));
        if (o.meta.same?.includes(f.name) && row && typeof row[f.name] !== 'object' && row[f.name] !== undefined) {
          const saved = row[f.name] as Tree[1];
          p[3].push(n('NOW', list === 'Endpoint' && saved ? `Endpoint/${saved}` : saved));
        }
        if (f.doc) p[3].push(n('HINT', clip(f.doc, 200)));
        if (f.options) p[3].push(n('ONE_OF', null, ...f.options.map((v) => n('VALUE', v.value, n('LABEL', v.label)))));
        else if (type === 'choice') p[3].push(n('ONE_OF', null, ...(f.oneOf ?? MAP.types[f.type.replace(/ \| null$/, '')].oneOf!).map((v) => { const word = noun.meta.fields?.[f.name]?.words?.[v]; return n('VALUE', v, ...(word ? [n('LABEL', word)] : [])); })));
        if (type === 'json') p[3].push(n('HINT', clip(`JSON: ${f.type}`, 120)));
        return p;
      });
      const action = n('ACTION', null, ...head, n('PARAMS', null, ...params));
      if (o.meta.confirm) action[3].push(n('CONFIRM', o.meta.confirm.replace(/\{(\w+)\}/g, (all, k: string) => (k === 'title' ? title : row && k in row ? String(row[k]) : all))));
      if (o.method?.long) action[3].push(n('LONG'));
      if (o.meta.of) action[3].push(n('OF', o.meta.of));
      if (o.meta.guard) action[3].push(n('GUARD', o.meta.guard));
      if (o.meta.held) action[3].push(n('HELD', o.meta.held));
      tree[3].push(action);
    }
    return tree[3].length ? tree : undefined;
  }

  // ---- asking ----

  /**
   * Whether this sign-in may read a kind of thing, or do one thing with it, and else why not: from the guard of the call it takes, and from
   * nothing else. `own`: with a sign-in of this page at a host of one's own it could be done.
   */
  verdictOn(name: string, action?: string): { open: boolean; because?: Because; own: boolean } {
    const meta = this.nouns.get(name)?.meta;
    const call = action ? ({ ...meta?.make, ...meta?.item }[action]?.method) : meta?.read;
    const method = call ? MAP.methods[call] : undefined;
    if (!call || !method) return { open: false, because: 'none', own: false };
    const asks = ASK.write.map((c) => ({ domain: c.with.domain, pointers: c.with.pointers, can: c.can }));
    const own = may(call, method, { role: 'app', did: null, operatorSource: null, holds: asks, local: false }).open;
    const v = may(call, method, this.caller);
    if (v.open) return { open: true, own };
    // A right this page does not ask for is not had by signing in again.
    const again = may(call, method, { ...this.caller, holds: asks }).open;
    return { open: false, because: v.because === 'right' && !again ? (this.caller.role === 'tenant' && method.guard.kind === 'Executor' ? 'runs' : 'page') : (v.because ?? 'none'), own };
  }
  /** What anybody may know of a host. */
  who = async (): Promise<{ name?: string; byCoasys: boolean }> => { const it = (await this.rpc.call('host.info')) as { name?: string; runByCoasys?: boolean }; return { ...(it.name && it.name !== 'This executor' ? { name: it.name } : {}), byCoasys: Boolean(it.runByCoasys) }; };
  private readable(noun: Noun): boolean {
    const method = MAP.methods[noun.meta.read];
    return Boolean(method) && may(noun.meta.read, method, this.caller).open;
  }
  private idOf(noun: Noun, row: Row): string {
    return noun.meta.one ? '-' : String(at(row, noun.meta.id));
  }

  /** What is known, and a question for what is not. */
  private rows(noun: Noun): Row[] | undefined {
    if ((!noun.rows && !noun.refusal) || (noun.meta.fresh && Date.now() - noun.at > noun.meta.fresh)) this.load(noun);
    return noun.rows;
  }

  /** The answer of the call for a thing, and of those whose answers belong to it. One of these that fails says so in its field. */
  private async read(noun: Noun): Promise<unknown> {
    const { read, params, also, by } = noun.meta;
    if (by) return READS[by](this.own);
    const main = this.rpc.call(read, params).then((v) => {
      const { plain, pick } = noun.meta;
      if (pick) return { [pick.as]: at(v, pick.at) };
      if (plain && Array.isArray(v)) return v.map((x) => ({ [plain]: x as unknown }));
      return plain ? { [plain]: v } : v;
    });
    if (!also) return main;
    // It may be refused while the others are still asked: that is heard below.
    main.catch(() => {});
    const rest = Object.entries(also).map(([k, m]) => [k, typeof m === 'string' ? { method: m, params: undefined, at: undefined } : m] as const).filter(([, m]) => MAP.methods[m.method] && may(m.method, MAP.methods[m.method], this.caller).open);
    const got = await Promise.all(rest.map(async ([k, m]) => [k, await this.rpc.call(m.method, m.params).then((v) => (m.at ? at(v, m.at) : v)).then((v) => (v === 'This executor' ? 'This host' : v), (e: RpcError) => `not known: ${clip(asHost(e.message), 160)}`)]));
    return { ...((await main) as Row), ...Object.fromEntries(got) };
  }

  private load(noun: Noun): void {
    if (noun.busy) return void (noun.again = true);
    const method = MAP.methods[noun.meta.read];
    const verdict: Verdict = method ? may(noun.meta.read, method, this.caller) : { open: false, kind: 'not-supported', what: 'this host has no such call' };
    if (!verdict.open) {
      noun.refusal = refusal(verdict.kind, verdict.what);
      return;
    }
    noun.busy = true;
    void this.read(noun)
      .then(
        (result) => {
          const before = new Set(noun.rows?.map((r) => this.idOf(noun, r)));
          noun.at = Date.now();
          noun.rows = noun.meta.one ? [result as Row] : (result as Row[]).filter((r) => { const of = noun.meta.owners && (r[noun.meta.owners] as string[] | null); return !of || !of.length || of.includes(this.caller.did ?? ''); });
          noun.refusal = undefined;
          for (const r of noun.rows) before.delete(this.idOf(noun, r)), this.log.push({ address: `${noun.name}/${this.idOf(noun, r)}` });
          for (const id of before) this.log.push({ address: `${noun.name}/${id}`, gone: noun.name });
        },
        (e: RpcError) => {
          // The forecast said yes and the executor said no.
          if (e.code === 403) this.misses.push(noun.meta.read);
          noun.at = Date.now();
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
    if (offer.meta.method.startsWith('ai.')) {
      (this.own.kept.get('aiPending') as Map<number, string> | undefined)?.delete(ticket);
      this.own.kept.set('aiError', outcome[0] === 'REFUSAL' ? textOf(outcome, 'WHAT') ?? '' : '');
    }
    const tree = n('LAST', null, n('ACTION', offer.meta.label), n('TICKET', ticket), outcome);
    if (result !== undefined && typeof result !== 'boolean') tree[3].push(n('RESULT', clip(typeof result === 'string' ? result : JSON.stringify(result), 2000)));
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
