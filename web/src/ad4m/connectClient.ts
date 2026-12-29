/**
 * The client `@coasys/connect` is built with here (see `vite.config.ts`): the published one, and the one
 * call it lacks. The library is at a newer commit of AD4M than the package on npm; when that has
 * `redeemCode`, this file goes.
 */
import { Ad4mClient as Published } from '@coasys/ad4m';

import { Rpc } from '../node/rpc';
import { patient } from './patient';

/** Connect renews its token once an hour and gives it to its own client only. */
export const renewed = new Set<(token: string) => void>();

export class Ad4mClient extends Published {
  constructor(url: string, token?: string) {
    super(url, token, { webSocketImpl: patient(WebSocket) as never });
    Object.assign(this.agent, {
      redeemCode: async (code: string, codeVerifier: string) => {
        const line = new Rpc(url, undefined);
        try {
          return await line.call('user.redeemCode', { code, codeVerifier });
        } catch (e) {
          throw new Error((e as { message?: string }).message ?? String(e));
        } finally {
          line.close();
        }
      },
    });
  }
  override setToken(token: string): void {
    super.setToken(token);
    for (const f of renewed) f(token);
  }
}
