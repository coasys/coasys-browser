/**
 * The file that knows the AD4M client (with `media.ts`, for calls). It gives out reads and nothing else, and under the client
 * sits a socket that lets no other message through.
 */
import { Ad4mClient } from '@coasys/ad4m';

/** What the executor calls may be sent for reading. Anything else is stopped before it leaves the page. */
const READS = new Set([
  // Housekeeping of the client itself.
  'ping', 'request.cancel', 'events.watch', 'runtime.info',
  // The reads of this source.
  'agent.get', 'perspective.all', 'perspective.shapes', 'perspective.modelQuery', 'perspective.subjectClassesOf',
]);
/** Asking for a token, before there is one. Changes nothing in any space. */
const PAIRING = new Set([...READS, 'agent.requestCapability', 'agent.generateJwt']);

/** How often each message went out, and every one that was stopped: for the check and the costs. */
export const traffic = { sent: {} as Record<string, number>, stopped: [] as string[] };

/** For the check: a write by the client itself, and a line that breaks. */
export const trial = { write: undefined as undefined | (() => Promise<unknown>), cut: () => {} };

/** A WebSocket that sends only messages of the given types. */
function guarded(allowed: Set<string>, opened: () => void) {
  return class extends WebSocket {
    constructor(url: string) {
      super(url);
      this.addEventListener('open', opened);
      trial.cut = () => this.close();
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

export interface PropertyShape {
  path: string;
  name?: string;
  datatype?: string;
  node_kind?: string;
  has_value?: string;
  relation_kind?: string;
  class?: string;
  target_class_name?: string;
  writable?: boolean;
  collection?: boolean;
  min_count?: number;
  max_count?: number;
  setter?: object[];
  adder?: object[];
  in?: { value: string; label?: string }[];
}
/** `uri` is the shape's own address, `parents` those of the shapes it says it is one of. */
export interface Shape { name: string; cls: string; uri?: string; parents: string[]; abstract: boolean; properties: PropertyShape[] }
export interface Handle { uuid: string; name: string; sharedUrl?: string; state?: string }
export type Row = Record<string, unknown> & { id: string };
export interface Rows { rows: Row[]; total?: number }
export interface LinkSeen { source: string; predicate: string }

/** Everything the source can ask of an executor. There is no write in it. */
export interface Reader {
  me: string;
  /** The perspectives now, and again whenever one comes, goes or is renamed. */
  spaces(changed: (list: Handle[]) => void): void;
  shapes(uuid: string): Promise<Shape[]>;
  query(uuid: string, cls: string, query: object): Promise<Rows>;
  classesOf(uuid: string, ids: string[]): Promise<Record<string, string[]>>;
  /** Links of a perspective that came or went. */
  watch(uuid: string, seen: (link: LinkSeen) => void): () => void;
  /** Changes may have been missed: the connection was lost and is back. */
  onGap(missed: () => void): void;
  close(): void;
}

export function client(url: string, token: string | undefined, allowed: Set<string>, opened: () => void = () => {}): Ad4mClient {
  return new Ad4mClient(url, token, { webSocketImpl: guarded(allowed, opened) as never, fetchImpl: noFetch });
}

/** Only an address of this machine, or one with TLS: the token goes over this line. */
export function readAddress(text: string): string {
  const url = new URL(/^\w+:\/\//.test(text) ? text : `http://${text}`);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) throw new Error('Use http:// on this machine only, https:// elsewhere');
  return url.origin;
}

export async function connect(url: string, token: string): Promise<Reader> {
  const gaps = new Set<() => void>();
  const gap = () => gaps.forEach((f) => f());
  let before = false;
  const ad4m = client(url, token, READS, () => {
    // After the client's own handler, which asks for its events again first.
    if (before) setTimeout(gap);
    before = true;
  });
  const refused = new Promise<never>((_, no) => ad4m.onAuthFailed((why) => no(new Error(why))));
  const late = new Promise<never>((_, no) => setTimeout(() => no(new Error(`No answer from ${url}`)), 8000));
  let me: string;
  try {
    me = (await Promise.race([ad4m.agent.me(), refused, late])).did;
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
  ad4m.on('query-subscription-update', (e) => { if ((e as { lagged?: boolean }).lagged) gap(); });
  return {
    me,
    spaces(changed) {
      const tell = (list?: { uuid: string; name: string; sharedUrl?: string | null; state?: string | null }[]) => list && changed(list.map(({ uuid, name, sharedUrl, state }) => ({ uuid, name, sharedUrl: sharedUrl ?? undefined, state: state ?? undefined })));
      const all = ad4m.perspective.all();
      all.subscribe((s) => tell(s.value));
      void all.then(tell, (e) => console.warn('perspectives', e));
    },
    async shapes(uuid) {
      return (await (await proxy(uuid)).shapes()).map(({ name, shape }) => {
        const json = shape.toJSON() as { node_shape_uri?: string; target_class: string; parent_shapes?: string[]; abstract?: boolean; properties: PropertyShape[] };
        return { name, cls: json.target_class, uri: json.node_shape_uri, parents: json.parent_shapes ?? [], abstract: Boolean(json.abstract), properties: json.properties };
      });
    },
    async query(uuid, cls, query) {
      const { instances, totalCount } = await ad4m.perspective.modelQuery(uuid, cls, JSON.stringify(query)) as { instances: Row[]; totalCount?: number };
      return { rows: instances, total: totalCount };
    },
    classesOf: (uuid, ids) => ad4m.perspective.subjectClassesOf(uuid, ids),
    watch(uuid, seen) {
      const one = (link: { data: { source: string; predicate?: string | null } }) => seen({ source: link.data.source, predicate: link.data.predicate ?? '' });
      const stop = [
        ad4m.on('link-added', (e) => one(e.link as never), { perspective: uuid }),
        ad4m.on('link-removed', (e) => one(e.link as never), { perspective: uuid }),
        ad4m.on('link-updated', (e) => (one(e.oldLink as never), one(e.newLink as never)), { perspective: uuid }),
      ];
      return () => stop.forEach((f) => f());
    },
    onGap: (missed) => void gaps.add(missed),
    close: () => ad4m.close(),
  };
}

const may = (domain: string, can: string[]) => ({ with: { domain, pointers: ['*'] }, can });
/** Ask the executor's owner for a token that can only read. `finish` takes the code the owner is shown. */
export async function askForAccess(url: string): Promise<{ finish(code: string): Promise<string>; cancel(): void }> {
  const ad4m = client(url, undefined, PAIRING);
  const late = new Promise<never>((_, no) => setTimeout(() => no(new Error(`No answer from ${url}`)), 8000));
  try {
    const request = await Promise.race([
      ad4m.agent.requestCapability({
        appName: 'Coasys Browser',
        appDesc: 'Shows your perspectives and neighbourhoods. Reads only.',
        appDomain: 'browser.coasys.org',
        capabilities: [may('agent', ['READ']), may('perspective', ['READ', 'SUBSCRIBE'])],
      }),
      late,
    ]);
    return {
      finish: async (code) => {
        const token = await ad4m.agent.generateJwt(request, code);
        ad4m.close();
        return token;
      },
      cancel: () => ad4m.close(),
    };
  } catch (e) {
    ad4m.close();
    throw e;
  } finally {
    late.catch(() => {});
  }
}
