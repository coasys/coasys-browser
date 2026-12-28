/**
 * Whether a shared place is still waiting for its room key.
 *
 * `perspective.status` (`PerspectiveStatus`): `language.report` is the link language's own
 * report (`perspectiveSyncStatus`), a record of strings, numbers and booleans. `heldEntries`
 * is how many log entries no key of this agent's key ring opens yet. A language that does not
 * report that name says nothing here. `outbound.queuedDiffs` and `outbound.parkedDiffs` are
 * local diffs still in the queue or taken out of it after the language refused them.
 * `outbound.lastCommitError` is the text of the last commit the language failed, until one
 * is accepted. A refusal that names a key is that text containing "key".
 */

/** Said on the page while the rule holds. */
export const KEY_WAIT = 'Waiting for the key of this place: somebody who is in it has to be online';
/** The first pull needs a moment: nothing is said before this. */
export const QUIET_MS = 10_000;
/** How often the open place reads `perspective.status`, and only while it is open. */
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

/** True when entries wait for a key, or a diff is stuck on a commit error that names one. False for the first {@link QUIET_MS}. */
export function waitingForKey(status: KeyWaitStatus | null | undefined, openedAtMs: number, nowMs: number): boolean {
  if (!Number.isFinite(openedAtMs) || !Number.isFinite(nowMs) || nowMs - openedAtMs < QUIET_MS) return false;
  const report = status?.language?.report;
  if (report && (count(report, 'heldEntries') ?? 0) > 0) return true;
  const out = status?.outbound;
  const stuck = (out?.queuedDiffs ?? 0) > 0 || (out?.parkedDiffs ?? 0) > 0;
  return stuck && /key/i.test(out?.lastCommitError ?? '');
}
