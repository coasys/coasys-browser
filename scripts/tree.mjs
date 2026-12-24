/** Trees from JavaScript, for the port and the test data: build nodes, print them as `ui-tree` does. */
const WORD = /^[A-Za-z_][\w.:/-]*$/;
/** A bare word where it reads as one, a quoted text otherwise. */
export const word = (s) => (WORD.test(s) && !['true', 'false', 'null'].includes(s) ? { word: s } : s);
export const hole = (path) => ({ hole: path });
export const n = (symbol, value, ...children) => ({ symbol, value, children: children.flat().filter(Boolean) });
/** No value: `n0('PROP', …)`. */
export const n0 = (symbol, ...children) => n(symbol, undefined, ...children);

function val(v) {
  if (v === null) return 'null';
  if (typeof v === 'object') return 'hole' in v ? `<${v.hole}>` : v.word;
  if (typeof v === 'string') return `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')}"`;
  return String(v);
}
const head = (t) => (t.value === undefined ? t.symbol : `${t.symbol} ${val(t.value)}`);
export const line = (t) => head(t) + (t.children.length ? ` ( ${t.children.map(line).join(', ')} )` : '');
export const count = (t) => 1 + t.children.reduce((s, c) => s + count(c), 0);
const INLINE = new Set(['PROP', 'ENTRY', 'OBJECT', 'LIST', 'ARGS', 'ARG', 'FIELD', 'SET_LOCAL', 'TEST', 'ITEMS', 'WHERE', 'ORDER', 'WITH', 'WITHIN', 'USES', 'TEXT', 'OF', 'RESET_LOCAL', 'TOGGLE_IN']);
export function print(t, depth = 0) {
  const pad = '  '.repeat(depth);
  if (!t.children.length) return `${pad}${head(t)}\n`;
  if (INLINE.has(t.symbol) && count(t) <= 12) {
    const one = line(t);
    if (one.length + pad.length <= 118) return `${pad}${one}\n`;
  }
  return `${pad}${head(t)}\n${t.children.map((c) => print(c, depth + 1)).join('')}`;
}

/** A plain value as a value node: VALUE, LIST or OBJECT. */
export function value(v) {
  if (Array.isArray(v)) return n0('LIST', v.map(value));
  if (v !== null && typeof v === 'object') return n0('OBJECT', entries(v));
  return n('VALUE', typeof v === 'string' ? word(v) : v);
}
export const entries = (o) => Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => n0('ENTRY', n('NAME', word(k)), value(v)));

/** A record: fields, references as `<id>`, many references as a group. */
export function record({ id, fields = {}, relations = {}, author, createdAt }) {
  const field = ([k, v]) => {
    if (v === undefined || v === '') return null;
    if (Array.isArray(v)) return n0(k, v.map(value));
    if (v !== null && typeof v === 'object') return n0(k, value(v));
    return n(k, typeof v === 'string' ? word(v) : v);
  };
  const relation = ([k, v]) => (Array.isArray(v) ? n0('GROUP', n('NAME', word(k)), n('COUNT', v.length), v.map((r) => n('REF', hole(r)))) : n(k, hole(v)));
  return n('RECORD', word(id), Object.entries(fields).map(field), Object.entries(relations).map(relation), author && n('BY', word(author)), createdAt && n('AT', word(createdAt)));
}
export const group = (shape, records) => n0('GROUP', n('NAME', word(shape)), n('OF', word(shape)), records.map(record));
/** Records in one list, with `entity`, as the groups of a space. */
export function space(kind, id, name, hint, records) {
  const by = new Map();
  for (const r of records) by.set(r.entity, [...(by.get(r.entity) ?? []), r]);
  return n(kind, word(id), n('NAME', name), hint && n('HINT', hint), [...by].map(([shape, rows]) => group(shape, rows)));
}
/** The HOST tree of a view: one PROFILE per name. */
export const host = (profiles, views = []) =>
  n0(
    'HOST',
    Object.entries(profiles).map(([k, v]) => (v !== null && typeof v === 'object' && !Array.isArray(v) ? n('PROFILE', word(k), entries(v)) : n('PROFILE', word(k), value(v)))),
    views.length ? n0('VIEW_NAV', views.map((v) => n0('VIEW', entries(v)))) : null,
  );
