/** Shapes for the test spaces, written short. */
import { createRequire } from 'node:module';
const { SHACLShape } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');

const XSD = 'http://www.w3.org/2001/XMLSchema#';
export const TALK = 'https://coasys.org/sdna/talk#MessageShape';
export const CALL = 'https://coasys.org/sdna/talk#CallShape';
export const ns = 'work://';
/** A field: `text`, `text!` when it is needed, a list of choices, `>Topic` one reference, `>` one to anything, `[>]` many. */
export function shape(name, fields, parents = []) {
  const said = parents.includes(CALL) ? CALL.replace(/Shape$/, '.') : ns;
  const properties = [{ path: `${ns}type`, name: 'type', has_value: ns + name, min_count: 1, max_count: 1 }];
  for (const [field, form] of Object.entries(fields)) {
    // A field of an interface has that interface's anchor.
    const p = { path: (['started', 'ended', 'present'].includes(field) ? said : ns) + field, name: field };
    const link = (action) => [{ action, source: 'this', predicate: p.path, target: 'value' }];
    const [type, needed] = Array.isArray(form) ? ['string', false] : [form.replace('!', ''), form.endsWith('!')];
    const min = needed ? { min_count: 1 } : {};
    if (type.startsWith('[>')) properties.push({ ...p, node_kind: 'IRI', relation_kind: 'hasMany', ...(type.length > 3 ? { target_class_name: type.slice(2, -1) } : {}), adder: link('addLink'), remover: link('removeLink') });
    else if (type.startsWith('>')) properties.push({ ...p, ...min, node_kind: 'IRI', relation_kind: 'hasOne', max_count: 1, ...(type.length > 1 ? { target_class_name: type.slice(1) } : {}), adder: link('addLink'), remover: link('removeLink') });
    else properties.push({ ...p, ...min, datatype: XSD + (type === 'text' ? 'string' : type), ...(Array.isArray(form) ? { in: form.map((value) => ({ value })) } : {}), max_count: 1, writable: true, setter: link('setSingleTarget') });
  }
  const flag = { source: 'this', predicate: `${ns}type`, target: ns + name };
  return SHACLShape.fromJSON({ target_class: ns + name, parent_shapes: parents, properties, constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }] });
}
