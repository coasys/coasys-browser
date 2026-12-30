/**
 * A session is renewed before it ends, and nothing is said of that. The sign-in page signs a
 * renewal and the host takes it (`user.renewSession`). When that is refused, the page says one
 * sentence and offers Continue with Coasys ID. A window that did not open is not a refusal.
 */
import { BEGIN } from '../app/brand';

/** How long before the end a session is renewed, as Connect does. */
export const LEAD_S = 300;

/** The one sentence when a renewal is refused. */
export const REFUSED = 'The renewal was refused.';

export interface Quiet {
  /** Nothing, when nothing is said. The one sentence, when the renewal was refused. */
  sentence: string | null;
  /** Continue with Coasys ID, beside that sentence. */
  action: string | null;
}

const none: Quiet = { sentence: null, action: null };

/** Seconds left are inside the lead, and the session has not ended. */
export function near(expiresAt: number, now = Date.now()): boolean {
  const left = expiresAt - now / 1000;
  return left > 0 && left <= LEAD_S;
}

/** A window that never opened, or was closed, is not the host refusing. */
function refused(e: unknown): boolean {
  if (!(e instanceof Error)) return true;
  if (e.name === 'PopupBlocked') return false;
  return !/blocked the Connect window|was closed|did not load|cancelled|There is no session/.test(e.message);
}

/**
 * Renews a session that is near its end. Nothing is said when it is renewed, or when the window
 * did not open. A refusal is the one sentence and Continue with Coasys ID.
 */
export async function quietly(session: { expiresAt: number; renew(): Promise<void> }, now = Date.now()): Promise<Quiet> {
  if (!near(session.expiresAt, now)) return none;
  try {
    await session.renew();
    return none;
  } catch (e) {
    return refused(e) ? { sentence: REFUSED, action: BEGIN } : none;
  }
}

/** Puts that on `box`: nothing, or the one sentence and its action. */
export function showQuiet(box: HTMLElement, result: Quiet, go: () => void): void {
  box.replaceChildren();
  if (!result.sentence || !result.action) {
    box.setAttribute('hidden', '');
    return;
  }
  const said = document.createElement('span');
  said.className = 'said';
  said.textContent = result.sentence;
  const action = document.createElement('button');
  action.type = 'button';
  action.name = 'continue';
  action.textContent = result.action;
  action.addEventListener('click', go);
  box.append(said, action);
  box.removeAttribute('hidden');
}
