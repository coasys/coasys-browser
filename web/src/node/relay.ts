/**
 * A relay for calls: a server that passes on sound and picture when two networks let nothing through directly (TURN). The node
 * keeps it in one setting, `sfu_ice_servers`, a list of servers with what they ask for. Here it is a thing with an address, a
 * name and a password. The password goes from the field into that setting and nowhere else: what is read here for the trees
 * has none in it, no answer and no mistake says it, and to try a relay it is read from the node again.
 */
import type { Own } from './own';
import type { RpcError } from './rpc';

type Row = Record<string, unknown>;
interface Server { urls: string[]; username?: string; credential?: string; secret?: string }
interface Config { values: { sfu_ice_servers?: Server[] | null }; file?: string | null; restartPending: boolean }
const no = (message: string): RpcError => ({ code: 400, message });
const KEY = 'sfu_ice_servers';
const relays = (s: Server): boolean => s.urls.some((u) => /^turns?:/i.test(u));
const idOf = (s: Server): string => s.urls.join(' ');
const config = async (o: Own): Promise<Config> => (await o.rpc.call('runtime.config')) as Config;

/** What somebody types as an address, in the form the browser takes: over both ways of the net when they name none. */
export function relayUrls(text: string): string[] {
  const said = text.trim().replace(/^(turns?):\/\//i, '$1:');
  const m = /^(?:(turns?):)?(\[[0-9a-f:]+\]|[a-z0-9.-]+)(?::(\d{1,5}))?(?:\?transport=(udp|tcp))?$/i.exec(said);
  if (!m || (m[3] && !(Number(m[3]) > 0 && Number(m[3]) < 65536))) throw no('This is no address of a relay. It looks like turn.example.org or turn.example.org:3478, without a name or a password in it');
  const [, scheme, host, port, way] = m;
  const sealed = scheme ? scheme.toLowerCase() === 'turns' : ['443', '5349'].includes(port ?? '');
  const at = `${sealed ? 'turns' : 'turn'}:${host.toLowerCase()}:${port ?? (sealed ? 5349 : 3478)}`;
  return way || sealed ? [`${at}?transport=${(way ?? 'tcp').toLowerCase()}`] : [`${at}?transport=udp`, `${at}?transport=tcp`];
}
const short = (s: Server): string => [...new Set(s.urls.map((u) => u.replace(/\?.*$/, '')))].join(', ');

export async function relayRows(o: Own): Promise<Row[]> {
  const c = await config(o);
  return (c.values[KEY] ?? []).filter(relays).map((s) => ({
    id: idOf(s), address: short(s), name: s.username ?? null, password: s.credential || s.secret ? 'kept by the node' : 'none',
    for: s.secret ? 'The node makes a name and a password from it for each person, good for one day' : null,
    counts: c.restartPending ? 'When the node starts again' : 'Now', _waits: c.restartPending,
  }));
}

async function write(o: Own, list: Server[]): Promise<void> {
  const { refused } = (await o.rpc.call('runtime.setConfig', list.length ? { set: { [KEY]: list } } : { unset: [KEY] }).catch((e: RpcError) => {
    throw e.code === 409 ? no('This node was started without a file for its settings, so there is nothing to write to') : e;
  })) as { refused: { reason: string }[] };
  // Without the node's own words: they are about the value.
  if (refused.length) throw no(({ 'local-only': 'Only at the computer the node runs on this can be changed', 'pinned-by-config': 'The way this node is started has its relay in it, and that counts' } as Record<string, string>)[refused[0].reason] ?? 'The node does not take this relay. Is the address right?');
}
export async function addRelay(o: Own, v: Row): Promise<unknown> {
  const urls = relayUrls(String(v.address ?? ''));
  const [name, password] = [String(v.name ?? '').trim(), String(v.password ?? '').trim()];
  if (!password) throw no('A relay asks for a password');
  const had = (await config(o)).values[KEY] ?? [];
  const next: Server = { urls, ...(name ? { username: name, credential: password } : { secret: password }) };
  await write(o, [...had.filter((s) => idOf(s) !== idOf(next)), next]);
  return 'Saved. Try it now. It counts for calls when the node starts again.';
}
export async function removeRelay(o: Own, _v: Row, row?: Row): Promise<unknown> {
  const had = (await config(o)).values[KEY] ?? [];
  await write(o, had.filter((s) => idOf(s) !== row!.id));
  return 'Removed. It counts when the node starts again.';
}

/** What a relay with a shared password takes: a name with an end in it, and a word made from both, as the node makes them. */
export async function minted(secret: string, now = Date.now()): Promise<{ username: string; credential: string }> {
  const username = `${Math.floor(now / 1000) + 600}:try`;
  const text = (s: string) => new TextEncoder().encode(s);
  const key = await crypto.subtle.importKey('raw', text(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  return { username, credential: btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, text(username))))) };
}
/** Two ends in this page that may only meet over the relay. `answered`: it gave them a place. `passed`: a word went through. */
export async function overRelay(server: RTCIceServer, ms = 9000): Promise<{ answered: number; passed: boolean; codes: number[] }> {
  const from = performance.now();
  const ends = [0, 1].map(() => new RTCPeerConnection({ iceServers: [server], iceTransportPolicy: 'relay' }));
  const [a, b] = ends;
  const out = { answered: 0, passed: false, codes: [] as number[] };
  let stop = () => {};
  const over = new Promise<void>((ok) => (stop = ok));
  const timer = setTimeout(() => stop(), ms);
  let ended = 0;
  ends.forEach((end, i) => {
    end.onicecandidateerror = (e) => void out.codes.push(e.errorCode);
    end.onicecandidate = ({ candidate }) => {
      if (candidate?.candidate) (out.answered ||= Math.max(1, Math.round(performance.now() - from))), void ends[1 - i].addIceCandidate(candidate).catch(() => {});
      // Both have looked everywhere, and there is no place: nothing more will come.
      else if (++ended >= 2 && !out.answered) stop();
    };
  });
  b.ondatachannel = ({ channel }) => (channel.onmessage = () => ((out.passed = true), stop()));
  const line = a.createDataChannel('try');
  line.onopen = () => line.send('1');
  try {
    await a.setLocalDescription(await a.createOffer());
    await b.setRemoteDescription(a.localDescription!);
    await b.setLocalDescription(await b.createAnswer());
    await a.setRemoteDescription(b.localDescription!);
    await over;
  } finally {
    clearTimeout(timer);
    for (const end of ends) end.close();
  }
  return out;
}
export function relayWords({ answered, passed, codes }: Awaited<ReturnType<typeof overRelay>>): { good: boolean; words: string } {
  if (passed) return { good: true, words: `It works: it took the name and the password, and a test went through it (${(answered / 1000).toFixed(1)} s)` };
  if (answered) return { good: true, words: 'It answered and took the name and the password. The test through it did not come back, which some relays do not allow from one computer: the first call shows it' };
  if (codes.some((c) => [400, 401, 403, 431, 438, 441].includes(c))) return { good: false, words: 'It answered and did not take the name or the password' };
  if (codes.some((c) => c === 486 || c === 508)) return { good: false, words: 'It answered and has no room at the moment' };
  return { good: false, words: 'It did not answer. Is the address right, and does this network let the way there through?' };
}
export async function tryRelay(o: Own, _v: Row, row?: Row): Promise<unknown> {
  const s = ((await config(o)).values[KEY] ?? []).find((x) => idOf(x) === row!.id);
  if (!s) throw no('This relay is not there any more');
  const { good, words } = relayWords(await overRelay({ urls: s.urls, ...(s.secret ? await minted(s.secret) : { username: s.username ?? '', credential: s.credential ?? '' }) }));
  if (!good) throw no(words);
  return words;
}
export const RELAY_READS = { relays: relayRows };
export const RELAY_DEEDS = { addRelay, removeRelay, tryRelay };
