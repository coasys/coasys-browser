/**
 * This node as a host for other people: how it stands now, in numbers and in sentences, where it can be reached, and the
 * link somebody is invited with. Each takes several calls of the executor; `own.ts` says how that is. Money is only read.
 */
import { CONNECT } from '../app/universe';
import type { Own } from './own';
import type { RpcError } from './rpc';
import { buildHostPicture } from './hostPicture';

type Row = Record<string, unknown>;
/** Vite fills `import.meta.env` on the page. A check that loads this file has neither, and still runs. */
const env = (import.meta as ImportMeta & { env?: { VITE_CONNECT?: string; VITE_PAGE?: string } }).env;
/** The page where an invitation is opened: the one people sign in on. */
const DOOR = CONNECT;
const doorAt = /^https?:/.test(DOOR) ? DOOR : `https://${DOOR}`;
/** Where this browser runs as a page. The program tells it which node to go to. */
const PAGE = env?.VITE_PAGE ?? 'http://127.0.0.1:4177';
const no = (message: string): RpcError => ({ code: 400, message });
const quiet = <T>(p: Promise<unknown>, none: T): Promise<T> => p.then((v) => v as T, () => none);
const LOCAL = /^(localhost|127(\.\d+){3}|\[::1\])$/;
/** An address that leads nowhere from the internet. By how it is written: where a name leads is not known here. */
export function near(name: string): boolean {
  const [a, b] = name.split('.').map(Number);
  return LOCAL.test(name) || !name.includes('.') || /\.(localhost|local|internal|lan|ts\.net)$|\.home\.arpa$/.test(name) || (/^\d+(\.\d+){3}$/.test(name) && (a === 10 || a === 0 || (a === 172 && b > 15 && b < 32) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b > 63 && b < 128)));
}
/** An address others can use: it has to be sealed on the way, and it is the node itself and no page of it. */
export function publicAddress(text: string): string {
  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(text.trim()) ? text.trim().replace(/^wss:/i, 'https:') : `https://${text.trim()}`);
  } catch {
    throw no('This is not an address. One looks like https://host.example:12001');
  }
  if (url.protocol !== 'https:') throw no('It has to begin with https: without it everybody on the way can read along');
  if (url.username || url.password || url.search || url.hash || !/^\/(api\/v1\/ws\/?)?$/.test(url.pathname)) throw no('Only the name and the number of the port, without a path or a password');
  return url.origin;
}

interface Tls { enabled?: boolean; cert_file_path?: string; key_file_path?: string; tls_port?: number }
interface Config { values: { public_origins?: string[]; multi_user_config?: { tls_config?: Tls | null } }; restartPending: boolean; file?: string | null }
const configOf = ({ rpc }: Own) => rpc.call('runtime.config') as Promise<Config>;
const isLocal = (origin: string): boolean => { try { return LOCAL.test(new URL(origin).hostname); } catch { return false; } };
const port = (o: Own): string => new URL(o.rpc.url).port;
/** The one others use is sealed; the plain ones beside it are this computer's own (`setAddress`). */
const others = (c: Config): string | undefined => c.values.public_origins?.find((x) => x.startsWith('https:'));

// ---- where it can be reached ----

interface Checked { address: string; at: number; good: boolean; words: string }
async function reach(o: Own): Promise<Row> {
  const c = await configOf(o);
  const address = others(c);
  const tls = c.values.multi_user_config?.tls_config;
  const last = o.kept.get('reach') as Checked | undefined;
  return {
    address: address ?? null, here: o.rpc.url,
    who: !address ? 'Only programs on this computer' : near(new URL(address).hostname) ? 'People in the same network, not the internet' : 'Everybody on the internet who has the address, when the check says so',
    checked: last && last.address === address ? `${last.words} (${new Date(last.at).toLocaleTimeString()})` : address ? 'Not checked since this page was opened' : null,
    seal: tls?.enabled ? `This host does it, on port ${tls.tls_port ?? 12001}` : address ? 'Something in front of this host: a tunnel or a server you run' : 'Not needed on this computer',
    certificate: tls?.cert_file_path ?? null, waits: c.restartPending, _address: Boolean(address),
  };
}
async function write(o: Own, set: Row, unset: string[] = []): Promise<void> {
  const { refused } = (await o.rpc.call('runtime.setConfig', { set, unset })) as { refused: { key: string; reason: string; detail?: string }[] };
  if (refused.length) throw no(refused[0].detail ?? refused[0].reason);
}
/** As soon as one address is named, no other counts: the ones on this computer are named with it, or its owner is shut out. */
async function setAddress(o: Own, v: Row): Promise<unknown> {
  const text = String(v.address ?? '').trim();
  const address = text && publicAddress(text);
  const own = ['127.0.0.1', 'localhost', '[::1]'].map((h) => `http://${h}:${port(o)}`);
  const sealed = (await configOf(o)).values.multi_user_config?.tls_config?.enabled;
  if (address) await write(o, { public_origins: [address, ...own] });
  else if (sealed) await write(o, { public_origins: own });
  else await write(o, {}, ['public_origins']);
  o.kept.delete('reach');
  return address ? 'Saved. It counts when the host starts again. Then check it.' : 'Saved. When the host starts again, only programs on this computer can sign in to it.';
}
/** The same way a guest goes, and with no key: the node has to answer there over both. */
export async function reachable(address: string, ms = 10_000): Promise<string | undefined> {
  const late = AbortSignal.timeout(ms);
  try {
    const r = await fetch(`${address}/`, { credentials: 'omit', cache: 'no-store', redirect: 'error', signal: late });
    const said = r.ok ? ((await r.json().catch(() => null)) as { name?: string; ws?: string } | null) : null;
    if (!said?.ws || !said.name) return `Something answers there, and it is not a host${r.ok ? '' : ` (${r.status})`}. Is the tunnel or the router pointed at the right port?`;
  } catch {
    return late.aborted ? 'Nothing answers there. Is the port open in the router and the firewall, or the tunnel running?' : 'No answer that can be trusted. Is the name right, is the certificate valid, and does the host run there?';
  }
  return new Promise((done) => {
    const ws = new WebSocket(`${address.replace(/^http/, 'ws')}/api/v1/ws`);
    const end = (words?: string) => (clearTimeout(timer), (ws.onclose = ws.onerror = null), ws.close(), done(words));
    const timer = setTimeout(() => end('Pages are answered, and the line for live data is not. What stands in front of the host has to let WebSocket through.'), ms);
    ws.onopen = () => ws.send(JSON.stringify({ id: 'reach', type: 'host.info', params: {} }));
    ws.onmessage = (m) => String(m.data).includes('"reach"') && end();
    ws.onerror = ws.onclose = () => end('Pages are answered, and the line for live data is not. What stands in front of the host has to let WebSocket through.');
  });
}
async function checkAddress(o: Own): Promise<unknown> {
  const address = others(await configOf(o));
  if (!address) throw no('Name an address first');
  const wrong = await reachable(address);
  const words = wrong ?? (near(new URL(address).hostname) ? 'It answers in this network. From the internet nobody gets there' : 'It answers from this computer. Try it once from elsewhere too, for example with a phone without Wi-Fi');
  o.kept.set('reach', { address, at: Date.now(), good: !wrong, words } satisfies Checked);
  if (wrong) throw no(wrong);
  return words;
}

// ---- an invitation ----

/** What follows the `#` goes to no server, so nobody learns who was invited to which node. */
export const inviteLink = (host: string, secret?: string): string => `${doorAt}/invite#${new URLSearchParams({ host, ...(secret ? { secret } : {}) })}`;
/** What a host makes a secret of: base64url, as `ad4m-custody` reads it, with room for a longer one. */
const SECRET = /^[A-Za-z0-9_-]{1,512}$/;
const webUrl = (text: string): URL | undefined => { try { const u = new URL(text); return /^https?:$/.test(u.protocol) && !u.username && !u.password ? u : undefined; } catch { return undefined; } };
/** Text meant as an invite link, read or not: a web address whose path is `/invite`. */
export const looksLikeInvite = (text: string): boolean => webUrl(text.trim())?.pathname.replace(/\/+$/, '') === '/invite';
/**
 * The host and the secret of an invite link, the inverse of `inviteLink` and of `ad4m host invite create`. Undefined for
 * anything else: the older form with the host in the query (a server would log it), no host or no secret, a host or a
 * secret twice, a host with a password in it, a host that is neither https nor this computer's own.
 */
export function readInvite(text: string): { host: string; secret: string } | undefined {
  const url = webUrl(text.trim());
  if (!url || !looksLikeInvite(url.href) || url.searchParams.has('host') || url.searchParams.has('secret')) return undefined;
  const fragment = new URLSearchParams(url.hash.slice(1));
  // Two of one is no link the host made: which of them it meant can not be told.
  if (fragment.getAll('host').length > 1 || fragment.getAll('secret').length > 1) return undefined;
  const host = webUrl(fragment.get('host') ?? '');
  const secret = fragment.get('secret') ?? '';
  if (!host || !SECRET.test(secret) || (host.protocol !== 'https:' && !LOCAL.test(host.hostname))) return undefined;
  return { host: host.origin, secret };
}
async function invite(o: Own, v: Row): Promise<unknown> {
  const days = v.expiresInDays === undefined || v.expiresInDays === '' ? 7 : Number(v.expiresInDays);
  if (!(Number.isInteger(days) && days >= 1 && days <= 30)) throw no('Choose a whole number of days, from 1 to 30.');
  const address = others(await configOf(o));
  const { secret } = (await o.rpc.call('host.createInvite', { note: v.note || null, expiresInDays: days })) as { secret: string };
  return `${inviteLink(address ?? o.rpc.url, secret)} Copy it now. It isn't shown again. It lets one person join, for ${days} ${days === 1 ? 'day' : 'days'}.${address ? '' : ' It works only on this computer until you give this host an address.'}`;
}
/** An invite as `host.listInvites` answers it: `expiresAt` in seconds. */
interface InviteView { id: string; createdAt: number; expiresAt: number; usedBy?: string | null; revoked: boolean; note?: string | null }
/** One word for where an invite stands, the same as `ad4m host invite list` and WE say it. One with no expiry that can be read is not open. */
export function inviteState(i: InviteView, now = Date.now()): 'Cancelled' | 'Used' | 'Expired' | 'Open' {
  return i.revoked ? 'Cancelled' : i.usedBy ? 'Used' : !Number.isFinite(i.expiresAt) || i.expiresAt * 1000 <= now ? 'Expired' : 'Open';
}
/** A day in words; nothing for a time that can not be read. */
const dateOf = (seconds: number): string => (Number.isFinite(seconds) ? new Date(seconds * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
/** The invites, newest first, in words. A list shows only the title of each (`said`): who it is for and where it stands. Only an open one can be cancelled (`_open`). */
async function invites(o: Own): Promise<Row[]> {
  const all = (await o.rpc.call('host.listInvites')) as InviteView[];
  const now = Date.now();
  return [...all].sort((a, b) => b.createdAt - a.createdAt).map((i) => {
    const state = inviteState(i, now);
    const note = i.note || 'No note';
    const until = dateOf(i.expiresAt);
    return { id: i.id, said: `${note} · ${state === 'Open' ? `Open until ${until}` : state}`, note, state, until, made: dateOf(i.createdAt), _open: state === 'Open' };
  });
}

/** The page in a web browser gets the address and no key: its owner signs in there as anywhere, with an ID this node belongs to. */
async function fromWeb(o: Own): Promise<unknown> {
  const [{ did }, open] = (await Promise.all([o.rpc.call('identity.status'), o.rpc.call('user.multiUserEnabled')])) as [{ did?: string | null }, boolean];
  if (!did && !open) throw no('Nobody could sign in there: this host belongs to no ID, and it is closed for others. Restore your ID here under “Your ID”, to find your own spaces in the page. Or open the host for others and join it, with spaces of their own');
  return `${PAGE}/#node=${o.rpc.url} Open this in a web browser on this computer and press Connect. In the window choose the address ${o.rpc.url}. The browser may ask whether the page may reach programs on this computer: allow it.${did ? '' : ' This host belongs to no ID yet, so you come in as a guest: with spaces of your own, and not those of this app.'}`;
}

// ---- how it stands ----

/** The counters of the executor (`/metrics`), added up over what they are counted for. */
export function counters(text: string): Record<string, number> {
  const sum: Record<string, number> = {};
  for (const [, name, value] of text.matchAll(/^(ad4m_\w+)(?:\{.*\})? ([\d.e+-]+)$/gm)) sum[name] = (sum[name] ?? 0) + Number(value);
  return sum;
}
export const bytes = (n: number): string => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${Math.round(n / 1e6)} MB` : `${Math.max(0, Math.round(n / 1e3))} KB`);
const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;
/** As the executor counts it (`presence.rs`): who was seen in the last ten minutes is here. Same window as WE. */
export const ONLINE_WINDOW_MS = 600_000;
interface User { did: string; email?: string | null; lastSeen?: string | null; perspectiveCount: number; remainingCredits: string; freeAccess: boolean }
interface Tenant { tenantId: string; didScid: string; state: string }
interface Policy { signup: 'anyone' | 'by_invite' | 'no_one'; maxTenants?: number | null; display: { name: string }; choiceNeeded: boolean }
/** What the program around this page measures of the node's process. A web page can not. */
export interface Load { memory?: number; processor?: number; free?: number; data?: number; since?: number }
/** What the executor calls a host nobody gave a name. */
const NAMELESS = 'This executor';
const WHO = { anyone: 'Everybody who has the address may join', by_invite: 'Who has an invite may join', no_one: 'Nobody new may join' };

async function host(o: Own): Promise<Row> {
  const { rpc, kept } = o;
  const [on, policy, config] = (await Promise.all([rpc.call('user.multiUserEnabled'), rpc.call('host.policy'), configOf(o)])) as [boolean, Policy, Config];
  const [tenants, users, invites, log, free, rates, spaces, wallet, tail, text, load] = await Promise.all([
    quiet<Tenant[]>(rpc.call('host.tenants'), []), quiet<User[]>(rpc.call('user.list'), []), quiet<{ expiresAt: number; usedBy?: string | null; revoked: boolean }[]>(rpc.call('host.listInvites'), []),
    quiet<{ cost: number; timestamp: string }[]>(rpc.call('runtime.computeLog', { limit: 1000 }), []), quiet<boolean | null>(rpc.call('runtime.freeHostingEnabled'), null), quiet<unknown[]>(rpc.call('runtime.hostRates'), []),
    quiet<{ sharedUrl?: string | null; owners?: string[] | null }[]>(rpc.call('perspective.all'), []), quiet<{ joined?: boolean } | null>(rpc.call('runtime.unytStatus'), null), quiet<{ lines: string[] }>(rpc.call('runtime.logTail', { lines: 400 }), { lines: [] }),
    quiet<string>(rpc.text('/metrics'), ''), quiet<Load>(o.load?.() ?? Promise.resolve({}), {}),
  ]);
  // Those of guests are in the list too, for the operator.
  const { did } = (await quiet<{ did?: string }>(rpc.call('user.currentSession'), {}));
  const mine = spaces.filter((s) => !s.owners?.length || s.owners.includes(did ?? ''));
  const now = Date.now();
  const c = counters(text);
  const before = kept.get('counted') as { at: number; c: Record<string, number>; rate: Row } | undefined;
  /** What was done in a minute, between two looks at least four seconds apart. */
  let rate = before?.rate ?? {};
  if (!before || now - before.at > 4000) {
    const each = (k: string) => (before ? Math.max(0, Math.round(((c[k] ?? 0) - (before.c[k] ?? 0)) / ((now - before.at) / 60_000))) : undefined);
    rate = { asked: each('ad4m_perspective_queries_total'), written: each('ad4m_perspective_links_added_total') };
    kept.set('counted', { at: now, c, rate });
  }
  const address = others(config);
  const last = kept.get('reach') as Checked | undefined;
  const good = last?.address === address ? last?.good : undefined;
  const active = tenants.filter((t) => t.state === 'active');
  const waiting = tenants.filter((t) => t.state === 'pending' || t.state === 'held');
  const online = users.filter((u) => u.lastSeen && now - Date.parse(u.lastSeen) < ONLINE_WINDOW_MS);
  const open = invites.filter((i) => !i.revoked && !i.usedBy && i.expiresAt * 1000 > now);
  const tls = config.values.multi_user_config?.tls_config?.enabled === true;
  const day = log.filter((l) => now - Date.parse(l.timestamp) < 86_400_000);
  const cost = (l: { cost: number }[]) => Math.round(l.reduce((s, x) => s + x.cost, 0) * 100) / 100;
  const wrong = tail.lines.filter((l) => /\bERROR\b/.test(l));

  const named = policy.display.name === NAMELESS ? '' : policy.display.name;
  const problems: { text: string; go: string }[] = [];
  const say = (is: boolean, text: string, go: string) => is && problems.push({ text, go });
  say(config.restartPending, 'A change waits: it counts when the host starts again.', 'Runtime');
  say(on && !address && policy.signup !== 'no_one', 'People may join, and only programs on this computer can reach this host. Give it an address.', 'Reach');
  say(tls && !config.values.public_origins?.length, 'The host seals its line itself and has no address set. Nobody can sign in this way, you neither.', 'Reach');
  say(Boolean(config.values.public_origins?.length) && !config.values.public_origins!.some((x) => { try { return x.startsWith('http:') && isLocal(x) && new URL(x).port === port(o); } catch { return false; } }), 'The address does not cover this computer any more: a page in your own browser can not sign in. Save the address again.', 'Reach');
  say(good === false, `The last check of the address failed. ${last?.words ?? ''}`, 'Reach');
  say(policy.maxTenants !== null && policy.maxTenants !== undefined && active.length >= policy.maxTenants, 'It is full: nobody new gets in.', 'Policy');
  say(on && free === false && !rates.length, 'Guests are to pay, and there are no prices.', 'Hosting');
  say(on && free === false && !wallet?.joined, 'Guests are to pay, and this host has no wallet to be paid into.', 'Wallet');
  for (const u of free === false ? users.filter((u) => !u.freeAccess && Number(u.remainingCredits) <= 0) : []) say(true, `${u.email || short(u.did)} has no credits left.`, 'Account');
  say(load.free !== undefined && load.free < 2e9, `Only ${bytes(load.free ?? 0)} are free on the disk.`, 'Runtime');
  say(wrong.length > 0, `The log has ${many(wrong.length, 'error')} in its last ${tail.lines.length} lines.`, 'Log');

  const minute = (n: unknown) => (n === undefined ? 'measuring' : `${String(n)} a minute`);
  const numbers = [
    { key: 'people', what: 'People', value: String(active.length), note: [`${online.length} here now`, waiting.length ? `${waiting.length} waiting` : '', policy.maxTenants ? `at most ${policy.maxTenants}` : 'no limit'].filter(Boolean).join(', '), go: 'Tenant' },
    { key: 'invites', what: 'Invites', value: String(open.length), note: open.length ? 'open, not used yet' : 'none open', go: 'Invite' },
    { key: 'spaces', what: 'Spaces', value: String(c.ad4m_perspectives_open ?? spaces.length), note: users.length ? `${users.reduce((s, u) => s + u.perspectiveCount, 0)} of guests, ${mine.length} yours` : `${mine.filter((s) => s.sharedUrl).length} of them shared`, go: 'Perspective' },
    { key: 'load', what: 'Processor', value: load.processor === undefined ? '–' : `${load.processor} %`, note: load.processor !== undefined ? 'of one core' : load.memory === undefined ? 'only the app itself can measure it' : 'measuring', go: '' },
    { key: 'memory', what: 'Memory', value: load.memory === undefined ? '–' : bytes(load.memory), note: load.memory === undefined ? 'only the app itself can measure it' : 'taken by the host', go: '' },
    { key: 'disk', what: 'Disk', value: load.data === undefined ? (c.ad4m_perspective_store_bytes === undefined ? '–' : bytes(c.ad4m_perspective_store_bytes)) : bytes(load.data), note: load.free === undefined ? 'taken by the spaces' : `${bytes(load.free)} free`, go: '' },
    { key: 'asked', what: 'Questions', value: String(c.ad4m_perspective_queries_total ?? '–'), note: `answered since it started, ${minute(rate.asked)}`, go: '' },
    { key: 'written', what: 'Written', value: String(c.ad4m_perspective_links_added_total ?? '–'), note: `statements since it started, ${minute(rate.written)}`, go: '' },
    { key: 'earned', what: 'Earned', value: free ? 'nothing' : `${cost(log)} HOT`, note: free ? 'hosting is free' : free === null ? 'it is not known if it is free' : `counted for guests, ${cost(day)} in the last day`, go: 'Used' },
  ];
  const steps = [
    { what: 'Let people have accounts here', done: on, note: on ? 'It is on' : 'Without this nobody else can use the host', go: 'Policy' },
    { what: 'Choose who may join', done: on && !policy.choiceNeeded, note: policy.choiceNeeded ? 'Nobody, until you choose' : WHO[policy.signup], go: 'Policy' },
    { what: 'Give it a name', done: Boolean(named), note: named || 'A guest reads it before joining', go: 'Policy' },
    { what: 'Give it an address', done: Boolean(address), note: address ?? 'Not needed for programs on this computer', go: 'Reach' },
    { what: 'Check the address', done: good === true, note: last && last.address === address ? last.words : 'As a guest would come', go: 'Reach' },
  ];
  return {
    on, state: on ? 'on' : 'off', name: named || 'No name yet', who: on ? WHO[policy.signup] : 'Nobody else can use this host', address: address ?? 'no address for others', here: rpc.url,
    since: load.since ? new Date(load.since).toLocaleString() : null,
    pay: free ? 'Free for guests' : free === null ? null : `Guests pay by use, ${many(rates.length, 'price')} set`,
    numbers, problems, steps, ready: steps.every((s) => s.done),
    people: users.map((u) => ({ name: u.email || short(u.did), here: online.includes(u), note: `${many(u.perspectiveCount, 'space')}, ${u.lastSeen ? `seen ${new Date(u.lastSeen).toLocaleString()}` : 'not seen yet'}${free === false ? `, ${u.freeAccess ? 'free' : `${u.remainingCredits} credits`}` : ''}` })),
    _on: on, _off: !on,
  };
}
const short = (did: string): string => (did.length > 28 ? `${did.slice(0, 18)}…${did.slice(-6)}` : did);

/** The host-mode pages, as one row. The trees say the sentences; this is the numbers. */
function hostScreen(o: Own): Promise<Row> {
  return buildHostPicture((type, params) => o.rpc.call(type, params ?? {}));
}

export const HOST_READS = { host, reach, hostScreen, invites };
export const HOST_DEEDS = { setAddress, checkAddress, invite, fromWeb };
