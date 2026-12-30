/** An example of a part, written as the text of a view. */
type Said = string | number | boolean | Said[] | { [name: string]: Said };

/** Text that is written as it is: a hole, an expression, steps. */
const RAW = /^(<[\w/]+>|EXPR ".*"|DO \( .* \))$/;
const value = (v: Said): string => (Array.isArray(v) ? `LIST ( ${v.map(value).join(', ')} )`
  : typeof v === 'object' ? `OBJECT ( ${Object.entries(v).map(([k, x]) => `ENTRY ( NAME ${JSON.stringify(k)}, ${value(x)} )`).join(', ')} )`
  : typeof v === 'string' && RAW.test(v) ? (v.startsWith('<') ? `VALUE ${v}` : v) : `VALUE ${JSON.stringify(v)}`);

/** A part with its properties and what stands in it: `it('we:button', { variant: 'soft' }, text('Go'))`. */
export function it(name: string, props: Record<string, Said> = {}, ...kids: string[]): string {
  const all = [...Object.entries(props).map(([k, v]) => `PROP ( NAME ${JSON.stringify(k)}, ${value(v)} )`), ...kids];
  return all.length ? `${name} ( ${all.join(', ')} )` : name;
}
export const text = (words: string): string => `TEXT ${JSON.stringify(words)}`;
/** In the place of its parent with that name. */
export const slot = (name: string): string => `SLOT ${name}`;
export const on = (event: string, ...steps: string[]): string => `ON ( EVENT ${event}, DO ( ${steps.join(', ')} ) )`;
/** Something that opens when a button is pressed: `made` gets the steps that close it again. */
export const opens = (label: string, made: (close: string) => string): string => {
  const set = (v: boolean) => `SET_LOCAL ( NAME open, VALUE ${v} )`;
  return it('we:Column', {}, 'LOCAL ( FIELD ( NAME open, TYPE boolean, INITIAL ( VALUE false ) ) )', it('we:Row', {}, it('we:button', { variant: 'soft', 'data-opens': true }, on('click', set(true)), text(label))), `IF ( TEST <local/open>, THEN ( ${made(set(false))} ) )`);
};
