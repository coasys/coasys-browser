/**
 * The client of the session Connect signed in, as this page wants it. Connect makes its own with the plain socket and keeps a
 * renewed token to itself, so `staying.ts` puts this one in its place.
 */
import { Ad4mClient } from '@coasys/ad4m';

import { patient } from './patient';

/** Connect renews its token once an hour: who holds a line of their own is told here. */
export const renewed = new Set<(token: string) => void>();

class Telling extends Ad4mClient {
  override setToken(token: string): void {
    super.setToken(token);
    for (const f of renewed) f(token);
  }
}

export const sessionClient = (url: string, token: string): Ad4mClient => new Telling(url, token, { webSocketImpl: patient(WebSocket) as never });
