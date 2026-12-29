/**
 * A link to one thing, or to the DNA of a place, and where one was. The link names a shared place by its address and a thing in it, in the fragment of the
 * page's own address: no server sees it, and no token is in it. It is taken out of the address bar at once and kept for the tab, so
 * that it is still there after a sign-in. After a reload one stands where one was, with the same thing chosen.
 */
import './goto.css';
import { el } from './panel';

/** `to`: the address of the place. `thing`: of the thing in it. `dna`: instead of one, the other side of the place, at this word of it. */
export interface Link { to: string; thing?: string; dna?: string }

export const linkFor = (page: string, { to, thing, dna }: Link): string => `${page}#${new URLSearchParams(dna === undefined ? { to, thing: thing ?? '' } : { to, dna })}`;
/** The link in a fragment, and what else the fragment holds. Only a shared place can be led to. */
export function readLink(fragment: string): { link?: Link; rest: string } {
  const all = new URLSearchParams(fragment.replace(/^#/, ''));
  const [to, thing, dna] = [all.get('to') ?? '', all.get('thing') ?? '', all.get('dna') ?? undefined];
  if (!all.has('to')) return { rest: fragment };
  for (const k of ['to', 'thing', 'dna']) all.delete(k);
  const rest = all.size ? `#${all}` : '';
  if (!/^neighbourhood:\/\/[\w.-]{8,200}$/.test(to)) return { rest };
  if (thing && thing.length < 2000) return { link: { to, thing }, rest };
  return dna !== undefined && dna.length < 2000 ? { link: { to, dna }, rest } : { rest };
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
export function askToJoin(address: string): Promise<boolean> {
  const box = el('dialog', 'goto') as HTMLDialogElement;
  const button = (name: string, text: string): HTMLButtonElement => { const b = el('button', name, text); b.type = 'button'; return b; };
  const [yes, no] = [button('yes', 'Join and go there'), button('no', 'Not now')];
  const row = el('div', 'row');
  row.append(no, yes);
  box.setAttribute('aria-label', 'A link to a place you are not in');
  box.append(el('h2', '', 'This link leads into a place you are not in'), el('p', '', 'Join it, and you are taken to what was sent. In a shared place, what you write is seen by all who are in it.'), el('p', 'address', address), row);
  document.body.append(box);
  return new Promise((done) => {
    yes.onclick = () => box.close('yes');
    no.onclick = () => box.close();
    box.onclose = () => { box.remove(); done(box.returnValue === 'yes'); };
    box.showModal();
    no.focus();
  });
}
