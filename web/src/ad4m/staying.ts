/**
 * Connect, with a session that can be put down and taken up again. The library holds it in memory only and has no way in for
 * one that is there already, so this reaches for five of its parts by name. They are those of the version `web/package.json`
 * names; `scripts/check-stay.mjs` says when they are others. When the library can do it itself, that part of this file goes.
 * Whatever client the library makes, the session here gets the page's own (`connectClient.ts`).
 */
import { Ad4mConnect } from '@coasys/connect';

import { sessionClient } from './connectClient';
import type { Session } from './kept';

interface Parts {
  session?: Pick<Session, 'grantId' | 'expiresAt' | 'state'>;
  adopt(client?: { close(): void }): void;
  scheduleRenewal(): void;
  setAuth(state: 'authenticated'): void;
  endSession(announce: boolean): void;
}

export class Staying extends Ad4mConnect {
  private get parts(): Parts {
    return this as unknown as Parts;
  }
  constructor(options: ConstructorParameters<typeof Ad4mConnect>[0]) {
    super(options);
    const adopt = this.parts.adopt.bind(this) as (client: object) => void;
    // The library has set the address and the token by now. Its client has sent nothing yet.
    this.parts.adopt = (theirs) => {
      theirs?.close();
      adopt(sessionClient(this.baseUrl, this.token));
    };
  }
  /** The session as it is now. */
  held(): Session | undefined {
    const { session } = this.parts;
    return session && { url: this.baseUrl, token: this.token, grantId: session.grantId, state: session.state, expiresAt: session.expiresAt };
  }
  take({ url, token, grantId, state, expiresAt }: Session): void {
    this.parts.session = { grantId, state, expiresAt };
    [this.baseUrl, this.token] = [url, token];
    this.parts.adopt();
    this.parts.scheduleRenewal();
    this.parts.setAuth('authenticated');
  }
  /** Another one takes its place in this tab. It is not ended at the node: another tab may be in it. */
  let(): void {
    this.parts.endSession(false);
  }
  /** Another tab renewed it. */
  renewedElsewhere({ token, expiresAt }: Session): void {
    const { session } = this.parts;
    if (!session || token === this.token) return;
    session.expiresAt = expiresAt;
    this.token = token;
    this.ad4mClient?.setToken(token);
    this.parts.scheduleRenewal();
  }
  /** The node is there and takes the token. While it is away this waits; `false` when the session is over. */
  async reached(): Promise<boolean> {
    for (let client = this.ad4mClient; client && client === this.ad4mClient; ) {
      try {
        await client.agent.currentSession();
        return client === this.ad4mClient;
      } catch (e) {
        // A token that is no good: the node closes the line (1008), the client makes a 401 of it, and the library has ended the session by now.
        if (client !== this.ad4mClient) return false;
        // It was read, and is not for this session to ask.
        if ([403, 404].includes((e as { status?: number }).status ?? 0)) return client === this.ad4mClient;
        // A node that starts is there before it can answer.
        console.warn('the node does not answer yet:', e instanceof Error ? e.message : e);
        await new Promise((ok) => setTimeout(ok, 1000));
      }
    }
    return false;
  }
}
