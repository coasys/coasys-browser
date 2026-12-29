/**
 * Who somebody says they are: read by DID from their own public perspective, which is where WE, Flux and the
 * launcher write it, each in its own words. Everything here was written by the person it is about. So a name
 * is a claim, it is cut to one short line, and what a person is known by stays their DID.
 */
import { Literal } from '@coasys/ad4m';

export interface Profile { name: string; about: string; /** An address of the file language, or a picture itself. */ picture?: string; bot: boolean; /** Pages they point at. Left out when there are none. */ links?: string[] }
export interface Said { source: string; predicate?: string | null; target: string }

/** Which links are a name, by where they start: the first of these that has one is taken. */
const FORMATS: { from: (did: string) => string[]; first: string; last: string; handle: string; about?: string; picture?: string }[] = [
  { from: () => ['we://profile'], first: 'we://first_name', last: 'we://last_name', handle: 'we://handle', about: 'we://bio', picture: 'we://profile_image' },
  { from: () => ['flux://profile'], first: 'sioc://has_given_name', last: 'sioc://has_family_name', handle: 'sioc://has_username', about: 'sioc://has_bio', picture: 'sioc://has_profile_image' },
  { from: (did) => [did, 'ad4m://profile'], first: 'sioc://has_firstname', last: 'sioc://has_lastname', handle: 'sioc://has_username' },
];
const BOT = ['ad4m://agent_kind', 'ad4m://bot'];
/** A page they point at, by the last word of the predicate. */
const LINK = /(?:^|[/#])(?:links?|urls?|websites?|homepages?)$/i;
/** A picture is kept in the page and drawn many times. */
const LARGEST = 4_000_000;

export function text(target: string): string {
  if (!target.startsWith('literal:')) return target;
  let value: unknown;
  try {
    value = Literal.fromUrl(target.replace(/^literal:\/\//, 'literal:')).get();
  } catch {
    return '';
  }
  // Flux writes a signed expression, with the words inside.
  if (value && typeof value === 'object' && 'data' in value) value = (value as { data: unknown }).data;
  return ['string', 'number'].includes(typeof value) ? String(value) : '';
}
/** One line, without signs that are not seen or turn the writing around. */
export const line = (s: string, most: number): string => {
  const one = s.replace(/\s+/g, ' ').replace(/\p{C}/gu, '').replace(/ +/g, ' ').trim();
  return one.length > most ? `${[...one].slice(0, most).join('')}…` : one;
};
/** Names nobody could tell apart. Letters of other alphabets that look alike are not seen here. */
export const sameName = (name: string): string => name.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();

export function profileFrom(did: string, links: Said[]): Profile {
  const out: Profile = { name: '', about: '', picture: undefined, bot: links.some((l) => l.source === did && l.predicate === BOT[0] && l.target === BOT[1]), links: [] };
  const pages = new Set<string>();
  for (const f of FORMATS) {
    const from = f.from(did);
    const say = (predicate?: string) => links.filter((l) => predicate && from.includes(l.source) && l.predicate === predicate).at(-1)?.target ?? '';
    out.name ||= line([say(f.first), say(f.last)].map(text).join(' '), 60) || line(text(say(f.handle)), 60);
    out.about ||= line(text(say(f.about)), 400);
    const picture = say(f.picture);
    // An address on the web would tell its server who looks at this person, and when.
    if (!out.picture && picture.length < LARGEST && (/^data:image\//i.test(picture) || /^(?!https?:|literal:|javascript:)[\w-]+:\/\/[\w-]+$/i.test(picture))) out.picture = picture;
    for (const l of links) {
      if (!from.includes(l.source) || !l.predicate || !LINK.test(l.predicate)) continue;
      const href = line(text(l.target), 500);
      if (/^https?:\/\//i.test(href)) pages.add(href);
    }
  }
  if (pages.size) out.links = [...pages];
  else delete out.links;
  return out;
}

/** What the file language holds, as a picture the page can draw. */
export function pictureFrom(data: unknown): string | undefined {
  try {
    const { data_base64: body, file_type: type } = (typeof data === 'string' ? JSON.parse(data) : data) as { data_base64?: string; file_type?: string };
    const uri = body?.startsWith('data:') ? body : body && `data:${type};base64,${body}`;
    return uri && uri.length < LARGEST && /^data:image\//i.test(uri) ? uri : undefined;
  } catch {
    return undefined;
  }
}
