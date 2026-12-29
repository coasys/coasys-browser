/**
 * What is kept of a sign-in, so that a reload stays connected: the node, its token, and what is needed to renew the token and to
 * end it. It lies in the `sessionStorage` of this tab. Other sites can not read it, and it goes with the tab
 * (a browser that opens closed tabs again brings it back with them). No other tab can read that store, but any page of this same
 * address is given the session when it asks, see below. The node ends the token an hour after it was last renewed. It is
 * not in `localStorage`: there it would outlive every tab, on a computer somebody may only have borrowed. Any script that runs in the
 * page can read it, as it could use the open session: the content policy lets none in from elsewhere.
 *
 * A new tab asks the open ones of this same address over a `BroadcastChannel`, which writes nothing down. By it the tabs also
 * tell each other of a new token, and that somebody logged out: that holds for all that share the session. When the open tabs are at
 * different nodes the new one takes none of them: it would be chance where one is, and what one writes would go there.
 *
 * Which node somebody was at last stays on this device when the session is over (`LastHost`): then one press signs in there again.
 */
import { readAddress } from './reader';


export interface Session { url: string; token: string; grantId: string; state: string; /** In seconds, as the node says it. */ expiresAt: number }
type Said = { type: 'ask' } | { type: 'here' | 'renewed'; session: Session } | { type: 'left'; grantId: string };
/** What is used of a `Storage` and a `BroadcastChannel`. */
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export interface Line { postMessage(said: unknown): void; onmessage: ((e: MessageEvent) => void) | null }

const KEY = 'ad4m-session';
/** An open tab answers at once. One the browser has put to sleep does not, and then one signs in. */
const ANSWER = 400;
/** After the first answer the other tabs have so long: they may be at another node. */
const OTHERS = 100;

/** The node somebody signed in at last, and what for. No token, and nothing else that lets anybody in: it is a name, as in the history of the browser. */
export interface Last { url: string; kind: 'read' | 'write' }
const LAST = 'ad4m-host';
export class LastHost {
  constructor(private store: () => Store) {}
  get(): Last | undefined {
    try {
      const { url, kind } = JSON.parse(this.store().getItem(LAST) ?? 'null') as Last;
      return { url: readAddress(url), kind: kind === 'read' ? 'read' : 'write' };
    } catch {
      return undefined;
    }
  }
  /** A browser that keeps nothing for this page asks for the node each time. */
  save({ url, kind }: Last): void {
    try { this.store().setItem(LAST, JSON.stringify({ url, kind })); } catch { /* the same */ }
  }
  forget(): void {
    try { this.store().removeItem(LAST); } catch { /* the same */ }
  }
}

/** A session that is whole, has not ended, and is at an address a token may go to; or nothing. */
export function whole(it: unknown, now = Date.now()): Session | undefined {
  const s = it as Session | null;
  if (!s || ![s.url, s.token, s.grantId, s.state].every((t) => typeof t === 'string' && t) || typeof s.expiresAt !== 'number') return undefined;
  let url: string;
  try {
    url = readAddress(s.url);
  } catch {
    return undefined;
  }
  return s.expiresAt * 1000 > now ? { url, token: s.token, grantId: s.grantId, state: s.state, expiresAt: s.expiresAt } : undefined;
}

export class Kept {
  /** Another tab renewed the session this one is in. */
  renewed: (session: Session) => void = () => {};
  /** Somebody logged out of it in another tab. */
  left: () => void = () => {};
  private hears = new Set<(session: Session) => void>();

  constructor(private store: Store, private line?: Line) {
    if (line) line.onmessage = (e) => this.hear(e.data as Said);
  }
  get(): Session | undefined {
    try {
      const session = whole(JSON.parse(this.store.getItem(KEY) ?? 'null'));
      if (session) return session;
    } catch { /* not in that form */ }
    this.store.removeItem(KEY);
    return undefined;
  }
  save(session: Session): void {
    const before = this.get();
    this.store.setItem(KEY, JSON.stringify(session));
    if (before?.grantId === session.grantId && before.token !== session.token) this.say({ type: 'renewed', session });
  }
  /** Here only: the others stay in it. */
  drop(): void {
    this.store.removeItem(KEY);
  }
  /** Here, and in every tab with the same session. */
  forget(): void {
    const session = this.get();
    this.store.removeItem(KEY);
    if (session) this.say({ type: 'left', grantId: session.grantId });
  }
  /** The session of the tabs that are open beside this one, if they are all at one node. */
  ask(): Promise<Session | undefined> {
    return new Promise((ok) => {
      const heard: Session[] = [];
      const done = () => (this.hears.delete(hear), ok(heard.every((s) => s.url === heard[0].url) ? heard[0] : undefined));
      let late = setTimeout(done, ANSWER);
      const hear = (session: Session) => {
        if (heard.push(session) === 1) clearTimeout(late), (late = setTimeout(done, OTHERS));
      };
      this.hears.add(hear);
      this.say({ type: 'ask' });
    });
  }
  private say(said: Said): void {
    this.line?.postMessage(said);
  }
  private hear(said: Said): void {
    const mine = this.get();
    if (said.type === 'ask') return void (mine && this.say({ type: 'here', session: mine }));
    if (said.type === 'left') {
      if (mine?.grantId !== said.grantId) return;
      this.store.removeItem(KEY);
      return this.left();
    }
    const session = whole(said.session);
    if (!session) return;
    if (said.type === 'here') for (const f of [...this.hears]) f(session);
    else if (mine?.grantId === session.grantId && mine.url === session.url && mine.token !== session.token && session.expiresAt >= mine.expiresAt) {
      this.store.setItem(KEY, JSON.stringify(session));
      this.renewed(session);
    }
  }
}
