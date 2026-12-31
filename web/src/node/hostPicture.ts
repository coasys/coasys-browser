/**
 * The host-mode picture, as one row of the `HostScreen` noun. Numbers, relative times and sums
 * live here. The sentences live in `trees/host`. Nothing here sends money.
 *
 * Relative time matches WE's `ago` (`hostingUsersView.ts`). The wallet scope matches
 * `historyScope`: the loaded page only.
 */
import { deriveWizardStep, type WizardStep } from './hostMode';
import { hostingDraft } from './hostIndex';

type Call = (type: string, params?: Record<string, unknown>) => Promise<unknown>;
type Row = Record<string, unknown>;

const ONLINE_WINDOW_MS = 600_000;

const quiet = async <T>(p: Promise<unknown>, none: T): Promise<T> => p.then((v) => v as T, () => none);
/** A throw is "not read". A value, including null, is an answer. */
const heard = async (p: Promise<unknown>): Promise<{ ok: boolean; value: unknown }> => {
  try { return { ok: true, value: await p }; }
  catch { return { ok: false, value: null }; }
};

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
  const text = typeof raw === 'number' || typeof raw === 'string' ? String(raw).trim() : '';
  const n = Number(text === '' ? raw : text);
  if (!Number.isFinite(n)) return String(raw ?? '0');
  const frac = (text.split('.')[1] ?? '').replace(/e.*$/i, '').length;
  const max = Math.min(8, Math.max(2, frac));
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: max });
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

/** Same three sentences as the host page. A missing policy says nothing, and the tree keeps its own line. */
const WHO: Record<string, string> = {
  anyone: 'Everybody who has the address may join',
  by_invite: 'Who has an invitation may join',
  no_one: 'Nobody new may join',
};

const UNYT_HF = '0';
const INCOMING = new Set(['incoming', 'in', 'credit', 'received', 'receive']);
const OUTGOING = new Set(['outgoing', 'out', 'debit', 'sent', 'send', 'spend']);
const STEP_PRIORITY: Record<string, number> = { Reject: 5, Rejection: 5, Declined: 5, Cancelled: 5, Accept: 4, Receipt: 4, Commitment: 2, Proposal: 1 };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function toNumber(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
}
function parsed(v: unknown): unknown {
  if (typeof v !== 'string') return v;
  const token = v.trim();
  if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(token)) return token;
  try { return JSON.parse(v); } catch { return v; }
}
function pick(obj: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) if (obj[key] !== undefined && obj[key] !== null) return obj[key];
  return undefined;
}
/** A Unyt amount map (`{"0": 1020}`) or a plain number. HF is the index `"0"`. */
function unytEntry(v: unknown): { unitIndex: string | null; value: unknown } {
  if (!isRecord(v)) return { unitIndex: null, value: v };
  if (UNYT_HF in v) return { unitIndex: UNYT_HF, value: v[UNYT_HF] };
  const first = Object.entries(v)[0];
  return first === undefined ? { unitIndex: null, value: undefined } : { unitIndex: first[0], value: first[1] };
}
function plainDecimal(token: string): string {
  const m = /^(-?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/.exec(token);
  if (!m) return token;
  const digits = m[2] + (m[3] ?? '');
  const point = m[2].length + Number(m[4]);
  const text = point <= 0 ? `0.${'0'.repeat(-point)}${digits}` : point >= digits.length ? `${digits}${'0'.repeat(point - digits.length)}` : `${digits.slice(0, point)}.${digits.slice(point)}`;
  return m[1] + text.replace(/^0+(?=\d)/, '');
}
function amountText(v: unknown): string | null {
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return plainDecimal(v.trim());
  const n = toNumber(v);
  return n === null ? null : plainDecimal(String(n));
}
function namedUnit(explicit: unknown, unitIndex: string | null): string | null {
  if (typeof explicit === 'string' && explicit) return explicit;
  if (unitIndex !== null && unitIndex !== UNYT_HF) return `unit ${unitIndex}`;
  return null;
}
function unytStatus(txType: string): 'completed' | 'pending' | 'rejected' | null {
  if (txType === 'Accept' || txType === 'Receipt') return 'completed';
  if (txType === 'Proposal' || txType === 'Commitment') return 'pending';
  if (['Reject', 'Rejection', 'Declined', 'Cancelled'].includes(txType)) return 'rejected';
  return null;
}
function ledgerDate(v: unknown): string {
  const n = toNumber(v);
  if (n !== null) {
    const ms = n > 1e14 ? n / 1000 : n > 1e11 ? n : n * 1000;
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return typeof v === 'string' ? v : '';
}

interface LedgerRow { amount: number | null; direction: 'in' | 'out' | ''; unit: string | null; from: string; date: string; status: string | null }

/** One history entry, the same read as WE's `toLedgerEntry`: sign and `tx_type`, not a made-up direction field. */
function toLedgerEntry(entry: unknown): LedgerRow {
  if (!isRecord(entry)) return { amount: null, direction: '', unit: null, from: '', date: '', status: null };
  const amountField = unytEntry(pick(entry, ['amount', 'value', 'quantity', 'balance', 'available', 'spendable']));
  const raw = toNumber(amountField.value);
  const txType = typeof entry.tx_type === 'string' ? entry.tx_type : '';
  const dirText = String(pick(entry, ['direction', 'type', 'kind']) ?? '').toLowerCase();
  const direction = INCOMING.has(dirText) ? 'in' : OUTGOING.has(dirText) || (raw !== null && raw < 0) ? 'out' : txType && raw !== null && raw > 0 ? 'in' : '';
  const otherRaw = pick(entry, ['counterparty', 'counterparty_agent', 'counterpartyAgent', 'from', 'sender', 'spender', 'to', 'recipient', 'receiver']);
  const other = Array.isArray(otherRaw) ? otherRaw[0] : otherRaw;
  return {
    amount: raw === null ? null : Math.abs(raw),
    direction: direction as LedgerRow['direction'],
    unit: namedUnit(pick(entry, ['unit', 'currency', 'symbol']), amountField.unitIndex),
    from: typeof other === 'string' ? other : '',
    date: ledgerDate(pick(entry, ['timestamp', 'time', 'date', 'created_at', 'createdAt'])),
    status: txType ? unytStatus(txType) : typeof entry.status === 'string' ? entry.status : null,
  };
}
function rootId(tx: Record<string, unknown>): string | null {
  const deepest = (t: Record<string, unknown>): string | null => {
    const h = t.history;
    if (!Array.isArray(h) || h.length === 0) return null;
    for (const step of h) {
      const found = isRecord(step) ? deepest(step) : null;
      if (found) return found;
    }
    const last: unknown = h[h.length - 1];
    return isRecord(last) && (typeof last.id === 'string' || typeof last.id === 'number') ? String(last.id) : null;
  };
  const own = typeof tx.id === 'string' || typeof tx.id === 'number' ? String(tx.id) : null;
  return deepest(tx) ?? own;
}
/** Proposal and accept of one transfer become the step that says where it stands. Same fold as WE's `collapseFlows`. */
function collapseFlows(list: unknown[]): unknown[] {
  const flows = new Map<string, Record<string, unknown>>();
  const loose: unknown[] = [];
  for (const tx of list) {
    const root = isRecord(tx) && typeof tx.tx_type === 'string' ? rootId(tx) : null;
    if (!root || !isRecord(tx)) { loose.push(tx); continue; }
    const existing = flows.get(root);
    const rank = (t: Record<string, unknown>) => STEP_PRIORITY[String(t.tx_type)] ?? 0;
    if (!existing || rank(tx) > rank(existing)) flows.set(root, tx);
  }
  if (flows.size === 0) return list;
  const time = (t: unknown) => (isRecord(t) ? (toNumber(t.timestamp) ?? 0) : 0);
  return [...flows.values(), ...loose].sort((a, b) => time(b) - time(a));
}
function historyRows(page: unknown): LedgerRow[] {
  const value = parsed(page);
  const list = Array.isArray(value) ? value : isRecord(value) && Array.isArray(value.items) ? value.items : isRecord(value) && Array.isArray(value.entries) ? value.entries : isRecord(value) && Array.isArray(value.history) ? value.history : [];
  return collapseFlows(list).map(toLedgerEntry);
}
/** `get_ledger` (`{ balance: {"0": 1020} }`) or a plain `{ amount, unit }`. A null unit is HF. */
function readBalance(ledger: unknown): { amount: string; unit: string | null } | null {
  if (ledger == null || ledger === '') return null;
  const value = parsed(ledger);
  if (!isRecord(value)) {
    const amount = amountText(unytEntry(value).value);
    return amount == null ? null : { amount, unit: null };
  }
  const top = pick(value, ['balance', 'available', 'amount']);
  const field = unytEntry(top !== undefined ? top : value);
  const amount = amountText(field.value);
  if (amount == null) return null;
  return { amount, unit: namedUnit(pick(value, ['unit', 'currency', 'symbol']), field.unitIndex) };
}

/** One `HostScreen` row. `now` is the clock the relative times use. Wallet reads can finish after the row. */
export async function buildHostPicture(call: Call, now = Date.now(), opts?: { known?: { session: Row | null; enabled: boolean | null }; onWallet?: (row: Row) => void }): Promise<Row> {
  const known = opts?.known;
  const balanceP = heard(call('runtime.unytWalletBalance'));
  const historyP = heard(call('runtime.unytWalletHistory'));
  const [session, enabled, freeRaw, usersRaw, ratesRaw, status, config, policy] = await Promise.all([
    known ? Promise.resolve(known.session) : quiet<Row | null>(call('user.currentSession'), null),
    known ? Promise.resolve(known.enabled) : quiet<boolean | null>(call('user.multiUserEnabled'), null),
    quiet<boolean | null>(call('runtime.freeHostingEnabled'), null),
    quiet<unknown>(call('user.list'), null),
    quiet<Row[] | null>(call('runtime.hostRates'), null),
    quiet<Row | null>(call('runtime.unytStatus'), null),
    quiet<Row>(call('runtime.config'), { values: {} }),
    quiet<Row>(call('host.policy'), {}),
  ]);
  const settledWallet = Promise.all([balanceP, historyP]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const walletNow = opts?.onWallet
    ? await Promise.race([settledWallet, new Promise<null>((ok) => { timer = setTimeout(() => ok(null), 0); })])
    : await settledWallet;
  if (timer) clearTimeout(timer);
  const balanceRaw = (walletNow && walletNow[0].ok ? walletNow[0].value : null) as Row | null;
  const historyKnown = Boolean(walletNow?.[1].ok);
  const historyRaw = historyKnown && walletNow ? walletNow[1].value : null;
  const users = Array.isArray(usersRaw) ? usersRaw as User[] : [];
  const usersRead = usersRaw == null ? 'failed' : 'ok';
  const free = freeRaw === true;
  const freeKnown = freeRaw === true || freeRaw === false;
  const joined = status?.joined === true;
  const unit = String((status?.ledger as Row | undefined)?.unit ?? (balanceRaw?.unit as string | undefined) ?? 'HF');
  const currency = String((status?.ledger as Row | undefined)?.currency ?? 'HoloFuel');
  const origins = ((config && typeof config === 'object' ? (config.values as Row | undefined) : undefined)?.public_origins ?? []) as string[];
  const address = origins.find((x) => String(x).startsWith('https:')) ?? '';
  // A session that names the step wins (the pictures do). Otherwise the choice made in this
  // window does. Knowing the free flag is not itself a choice: the Free or Paid card stays up
  // until the person picks one. A host that has already joined skips that card.
  const draft = hostingDraft();
  const stage = (session?.stage === 'verify' || session?.stage === 'ready' || session?.stage === 'signed-out' ? session.stage : draft.stage !== 'signed-out' ? draft.stage : joined ? 'ready' : 'signed-out') as 'signed-out' | 'verify' | 'ready';
  const modeConfirmed = typeof session?.modeConfirmed === 'boolean' ? session.modeConfirmed : draft.modeConfirmed || joined;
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

  const entries = historyRows(historyRaw);
  let inSum = 0;
  let outSum = 0;
  let inCount = 0;
  let outCount = 0;
  const recent: { amount: string; from: string; date: string }[] = [];
  const paidBy = new Map<string, { sum: number; count: number }>();
  for (const row of entries) {
    const dir = row.direction;
    const amount = row.amount;
    if (!dir || amount === null) continue;
    if (row.unit !== null && row.unit.toUpperCase() !== unit.toUpperCase()) continue;
    if (row.status === 'pending' || row.status === 'rejected') continue;
    const whoPaid = row.from;
    if (dir === 'in') {
      inSum += amount;
      inCount += 1;
      if (recent.length < 5) recent.push({ amount: money(amount, unit), from: whoPaid, date: row.date.slice(0, 10) });
      if (whoPaid) {
        const had = paidBy.get(whoPaid) ?? { sum: 0, count: 0 };
        paidBy.set(whoPaid, { sum: had.sum + amount, count: had.count + 1 });
      }
    } else {
      outSum += amount;
      outCount += 1;
    }
  }

  // Entries came and none of them could be read: that is not a sum of nothing.
  const summed = historyKnown && (entries.length === 0 || inCount + outCount > 0);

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

  const read = readBalance(balanceRaw);
  const balanceAmount = read ? Number(read.amount) : null;
  const balanceUnit = read?.unit && read.unit.toUpperCase() !== 'HOLOFUEL' ? read.unit : unit;
  const attention: { kind: string; name: string; page: string }[] = [];
  if (!address) attention.push({ kind: 'address', name: '', page: 'node' });
  if (!free) {
    for (const u of rows) if (u.metered && Number(u.credits.replace(/,/g, '')) <= 0) attention.push({ kind: 'credits', name: u.name, page: 'users' });
    for (const r of rates) if (r.saved === 'false') attention.push({ kind: 'rate', name: r.label, page: 'prices' });
  }

  const row: Row = {
    free: free ? 'true' : 'false',
    freeKnown: freeKnown ? 'true' : 'false',
    step,
    currency,
    unit,
    balance: balanceAmount === null || Number.isNaN(balanceAmount) ? '' : money(balanceAmount, balanceUnit),
    balanceAmount: balanceAmount === null || Number.isNaN(balanceAmount) ? '' : String(balanceAmount),
    earned: inCount ? money(inSum, unit) : '',
    entries: historyKnown ? String(entries.length) : '—',
    earnedCount: summed ? String(inCount) : '',
    earnedTotal: !summed ? '—' : inCount ? money(inSum, unit) : `0.00 ${unit}`,
    inSummary: !summed ? '—' : `${inCount ? money(inSum, unit) : `0.00 ${unit}`} (${inCount})`,
    outSummary: !summed ? '—' : `${outCount ? money(outSum, unit) : `0.00 ${unit}`} (${outCount})`,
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
    email: String((typeof session?.email === 'string' && session.email) || draft.email || ''),
    terms: draft.termsText,
    role: String(session?.role ?? ''),
    modeName: free ? 'Free for everyone' : 'Paid with HoloFuel',
    who: WHO[String((policy && typeof policy === 'object' ? policy.signup : '') ?? '')] ?? '',
    users: rows,
    online: rows.filter((u) => u.online).map((u) => ({ name: u.name, standing: u.creditRight })),
    attention,
    rates,
    recent,
  };
  if (opts?.onWallet && !walletNow) {
    const tell = opts.onWallet;
    void Promise.all([balanceP, historyP]).then(([balance, history]) => {
      const cached: Call = (type, params) => {
        if (type === 'runtime.unytWalletBalance') return balance.ok ? Promise.resolve(balance.value) : Promise.reject(new Error('unread'));
        if (type === 'runtime.unytWalletHistory') return history.ok ? Promise.resolve(history.value) : Promise.reject(new Error('unread'));
        return call(type, params);
      };
      return buildHostPicture(cached, now, { known }).then(tell);
    });
  }
  return row;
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
