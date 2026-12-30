/**
 * A link to a place, to one thing in it or to its DNA, and where one was. The link names a shared place by its address and a thing in it, in the fragment of the
 * page's own address: no server sees it, and no token is in it. It is taken out of the address bar at once and kept for the tab, so
 * that it is still there after a sign-in. After a reload one stands where one was, with the same thing chosen.
 */
import './goto.css';
import { el } from '../panels/panel';
import { PAGE } from '../app/universe';

/** `to`: the address of the place. `thing`: of the thing in it. `dna`: instead of one, the other side of the place, at this word of it. With neither it leads to the place. */
export interface Link { to: string; thing?: string; dna?: string }

export const linkFor = (page: string, { to, thing, dna }: Link): string => `${page}#${new URLSearchParams(dna !== undefined ? { to, dna } : thing ? { to, thing } : { to })}`;

const APP = `${PAGE}/`;
/** The page a link for somebody else begins with: this one, where others can open it. The program's page and one of this computer they can not. */
export function pageFor(at: Pick<Location, 'protocol' | 'hostname' | 'origin' | 'pathname'> | undefined = globalThis.location): string {
  const own = at && /^https?:$/.test(at.protocol) && !/^(localhost|.*\.localhost|127\.[\d.]+|0\.0\.0\.0|\[::1?\])$/.test(at.hostname) && !(import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV;
  return own ? at.origin + at.pathname : APP;
}
/** A link to give to somebody else. */
export const appLink = (link: Link): string => linkFor(pageFor(), link);
/** The address of a place in what somebody pasted: a link of the app, or the address itself. */
export function addressIn(pasted: string): string {
  const text = pasted.trim();
  const at = text.indexOf('#');
  return (at < 0 ? undefined : readLink(text.slice(at)).link?.to) ?? text;
}
/** The link in a fragment, and what else the fragment holds. Only a shared place can be led to. */
export function readLink(fragment: string): { link?: Link; rest: string } {
  const all = new URLSearchParams(fragment.replace(/^#/, ''));
  const [to, thing, dna] = [all.get('to') ?? '', all.get('thing') ?? '', all.get('dna') ?? undefined];
  if (!all.has('to')) return { rest: fragment };
  for (const k of ['to', 'thing', 'dna']) all.delete(k);
  const rest = all.size ? `#${all}` : '';
  if (!/^neighbourhood:\/\/[\w.-]{8,200}$/.test(to)) return { rest };
  if (thing) return thing.length < 2000 ? { link: { to, thing }, rest } : { rest };
  if (dna === undefined) return { link: { to }, rest };
  return dna.length < 2000 ? { link: { to, dna }, rest } : { rest };
}

const WANTED = 'goto';
const WHERE = 'where';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
function read<T>(store: Store, key: string): T | undefined {
  try {
    return (JSON.parse(store.getItem(key) ?? 'null') as T | null) ?? undefined;
  } catch {
    return undefined;
  }
}

/** The link this tab was opened with and has not followed yet. */
export const wanted = (store: Store): Link | undefined => read<Link>(store, WANTED);
export const followed = (store: Store): void => store.removeItem(WANTED);
/** Takes the link out of the address bar, when there is one there, and keeps it. */
export function takeLink(store: Store, at: Pick<Location, 'hash' | 'pathname' | 'search'> = location): Link | undefined {
  const { link, rest } = readLink(at.hash);
  if (rest !== at.hash) history.replaceState(null, '', at.pathname + at.search + rest);
  if (link) store.setItem(WANTED, JSON.stringify(link));
  return link;
}

/** Where one is as the page is left, for after a reload. */
export const keepWhere = (store: Store, was: unknown): void => store.setItem(WHERE, JSON.stringify(was));
export const forgetWhere = (store: Store): void => store.removeItem(WHERE);
export const whereWas = <T>(store: Store): T | undefined => read<T>(store, WHERE);

/** Somebody who is not in the place is asked before anything is done. */
export function askToJoin({ to, thing, dna }: Link): Promise<boolean> {
  const then = thing || dna !== undefined ? 'Join it, and you are taken to what was sent.' : 'Join it, and you are in it.';
  const box = el('dialog', 'goto') as HTMLDialogElement;
  const button = (name: string, text: string): HTMLButtonElement => { const b = el('button', name, text); b.type = 'button'; return b; };
  const [yes, no] = [button('yes', 'Join and go there'), button('no', 'Not now')];
  const row = el('div', 'row');
  row.append(no, yes);
  box.setAttribute('aria-label', 'A link to a place you are not in');
  box.append(el('h2', '', 'This link leads into a place you are not in'), el('p', '', `${then} In a shared place, what you write is seen by all who are in it.`), el('p', 'address', to), row);
  document.body.append(box);
  return new Promise((done) => {
    yes.onclick = () => box.close('yes');
    no.onclick = () => box.close();
    box.onclose = () => { box.remove(); done(box.returnValue === 'yes'); };
    box.showModal();
    no.focus();
  });
}
