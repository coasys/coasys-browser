/** The parts of a library in words, for an agent that writes views. Without those that only the browser's own views may use. */
import type { Description, Property } from './registry';

/** What of place and look is worth its words: the rest is there too, and seldom needed. */
const OFTEN = ['tone', 'color', 'bg', 'border', 'r', 'p', 'px', 'py', 'm', 'gap', 'ax', 'ay', 'wrap', 'flex', 'width', 'height', 'minWidth', 'maxWidth', 'aspectRatio', 'fontWeight'];
/** `gap 200` is a step of a scale, and the types do not say which steps there are. */
export const SCALES = 'gap, p, px, py, m and r take "100" to "700": 200 is small, 400 normal, 600 wide. width and height are CSS lengths. color is text, text-muted, accent-text, success-text, warning-text or danger-text; bg is page, surface, surface-sunken or surface-raised.';

/** So many properties of one part are said. WE names the ones that matter first. */
const MOST = 9;
/** And of one the person is asked about, which is seldom used. */
const FEW = 3;
const SIZES = 'xs|sm|md|lg|xl';
const word = (p: Property): string => (p.choices?.join('|') === SIZES ? p.name : p.type === 'boolean' ? `${p.name}?` : p.choices ? `${p.name} (${p.choices.join('|')})` : p.type === 'string' ? p.name : `${p.name} ${p.type.replaceAll(' or ', '/')}`);
export function partWords(prefix: string, list: Description[], shared: Property[] = []): string {
  const often = shared.filter((p) => OFTEN.includes(p.name));
  const line = (d: Description): string => {
    const has = (name: string) => !d.withheld?.includes(name);
    const [properties, slots] = [d.properties.filter((p) => has(p.name)).slice(0, d.asks ? FEW : MOST), d.slots.filter(has)];
    return `  ${prefix}:${d.name}${d.design ? '+' : ''}${d.asks ? '*' : ''} ${d.about}${properties.length ? ` ${properties.map(word).join(', ')}.` : ''}${d.events.length ? ` Events: ${d.events.join(', ')}.` : ''}${slots.length ? ` Slots: ${slots.join(', ')}.` : ''}`;
  };
  return [
    `With the head USES ( PREFIX ${prefix}, ADDRESS builtin:${prefix} ):`,
    ...(often.length ? [`All with a + also take ${often.map(word).join(', ')}. ${SCALES} size, where nothing else is said, is ${SIZES}.`] : []),
    ...(list.some((d) => d.asks) ? ['Before one with a * is shown, the person is asked and may say no: only where it is needed.'] : []),
    ...list.filter((d) => !d.trusted).map(line),
  ].join('\n');
}
