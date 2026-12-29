/**
 * What a host answers about the person. Not written yet: the test asks for it and gets nothing.
 */
import type { MeKnown } from '../me/words';

export async function readMe(_rpc: { call(type: string, params?: Record<string, unknown>): Promise<unknown> }): Promise<MeKnown> {
  return {};
}
