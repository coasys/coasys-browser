/**
 * What a host answers about the person in front of Me. The calls stay in this adapter. What comes back has had
 * every key, token, offer and store address taken off: the layer is given names, the Coasys ID, and sentences.
 */
import { pictureFrom, profileFrom, type Said } from '../ad4m/people';
import { plainLines } from '../me/public';
import { deviceLines, linesOf, scidOf, type MeKnown } from '../me/words';

interface Ask { call(type: string, params?: Record<string, unknown>): Promise<unknown> }
interface Status { did?: string | null }
interface Session { scid?: string | null; keyId?: string | null }

/** Keys of the devices last listed, in that order. The page is given the place, never the key. */
let held: string[] = [];

const liveIds = (rows: readonly unknown[]): string[] => {
  const out: string[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as { keyId?: unknown; revokedSeq?: unknown; unlinkedSeq?: unknown };
    if (typeof row.keyId !== 'string' || !row.keyId) continue;
    if (row.revokedSeq != null || row.unlinkedSeq != null) continue;
    out.push(row.keyId);
  }
  return out;
};

/** The key at a listed device's place. It is not one of the words the page is given. */
export function deviceKeyAt(index: number): string | undefined {
  return Number.isInteger(index) && index >= 0 ? held[index] : undefined;
}

const ask = async <T>(rpc: Ask, type: string, params: Record<string, unknown> = {}): Promise<T | undefined> => {
  try {
    return await rpc.call(type, params) as T;
  } catch {
    return undefined;
  }
};

/** The public profile, when this host has one. A picture is kept only as a `data:image` the page can draw. */
async function face(rpc: Ask): Promise<Pick<MeKnown, 'name' | 'about' | 'picture' | 'public'>> {
  const me = await ask<{ did?: string; perspective?: { links?: { data?: Said }[] } | null }>(rpc, 'agent.get');
  if (!me?.did) return {};
  const links = (me.perspective?.links ?? []).flatMap((link) => (link.data?.source ? [link.data] : []));
  const said = profileFrom(me.did, links);
  const pub = plainLines(links.map((data) => ({ data: { source: data.source, predicate: data.predicate ?? '', target: data.target } })));
  let picture = said.picture;
  if (picture && !picture.startsWith('data:')) {
    const got = await ask<{ data?: unknown }>(rpc, 'expression.get', { url: picture });
    picture = pictureFrom(got?.data);
  }
  if (!picture || !/^data:image\//i.test(picture)) picture = undefined;
  return { ...(said.name ? { name: said.name } : {}), ...(said.about ? { about: said.about } : {}), ...(picture ? { picture } : {}), public: pub };
}

/** What is written of a name: a last name stays one, where there was one. */
export const named = (name: string, last: boolean): { name: string; last: string } => {
  const [first, ...rest] = last ? name.split(' ') : [name];
  return { name: first, last: rest.join(' ') };
};

/** Asks the host and returns only what Me may show. One call failing leaves its part unknown. */
export async function readMe(rpc: Ask): Promise<MeKnown> {
  const [status, session, listed, who] = await Promise.all([
    ask<Status>(rpc, 'identity.status'),
    ask<Session>(rpc, 'user.currentSession'),
    ask<unknown>(rpc, 'identity.devices'),
    face(rpc),
  ]);
  const id = scidOf(status?.did, session?.scid);
  const known: MeKnown = { ...who };
  if (id) known.id = id;
  else if (status && typeof status === 'object') known.noId = true;
  held = Array.isArray(listed) ? liveIds(listed) : [];
  if (Array.isArray(listed)) known.devices = deviceLines(listed, session?.keyId ?? null);
  if (id) {
    const page = await ask<{ events?: unknown }>(rpc, 'identity.log', { did: id });
    if (page && Array.isArray(page.events)) known.log = linesOf(page.events);
  }
  return known;
}
