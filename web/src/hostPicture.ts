/**
 * The host-mode picture, as one row of the `HostScreen` noun. Numbers, relative times and sums
 * live here. The sentences live in `trees/host`. Nothing here sends money.
 *
 * Relative time matches WE's `ago` (`hostingUsersView.ts`). The wallet scope matches
 * `historyScope`: the loaded page only.
 */
import { deriveWizardStep, type WizardStep } from './hostMode';

type Call = (type: string, params?: Record<string, unknown>) => Promise<unknown>;
type Row = Record<string, unknown>;

const ONLINE_WINDOW_MS = 600_000;

const quiet = async <T>(p: Promise<unknown>, none: T): Promise<T> => p.then((v) => v as T, () => none);

function ago(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.floor(h / 24)} days ago`;
}

function shortDid(did: string): string {
  return did.length > 24 ? `${did.slice(0, 14)}…${did.slice(-6)}` : did;
}

function money(n: number, unit: string): string {
  const text = n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return unit ? `${text} ${unit}` : text;
}

function creditsOf(raw: unknown): string {
  const n = Number(raw);
  return Number.isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(raw ?? '0');
}

function plain(n: number): string {
  const text = String(n);
  const m = /^(\d+)(?:\.(\d+))?e([+-]?\d+)$/i.exec(text);
  if (!m) return text;
  const digits = m[1] + (m[2] ?? '');
  const point = m[1].length + Number(m[3]);
  if (point <= 0) return `0.${'0'.repeat(-point)}${digits}`;
  if (point >= digits.length) return digits + '0'.repeat(point - digits.length);
  return `${digits.slice(0, point)}.${digits.slice(point)}`;
}

interface User {
  did: string;
  email?: string | null;
  lastSeen?: string | null;
  perspectiveCount?: number;
  remainingCredits?: string;
  freeAccess?: boolean;
  hotWalletAddress?: string | null;
}

function entriesOf(history: unknown): Row[] {
  if (Array.isArray(history)) return history as Row[];
  if (history && typeof history === 'object') {
    const bag = history as Row;
    for (const key of ['entries', 'items', 'history']) if (Array.isArray(bag[key])) return bag[key] as Row[];
  }
  return [];
}

function directionOf(row: Row): 'in' | 'out' | '' {
  const d = String(row.direction ?? row.dir ?? '').toLowerCase();
  if (d === 'in' || d === 'incoming') return 'in';
  if (d === 'out' || d === 'outgoing') return 'out';
  return '';
}

function amountOf(row: Row): number | null {
  const n = Number(row.amount ?? row.value);
  return Number.isFinite(n) ? n : null;
}

function fromOf(row: Row): string {
  return String(row.from ?? row.counterparty ?? row.email ?? row.source ?? '');
}

/** One `HostScreen` row. `now` is the clock the relative times use. */
export async function buildHostPicture(call: Call, now = Date.now()): Promise<Row> {
  const [session, enabled, freeRaw, usersRaw, ratesRaw, status, balanceRaw, historyRaw, config, policy] = await Promise.all([
    quiet<Row | null>(call('user.currentSession'), null),
    quiet<boolean | null>(call('user.multiUserEnabled'), null),
    quiet<boolean | null>(call('runtime.freeHostingEnabled'), null),
    quiet<User[] | null>(call('user.list'), null),
    quiet<Row[] | null>(call('runtime.hostRates'), null),
    quiet<Row | null>(call('runtime.unytStatus'), null),
    quiet<Row | null>(call('runtime.unytWalletBalance'), null),
    quiet<unknown>(call('runtime.unytWalletHistory'), null),
    quiet<Row>(call('runtime.config'), { values: {} }),
    quiet<Row>(call('host.policy'), {}),
  ]);
  const usersRead = usersRaw ? 'ok' : 'failed';
  const users = usersRaw ?? [];
  const free = freeRaw === true;
  const freeKnown = freeRaw === true || freeRaw === false;
  const joined = status?.joined === true;
  const unit = String((status?.ledger as Row | undefined)?.unit ?? (balanceRaw?.unit as string | undefined) ?? 'HF');
  const currency = String((status?.ledger as Row | undefined)?.currency ?? 'HoloFuel');
  const origins = ((config.values as Row | undefined)?.public_origins ?? []) as string[];
  const address = origins.find((x) => String(x).startsWith('https:')) ?? '';
  const stage = (session?.stage === 'verify' || session?.stage === 'ready' || session?.stage === 'signed-out' ? session.stage : joined ? 'ready' : 'signed-out') as 'signed-out' | 'verify' | 'ready';
  const modeConfirmed = typeof session?.modeConfirmed === 'boolean' ? session.modeConfirmed : freeKnown || joined;
  const rates = (ratesRaw ?? []).map((r) => ({
    key: String(r.description ?? r.key ?? ''),
    label: String(r.label ?? r.description ?? r.key ?? ''),
    price: plain(Number(r.priceInHOT ?? r.price ?? 0)),
    per: String(r.per ?? ''),
    saved: r.saved === false || r.saved === null ? 'false' : 'true',
  }));
  const ratesUnsaved = typeof session?.ratesUnsaved === 'boolean' ? session.ratesUnsaved : rates.some((r) => r.saved === 'false');
  const pricesConfirmed = typeof session?.pricesConfirmed === 'boolean' ? session.pricesConfirmed : rates.length > 0 && !ratesUnsaved;
  const verified = typeof session?.verified === 'boolean' ? session.verified : false;
  const setupDone = typeof session?.setupDone === 'boolean' ? session.setupDone : (free || joined) && modeConfirmed && (free || pricesConfirmed);
  const editing = (typeof session?.editing === 'string' ? session.editing : null) as WizardStep | null;
  const step = deriveWizardStep({
    enabled: enabled === true,
    joined,
    free,
    stage,
    modeConfirmed: modeConfirmed === true,
    pricesConfirmed,
    ratesUnsaved,
    editing,
    reachabilityVerified: verified,
    setupDone,
  });

  const entries = entriesOf(historyRaw);
  let inSum = 0;
  let outSum = 0;
  let inCount = 0;
  let outCount = 0;
  const recent: { amount: string; from: string; date: string }[] = [];
  const paidBy = new Map<string, { sum: number; count: number }>();
  for (const row of entries) {
    const dir = directionOf(row);
    const amount = amountOf(row);
    if (!dir || amount === null) continue;
    if (String(row.unit ?? unit).toUpperCase() !== unit.toUpperCase()) continue;
    if (row.status === 'pending' || row.status === 'rejected' || row.status === null) continue;
    const who = fromOf(row);
    if (dir === 'in') {
      inSum += amount;
      inCount += 1;
      if (recent.length < 5) recent.push({ amount: money(amount, unit), from: who, date: String(row.timestamp ?? row.date ?? '').slice(0, 10) });
      if (who) {
        const had = paidBy.get(who) ?? { sum: 0, count: 0 };
        paidBy.set(who, { sum: had.sum + amount, count: had.count + 1 });
      }
    } else {
      outSum += amount;
      outCount += 1;
    }
  }

  const rows = users.map((u) => {
    const at = u.lastSeen ? Date.parse(u.lastSeen) : NaN;
    const online = Number.isFinite(at) && now - at <= ONLINE_WINDOW_MS;
    const seen = Number.isFinite(at) ? ago(now - at) : '';
    const metered = !(free || u.freeAccess === true);
    const credits = creditsOf(u.remainingCredits);
    const spaces = typeof u.perspectiveCount === 'number' ? u.perspectiveCount : 0;
    const keys = [u.email, u.did, u.hotWalletAddress].filter((x): x is string => Boolean(x));
    let paidSum = 0;
    let paidCount = 0;
    for (const key of keys) {
      const hit = paidBy.get(key);
      if (hit) (paidSum += hit.sum), (paidCount += hit.count);
    }
    return {
      id: u.did,
      name: u.email || shortDid(u.did),
      online,
      seen,
      never: !u.lastSeen,
      metered,
      freeAccess: u.freeAccess === true,
      credits,
      spaces,
      paid: paidCount ? money(paidSum, unit) : '',
      creditRight: metered ? `${credits} credits` : 'Free access',
    };
  }).sort((a, b) => Number(b.online) - Number(a.online));

  const balanceAmount = balanceRaw && (typeof balanceRaw.amount === 'number' || typeof balanceRaw.amount === 'string') ? Number(balanceRaw.amount) : null;
  const balanceUnit = String(balanceRaw?.unit ?? unit);
  const attention: { kind: string; name: string; page: string }[] = [];
  if (!address) attention.push({ kind: 'address', name: '', page: 'node' });
  if (!free) {
    for (const u of rows) if (u.metered && Number(u.credits) <= 0) attention.push({ kind: 'credits', name: u.name, page: 'users' });
    for (const r of rates) if (r.saved === 'false') attention.push({ kind: 'rate', name: r.label, page: 'prices' });
  }

  return {
    free: free ? 'true' : 'false',
    freeKnown: freeKnown ? 'true' : 'false',
    step,
    currency,
    unit,
    balance: balanceAmount === null || Number.isNaN(balanceAmount) ? '' : money(balanceAmount, balanceUnit),
    balanceAmount: balanceAmount === null || Number.isNaN(balanceAmount) ? '' : String(balanceAmount),
    earned: inCount ? money(inSum, unit) : '',
    entries: String(entries.length),
    earnedCount: String(inCount),
    earnedTotal: inCount ? money(inSum, unit) : `0.00 ${unit}`,
    inSummary: `${inCount ? money(inSum, unit) : `0.00 ${unit}`} (${inCount})`,
    outSummary: `${outCount ? money(outSum, unit) : `0.00 ${unit}`} (${outCount})`,
    usersRead,
    userCount: String(rows.length),
    onlineCount: String(rows.filter((u) => u.online).length),
    meteredCount: String(rows.filter((u) => u.metered).length),
    address,
    verified: verified ? 'true' : 'false',
    joined: joined ? 'true' : 'false',
    enabled: enabled === true ? 'true' : 'false',
    ratesCount: String(rates.length),
    ratesUnsaved: ratesUnsaved ? 'true' : 'false',
    payoutSupported: 'false',
    payoutAnswered: 'true',
    probeFailed: 'false',
    receive: String(status?.agentKey ?? ''),
    email: String(session?.email ?? ''),
    role: String(session?.role ?? ''),
    modeName: free ? 'Free for everyone' : 'Paid with HoloFuel',
    users: rows,
    online: rows.filter((u) => u.online).map((u) => ({ name: u.name, standing: u.creditRight })),
    attention,
    rates,
    recent,
  };
}

/** What a view is given as `thing`: scalars in `fields`, lists in `values`. */
export function thingFrom(row: Row, extra: Row = {}): { fields: Record<string, string>; values: Record<string, unknown> } {
  const fields: Record<string, string> = {};
  const values: Record<string, unknown> = {};
  for (const [key, value] of Object.entries({ ...row, ...extra })) {
    if (value === null || value === undefined || value === '') continue;
    if (typeof value === 'object') values[key] = value;
    else fields[key] = String(value);
  }
  return { fields, values };
}
