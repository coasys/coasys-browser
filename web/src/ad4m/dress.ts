/**
 * How a place looks for everybody in it: its icon and what is behind it. Kept at its record (`we://Space`) as We keeps it,
 * so that We shows the same: the picture of a place (`we://image`), its cover (`we://thumbnail`) and its colour
 * (`we://hue`), the two pictures as files of the node's file language. We has no word for an icon, a letter or one of our
 * calm grounds: these stand beside them under fields of our own, and an icon or a letter is also drawn into the picture,
 * which We shows.
 */
import { Literal } from '@coasys/ad4m';

import type { LinkSeen } from './reader';
import { SCHEME, SPACE } from './reader';

export const DRESS = { image: 'we://image', cover: 'we://thumbnail', hue: 'we://hue', icon: 'coasys://browser/look_icon', ground: 'coasys://browser/look_ground' } as const;
export type Part = keyof typeof DRESS;
export const DRESSED: ReadonlySet<string> = new Set(Object.values(DRESS));
/** What is there. `image`, `cover`: the addresses of the files. `icon`: `icon:<name>` or `letter:<one or two>`. */
export interface Dress { image?: string; cover?: string; hue?: number; icon?: string; ground?: string }
/**
 * What is to be changed: a part that is not named stays, an empty text takes it away. `image` and `cover` are pictures
 * as `data:` addresses, already made small.
 */
export type Change = Partial<Record<Part, string>>;

type Asked = (q: { source?: string; predicate?: string; target?: string }) => Promise<LinkSeen[]>;
const bare = (url: string): string => url.replace(SCHEME, '');

/** The record of a place: the one with its address, else the first that says it is one. */
export async function recordOf(links: Asked, url?: string): Promise<string | undefined> {
  if (url) {
    const own = (await links({ predicate: SPACE.url })).find((l) => bare(l.target) === bare(url));
    if (own) return own.source;
  }
  return (await links({ predicate: SPACE.type, target: SPACE.is }))[0]?.source;
}
export async function dressOf(links: Asked, url?: string): Promise<Dress> {
  const record = await recordOf(links, url);
  if (!record) return {};
  const said = (await links({ source: record })).sort((a, b) => String(a.at ?? '').localeCompare(String(b.at ?? '')));
  const last = (p: string) => said.filter((l) => l.predicate === p).at(-1)?.target;
  const hue = last(DRESS.hue);
  return {
    ...(last(DRESS.image) ? { image: last(DRESS.image)! } : {}), ...(last(DRESS.cover) ? { cover: last(DRESS.cover)! } : {}),
    ...(hue !== undefined && hue !== '' && Number.isFinite(Number(hue)) ? { hue: ((Number(hue) % 360) + 360) % 360 } : {}),
    ...(last(DRESS.icon) ? { icon: last(DRESS.icon)! } : {}), ...(last(DRESS.ground) ? { ground: last(DRESS.ground)! } : {}),
  };
}

/** A picture as a file of a file language takes it. */
export function fileData(uri: string, name: string): { name: string; file_type: string; data_base64: string } {
  const [, type, data] = /^data:([^;,]+);base64,(.*)$/s.exec(uri) ?? [];
  if (!data) throw new Error('This picture could not be read');
  return { name: `${name}.${type!.split('/')[1]}`, file_type: type!, data_base64: data };
}
/** The most a picture of a place takes in the file language: what a page scaled it to is far below. */
export const MOST = 1_500_000;

/** What each change is written as: the statement's target, or an empty one to take it away. */
export async function targets(change: Change, file: (data: object) => Promise<string | undefined>): Promise<[string, string][]> {
  const out: [string, string][] = [];
  for (const [part, value] of Object.entries(change) as [Part, string][]) {
    if (!DRESS[part]) continue;
    if (!value) { out.push([DRESS[part], '']); continue; }
    if (part === 'image' || part === 'cover') {
      if (value.length > MOST) throw new Error('This picture is too large');
      const at = await file(fileData(value, part === 'image' ? 'place' : 'cover'));
      if (!at) throw new Error('This node keeps no files for you, so the picture can not be kept');
      out.push([DRESS[part], at]);
    } else out.push([DRESS[part], Literal.from(part === 'hue' ? Number(value) : value).toUrl()]);
  }
  return out;
}

/** What a place that is being made is given once it is there: set where its name is asked. Its pictures may still be being drawn. */
let waiting: Promise<Change> | undefined;
export const dressNext = (change: Promise<Change> | undefined): void => void (waiting = change);
export const dressWaiting = (): Promise<Change> | undefined => { const it = waiting; waiting = undefined; return it; };
