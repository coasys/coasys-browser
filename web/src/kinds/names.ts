/** What a node of a data tree is called and which colour it has. By its fields and kind, not by where it came from. */
import { part, textOf, type Tree } from '../engine/tree';

export const TITLES = ['NAME', 'title', 'name', 'commonName', 'question', 'statement', 'text', 'answer', 'status', 'altText', 'label', 'body', 'content'];

/** Values can be whole pictures. */
export const clip = (s: string, most: number): string => (s.length > most ? `${s.slice(0, most)}…` : s);

/** A field as text: its value, or the values of a list. */
export function shown(field: Tree): string {
  if (field[1] !== null) return String(field[1]);
  return field[3].filter((v) => v[0] === 'VALUE' && v[1] !== null).map((v) => String(v[1])).join(', ');
}
/** Why there is nothing, or not yet. */
export function waiting(t: Tree): string | undefined {
  const no = part(t, 'REFUSAL') ?? (t[0] === 'REFUSAL' ? t : undefined);
  if (no) return textOf(no, 'WHAT') ?? 'not available';
  return part(t, 'PENDING') ? 'loading' : undefined;
}

const isDid = (s: string): boolean => /^did:\S+$/.test(s);
/**
 * What a person is called. A name is what somebody says about themselves, so where another one here says the same
 * the DID stands beside it, as it does where there is no name. `open` reads what is known of a DID.
 */
export function whoIs(did: string, open: (did: string) => Tree | null, me?: string): string {
  if (did === me) return 'You';
  return isDid(did) ? titleOf(open(did) ?? ['RECORD', did, false, []]) : plainly(did);
}

export function titleOf(t: Tree): string {
  if (t[0] === 'RECORD' && isDid(String(t[1]))) {
    const [name, did] = [textOf(t, 'NAME'), plainly(String(t[1]))];
    return !name ? did : part(t, 'ALIKE') ? `${name} · ${did}` : name;
  }
  for (const f of TITLES) {
    const s = textOf(t, f);
    if (s) return clip(s, 120);
  }
  // None of the usual names: the first text there is.
  const text = t[0] === 'RECORD' && t[3].find((f) => !ABOUT.includes(f[0]) && typeof f[1] === 'string' && !f[2] && f[1]);
  return text ? clip(String(text[1]), 120) : String(t[1] ?? t[0]);
}
/** What a tree says about a record and is not a field of it. */
export const ABOUT = ['OF', 'BY', 'AT', 'CAN', 'LAST', 'REFUSAL', 'PENDING', 'SENDING', 'GROUP', 'RUN', 'PLACES', 'PROOF', 'HERE', 'PICTURE', 'ALIKE', 'ICON', 'COVER', 'MADE_WITH', 'SHOWS', 'TRANSCRIPT', 'BOT_OF'];

const TIME = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** A time and an agent as somebody reads them. */
export function plainly(s: string): string {
  if (/^\d{4}-\d\d-\d\dT[\d:.]+Z?$/.test(s)) return TIME.format(new Date(s));
  return /^did:\S{30,}$/.test(s) ? `${s.slice(0, 12)}…${s.slice(-6)}` : s;
}

/** `DiscussionTopic` as words. */
export const words = (s: string): string => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/ Block$/, '');

export function hueOf(s: string): number {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}
/** The name of a flow, as people read it: a name in AD4M is one word. */
export const flowWords = (name: string): string => name.replace(/(?<=\p{Ll})\p{Lu}(?=\p{Ll})/gu, (c) => ` ${c.toLowerCase()}`);
