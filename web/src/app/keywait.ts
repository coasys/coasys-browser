/**
 * Whether a shared place is still waiting for its room key.
 *
 * The status of the open place, read through the port: `language.report` is that language's own
 * report, a record of strings, numbers and booleans. `heldEntries`
 * is how many log entries no key of this agent's key ring opens yet. A report without that
 * name says nothing from that count. `waitingForKey`, when the report has it, is above zero
 * while a room key is missing. `outbound.queuedDiffs` and `outbound.parkedDiffs` are
 * local diffs still in the queue or taken out of it after they were refused.
 * `outbound.lastCommitError` is the text of the last commit that failed, until one
 * is accepted. A missing room key there is one of the sentences such a commit throws, not the word alone.
 */

/** Said on the page while the rule holds. */
export const KEY_WAIT = 'Waiting for the key of this place: somebody who is in it has to be online';
/** The first pull needs a moment: nothing is said before this. */
export const QUIET_MS = 10_000;
/** How often the open place reads that status: while it is open, and after its first {@link QUIET_MS} only while a key is awaited. */
export const POLL_MS = 5_000;

export interface KeyWaitStatus {
  language?: { report?: Record<string, string | number | boolean> | null } | null;
  outbound?: { queuedDiffs?: number; parkedDiffs?: number; lastCommitError?: string | null } | null;
}

const count = (report: Record<string, string | number | boolean>, name: string): number | undefined => {
  if (!Object.prototype.hasOwnProperty.call(report, name)) return undefined;
  const v = report[name];
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
};

/** What a commit throws when it has no room key to seal with. The whole sentence, so another that only contains the word is not one. */
const NO_ROOM_KEY = [
  'commit: no room key to encrypt with yet',
  'server-link-language: cannot commit yet — this agent holds no room key it can open. The admin rotates one in, or a member holding one grants it when it is next online.',
];

/** The node refused to say how the place stands: it is not asked again. */
export function stopAsking(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 403;
}

/** True when entries are held, the report says a room key is missing, or a diff is stuck on a commit that throws one. False for the first {@link QUIET_MS}. */
export function waitingForKey(status: KeyWaitStatus | null | undefined, openedAtMs: number, nowMs: number): boolean {
  if (!Number.isFinite(openedAtMs) || !Number.isFinite(nowMs) || nowMs - openedAtMs < QUIET_MS) return false;
  const report = status?.language?.report;
  if (report && (count(report, 'heldEntries') ?? 0) > 0) return true;
  if (report && (count(report, 'waitingForKey') ?? 0) > 0) return true;
  const out = status?.outbound;
  const stuck = (out?.queuedDiffs ?? 0) > 0 || (out?.parkedDiffs ?? 0) > 0;
  const error = out?.lastCommitError ?? '';
  return stuck && NO_ROOM_KEY.some((phrase) => error.includes(phrase));
}
