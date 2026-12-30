/** Who is in a call, from the trees of the call and of who is at it. */
import { part, textOf, type Tree } from '../engine/tree';

/** By the list alone: one that nobody ended is over by then. */
const LONGEST = 12 * 3600_000;
/** One that began just now has somebody in it who is still on the way. */
const JUST = 45_000;

/** `ends`: its record says when it is over. One that does not is there only as long as somebody is known to be in it.
 * Who is in a call: by who is there now, where that is known, and otherwise by its list. */
export function presentIn(call: Tree, list: string, started: string, look: (address: string) => Tree | null, now = Date.now(), ends = true): { who: string[]; sure: boolean } {
  const refs = (g?: Tree | null) => (g?.[3] ?? []).filter((r) => r[0] === 'REF').map((r) => String(r[1]));
  const listed = refs(call[3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === list));
  const at = part(call, 'HERE')?.[1];
  const here = at ? look(String(at)) : null;
  if (!here || part(here, 'PENDING')) return { who: ends && now - Date.parse(textOf(call, started) ?? '') < LONGEST ? listed : [], sure: false };
  const there = refs(here);
  return { who: there.length || !ends || part(here, 'BEEN') || now - Date.parse(textOf(call, started) ?? '') > JUST ? there : listed, sure: true };
}
