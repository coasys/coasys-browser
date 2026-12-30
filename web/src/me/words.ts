/**
 * What Me may say, and nothing else. Names are not in the key log: a key whose name is not known is "a device",
 * or "a sign-in" when the log marked it as one. Dates are not here: the host's log has none. No key, salt, proof
 * or offer is copied out.
 */

export interface MeDevice {
  name: string;
  detail?: string;
  kind: 'host' | 'bot' | 'device';
}

export interface MeLine {
  title: string;
  detail?: string;
  kind: 'start' | 'add' | 'remove' | 'words';
  /** What was added, when it is no plain device. */
  of?: 'signIn';
  /** What this line added does not count any more. */
  ended?: boolean;
}

/** What the layer was given. A field that is absent was not known. */
export interface MeKnown {
  name?: string;
  about?: string;
  /** A `data:image/…` picture, already small enough to draw. */
  picture?: string;
  /** Whether this sign-in may change the three above. Absent when that is not known. */
  may?: boolean;
  /** A `did:scid:…`. */
  id?: string;
  /** The host answered, and it has no Coasys ID. */
  noId?: boolean;
  /** Absent when the list was not answered. An empty list was answered and is empty. */
  devices?: MeDevice[];
  /** What was added, removed or replaced. History shows the lines that are not already a device. */
  log?: MeLine[];
  /** What everybody can read, in plain words. Absent when it was not read. An empty list was read and is empty. */
  public?: { title: string; detail?: string }[];
  /** The domain of an identity page the host names and this browser does not know. */
  otherPage?: string;
}

/** What one changes of oneself. Only what is named here is written, and an empty one is taken away. */
export type Change = Partial<Record<'name' | 'about' | 'picture', string>>;

/** One device key, as the host lists it. `sign` is a key and is not a field here. */
export interface DeviceRow {
  keyId: string;
  bot: boolean;
  addedSeq: number;
  revokedSeq: number | null;
  unlinkedSeq: number | null;
  thisDevice: boolean;
}

const OPS = new Set(['incept', 'add', 'revoke', 'unlink', 'rotate']);
const SCID = /^did:scid:\S+$/;

interface Read {
  op: string;
  add: { id: string; signIn: boolean }[];
  ends: string[];
}

const ids = (value: unknown): string[] => {
  const out: string[] = [];
  const take = (one: unknown) => { if (typeof one === 'string' && one) out.push(one); };
  if (Array.isArray(value)) for (const one of value) take(one);
  else take(value);
  return out;
};

/** The fields of one event that a sentence may use. Everything else on it is left unread. */
function read(raw: unknown): Read | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const row = raw as Record<string, unknown>;
  if (typeof row.op !== 'string' || !OPS.has(row.op)) return undefined;
  const add: Read['add'] = [];
  if (Array.isArray(row.add)) for (const item of row.add) {
    if (!item || typeof item !== 'object') continue;
    const { id, kind } = item as { id?: unknown; kind?: unknown };
    if (typeof id !== 'string' || !id) continue;
    add.push({ id, signIn: kind === 'sign-in' });
  }
  const ends = row.op === 'revoke' ? ids(row.revoke) : row.op === 'unlink' || row.op === 'rotate' ? ids(row.unlink) : [];
  return { op: row.op, add, ends };
}

/**
 * The key log in the words Coasys ID uses. A name is "a device", or "a sign-in" when that event, or an earlier
 * one, marked the key as a sign-in. Several keys in one line stay "N devices".
 */
export function linesOf(events: unknown[]): MeLine[] {
  const signIn = new Set<string>();
  // Which keys have ended: worked out here, and none of them leaves this function.
  const over = new Set(events.flatMap((raw) => read(raw)?.ends ?? []));
  const gone = (added: Read['add']): Pick<MeLine, 'ended'> => (added.length && added.every(({ id }) => over.has(id)) ? { ended: true } : {});
  const out: MeLine[] = [];
  for (const raw of events) {
    const event = read(raw);
    if (!event) continue;
    for (const added of event.add) if (added.signIn) signIn.add(added.id);
    const called = (id: string) => (signIn.has(id) ? 'a sign-in' : 'a device');
    const all = (list: string[]) => (list.length === 1 ? called(list[0]) : `${list.length} devices`);
    if (event.op === 'incept') out.push({ title: 'You created your ID', kind: 'start' });
    else if (event.op === 'add') { if (event.add.length) out.push({ title: `You added ${all(event.add.map((added) => added.id))}`, kind: 'add', ...(event.add.every((a) => a.signIn) ? { of: 'signIn' as const } : {}), ...gone(event.add) }); }
    else if (event.op === 'rotate') out.push({ title: 'You replaced your master key', detail: 'with your recovery phrase', kind: 'words' });
    else if (event.ends.length) out.push({ title: `You removed ${all(event.ends)}`, kind: 'remove' });
  }
  return out;
}

/**
 * What History lists beside the devices that count now.
 * An add whose keys still count is already those device lines, so it is not listed again.
 * It stays when the add ended, or the device list has no line for every key it names:
 * that is the reason a line is in both places. A removal, a new master key and the ID are not device lines.
 */
export function historyOf(devices: readonly MeDevice[], log: readonly MeLine[]): MeLine[] {
  const left: Record<MeDevice['kind'], number> = { host: 0, bot: 0, device: 0 };
  for (const device of devices) left[device.kind] += 1;
  const take = (kinds: readonly MeDevice['kind'][], n: number): boolean => {
    const copy = { ...left };
    let need = n;
    for (const kind of kinds) {
      const used = Math.min(copy[kind], need);
      copy[kind] -= used;
      need -= used;
    }
    if (need) return false;
    left.host = copy.host;
    left.bot = copy.bot;
    left.device = copy.device;
    return true;
  };
  return log.filter((line) => {
    if (line.kind !== 'add' || line.ended) return true;
    const several = /^You added (\d+) devices$/.exec(line.title);
    const n = line.title === 'You added a device' || line.title === 'You added a sign-in' ? 1 : several ? Number(several[1]) : 0;
    if (!n) return true;
    const signIn = line.of === 'signIn' || line.title.includes('sign-in');
    return !take(signIn ? ['device'] : ['device', 'bot'], n);
  });
}

/** One line per live key, in the order the host gave them. A key that has ended is not a device any more. */
export function deviceLines(rows: readonly unknown[], sessionKeyId: string | null | undefined): MeDevice[] {
  const out: MeDevice[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Partial<DeviceRow>;
    if (typeof row.keyId !== 'string' || !row.keyId) continue;
    if (row.revokedSeq != null || row.unlinkedSeq != null) continue;
    const line: MeDevice = row.thisDevice ? { name: 'This host', kind: 'host' } : row.bot ? { name: 'Your bot', kind: 'bot' } : { name: 'A device', kind: 'device' };
    if (typeof sessionKeyId === 'string' && row.keyId === sessionKeyId) line.detail = 'Signed this session in';
    out.push(line);
  }
  return out;
}

/** The Coasys ID, when one of the two answers is a `did:scid`. The status wins when both are. A `did:key` is not one. */
export function scidOf(statusDid: string | null | undefined, sessionScid: string | null | undefined): string | undefined {
  if (typeof statusDid === 'string' && SCID.test(statusDid)) return statusDid;
  if (typeof sessionScid === 'string' && SCID.test(sessionScid)) return sessionScid;
  return undefined;
}

/** The ID as Coasys ID shows it: without what all of them begin with, in groups of four, for whoever compares two screens. */
export const inFours = (did: string): string => did.replace(/^did:scid:(?:[\w-]+:\d+:)?/, '').replace(/(.{4})(?=.)/g, '$1 ');
