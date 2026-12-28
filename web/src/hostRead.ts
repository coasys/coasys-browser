/**
 * What host mode draws, read from the same calls `host.ts` already makes.
 * Money is only read. A failed call is an empty field, not a throw: one missing method does not blank the page.
 */
import { deriveWizardStep, hostingOn, type HostRpc, type WizardStep } from './hostMode';
import { ONLINE_WINDOW_MS } from './node/host';

export interface HostUser {
  id: string;
  name: string;
  online: boolean;
  /** Shown after "Last seen" when they are not online. */
  lastSeen: string;
  /** `Free access` or `Metered · 12 credits`. */
  standing: string;
  perspectives: string;
  paid: string;
  freeAccess: boolean;
  credits: string;
}

export interface HostRate {
  key: string;
  label: string;
  summary: string;
  saved: boolean;
}

export interface HostPicture {
  role: string;
  hosting: boolean;
  /** `true` only when `runtime.freeHostingEnabled` is true. `null` keeps the paid rail. */
  free: boolean | null;
  usersRead: boolean;
  users: HostUser[];
  earned: string;
  earnedScope: string;
  balance: string;
  balanceAmount: string;
  network: string;
  unit: string;
  rates: HostRate[];
  attention: { text: string; page: string }[];
  recent: { amount: string; from: string; date: string }[];
  /** No node in this repo offers automatic payout. The manual card is the one WE shows then. */
  payoutSupported: boolean;
  address: string;
  verified: boolean;
  wizard: WizardStep;
  joined: boolean;
  stage: 'signed-out' | 'verify' | 'ready';
  email: string;
  /** Who may join, in a sentence. `signup: no_one` does not turn hosting off. */
  policy: string;
  receive: string;
  historyRead: boolean;
  history: { label: string; hint: string }[];
  incoming: string;
  outgoing: string;
}

const WHO: Record<string, string> = {
  anyone: 'Everybody who has the address may join',
  by_invite: 'Who has an invitation may join',
  no_one: 'Nobody new may join',
};

const quiet = async <T>(p: Promise<unknown>, none: T): Promise<T> => {
  try {
    return (await p) as T;
  } catch {
    return none;
  }
};

function shortDid(id: string): string {
  return id.length > 20 ? `${id.slice(0, 14)}…${id.slice(-4)}` : id;
}

function num(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

function textAmount(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  return '';
}

/** A balance the node may return as a string, a number, or `{ amount, unit }`. */
export function balanceOf(raw: unknown, unit: string): { text: string; amount: string } {
  if (raw == null || raw === '') return { text: '', amount: '' };
  if (typeof raw === 'string' || typeof raw === 'number') {
    const amount = String(raw);
    return { text: unit ? `${amount} ${unit}` : amount, amount };
  }
  if (typeof raw !== 'object') return { text: '', amount: '' };
  const o = raw as Record<string, unknown>;
  const amount = textAmount(o.amount ?? o.balance ?? o.spendable);
  if (!amount) return { text: '', amount: '' };
  const u = textAmount(o.unit) || unit;
  return { text: u ? `${amount} ${u}` : amount, amount };
}

function asRows(raw: unknown): Record<string, unknown>[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => {
      if (Array.isArray(item)) return { description: item[0], priceInHOT: item[1] };
      if (item && typeof item === 'object') return item as Record<string, unknown>;
      return { amount: item };
    });
  }
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    for (const key of ['entries', 'items', 'lines', 'history']) if (Array.isArray(o[key])) return asRows(o[key]);
  }
  return [];
}

/** One rate row. A pair `[token, rate]`, or `{ description, priceInHOT }`, as the node sends either. */
export function rateRows(raw: unknown, unit: string): HostRate[] {
  return asRows(raw).map((row, i) => {
    const key = String(row.description ?? row.token ?? row.key ?? i);
    const label = String(row.label ?? row.description ?? row.token ?? key);
    const price = row.priceInHOT ?? row.rate ?? row.price;
    const saved = price != null && price !== '' && row.saved !== false && row.unsaved !== true;
    const summary = saved ? `${price} ${unit}` : 'No rate saved';
    return { key, label, summary, saved };
  });
}

function money(n: number, unit: string): string {
  const text = (Math.round(n * 100) / 100).toFixed(2);
  return unit ? `${text} ${unit}` : text;
}

/** The picture the pages draw. `now` is the clock the online window is measured against. */
export async function readHostMode(rpc: HostRpc, now = Date.now()): Promise<HostPicture> {
  const [session, enabled, freeRead] = await Promise.all([
    quiet<{ role?: string } | null>(rpc.call('user.currentSession'), null),
    quiet<boolean | null>(rpc.call('user.multiUserEnabled'), null),
    quiet<boolean | null>(rpc.call('runtime.freeHostingEnabled'), null),
  ]);
  const role = typeof session?.role === 'string' ? session.role : '';
  const settled = typeof enabled === 'boolean' && role !== '';
  const hosting = settled && hostingOn({ multiUserEnabled: enabled === true, role });
  const free = freeRead === true ? true : freeRead === false ? false : null;
  const base = picture({ role, hosting, free });
  if (!hosting) return base;

  let usersRead = true;
  const usersRaw = await rpc.call('user.list').then(
    (v) => v,
    () => {
      usersRead = false;
      return [];
    },
  );
  const [ratesRaw, status, balanceRaw, historyRaw, config, policy] = await Promise.all([
    quiet<unknown>(rpc.call('runtime.hostRates'), []),
    quiet<{ joined?: boolean; agentKey?: string; ledger?: { currency?: string; unit?: string } } | null>(rpc.call('runtime.unytStatus'), null),
    quiet<unknown>(rpc.call('runtime.unytWalletBalance'), null),
    quiet<unknown>(rpc.call('runtime.unytWalletHistory'), null),
    quiet<{ values?: { public_origins?: string[] } }>(rpc.call('runtime.config'), {}),
    quiet<{ signup?: string } | null>(rpc.call('host.policy'), null),
  ]);

  const network = status?.ledger?.currency || 'HoloFuel';
  const unit = status?.ledger?.unit || 'HoloFuel';
  const rates = rateRows(ratesRaw, unit);
  const rows = asRows(usersRaw);
  const users: HostUser[] = rows.map((u) => {
    const id = String(u.did ?? u.id ?? '');
    const email = typeof u.email === 'string' && u.email ? u.email : '';
    const seenAt = typeof u.lastSeen === 'string' ? Date.parse(u.lastSeen) : NaN;
    const online = Number.isFinite(seenAt) && now - seenAt <= ONLINE_WINDOW_MS;
    const freeAccess = u.freeAccess === true;
    const credits = String(u.remainingCredits ?? u.credits ?? '0');
    const count = num(u.perspectiveCount);
    return {
      id,
      name: email || shortDid(id),
      online,
      lastSeen: Number.isFinite(seenAt) ? new Date(seenAt).toLocaleString() : 'never',
      standing: free === true || freeAccess ? 'Free access' : `Metered · ${credits} credits`,
      perspectives: count ? `${count} ${count === 1 ? 'perspective' : 'perspectives'}` : '',
      paid: '',
      freeAccess,
      credits,
    };
  });

  const history = asRows(historyRaw).map((entry) => {
    const direction = String(entry.direction ?? 'in');
    const amount = textAmount(entry.amount ?? entry.cost);
    const who = String(entry.counterparty ?? entry.from ?? entry.email ?? '');
    const date = textAmount(entry.date ?? entry.timestamp);
    return {
      direction,
      amount: amount ? num(amount) : 0,
      amountText: amount ? `${amount} ${unit}` : '',
      who,
      date,
      label: String(entry.label ?? (direction === 'out' ? 'Sent' : 'Received')),
    };
  });
  const incoming = history.filter((h) => h.direction !== 'out');
  const outgoing = history.filter((h) => h.direction === 'out');
  const earned = incoming.length ? money(incoming.reduce((s, h) => s + h.amount, 0), unit) : '';
  const balance = balanceOf(balanceRaw, unit);
  const address = config.values?.public_origins?.find((x) => x.startsWith('https:')) ?? '';
  const joined = status?.joined === true;
  const unsaved = rates.some((r) => !r.saved);
  const attention: HostPicture['attention'] = [];
  if (!address) attention.push({ text: 'People cannot reach this host. Check its public address.', page: 'node' });
  if (free !== true) {
    for (const u of users) if (!u.freeAccess && num(u.credits) <= 0) attention.push({ text: `${u.name} is out of credits.`, page: 'users' });
    for (const r of rates) if (!r.saved) attention.push({ text: `No rate saved for ${r.label}.`, page: 'prices' });
  }
  const signup = policy?.signup ?? '';
  return picture({
    role,
    hosting: true,
    free,
    usersRead,
    users,
    earned,
    earnedScope: earned ? 'Loaded wallet page only.' : '',
    balance: balance.text,
    balanceAmount: balance.amount,
    network,
    unit,
    rates,
    attention,
    recent: incoming.slice(0, 5).map((h) => ({ amount: h.amountText, from: h.who, date: h.date })),
    payoutSupported: false,
    address,
    verified: false,
    wizard: deriveWizardStep({
      enabled: true,
      joined,
      free: free === true,
      stage: 'signed-out',
      modeConfirmed: free === true || joined,
      pricesConfirmed: rates.length > 0 && !unsaved,
      ratesUnsaved: unsaved,
      editing: null,
      reachabilityVerified: false,
      setupDone: free === true || joined,
    }),
    joined,
    stage: 'signed-out',
    email: '',
    policy: WHO[signup] ?? '',
    receive: status?.agentKey ?? '',
    historyRead: historyRaw != null,
    history: history.map((h) => ({ label: `${h.label}${h.amountText ? ` · ${h.amountText}` : ''}`, hint: [h.direction === 'out' ? 'to' : 'from', h.who, h.date].filter(Boolean).join(' · ') })),
    incoming: historyRaw != null ? `${money(incoming.reduce((s, h) => s + h.amount, 0), unit)} (${incoming.length})` : '',
    outgoing: historyRaw != null ? `${money(outgoing.reduce((s, h) => s + h.amount, 0), unit)} (${outgoing.length})` : '',
  });
}

/** A picture the screens and the checks can start from. Every field is set; pass only what changes. */
export function picture(over: Partial<HostPicture> = {}): HostPicture {
  return {
    role: 'operator',
    hosting: false,
    free: null,
    usersRead: false,
    users: [],
    earned: '',
    earnedScope: '',
    balance: '',
    balanceAmount: '',
    network: 'HoloFuel',
    unit: 'HoloFuel',
    rates: [],
    attention: [],
    recent: [],
    payoutSupported: false,
    address: '',
    verified: false,
    wizard: 'off',
    joined: false,
    stage: 'signed-out',
    email: '',
    policy: '',
    receive: '',
    historyRead: false,
    history: [],
    incoming: '',
    outgoing: '',
    ...over,
  };
}
