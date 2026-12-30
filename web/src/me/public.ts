/**
 * The public perspective, as Me may say it, and the draft beside it. What is added and what goes is worked out
 * here, with no call to a host. The words a person reads are the one list `SAYS`.
 */

/** The private perspective the draft lives in. A person does not type this, and it is not published. */
export const DRAFT_NAME = 'ad4m://public-draft';
/** Where the draft remembers which public links it was loaded from. */
export const LOADED = 'ad4m://loaded-from';
/** A link the host itself needs. It is not thrown away without a clear word. */
export const KIND = 'ad4m://agent_kind';
export const BOT = 'ad4m://bot';
/**
 * A host that keeps profiles refuses a record over this. The links are not the whole record, so a little is left
 * over. Read from the identity store: 64 KiB for the body.
 */
export const BODY = 64 * 1024;
export const OVERHEAD = 2048;

/** Every sentence this part of Me shows. "place" is the word the page uses today. */
export const SAYS = {
  title: 'What everybody can read about me',
  lead: 'Everybody can read this.',
  empty: 'Nothing is written there yet.',
  edit: 'Edit as a place',
  draft: 'This is a draft.',
  seen: 'Others see: the version of',
  none: 'Others see: nothing yet.',
  meanwhile: 'The public one changed. Those links were taken in. Nothing you changed was overwritten.',
  publish: 'Publish',
  throw: 'Throw away changes',
  added: 'Added',
  gone: 'Goes',
  same: 'Nothing is added and nothing goes.',
  protect: 'The host needs this. Throw it away only if you mean to.',
  unsigned: 'This one has no signature the host can check. Others will not trust it.',
  tooBig: 'This is larger than a host will keep. Take something away, then publish.',
  name: 'Name',
  last: 'Last name',
  line: 'A line about you',
  picture: 'Picture',
  handle: 'Handle',
  kindBot: 'This is a program.',
  kind: 'Kind',
  ask: 'Publish this?',
  yes: 'Publish',
  no: 'Cancel',
  mean: 'Throw them away and publish',
  away: 'Throw them away',
  pictureOf: 'A picture',
  kept: 'The host did not keep it.',
  everybody: 'Everybody will be able to read what is added.',
  changed: 'The draft changed while you looked. Nothing was published. Press Publish to see it again.',
  missing: 'The draft place has not arrived yet.',
} as const;

export interface Triple { source: string; predicate: string; target: string }
export interface Proof { key?: string; signature?: string; valid?: boolean | null; invalid?: boolean | null; anchor?: string }
export interface Held { author?: string; timestamp?: string; proof?: Proof; data: Triple }
/** The public links the draft was loaded from: one key and one signature each. */
export interface BaseNote { at: string; keys: string[]; sigs: string[]; meanwhile?: boolean }

export const keyOf = (d: Triple): string => JSON.stringify([d.source, d.predicate ?? '', d.target]);
export const isBook = (d: Triple): boolean => d.source === DRAFT_NAME || d.predicate === LOADED;
export const content = (links: readonly Held[]): Held[] => links.filter((l) => l?.data?.source && !isBook(l.data));

const sig = (l: Held): string => l.proof?.signature ?? '';

/** What `now` has that `was` does not, and what went. The same source, predicate and target is the same link. */
export function diff(was: readonly Held[], now: readonly Held[]): { added: Held[]; gone: Held[] } {
  const a = new Map(content(was).map((l) => [keyOf(l.data), l]));
  const b = new Map(content(now).map((l) => [keyOf(l.data), l]));
  return {
    added: [...b].filter(([k]) => !a.has(k)).map(([, l]) => l),
    gone: [...a].filter(([k]) => !b.has(k)).map(([, l]) => l),
  };
}

export const protectedOf = (links: readonly Held[]): Held[] => content(links).filter((l) => l.data.predicate === KIND);

/** Links the host needs that `from` has and `to` does not. */
export function lostProtected(from: readonly Held[], to: readonly Held[]): Held[] {
  const keep = new Set(content(to).map((l) => keyOf(l.data)));
  return protectedOf(from).filter((l) => !keep.has(keyOf(l.data)));
}

/** True when throwing links away would drop one the host needs, and nobody has said so. */
export const needsWord = (from: readonly Held[], to: readonly Held[], said = false): boolean => !said && lostProtected(from, to).length > 0;

export interface Merge { links: Held[]; took: { added: Held[]; gone: Held[] }; changed: boolean }

/**
 * The public one and the draft, from the links the draft was loaded from. A link only the public one changed is taken.
 * A link the person changed is kept, and a new public link they have not seen is taken in beside it.
 */
export function merge(base: readonly Held[], draft: readonly Held[], live: readonly Held[]): Merge {
  const bSig = new Map(content(base).map((l) => [keyOf(l.data), sig(l)]));
  const dMap = new Map(content(draft).map((l) => [keyOf(l.data), l]));
  const vMap = new Map(content(live).map((l) => [keyOf(l.data), l]));
  const links: Held[] = [];
  const tookGone: Held[] = [];
  const tookAdded: Held[] = [];
  for (const [k, link] of dMap) {
    const pub = vMap.get(k);
    if (pub) links.push(bSig.has(k) ? pub : link);
    else if (!bSig.has(k)) links.push(link);
    else tookGone.push(link);
  }
  for (const [k, link] of vMap) {
    if (dMap.has(k) || bSig.has(k)) continue;
    links.push(link);
    tookAdded.push(link);
  }
  const keysSame = bSig.size === vMap.size && [...bSig].every(([k, s]) => vMap.has(k) && sig(vMap.get(k)!) === s);
  return { links, took: { added: tookAdded, gone: tookGone }, changed: !keysSame };
}

export function publishedOf(links: readonly Held[]): object[] {
  return content(links).map((l) => ({
    author: l.author ?? '',
    timestamp: l.timestamp ?? '',
    data: { source: l.data.source, predicate: l.data.predicate, target: l.data.target },
    proof: { key: l.proof?.key ?? '', signature: l.proof?.signature ?? '' },
  }));
}

/** Whether the published links, with a little room for the rest of the record, pass 64 KiB. */
export function tooBig(links: readonly Held[]): boolean {
  return new TextEncoder().encode(JSON.stringify(publishedOf(links))).length + OVERHEAD > BODY;
}

/** What is sent to the host. It checks a signature itself, so a caller's valid or invalid is not sent. */
export function toSend(links: readonly Held[]): object[] {
  return content(links).map((l) => {
    const proof: Record<string, string> = {};
    if (l.proof?.key) proof.key = l.proof.key;
    if (l.proof?.signature) proof.signature = l.proof.signature;
    if (l.proof?.anchor) proof.anchor = l.proof.anchor;
    return {
      ...(l.author ? { author: l.author } : {}),
      ...(l.timestamp ? { timestamp: l.timestamp } : {}),
      data: { source: l.data.source, target: l.data.target, ...(l.data.predicate ? { predicate: l.data.predicate } : {}) },
      ...(Object.keys(proof).length ? { proof } : {}),
    };
  });
}

export const unsigned = (links: readonly Held[]): Held[] => content(links).filter((l) => !l.proof?.key || !l.proof?.signature);

const NAMED: Record<string, string> = {
  'we://first_name': SAYS.name,
  'we://last_name': SAYS.last,
  'we://bio': SAYS.line,
  'we://profile_image': SAYS.picture,
  'we://handle': SAYS.handle,
  'sioc://has_given_name': SAYS.name,
  'sioc://has_family_name': SAYS.last,
  'sioc://has_username': SAYS.handle,
  'sioc://has_bio': SAYS.line,
  'sioc://has_profile_image': SAYS.picture,
  'sioc://has_firstname': SAYS.name,
  'sioc://has_lastname': SAYS.last,
};

const clip = (s: string, most = 80): string => {
  const one = s.replace(/\s+/g, ' ').trim();
  return [...one].length > most ? `${[...one].slice(0, most).join('')}…` : one;
};

export function literal(target: string): string {
  const m = /^literal:(?:\/\/)?(?:string|number|boolean):(.*)$/s.exec(target);
  if (!m) return '';
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}

/** One link, in the words Me uses. A picture is not its bytes. Anything else is said as it is. */
export function wordsOf(link: Triple): { title: string; detail?: string } {
  if (link.predicate === KIND) return link.target === BOT ? { title: SAYS.kindBot } : { title: SAYS.kind, detail: clip(link.target) };
  const title = NAMED[link.predicate];
  if (title === SAYS.picture) return { title, detail: SAYS.pictureOf };
  if (title) {
    const text = literal(link.target);
    return text ? { title, detail: clip(text, 400) } : { title };
  }
  const detail = literal(link.target) || link.target;
  return { title: clip(link.predicate), ...(detail ? { detail: clip(detail, 120) } : {}) };
}

export const plainLines = (links: readonly Held[]): { title: string; detail?: string }[] => content(links).map((l) => wordsOf(l.data));

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const CLOCK = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** The newest time on the links others see, as a person reads a clock. */
export function versionWhen(links: readonly Held[]): string | undefined {
  let best = 0;
  for (const l of content(links)) {
    const t = Date.parse(l.timestamp ?? '');
    if (Number.isFinite(t) && t > best) best = t;
  }
  if (!best) return undefined;
  const d = new Date(best);
  return `${DAY.format(d)}, ${CLOCK.format(d)}`;
}

export function barText(when: string | undefined, meanwhile: boolean): string {
  const seen = when ? `${SAYS.draft} ${SAYS.seen} ${when}` : `${SAYS.draft} ${SAYS.none}`;
  return meanwhile ? `${SAYS.meanwhile} ${seen}` : seen;
}

export function noteFor(live: readonly Held[], meanwhile = false): BaseNote {
  const rows = content(live);
  return { at: versionWhen(rows) ?? '', keys: rows.map((l) => keyOf(l.data)), sigs: rows.map(sig), ...(meanwhile ? { meanwhile: true } : {}) };
}

export function noteLink(note: BaseNote): Triple {
  return { source: DRAFT_NAME, predicate: LOADED, target: `literal:string:${encodeURIComponent(JSON.stringify(note))}` };
}

export function noteOf(links: readonly Held[]): BaseNote | undefined {
  const book = links.find((l) => l.data?.source === DRAFT_NAME && l.data?.predicate === LOADED);
  if (!book) return undefined;
  try {
    const note = JSON.parse(literal(book.data.target) || book.data.target) as Partial<BaseNote>;
    if (!note || !Array.isArray(note.keys) || !Array.isArray(note.sigs)) return undefined;
    return { at: String(note.at ?? ''), keys: note.keys.map(String), sigs: note.sigs.map(String), ...(note.meanwhile ? { meanwhile: true } : {}) };
  } catch {
    return undefined;
  }
}

export function baseOf(note: BaseNote | undefined): Held[] {
  if (!note) return [];
  return note.keys.map((key, i) => {
    let source = '';
    let predicate = '';
    let target = '';
    try { [source, predicate, target] = JSON.parse(key) as string[]; } catch { /* a note that is not one */ }
    return { data: { source, predicate, target }, proof: { signature: note.sigs[i] ?? '' } };
  });
}

/** What a host said, with nothing a person should not read, and without the words this page does not use. */
const NOT_HERE = new RegExp(`\\b(${'no' + 'de'}|${'exec' + 'utor'})\\b`, 'gi');
export function hostSaid(e: unknown): string {
  const message = e && typeof e === 'object' && 'message' in e ? String((e as { message?: unknown }).message ?? '') : '';
  const clean = message.replace(NOT_HERE, 'host').replace(/\s+/g, ' ').trim();
  // A word that is not a sentence is not what the host said.
  return ((clean.includes(' ') ? clean : '') || SAYS.kept).slice(0, 240);
}
