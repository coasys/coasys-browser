/**
 * How a shared perspective stands with the others, in plain words, from what the host says of it. Nothing is
 * claimed that is not in there: what a language does not report is left out. No DOM and no call here.
 */
import { kindOf, type Over } from './signs';

/** What is used of the host's answer. Times are milliseconds. */
export interface Status {
  state?: string;
  sync?: { lastAt?: number; lastErrorAt?: number; lastError?: string; nextAt?: number };
  outbound?: { queuedDiffs?: number; parkedDiffs?: number; lastCommitAt?: number; lastCommitError?: string };
  inbound?: { lastDiffAt?: number };
  store?: { links?: number; sharedLinks?: number };
  language?: { address?: string; loaded?: boolean; storageBytes?: number; calls?: number; errors?: number; inFlight?: number; meanCallMs?: number; heap?: { usedBytes?: number }; report?: Record<string, string | number | boolean> };
}
/** `ok`: in step. `busy`: something comes or waits to go. `off`: it does not answer. `none`: not known. */
export type Mood = 'ok' | 'busy' | 'off' | 'none';
export interface How { mood: Mood; /** One sentence. */ say: string; /** What else there is to it. */ more: string[] }

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
/** The time of day, and the day too when it is another one. */
export const clock = (at: number, now = Date.now()): string => {
  const [d, n] = [new Date(at), new Date(now)];
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return d.toDateString() === n.toDateString() ? time : `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${time}`;
};
/** An error that says nobody answered, and not that somebody said no. */
const DEAF = /connect|network|fetch|timed? ?out|unreachable|refused|dns|socket|\b50[234]\b|error sending request/i;
const number = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

/** `sync`: the word the page has for the state (`SYNC`), which is there before anything is asked. */
export function howOf(s: Status | undefined, over: Over | undefined, sync: string, now = Date.now()): How {
  const server = over !== undefined && kindOf(over.way) === 'server';
  if (sync === 'sharing') return { mood: 'busy', say: 'It is being shared: your host makes what connects it, and publishes it.', more: [] };
  if (sync === 'joining') return { mood: 'busy', say: 'Your host is joining. Nothing of it is here yet.', more: [] };
  if (sync === 'broken') return { mood: 'off', say: 'Not connected: what connects it with the others could not be installed on your host. What you write here stays here.', more: [] };
  if (!s) return sync === 'coming' ? { mood: 'busy', say: 'Not all of it has come from the others yet.', more: [] } : sync === 'in-order' ? { mood: 'ok', say: 'In step.', more: [] } : { mood: 'none', say: 'How it stands is not known.', more: [] };
  const { sync: ran = {}, outbound: out = {}, inbound = {} } = s;
  const report = s.language?.report ?? {};
  const [waits, refused, held] = [out.queuedDiffs ?? 0, out.parkedDiffs ?? 0, number(report.heldEntries) ?? 0];
  const more: string[] = [];
  if (inbound.lastDiffAt) more.push(`Something came last at ${clock(inbound.lastDiffAt, now)}.`);
  if (out.lastCommitAt) more.push(`Something of yours went out last at ${clock(out.lastCommitAt, now)}.`);
  if (held) more.push(`${count(held, 'change has', 'changes have')} come that your host can not open yet: it waits for the key from somebody who has it.`);
  if (refused) more.push(`${count(refused, 'change of yours was', 'changes of yours were')} refused and will not be sent again.`);
  const waiting = waits ? `${count(waits, 'change of yours waits', 'changes of yours wait')} to go out.` : '';
  // Failing now: the last try went wrong, or the open line to the server is cut and the language says it is behind.
  const fails = (ran.lastErrorAt ?? 0) > (ran.lastAt ?? 0);
  const cut = server && report.socketConnected === false && sync !== 'in-order';
  if (fails || cut) {
    const good = Math.max(ran.lastAt ?? 0, number(report.lastPullAt) ?? 0);
    const deaf = cut || DEAF.test(ran.lastError ?? '');
    const say = deaf && server ? `The server ${good ? `has not answered since ${clock(good, now)}` : 'does not answer'}.` : `Getting what is new does not work${good ? `, since ${clock(good, now)}` : ''}.`;
    return { mood: 'off', say, more: [waiting && waiting.replace(/\.$/, ', as soon as it works again.'), ran.nextAt && ran.nextAt > now ? `Your host tries again by itself, at ${clock(ran.nextAt, now)} at the latest.` : 'Your host tries again by itself.', ...more].filter(Boolean) };
  }
  const [at, head] = [number(report.cursor), number(report.roomHead)];
  if (at !== undefined && head !== undefined && head > at) return { mood: 'busy', say: `It is getting what is new: ${at} of ${head} changes are here.`, more: [waiting, ...more].filter(Boolean) };
  if (sync === 'coming') return { mood: 'busy', say: 'It is getting what is new from the others.', more: [waiting, server ? '' : 'How much is still to come nobody says here.', ...more].filter(Boolean) };
  if (waits) return { mood: 'busy', say: waiting, more: [out.lastCommitError ? 'The last try to send did not work. Your host tries again by itself.' : '', ...more].filter(Boolean) };
  return { mood: 'ok', say: 'In step: your host has what the others have sent, and all of yours has gone out.', more };
}

/** What each thing is that passes, and who can read it. Of a language that is not known nothing is claimed. */
export function openOf(over: Over | undefined): { shut: string[]; seen: string[]; note: string } {
  if (over?.way === 'server') return { shut: ['What is written, changed or taken away in this perspective. It is sealed before it leaves your host, and only hosts of people who are in it can open it.'], seen: ['Who is in this perspective, who is here and when.', 'When something is written, and how big it is.', 'What sets up a call, and who looks at what: that is not sealed.'], note: 'Whoever runs the server can see this:' };
  if (over?.way === 'holochain') return { shut: ['There is no server that all of it goes through. What goes from one host to another is encrypted on the way.'], seen: ['Everybody who is in this perspective keeps a part of it for the others, and can read it.', 'Servers that help hosts to find each other see their addresses on the internet, and not what is written.'], note: 'What others see:' };
  if (!over) return { shut: [], seen: [], note: 'That depends on over what it is shared, and that is not known here.' };
  return { shut: [], seen: [], note: 'This browser does not know how this one carries what is written, nor who can read it on the way. Ask whoever made it.' };
}
/** Who runs the server, as far as its address says. */
export const runs = (over: Over | undefined): string => {
  if (!over || kindOf(over.way) !== 'server') return '';
  if (!over.host) return 'the one built into its link language';
  const host = over.host.replace(/:\d+$/, '');
  if (/(^|\.)coasys\.(app|org|id)$/.test(host)) return 'run by Coasys';
  if (['localhost', '127.0.0.1', '[::1]'].includes(host)) return 'on the computer your host runs on';
  return 'who runs it is not known here';
};
