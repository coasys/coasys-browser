/**
 * What the engine can not know is wrong: a view that reads a field the kind has not, asks for a kind that is not here, or
 * sends one that does not exist, is drawn without a word and stays empty. For whoever writes one it is said here.
 */
import { textOf, type Tree } from '../engine/tree';

/** By kind, the names of its fields. */
export type Fields = Map<string, Set<string>>;
const ALWAYS = new Set(['id', 'at', 'by', 'author', 'createdAt', 'updatedAt', 'timestamp']);
const LISTS = 'filter|map|exists|all|sort|sortBy|flatMap';
const word = (t: Tree | undefined): string => (t ? String(t[1] ?? textOf(t, 'VALUE') ?? '') : '');

export function lint(view: Tree, kinds: Fields): string[] {
  const out = new Set<string>();
  const known = (kind: string) => { if (!kinds.has(kind)) out.add(`There is no kind ${kind} here. The kinds are ${[...kinds.keys()].join(', ') || 'none'}`); return kinds.has(kind); };
  const field = (kind: string, name: string) => {
    if (kinds.has(kind) && !ALWAYS.has(name) && !kinds.get(kind)!.has(name)) out.add(`${kind} has no field “${name}”. It has ${[...kinds.get(kind)!].join(', ')}. Use one of these, or add it with a shape proposal`);
  };
  for (const f of view[3]) if (f[0] === 'FOR') known(String(f[1] ?? ''));

  /** `lists`: names under local that hold things of a kind. `ones`: names that are one thing of a kind. */
  const walk = (t: Tree, lists: Map<string, string>, ones: Map<string, string>): void => {
    const asks = t[3].filter((c) => c[0] === 'ASK');
    if (asks.length) {
      lists = new Map(lists);
      for (const a of asks) {
        const kind = word(a[3].find((c) => c[0] === 'OF'));
        const name = textOf(a, 'NAME') ?? '';
        if (kind && known(kind)) lists.set(name, kind);
        for (const part of ['ORDER', 'WHERE']) for (const o of a[3].filter((c) => c[0] === part)) for (const e of o[3][0]?.[3] ?? []) { const n = textOf(e, 'NAME'); if (kind && n && !/^(AND|OR|NOT)$/.test(n)) field(kind, n); }
      }
    }
    if (t[0] === 'EACH' || t[0] === 'ONE') {
      const items = t[3].find((c) => c[0] === 'ITEMS');
      const text = items ? (items[2] ? String(items[1]).replaceAll('/', '.') : JSON.stringify(items)) : '';
      const of = [...text.matchAll(/local[./](\w+)/g)].map((m) => m[1]).find((n) => lists.has(n));
      const name = textOf(t, 'AS') ?? 'item';
      ones = new Map(ones);
      // A list made into something else is not a list of things any more.
      if (of && !/\.(map|flatMap)\(|\bkeys\(|\bpick\(/.test(text)) ones.set(name, lists.get(of)!);
      else ones.delete(name);
    }
    // Holes: <plant/name>.
    if (t[2] && typeof t[1] === 'string') { const [name, f] = t[1].split('/'); if (f && ones.has(name)) field(ones.get(name)!, f); }
    if (t[0] === 'EXPR' && typeof t[1] === 'string') {
      const text = t[1].replace(/'[^']*'/g, "''");
      const local = new Map(ones);
      for (const m of text.matchAll(new RegExp(`local\\.(\\w+)(?:\\.\\w+\\([^()]*\\))*\\.(?:${LISTS})\\(\\s*(\\w+)\\s*,`, 'g'))) if (lists.has(m[1])) local.set(m[2], lists.get(m[1])!);
      for (const m of text.matchAll(/(?<![\w.])(\w+)\.(\w+)(?!\w*\()/g)) if (local.has(m[1])) field(local.get(m[1])!, m[2]);
    }
    if (t[0] === 'SEND') {
      const op = textOf(t, 'OP') ?? '';
      const args = t[3].find((c) => c[0] === 'ARGS')?.[3] ?? [];
      const at = { 'record.create': 1, 'record.update': 2, 'record.delete': -1 }[op];
      if (at === undefined) out.add(`SEND knows OP record.create, record.update and record.delete, and not ${op || 'nothing'}`);
      else {
        const kind = word(args[0]);
        if (kind && known(kind) && at > 0) {
          const object = args[at]?.[3].find((c) => c[0] === 'OBJECT');
          if (!object) out.add(`${op} of ${kind} needs ${at === 1 ? 'two' : 'three'} ARG: the kind${at === 2 ? ', the id' : ''} and an OBJECT with the fields`);
          for (const e of object?.[3] ?? []) field(kind, textOf(e, 'NAME') ?? '');
        }
      }
    }
    for (const c of t[3]) walk(c, lists, ones);
  };
  walk(view, new Map(), new Map());
  return [...out];
}
