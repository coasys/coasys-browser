/**
 * The file that knows the AD4M client (with `media.ts`, for calls). It gives out reads and nothing else, and under the client
 * sits a socket that lets no other message through.
 */
import { Ad4mClient, LinkQuery, Literal } from '@coasys/ad4m';

import type { Flow, PropertyShape, Shape } from '../kinds/shapes';

import { readsOf } from '../kinds/stages';
import { ENTRY, FLOW_MANY, FLOW_READS, FLOW_SAYS, saidOf } from './flows';
import { overOf, overParts } from '../node/links';
import { withBeside } from '../dna/dna-edit';
import { NOTE, readNote, textOfFile } from './kinds';
import { patient } from './patient';
import { known } from './we';
import { pictureFrom, type Profile, profileFrom, line, text } from './people';

/** What the executor calls may be sent for reading. Anything else is stopped before it leaves the page. */
const READS = new Set([
  // Housekeeping of the client itself.
  'ping', 'request.cancel', 'events.watch', 'runtime.info',
  // The reads of this source.
  'agent.get', 'agent.byDid', 'agent.byDIDs', 'expression.get', 'perspective.all', 'perspective.shapes', 'perspective.modelQuery', 'perspective.subjectClassesOf',
  // What it says about itself: its flows (they are links) and where records are in them, whether a link is signed as it says.
  'perspective.queryLinks', 'perspective.flowStates',
  // Over what a space is shared.
  'language.meta',
]);
/** How often each message went out, and every one that was stopped: for the check and the costs. */
export const traffic = { sent: {} as Record<string, number>, stopped: [] as string[] };

/** For the check: a write by the client itself, and a line that breaks. */
export const trial = { write: undefined as undefined | (() => Promise<unknown>), cut: () => {} };

/** The line as it is now. */
interface Line { /** When the node last sent something. */ heard?: number; again?: () => void; /** One question past what the client keeps. */ ask?: (type: string, params: object) => Promise<unknown> }
let asked = 0;
/** A WebSocket that sends only messages of the given types. */
function guarded(allowed: Set<string>, opened: () => void, line: Line) {
  return class extends patient(WebSocket) {
    constructor(url: string) {
      super(url);
      this.addEventListener('open', opened);
      this.addEventListener('message', (e) => { if (e.isTrusted) line.heard = Date.now(); });
      trial.cut = () => this.close();
      // The list of spaces is read again. `list` says this is not a line that dropped events.
      line.again = () => this.dispatchEvent(new MessageEvent('message', { data: '{"type":"query-subscription-update","lagged":true,"list":true}' }));
      line.ask = (type, params) => new Promise((ok, no) => {
        const id = `past-${++asked}`;
        const end = (): void => { clearTimeout(late); this.removeEventListener('message', heard); };
        const heard = (e: MessageEvent): void => {
          const m = JSON.parse(String(e.data)) as { id?: string; result?: unknown; error?: { message?: string } };
          if (m.id !== id) return;
          end();
          if (m.error) no(new Error(m.error.message ?? 'refused')); else ok(m.result);
        };
        const late = setTimeout(() => (end(), no(new Error('No answer'))), 20_000);
        this.addEventListener('message', heard);
        this.send(JSON.stringify({ id, type, params }));
      });
    }
    /**
     * The client writes the error of a line into the console, and that event leads to its socket, whose address holds the
     * token. It gets one that leads nowhere. What the browser itself says of a connection that fails is not the page's to change.
     */
    override set onerror(heard: ((e: Event) => void) | null) {
      super.onerror = heard && (() => heard.call(this, new Event('error')));
    }
    override send(data: string): void {
      const { type, id } = JSON.parse(data) as { type: string; id?: string };
      if (!allowed.has(type)) {
        traffic.stopped.push(type);
        // Answered here as the executor would refuse it. Throwing would leave the call in the client's queue.
        const error = { code: 403, message: `Read only: ${type} was not sent` };
        queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ id, error }) })));
        return;
      }
      traffic.sent[type] = (traffic.sent[type] ?? 0) + 1;
      super.send(data);
    }
  };
}
/** The client has a few calls over plain HTTP too. None of them is a read this source needs. */
const noFetch = ((what: unknown) => {
  traffic.stopped.push(`fetch ${String(what)}`);
  return Promise.reject(new Error('Read only: no HTTP calls'));
}) as typeof fetch;

/** `author`: who shared it, as the neighbourhood's own signed expression says. */
export interface Handle { uuid: string; name: string; sharedUrl?: string; state?: string; author?: string }
export type Row = Record<string, unknown> & { id: string };
export interface Rows { rows: Row[]; total?: number }
/** `author` and `at`: who said it and when, where that is told. `gone`: it was taken away. `verdict`, `person` and `byBot`: what the host judged, when it said. */
export interface LinkSeen { source: string; predicate: string; target: string; author?: string; at?: string; gone?: boolean; verdict?: { kind: string; reason?: string }; person?: string; byBot?: true }

/** Everything the source can ask of an executor. There is no write in it. */
export interface Reader {
  me: string;
  /** The did:scid this host's key speaks for, when it speaks for one. `me` stays the device key. */
  identity?: string;
  /** The perspectives now, and again whenever one comes, goes or is renamed. */
  spaces(changed: (list: Handle[]) => void): void;
  shapes(uuid: string): Promise<Shape[]>;
  query(uuid: string, cls: string, query: object): Promise<Rows>;
  classesOf(uuid: string, ids: string[]): Promise<Record<string, string[]>>;
  /** How records move here. `uri` is the flow's own address. */
  flows(uuid: string): Promise<(Flow & { uri: string })[]>;
  /** The state each run is in, as this executor worked it out. */
  flowStates(uuid: string): Promise<Record<string, string>>;
  /** The text of a file of the node's file language. */
  file(address: string): Promise<string>;
  /** Whether the statements a record is made of are signed by who they say, as this executor judged it. */
  proof(uuid: string, id: string): Promise<'valid' | 'invalid' | 'unknown'>;
  /**
   * Who somebody says they are: undefined while it is asked for, null when there is nothing. It is asked for once, and
   * `changed` is called when it is there, and when it is another.
   */
  profile(did: string, changed: (did: string) => void): Profile | null | undefined;
  /** A few letters for what is known of somebody's profile: another when that is another. */
  face(did: string, changed: (did: string) => void): string | undefined;
  /** Somebody says which one they have now: read again when it is not the one that is known. */
  faced(did: string, face: string, changed: (did: string) => void): void;
  /** Read again now, whatever is held. */
  anew(did: string): Promise<void>;
  /** A picture by its address, as a language this executor has gives it. */
  picture(at: string): Promise<string | undefined>;
  /** Statements as they are, with their words read. */
  links(uuid: string, q: { source?: string; predicate?: string; target?: string }): Promise<LinkSeen[]>;
  /** What is there of the kinds of a space: how many statements, and how many of these the node could not check yet. Those it keeps to itself. */
  kinds(uuid: string): Promise<{ all: number; unchecked: number }>;
  /** Over what a shared space is shared, in one sentence: from what the node says of its link language. */
  over?(uuid: string): Promise<{ say: string } & ReturnType<typeof overParts> | undefined>;
  /** What a shared space is called in its own data, and its own record there: no name while that has not come, or when nobody wrote it. */
  spaceName(uuid: string, url: string): Promise<{ name?: string; record?: string } | undefined>;
  /** What its record says its look is worked out from: the same for everybody in it. */
  spaceLook(uuid: string, url: string): Promise<string | undefined>;
  /** Every statement of a space that was made from a time on, with who made it. */
  since(uuid: string, from: string): Promise<LinkSeen[]>;
  /** Links of a perspective that came or went. */
  watch(uuid: string, seen: (link: LinkSeen) => void): () => void;
  /** Changes may have been missed: the connection was lost and is back. `away`: so long, in ms, nothing was heard of the node. */
  onGap(missed: (away: number) => void): () => void;
  /** The node closed a line for the token. No other line is opened till `renew`. */
  onRefused(refused: (why: string) => void): () => void;
  /** Something is missing here: what is held is read again. */
  again(): void;
  /** The session was renewed: the next line opens with this token. */
  renew(token: string): void;
  close(): void;
}

type Signed = { author?: string; timestamp?: string; data: { source: string; predicate?: string | null; target: string }; verdict?: { kind?: string; reason?: string } | null; person?: string | null; byBot?: boolean | null };
/** A statement, as it is, with who made it and when, and the host's verdict when that came with it. */
const seenOf = (l: Signed): LinkSeen => {
  const kind = l.verdict?.kind;
  const person = typeof l.person === 'string' ? l.person.trim() : '';
  return {
    source: l.data.source, predicate: l.data.predicate ?? '', target: l.data.target,
    ...(l.author && l.timestamp ? { author: l.author, at: new Date(l.timestamp).toISOString() } : {}),
    ...(kind ? { verdict: { kind, ...(l.verdict?.reason ? { reason: l.verdict.reason } : {}) } } : {}),
    ...(person ? { person } : {}),
    ...(l.byBot === true ? { byBot: true as const } : {}),
  };
};

/** The same few letters for the same profile, on every page. */
export const faceOf = (p: Profile | null): string => { let h = 2166136261; for (const c of JSON.stringify(p && [p.name, p.about, p.picture ?? '', p.bot])) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0; return h.toString(36); };
/** Nobody can make this page read somebody's profile more often than this. */
const REST = 3000;
/** So long till it is asked again for one that is known to be there. */
const SOON = 30_000;
/** So long a profile is taken as it was read. The client keeps it as long. */
const AGAIN = 5 * 60_000 + 1000;

export function client(url: string, token: string | undefined, allowed: Set<string>, opened: () => void = () => {}, line: Line = {}): Ad4mClient {
  return new Ad4mClient(url, token, { webSocketImpl: guarded(allowed, opened, line) as never, fetchImpl: noFetch });
}

/** Only an address of this machine, or one with TLS: the token goes over this line. */
export function readAddress(text: string): string {
  const url = new URL(/^\w+:\/\//.test(text) ? text : `http://${text}`);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) throw new Error('Use http:// on this machine only, https:// elsewhere');
  return url.origin;
}

/** A space's own record is in its data, as We writes it: the `Space` whose `url` is the address it is shared under, without its scheme. */
export const SPACE = { type: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', is: 'we://Space', url: 'we://url', name: 'we://name', uuid: 'we://uuid' };
export const SCHEME = 'neighbourhood://';
/** What a joined space is called until its record is here, and one that has none. */
export const NAMELESS = 'A space from a link';
type Said = { data: { source: string; predicate?: string | null; target: string }; timestamp: string };
const byTime = (a: Said, b: Said) => (a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0);
/** That record. Records of other spaces can lie beside it; of two for this one the first counts. */
const ownIn = (links: Said[], url: string): string | undefined => links.filter((l) => l.data.predicate === SPACE.url && text(l.data.target).replace(SCHEME, '') === url.replace(SCHEME, '')).sort(byTime)[0]?.data.source;
/** The uuid its maker's node gave it, which that record keeps. The first one said counts: a look does not change. */
export function lookIn(links: Said[], url: string): string | undefined {
  const own = ownIn(links, url);
  return (own && links.filter((l) => l.data.predicate === SPACE.uuid && l.data.source === own).sort(byTime).map((l) => line(text(l.data.target), 80)).find(Boolean)) || undefined;
}
/**
 * What the records that say they are a space say: all that `nameIn` and `lookIn` read, without every name and address of the
 * space. `ask` is one read of links by `source`, `predicate` and `target`, in the executor's own parameters.
 */
export async function recordsSaid(ask: (q: { source?: string; predicate?: string; target?: string }) => Promise<Said[]>): Promise<Said[]> {
  const records = new Set((await ask({ predicate: SPACE.type, target: SPACE.is })).map((l) => l.data.source));
  return (await Promise.all([...records].map((source) => ask({ source })))).flat();
}
/** What a space is called by that record. */
export function nameIn(links: Said[], url: string): string | undefined {
  const own = ownIn(links, url);
  const names = links.filter((l) => l.data.predicate === SPACE.name && l.data.source === own).sort(byTime);
  const name = own && names.length ? line(text(names.at(-1)!.data.target), 80) : '';
  return name.startsWith(SCHEME) ? undefined : name || undefined;
}


/** `patient`: the node is known and only slow. It is waited for as long as its line holds, and not begun again from the start each time. */
export async function connect(url: string, token: string, patient = false): Promise<Reader> {
  const gaps = new Set<(away: number) => void>();
  const gap = (away: number) => gaps.forEach((f) => f(away));
  let before = false;
  const line: Line = {};
  const ad4m = client(url, token, READS, () => {
    // After the client's own handler, which asks for its events again first. How long it was is taken now, before the new line is heard.
    const away = line.heard ? Date.now() - line.heard : 0;
    if (before) setTimeout(gap, 0, away);
    before = true;
  }, line);
  const refused = new Promise<never>((_, no) => ad4m.onAuthFailed((why) => no(new Error(why))));
  const late = new Promise<never>((_, no) => patient || setTimeout(() => no(new Error(`No answer from ${url}`)), 8000));
  const asked = async (): Promise<{ did: string; identity?: string | null }> => {
    for (;;) try { return await ad4m.agent.me(); } catch (e) { if (!patient || (e as { status?: number }).status !== 408) throw e; }
  };
  let me: string;
  let identity: string | undefined;
  try {
    const who = await Promise.race([asked(), refused, late]);
    me = who.did;
    if (typeof who.identity === 'string' && who.identity.startsWith('did:')) identity = who.identity;
  } catch (e) {
    ad4m.close();
    throw e;
  }
  refused.catch(() => {});
  late.catch(() => {});
  trial.write = () => ad4m.perspective.add('never');
  const proxy = async (uuid: string) => {
    const p = (await ad4m.perspective.all()).find((x) => x.uuid === uuid);
    if (!p) throw new Error('This perspective is gone');
    return p;
  };
  ad4m.on('query-subscription-update', (e) => {
    const one = e as { lagged?: boolean; list?: boolean };
    // Reading the list again is not a lost line. A lagged mark from the host is.
    if (one.lagged && !one.list) gap(0);
  });
  const people = new Map<string, { profile?: Profile | null; tell: Set<(did: string) => void>; at: number; face?: string; said?: string; read?: number }>();
  const pictures = new Map<string, Promise<string | undefined>>();
  /** Only a language the executor has loaded already is asked: a picture installs nothing. */
  // One that could not be had is asked for again after a while: its file may only be on its way.
  const picture = (at: string) => pictures.get(at) ?? pictures.set(at, ad4m.expression.get(at).then((e) => pictureFrom(e?.data), (e) => (console.warn('a picture', e), undefined)).then((found) => (found ?? void setTimeout(() => pictures.delete(at), 20_000), found))).get(at)!;
  type Known = { perspective?: { links: { data: never }[] } | null } | null;
  /** What came of a profile, told to whoever looks at it. */
  const take = (did: string, agent?: Known): void => {
    const one = people.get(did)!;
    const now = (profile: Profile | null) => {
      if (JSON.stringify(profile) === JSON.stringify(one.profile)) return;
      one.profile = profile;
      for (const f of one.tell) f(did);
    };
    const said = profileFrom(did, (agent?.perspective?.links ?? []).map((l) => l.data));
    const none = !said.name && !said.about && !said.picture && !said.bot && !said.links?.length;
    const face = (one.face = faceOf(none ? null : said));
    if (none) return now(null);
    const { picture: at } = said;
    // The name does not wait for the picture.
    if (!at || at.startsWith('data:')) return now(said);
    now({ ...said, picture: one.profile?.picture });
    // One that was read later has the say.
    void picture(at).then((uri) => one.face === face && now({ ...said, picture: uri }));
  };
  const profile = (did: string, changed: (did: string) => void): Profile | null | undefined => {
    const had = people.get(did);
    had?.tell.add(changed);
    // The executor tells of a new profile only the agent it is of. So a name that is looked at is read again now and then.
    if (had && Date.now() - had.at < AGAIN) return had.profile;
    const one = had ?? { tell: new Set([changed]), at: 0 };
    one.at = Date.now();
    people.set(did, one);
    ad4m.agent.byDID(did).then((a) => take(did, a as never), (e) => { console.warn('a profile', e); if (one.profile === undefined) take(did, null); });
    return one.profile;
  };
  /** The client keeps what it read for minutes, and can not be asked for a newer one. */
  const anew = async (did: string): Promise<void> => {
    const one = people.get(did);
    if (!one) return;
    one.at = one.read = Date.now();
    const now = await (line.ask?.('agent.byDid', { did }) as Promise<Known> | undefined)?.catch((e) => (console.warn('a profile', e), undefined));
    if (now !== undefined) take(did, now);
  };
  return {
    me, ...(identity ? { identity } : {}), profile, anew,
    picture: (at) => (at.startsWith('data:') ? Promise.resolve(at) : picture(at)),
    face: (did, changed) => (profile(did, changed), people.get(did)?.face),
    faced(did, face, changed) {
      profile(did, changed);
      const one = people.get(did)!;
      // Each is read once, also where it never comes out the same.
      if (one.face === face || one.said === face || one.face === undefined || Date.now() - (one.read ?? 0) < REST) return;
      one.said = face;
      // A host keeps the profiles of other hosts for five minutes: till then it gives the old one, and is asked again.
      const again = (left: number): void => void anew(did).then(() => { if (left && one.said === face && one.face !== face) setTimeout(again, SOON, left - 1); });
      again(12);
    },
    spaces(changed) {
      // The operator of a node is told of the spaces of its guests too. They are not his.
      const tell = (list?: { uuid: string; name: string; sharedUrl?: string | null; state?: string | null; owners?: string[] | null; neighbourhood?: { author?: string } | null }[]) => list && changed(list.filter((p) => !p.owners?.length || p.owners.includes(me)).map(({ uuid, name, sharedUrl, state, neighbourhood }) => ({ uuid, name, sharedUrl: sharedUrl ?? undefined, state: state ?? undefined, author: neighbourhood?.author })));
      const all = ad4m.perspective.all();
      all.subscribe((s) => tell(s.value));
      void all.then(tell, (e) => console.warn('perspectives', e));
    },
    async shapes(uuid) {
      const [shapes, said, came] = await Promise.all([
        proxy(uuid).then((p) => p.shapes()),
        // What a shape can not say itself We keeps beside it, on the same node. Without that a kind has the neutral icon.
        ad4m.perspective.queryLinks(uuid, new LinkQuery({ predicate: NOTE })).then((l) => l as unknown as Said[], () => []),
        // When each kind came into the place: the bar goes by it.
        ad4m.perspective.queryLinks(uuid, new LinkQuery({ predicate: 'ad4m://shape' })).then((l) => l as unknown as Said[], () => []),
      ]);
      const since = new Map([...came].sort((x, y) => byTime(y, x)).map((l) => [l.data.source, new Date(l.timestamp).toISOString()]));
      // The latest of several counts.
      const notes = new Map([...said].sort((x, y) => String(x.timestamp ?? '').localeCompare(String(y.timestamp ?? ''))).map(({ data }) => [data.source, readNote(data.target)]));
      return shapes.map(({ name, shape }) => {
        const json = shape.toJSON() as { node_shape_uri?: string; target_class: string; interpretation_hint?: string; parent_shapes?: string[]; abstract?: boolean; properties: PropertyShape[] };
        return known({ name, cls: json.target_class, uri: json.node_shape_uri, parents: json.parent_shapes ?? [], abstract: Boolean(json.abstract), properties: json.properties.map((p) => withBeside(p, notes.get(`${json.target_class}.${p.name}`)?.beside)), hint: json.interpretation_hint, since: since.get(json.target_class), ...notes.get(json.node_shape_uri ?? '') });
      });
    },
    async query(uuid, cls, query) {
      const { instances, totalCount } = await ad4m.perspective.modelQuery(uuid, cls, JSON.stringify(query)) as { instances: Row[]; totalCount?: number };
      return { rows: instances, total: totalCount };
    },
    classesOf: (uuid, ids) => ad4m.perspective.subjectClassesOf(uuid, ids),
    async flows(uuid) {
      const p = await proxy(uuid);
      // Two who brought the same flow at the same moment both said so: it is one.
      const flows = await Promise.all([...new Set(await p.sdnaFlows())].map((name) => p.getFlow(name)));
      const once = <T>(list: T[], key: (x: T) => string): T[] => [...new Map(list.map((x) => [key(x), x])).values()];
      // What is said of a flow beside what AD4M has a word for. The latest counts.
      const beside = Object.fromEntries(await Promise.all([FLOW_MANY, FLOW_SAYS, FLOW_READS].map(async (predicate) => [predicate, new Map((await ad4m.perspective.queryLinks(uuid, new LinkQuery({ predicate })).then((l) => l as unknown as Said[], () => [])).sort((x, y) => String(x.timestamp ?? '').localeCompare(String(y.timestamp ?? ''))).map(({ data }) => [data.source, String(Literal.fromUrl(data.target).get())]))]))) as Record<string, Map<string, string>>;
      return flows.filter((f) => f !== null).map((f) => ({
        ...saidOf(f.outputTypes, beside[FLOW_MANY]!.get(f.flowUri), beside[FLOW_SAYS]!.get(f.flowUri)),
        ...(readsOf(beside[FLOW_READS]!.get(f.flowUri)) ? { reads: readsOf(beside[FLOW_READS]!.get(f.flowUri)) } : {}), ...(f.inputTypes.some((t) => t.includes('://')) ? { old: true } : {}),
        uri: f.flowUri, name: f.name, of: f.inputTypes, hint: f.interpretationHint,
        entry: f.states.some((s) => s.name === ENTRY),
        states: once(f.states, (s) => s.name).filter((s) => s.name !== ENTRY).map((s) => ({ name: s.name, hint: s.interpretationHint })),
        steps: once(f.transitions, (t) => JSON.stringify([t.actionName, t.fromState, t.toState])).filter((t) => t.fromState !== ENTRY).map((t) => ({ name: t.actionName, from: t.fromState, to: t.toState, needs: (f.states.find((s) => s.name === t.toState)?.consensusRule ?? f.consensusRule)?.n ?? 1 })),
      }));
    },
    async over(uuid) {
      const address = (await proxy(uuid)).neighbourhood?.data.linkLanguage;
      if (!address) return undefined;
      const meta = await ad4m.languages.meta(address);
      const from = meta.templateSourceLanguageAddress ? await ad4m.languages.meta(meta.templateSourceLanguageAddress).catch(() => undefined) : undefined;
      return { say: overOf(meta, from), ...overParts(meta, from) };
    },
    async spaceName(uuid, url) {
      const said = await recordsSaid((q) => ad4m.perspective.queryLinks(uuid, new LinkQuery(q)) as unknown as Promise<Said[]>);
      return { name: nameIn(said, url), record: ownIn(said, url) };
    },
    async spaceLook(uuid, url) {
      return lookIn(await recordsSaid((q) => ad4m.perspective.queryLinks(uuid, new LinkQuery(q)) as unknown as Promise<Said[]>), url);
    },
    async flowStates(uuid) {
      const list = await ad4m.perspective.flowStates(uuid);
      return Object.fromEntries(list.filter((s) => s.currentState).map((s) => [s.instance, s.currentState!]));
    },
    async file(address) {
      const e = await ad4m.expression.get(address);
      if (!e) throw new Error('The file of this view is not here');
      return textOfFile(e.data);
    },
    async proof(uuid, id) {
      const links = (await ad4m.perspective.queryLinks(uuid, new LinkQuery({ source: id, includeUnverified: true }))) as unknown as { verdict?: { kind: string } }[];
      const kinds = new Set(links.map((l) => l.verdict?.kind));
      return !links.length || kinds.has(undefined) || kinds.has('cantCheck') ? 'unknown' : kinds.has('invalid') || kinds.has('flagged') ? 'invalid' : 'valid';
    },
    async links(uuid, q) {
      const list = (await ad4m.perspective.queryLinks(uuid, new LinkQuery(q))) as unknown as { data: { source: string; predicate?: string | null; target: string }; timestamp?: string }[];
      const plain = (t: string) => { try { return t.startsWith('literal:') ? String(Literal.fromUrl(t).get()) : t; } catch { return t; } };
      return list.map(({ data, timestamp }) => ({ source: data.source, predicate: data.predicate ?? '', target: plain(data.target), ...(timestamp ? { at: timestamp } : {}) }));
    },
    async since(uuid, from) {
      const list = (await ad4m.perspective.queryLinks(uuid, new LinkQuery({ fromDate: new Date(from) }))) as unknown as Signed[];
      return list.map((l) => seenOf(l));
    },
    async kinds(uuid) {
      const list = (await ad4m.perspective.queryLinks(uuid, new LinkQuery({ predicate: 'ad4m://shape', includeUnverified: true }))) as unknown as { verdict?: { kind: string } }[];
      return { all: list.length, unchecked: list.filter((l) => l.verdict?.kind === 'cantCheck').length };
    },
    watch(uuid, seen) {
      const one = (link: Signed, gone?: boolean) => seen({ ...seenOf(link), ...(gone ? { gone } : {}) });
      const stop = [
        ad4m.on('link-added', (e) => one(e.link as never), { perspective: uuid }),
        ad4m.on('link-removed', (e) => one(e.link as never, true), { perspective: uuid }),
        ad4m.on('link-updated', (e) => (one(e.oldLink as never, true), one(e.newLink as never)), { perspective: uuid }),
      ];
      return () => stop.forEach((f) => f());
    },
    onGap: (missed) => (gaps.add(missed), () => gaps.delete(missed)),
    onRefused: (refused) => ad4m.onAuthFailed(refused),
    again: () => line.again?.(),
    renew: (token) => ad4m.setToken(token),
    close: () => ad4m.close(),
  };
}
