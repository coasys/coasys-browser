/**
 * The page "Components" in the examples: every part of every library, drawn, with what is said about it. It is a view like any other, made
 * from the descriptions when the page starts. So a new part is on it by itself, and what can not be drawn is seen here first
 * (`scripts/check-components.mjs`). A library is drawn when somebody chooses it: the page is there behind the others while one is beside it.
 */
import type { Description, Library, Property } from './registry';
import { it, on, text } from './say';

const word = (p: Property): string => (p.choices ? `${p.name} ${p.choices.join(' | ')}${p.open ? ' | …' : ''}` : p.type === 'string' ? p.name : `${p.name} (${p.type})`);
const small = (words: string, color = 'text-muted'): string => it('we:text', { variant: 'footnote', color }, text(words));

function card(prefix: string, d: Description): string {
  const said = [d.properties.map(word).join(' · '), d.design ? 'and all for place and look' : ''].filter(Boolean).join(', ');
  return it('we:Card', { bg: 'surface', p: '400', gap: '300', minWidth: '0', 'data-part': `${prefix}:${d.name}` },
    it('we:Row', { gap: '200', ay: 'center', wrap: true }, it('we:text', { variant: 'heading-sm' }, text(`${prefix}:${d.name}`)), ...(d.trusted ? [it('we:badge', { size: 'sm', tone: 'warning' }, text('only the browser’s own views'))] : []), ...(d.asks ? [it('we:badge', { size: 'sm' }, text('the person is asked'))] : [])),
    it('we:text', {}, text(d.about)),
    it('we:Column', { width: '100%', minWidth: '0', py: '200', 'data-example': true }, d.example),
    ...(d.why ? [small(d.why, 'warning-text')] : []),
    ...(d.asks ? [small(`In a view from a space the person is asked first: “${d.asks}”`)] : []),
    ...(d.needs ? [small(`Needs: ${d.needs}`)] : []),
    ...(said ? [small(said)] : []),
    ...(d.events.length ? [small(`Says: ${d.events.join(', ')}`)] : []),
    ...(d.slots.length ? [small(`Places: ${d.slots.join(', ')}`)] : []));
}
/** What a view calls a library: the end of its address. */
const prefixOf = (l: Library): string => l.address.replace(/^.*:/, '');

export function componentsView(libraries: Library[]): string {
  const buttons = libraries.map((l) => it('we:button', { variant: `EXPR "local.library == '${prefixOf(l)}' ? 'solid' : 'soft'"`, 'data-library': prefixOf(l) }, on('click', `SET_LOCAL ( NAME library, VALUE ${prefixOf(l)} )`), text(`${l.name} (${l.list().length})`)));
  const pages = libraries.map((l) => `IF ( TEST ( EXPR "local.library == '${prefixOf(l)}'" ), THEN ( ${it('we:Column', { gap: '400', width: '100%' }, small(`${l.address}${l.shared ? `. For place and look nearly all of them take: ${l.shared.map((p) => p.name).join(', ')}` : ''}`), it('we:Grid', { minChildWidth: '300px', gap: '400', width: '100%' }, ...l.list().map((d) => card(prefixOf(l), d))))} ) )`);
  return `VIEW
  FORMAT 1
  NAME "Components"
  HINT "What a view can be made of."
  ICON puzzle-piece
${libraries.map((l) => `  USES ( PREFIX ${prefixOf(l)}, ADDRESS ${l.address} )`).join('\n')}
  FOR Library
  BODY
    ${it('we:Column', { width: '100%', bg: 'page', p: '600', gap: '500' }, `LOCAL ( FIELD ( NAME library, TYPE string, INITIAL ( VALUE "" ) ) )`, it('we:text', { variant: 'heading-lg' }, text('Components')), it('we:text', { color: 'text-muted' }, text('All that a view can be made of, as it is drawn in the theme that is on. Choose a library.')), it('we:Row', { gap: '200', wrap: true }, ...buttons), ...pages)}
`;
}
