/** The files the documents for agents quote (`Quoted` in `web/src/agent/docs.ts`), read with `text`: for the script and for its test. */
export function quoted(text) {
  const named = (path, from, to) => { const s = text(path); return [...s.slice(s.indexOf(from), s.indexOf(to, s.indexOf(from))).matchAll(/^\s+"(\w+)" =>/gm)].map((m) => m[1]); };
  return {
    grammar: text('crates/ui-tree/src/vocab.rs'),
    functions: [...new Set(['today', ...named('crates/we-expr/src/ast.rs', '"filter" =>', '_ =>'), ...named('crates/we-expr/src/functions.rs', '"count" =>', '_ =>'), ...named('crates/engine/src/functions.rs', '"flat" =>', '"spanningForest" =>')])],
    books: text('trees/examples/books.tree'), loans: text('trees/examples/loans.tree'), card: text('trees/fragments/observation-small.tree'),
  };
}
