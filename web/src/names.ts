/** What a node of a data tree is called and which colour it has. By its fields and kind, not by where it came from. */
import { textOf, type Tree } from './engine';

const TITLES = ['NAME', 'title', 'name', 'commonName', 'question', 'statement', 'text', 'answer', 'status', 'altText'];

export function titleOf(t: Tree): string {
  for (const f of TITLES) {
    const s = textOf(t, f);
    if (s) return s;
  }
  return String(t[1] ?? t[0]);
}

/** `DiscussionTopic` as words. */
export const words = (s: string): string => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/ Block$/, '');

export function hueOf(s: string): number {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}
