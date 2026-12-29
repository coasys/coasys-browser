/**
 * Over what a new place is shared: the link languages this node knows (`runtime.linkLanguageTemplates`), what can be said
 * of each, what somebody has to give it, what was chosen last, and the language of one place made from it.
 *
 * AD4M says of a template its name, its description, its author and the names of its parameters, and no more. So what a
 * language does is said only of those this browser knows; one it never heard of shows what it says of itself, and asks for
 * its parameters under their names.
 */
import type { Way } from '../how/signs';
import type { Rpc } from './rpc';

export const LINKS = { templates: 'runtime.linkLanguageTemplates', info: 'runtime.info', apply: 'language.applyTemplate' };
export interface Template { address: string; name: string; description: string; author: string; params: string[] }
export type { Way };
export interface Known { list: Template[]; /** The link server of this node's universe. */ server: string }
export interface Choice { template: Template; /** What somebody gives it, by the parameter's name. */ values: Record<string, string>; /** A person picked it, here or on an earlier day. */ own?: boolean }

export const SERVER = 'SERVER_URL';
/** What the page fills by itself: the room of the place, its name, and a description that may be left out. */
const FILLED = new Set(['uid', 'UID', 'ROOM_ID', 'name', 'description']);
export const asked = (t: Template): string[] => t.params.filter((p) => !FILLED.has(p));

export function wayOf(t: Pick<Template, 'name' | 'params'>): Way {
  if (t.params.includes(SERVER)) return /server.?link.?language/i.test(t.name) ? 'server' : 'other-server';
  return /perspective.?diff|p-diff|holochain/i.test(t.name) ? 'holochain' : 'unknown';
}
const hostOf = (url: string): string => { try { return new URL(url).host; } catch { return url; } };
/** Whose server it is, as far as the address says. */
export const serverName = (url: string): string => (/(^|\.)coasys\.(app|org|id)$/.test(hostOf(url).replace(/:\d+$/, '')) ? 'Coasys link server' : 'Link server');
/** A language under the name a person reads, with what was given to it. */
export function titleOf(t: Template, values: Record<string, string> = {}): string {
  const way = wayOf(t);
  if (way === 'holochain') return 'Holochain, peer to peer';
  if (way === 'unknown' || way === 'other-server') return t.name || 'A link language without a name';
  const url = values[SERVER] ?? '';
  return url ? `${serverName(url)} (${hostOf(url)})` : 'A link server';
}
/** What it means for who is in the place, in words. Of one that is not known here, nothing is claimed. */
export const MEANS: Record<Way, string> = {
  server: 'Goes through a server: what is written arrives also when the others are away. It is sealed before it leaves, so who runs the server can not read it. They can see who is here and when, and what sets up a call or says who looks at what: that is not sealed.',
  'other-server': 'It asks for the address of a server, so what is written goes through one. What that server can read this browser does not know.',
  holochain: 'Peer to peer: there is no server. Somebody who has what was written has to be online for others to get it. Calls and “who is here” work over it.',
  unknown: 'This browser does not know how this one carries what is written. Ask whoever made it.',
};

export async function known(rpc: Rpc): Promise<Known> {
  const [list, info] = await Promise.all([rpc.call(LINKS.templates), rpc.call(LINKS.info).catch(() => undefined)]);
  const said = (info as { universe?: { linkServer?: string | null } | null } | undefined)?.universe?.linkServer?.trim().replace(/\/+$/, '') ?? '';
  return {
    list: ((list ?? []) as Partial<Template & { possibleTemplateParams?: string[] | null }>[]).flatMap((t) => (t.address ? [{ address: t.address, name: String(t.name ?? ''), description: String(t.description ?? ''), author: String(t.author ?? ''), params: t.possibleTemplateParams ?? [] }] : [])),
    // What is no address of a server is as good as none.
    server: /^https?:\/\/[^/]/i.test(said) ? said : '',
  };
}

// ---- what was chosen last: on this device ----

interface Kept { address?: string; name?: string; /** By the name of the language: a new build of it has another address. */ values: Record<string, Record<string, string>> }
const KEY = 'link-language';
function kept(): Kept {
  try {
    const it = JSON.parse(localStorage.getItem(KEY) ?? '') as Partial<Kept>;
    return { ...it, values: it.values && typeof it.values === 'object' ? it.values : {} };
  } catch {
    return { values: {} };
  }
}
export function keep({ template, values }: Choice, server: string): void {
  const had = kept();
  // The node's own server is not kept: who moves to another node gets that one's.
  const own = Object.fromEntries(Object.entries(values).filter(([k, v]) => v && !(k === SERVER && v === server)));
  try { localStorage.setItem(KEY, JSON.stringify({ address: template.address, name: template.name, values: { ...had.values, [template.name]: own } })); } catch { /* A page without a store forgets. */ }
}
/** What one gives a language to begin with: what was given to it last, and the node's own server. */
export const valuesFor = (t: Template, server: string): Record<string, string> => {
  const last = kept().values[t.name] ?? {};
  return Object.fromEntries(asked(t).map((p) => [p, last[p] ?? (p === SERVER ? server : '')]));
};
/** It can be made with what there is, without somebody saying more. */
const fits = ({ template, values }: Choice): boolean => asked(template).every((p) => values[p]?.trim());
const ORDER: Way[] = ['server', 'other-server', 'holochain', 'unknown'];
/** Those one knows first: the node's own order says nothing, it goes by the address of each. */
export const inOrder = (list: Template[]): Template[] => [...list].sort((a, b) => ORDER.indexOf(wayOf(a)) - ORDER.indexOf(wayOf(b)));
/**
 * The one that was chosen last where the node knows it still. Else the first that needs nothing from anybody: one over a
 * server, when there is an address for it, then Holochain, then the rest.
 */
export function chosen({ list, server }: Known): Choice | undefined {
  const last = kept();
  const own = list.find((t) => t.address === last.address) ?? list.find((t) => t.name && t.name === last.name);
  const of = (template: Template): Choice => ({ template, values: valuesFor(template, server) });
  if (own) return { ...of(own), own: true };
  const all = inOrder(list).map(of);
  return all.find(fits) ?? all[0];
}
/** What is not given and has to be: a text for the person, or nothing. A server left open is the one built into the language. */
export function missing({ template, values }: Choice): string | undefined {
  const url = values[SERVER]?.trim();
  if (url && !/^https?:\/\/[^/\s]+/i.test(url)) return 'The address of the link server begins with http:// or https://';
  const open = asked(template).find((p) => p !== SERVER && !values[p]?.trim());
  return open && `“${titleOf(template, values)}” asks for ${open}`;
}
/** What the language of one place is made with. One that says nothing of its parameters gets what such ones always got. */
export function templateData({ template, values }: Choice, name: string): Record<string, string> {
  const room = crypto.randomUUID();
  const all: Record<string, string> = { uid: room, UID: room, ROOM_ID: room, name, description: `The links of ${name}` };
  if (!template.params.length) return { uid: room, name };
  const given = Object.entries(values).map(([k, v]) => [k, k === SERVER ? v.trim().replace(/\/+$/, '') : v.trim()] as const).filter(([, v]) => v);
  return { ...Object.fromEntries(template.params.filter((p) => p in all).map((p) => [p, all[p]!])), ...Object.fromEntries(given) };
}

/** A link language for one new place, from the one that was chosen: its address. */
export async function linkLanguage(rpc: Rpc, name: string): Promise<string> {
  const it = chosen(await known(rpc));
  if (!it || (!it.own && !fits(it))) throw { code: 501, message: 'this host knows no language to share a space with' };
  const no = missing(it);
  if (no) throw Object.assign(new Error(no), { code: 422 });
  const { address } = (await rpc.call(LINKS.apply, { sourceLanguageHash: it.template.address, templateData: JSON.stringify(templateData(it, name)) })) as { address: string };
  return address;
}

interface Meta { name?: string; templateAppliedParams?: string | null; possibleTemplateParams?: string[] | null }
/** The same in parts, for who draws it (`how/signs.ts`): how it carries what is written, the name of the language, and the server. */
export function overParts(meta: Meta, from?: Meta): { way: Way; name: string; host: string } {
  const url = appliedOf(meta)[SERVER];
  const { name = '', possibleTemplateParams } = from ?? meta;
  const params = possibleTemplateParams ?? [];
  return { way: wayOf({ name, params: typeof url === 'string' && url && !params.includes(SERVER) ? [...params, SERVER] : params }), name, host: typeof url === 'string' && url ? hostOf(url) : '' };
}
const appliedOf = (meta: Meta): Record<string, unknown> => { try { const x = JSON.parse(meta.templateAppliedParams ?? '') as unknown; return x && typeof x === 'object' ? (x as Record<string, unknown>) : {}; } catch { return {}; } };
/**
 * What a place that is shared says of its language, in one sentence. `meta`: of the place's own language, which is named
 * after the place. `from`: of the template it was made from, which says what it is.
 */
export function overOf(meta: Meta, from?: Meta): string {
  const applied = appliedOf(meta);
  const url = typeof applied[SERVER] === 'string' ? (applied[SERVER] as string) : '';
  if (url) return `Shared over a ${serverName(url) === 'Link server' ? 'link server' : serverName(url)}: ${hostOf(url)}.`;
  const name = String((from ?? meta).name ?? '');
  const way = wayOf({ name, params: (from ?? meta).possibleTemplateParams ?? [] });
  if (way === 'holochain') return 'Shared peer to peer with Holochain.';
  if (way === 'server') return 'Shared over a link server: the one built into its link language.';
  const rest = Object.entries(applied).filter(([k]) => !FILLED.has(k)).map(([k, v]) => `${k} ${String(v).slice(0, 80)}`);
  return name ? `Shared over “${name}”${rest.length ? `, with ${rest.join(', ')}` : ''}.` : '';
}
