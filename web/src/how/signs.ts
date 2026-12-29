/**
 * The signs of what carries a shared perspective: a server, Holochain, or something this browser does not know. Drawn here, each
 * in a box of 18, in lines of the text's colour. Holochain's is their mark, a ring with a spray of dots round it, drawn anew and
 * simplified (`docs/how-shared.md` says what is known of its terms).
 */
/** How a link language carries what is written: through a link server with AD4M's own language; through a server, by one not known here; from host to host over Holochain; or nothing is known. */
export type Way = 'server' | 'other-server' | 'holochain' | 'unknown';

export interface Over {
  way: Way;
  /** What it is called: the language a perspective was made with. */
  name: string;
  /** The address of the server, where there is one and it is known. */
  host: string;
}

/** The spray of Holochain's mark: two rounds of dots, the outer one thinner. Always the same. */
const SPRAY = Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2 + (i % 2) * 0.09;
  const r = i % 2 ? 7.9 : 6.7;
  return `<circle class="spray" cx="${(9 + Math.cos(a) * r).toFixed(2)}" cy="${(9 + Math.sin(a) * r).toFixed(2)}" r="${i % 2 ? 0.42 : 0.6}"/>`;
}).join('');
const DRAWN: Record<'server' | 'holochain' | 'unknown', string> = {
  server: '<ellipse cx="9" cy="4.4" rx="5.6" ry="2.3"/><path d="M3.400 4.400v9.200c0 1.270 2.500 2.300 5.600 2.300s5.600-1.030 5.600-2.300V4.400M3.400 9c0 1.270 2.500 2.300 5.600 2.300s5.600-1.030 5.600-2.300"/>',
  holochain: `<circle class="ring" cx="9" cy="9" r="4.500"/>${SPRAY}`,
  unknown: '<path d="M9 2.200 14.900 5.600v6.800L9 15.800 3.100 12.400V5.600Z"/><circle class="spray" cx="9" cy="9" r="1.300"/>',
};
export const kindOf = (way: Way): 'server' | 'holochain' | 'unknown' => (way === 'holochain' ? 'holochain' : way === 'unknown' ? 'unknown' : 'server');
export const signOf = (way: Way): string => `<svg class="how-sign" data-way="${kindOf(way)}" viewBox="0 0 18 18" aria-hidden="true">${DRAWN[kindOf(way)]}</svg>`;
/** In two or three words, for who can not see the sign. */
export const wordsOf = (o: Over): string => (kindOf(o.way) === 'server' ? 'over a server' : o.way === 'holochain' ? 'over Holochain' : o.name ? `over ${o.name}` : 'in a way not known here');
