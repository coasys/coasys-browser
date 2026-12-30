/**
 * The agent's public perspective, loaded into one private perspective that is made once. Publishing replaces the
 * whole public set. The language for direct messages is not sent: leaving it out keeps the one the host has.
 */
import { DNA, MAKE } from './description';
import {
  barText, baseOf, content, diff, DRAFT_NAME, hostSaid, isBook, keyOf, lostProtected, merge, noteFor, noteLink, noteOf, SAYS, tooBig, toSend, unsigned, versionWhen, wordsOf, type Held, type Triple,
} from '../me/public';

interface Ask { call(type: string, params?: Record<string, unknown>): Promise<unknown> }

const asHeld = (raw: unknown): Held[] => {
  if (!Array.isArray(raw)) return [];
  const out: Held[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const l = row as Held;
    const data = l.data;
    if (!data || typeof data.source !== 'string' || typeof data.target !== 'string') continue;
    const proof = l.proof && typeof l.proof === 'object' ? l.proof : undefined;
    out.push({
      ...(typeof l.author === 'string' ? { author: l.author } : {}),
      ...(typeof l.timestamp === 'string' ? { timestamp: l.timestamp } : {}),
      ...(proof ? { proof: {
        ...(typeof proof.key === 'string' ? { key: proof.key } : {}),
        ...(typeof proof.signature === 'string' ? { signature: proof.signature } : {}),
        ...(typeof proof.valid === 'boolean' ? { valid: proof.valid } : {}),
        ...(typeof proof.invalid === 'boolean' ? { invalid: proof.invalid } : {}),
        ...(typeof proof.anchor === 'string' ? { anchor: proof.anchor } : {}),
      } } : {}),
      data: { source: data.source, predicate: typeof data.predicate === 'string' ? data.predicate : '', target: data.target },
    });
  }
  return out;
};

async function live(rpc: Ask): Promise<Held[]> {
  const me = await rpc.call('agent.get') as { perspective?: { links?: unknown } | null } | undefined;
  return content(asHeld(me?.perspective?.links));
}

async function allOf(rpc: Ask, uuid: string): Promise<Held[]> {
  // Invalid ones too: leaving them out would drop them on the next publish, without anyone seeing them.
  return asHeld(await rpc.call(DNA.links, { uuid, includeUnverified: true }));
}

async function findDraft(rpc: Ask): Promise<string | undefined> {
  const rows = await rpc.call('perspective.all') as { uuid?: string; name?: string; sharedUrl?: string | null }[];
  // Only one of my own. In a shared one others write, and what they wrote would be published as mine.
  return (Array.isArray(rows) ? rows : []).find((r) => r.name === DRAFT_NAME && !r.sharedUrl)?.uuid;
}

async function ensure(rpc: Ask): Promise<string> {
  const had = await findDraft(rpc);
  if (had) return had;
  const made = await rpc.call(MAKE.space, { name: DRAFT_NAME }) as { uuid: string };
  return made.uuid;
}

const wire = (l: Held): Record<string, unknown> => ({
  ...(l.author ? { author: l.author } : {}),
  ...(l.timestamp ? { timestamp: l.timestamp } : {}),
  data: { source: l.data.source, predicate: l.data.predicate || null, target: l.data.target },
  ...(l.proof ? { proof: {
    ...(l.proof.key ? { key: l.proof.key } : {}),
    ...(l.proof.signature ? { signature: l.proof.signature } : {}),
    ...(l.proof.valid != null ? { valid: l.proof.valid } : {}),
    ...(l.proof.invalid != null ? { invalid: l.proof.invalid } : {}),
    ...(l.proof.anchor ? { anchor: l.proof.anchor } : {}),
  } } : {}),
});

/** The draft's links become `want`. A link whose signature changed is written again, so the public one is not overwritten later. */
async function apply(rpc: Ask, uuid: string, had: readonly Held[], want: readonly Held[]): Promise<void> {
  const now = new Map(content(had).map((l) => [keyOf(l.data), l]));
  const next = new Map(content(want).map((l) => [keyOf(l.data), l]));
  const gone: Held[] = [];
  const add: Held[] = [];
  for (const [k, link] of now) {
    const w = next.get(k);
    if (!w) gone.push(link);
    else if ((link.proof?.signature ?? '') !== (w.proof?.signature ?? '') || (link.author ?? '') !== (w.author ?? '') || (link.timestamp ?? '') !== (w.timestamp ?? '')) {
      gone.push(link);
      add.push(w);
    }
  }
  for (const [k, link] of next) if (!now.has(k)) add.push(link);
  if (gone.length) await rpc.call(DNA.remove, { uuid, links: gone.map(wire) });
  for (const link of add) {
    if (link.proof?.key && link.proof.signature && link.author && link.timestamp) await rpc.call(DNA.again, { uuid, link: wire(link), status: 'shared' });
    else await rpc.call(DNA.add, { uuid, links: [link.data satisfies Triple], status: 'shared' });
  }
}

async function writeNote(rpc: Ask, uuid: string, had: readonly Held[], note: ReturnType<typeof noteFor>): Promise<void> {
  const old = had.filter((l) => isBook(l.data));
  if (old.length) await rpc.call(DNA.remove, { uuid, links: old.map(wire) });
  await rpc.call(DNA.add, { uuid, links: [noteLink(note)], status: 'shared' });
}

/** Open the draft. Made once. If the public one changed, its links are taken in and nothing the person changed is overwritten. */
export async function openPublicDraft(rpc: Ask): Promise<{ uuid: string; merged: boolean }> {
  const uuid = await ensure(rpc);
  const [pub, had] = await Promise.all([live(rpc), allOf(rpc, uuid)]);
  const note = noteOf(had);
  if (!note) {
    await apply(rpc, uuid, had, pub);
    await writeNote(rpc, uuid, await allOf(rpc, uuid), noteFor(pub, false));
    return { uuid, merged: false };
  }
  const m = merge(baseOf(note), content(had), pub);
  if (!m.changed) return { uuid, merged: Boolean(note.meanwhile) };
  await apply(rpc, uuid, had, m.links);
  await writeNote(rpc, uuid, await allOf(rpc, uuid), noteFor(pub, true));
  return { uuid, merged: true };
}

export interface PublicReview {
  merged: boolean;
  added: { title: string; detail?: string }[];
  gone: { title: string; detail?: string }[];
  protect: boolean;
  unsigned: boolean;
  tooBig: boolean;
  /** What was looked at: publish sends this, or nothing. */
  shown: string;
}

const shownOf = (links: readonly Held[]): string => JSON.stringify(links.map((l) => keyOf(l.data) + (l.proof?.signature ?? '')).sort());

/** What publishing would do. If the public one changed, it is taken in and nothing is sent yet. */
export async function reviewPublic(rpc: Ask): Promise<PublicReview> {
  const uuid = await ensure(rpc);
  const [pub, had] = await Promise.all([live(rpc), allOf(rpc, uuid)]);
  const note = noteOf(had);
  const m = merge(note ? baseOf(note) : pub, content(had), pub);
  if (!note || m.changed) {
    await apply(rpc, uuid, had, !note ? pub : m.links);
    await writeNote(rpc, uuid, await allOf(rpc, uuid), noteFor(pub, m.changed));
    if (m.changed) return { merged: true, added: [], gone: [], protect: false, unsigned: false, tooBig: false, shown: '' };
  }
  const now = content(!note || m.changed ? m.links : had);
  const d = diff(pub, now);
  return {
    merged: false,
    added: d.added.map((l) => wordsOf(l.data)),
    gone: d.gone.map((l) => wordsOf(l.data)),
    protect: lostProtected(pub, now).length > 0,
    unsigned: unsigned(d.added).length > 0,
    tooBig: tooBig(now),
    shown: shownOf(now),
  };
}

/**
 * Set the public perspective to the draft. A change that arrived meanwhile is taken in instead, and nothing is sent
 * until the person has seen it. A link the host needs is sent away only when `said` is true.
 */
export async function publishPublic(rpc: Ask, said: boolean, shown?: string): Promise<string> {
  const uuid = await ensure(rpc);
  const [pub, had] = await Promise.all([live(rpc), allOf(rpc, uuid)]);
  const note = noteOf(had);
  const m = merge(note ? baseOf(note) : pub, content(had), pub);
  if (!note || m.changed) {
    await apply(rpc, uuid, had, !note ? pub : m.links);
    await writeNote(rpc, uuid, await allOf(rpc, uuid), noteFor(pub, true));
    return SAYS.meanwhile;
  }
  const now = content(had);
  if (shown !== undefined && shownOf(now) !== shown) return SAYS.changed;
  if (lostProtected(pub, now).length && !said) return SAYS.protect;
  if (tooBig(now)) return SAYS.tooBig;
  try {
    await rpc.call('agent.updateProfile', { publicPerspective: { links: toSend(now) } });
  } catch (e) {
    return hostSaid(e);
  }
  const after = await live(rpc).catch(() => now);
  await writeNote(rpc, uuid, await allOf(rpc, uuid), noteFor(after, false));
  return '';
}

/** The draft becomes the public one again. A link the host needs that the public one no longer has needs a clear word. */
export async function throwPublic(rpc: Ask, said: boolean): Promise<string> {
  const uuid = await ensure(rpc);
  const [pub, had] = await Promise.all([live(rpc), allOf(rpc, uuid)]);
  if (lostProtected(content(had), pub).length && !said) return SAYS.protect;
  await apply(rpc, uuid, had, pub);
  await writeNote(rpc, uuid, await allOf(rpc, uuid), noteFor(pub, false));
  return '';
}

/** The sentence on the bar: the draft, and the version others see. */
export async function seePublic(rpc: Ask): Promise<{ text: string }> {
  const uuid = await findDraft(rpc);
  const pub = await live(rpc).catch(() => [] as Held[]);
  const note = uuid ? noteOf(await allOf(rpc, uuid).catch(() => [])) : undefined;
  return { text: barText(versionWhen(pub), Boolean(note?.meanwhile)) };
}
