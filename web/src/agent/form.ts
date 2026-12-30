/**
 * The text form of a view, in words, for whoever writes one: the agent of this page (`words.ts`) and every other agent, over the
 * documents a node serves (`docs.ts`).
 */

/** How a view is written, a line for each thing one has to know. */
export const FORM = [
  'ASK ( NAME books, OF ( VALUE Book ), ORDER ( OBJECT ( ENTRY ( NAME lastRead, VALUE asc ) ) ) ) on a component loads all things; below it they are <local/books>. asc puts the earliest first, and those without a value at the front or the end: say it with IF.',
  'EACH has ITEMS, AS and one component. A field of the item is <book/title>, its address <book/id>.',
  'A value is VALUE "text", VALUE 5, VALUE true, VALUE <book/title>, or EXPR "…" with an expression.',
  'An expression uses dots: book.title, local.books, a ? b : c, && || ! == <, and `words ${book.title}`. Lists: local.books.filter(b, b.lastRead != null), .map(b, …), .exists(b, …), count(list). Dates are texts like 2026-12-31 and compare with <. today({ days: 0 }) is today, today({ days: 7 }) in a week. There is no other date function.',
  'TEXT "words" or TEXT <book/title> or TEXT ( EXPR "…" ) is text inside a component.',
  'A press: ON ( EVENT click ) with DO and in it SEND ( OP record.update, ARGS ( ARG Book, ARG <book/id>, ARG ( OBJECT ( ENTRY ( NAME lastRead, EXPR "today({ days: 0 })" ) ) ) ) ). Also record.create ( kind, object ) and record.delete ( kind, id ). There is nothing else to send. VALUE null empties a field: only for a button whose words say that.',
];

/** The words of a view, from the engine's own list (`crates/ui-tree/src/vocab.rs`): name and what is said beside it. */
export function wordsOf(source: string): string {
  const view = source.slice(source.indexOf('// Definition'), source.indexOf('/// Data trees and the port'));
  const out: string[] = [];
  let note: string[] = [];
  for (const line of view.split('\n')) {
    const about = /^\/\/\/ ?\+? ?(.*)$/.exec(line);
    const head = /^\/\/ (.*)$/.exec(line);
    const word = /^pub const \w+: &str = "([^"]+)"/.exec(line);
    if (about) note.push(about[1]);
    else if (word) (out.push(note.length ? `${word[1]}: ${note.join(' ')}` : word[1]), (note = []));
    else if (head && !note.length) out.push(`# ${head[1]}`);
    else note = [];
  }
  // Those without a sentence stand in one line.
  return out.reduce<string[]>((all, l) => { const last = all.at(-1); if (last && /^[A-Z_, ]+$/.test(l) && /^[A-Z_, ]+$/.test(last)) all[all.length - 1] = `${last}, ${l}`; else all.push(l); return all; }, []).join('\n');
}
