/** SDK AI calls over the node's existing authenticated socket. No token or second connection. */
import { AIClient, type Ad4mClient, RpcError } from '@coasys/ad4m';
import { ApiClient, LONG_TIMEOUT_MS, type CallOptions, type EventFilter } from '@coasys/ad4m/lib/src/apiClient.js';
import { LONG_METHODS, type RpcMethod, type RpcMethods } from '@coasys/ad4m/lib/src/generated/api/RpcMethods.js';
import type { EventMap, EventName } from '@coasys/ad4m/lib/src/generated/api/Events.js';
import type { Rpc } from '../node/rpc';

export type AiClient = Pick<Ad4mClient, 'ai' | 'on'>;
/** ApiClient is lazy: its constructor opens no socket. Both overrides use the existing Rpc. */
class NodeAiTransport extends ApiClient {
  constructor(private line: Rpc, private watch: (event: string, handler: (frame: Record<string, unknown>) => void) => () => void) { super(line.url); }
  override async call<M extends RpcMethod>(method: M, params: RpcMethods[M]['params'], options: CallOptions = {}): Promise<RpcMethods[M]['result']> {
    if (!method.startsWith('ai.')) throw new Error('The AI surface cannot call non-AI methods');
    if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const request = this.line.begin(method, params as Record<string, unknown>);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let abort = () => {};
    try {
      return await Promise.race([
        request.answer,
        new Promise<never>((_, reject) => {
          abort = () => {
            void this.line.call('request.cancel', { targetId: request.id }).catch(() => {});
            reject(new DOMException('Aborted', 'AbortError'));
          };
          options.signal?.addEventListener('abort', abort, { once: true });
          timer = setTimeout(() => reject(new RpcError(408, 'The AI call timed out')), options.timeoutMs ?? (LONG_METHODS.has(method) ? LONG_TIMEOUT_MS : 30_000));
        }),
      ]) as RpcMethods[M]['result'];
    } catch (error) {
      if (error instanceof Error) throw error;
      const e = error as { code?: number; message?: string };
      throw new RpcError(e.code ?? 0, e.message ?? String(error));
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', abort);
    }
  }
  override on<K extends EventName>(type: K, handler: (event: EventMap[K]) => void, filter?: EventFilter): () => void {
    if (filter) throw new Error('The AI settings surface does not use perspective filters');
    return this.watch(type, frame => handler(frame as unknown as EventMap[K]));
  }
}
export function nodeAiClient(line: Rpc, watch: (event: string, handler: (frame: Record<string, unknown>) => void) => () => void): AiClient {
  const transport = new NodeAiTransport(line, watch);
  return { ai: new AIClient(line.url, undefined, transport), on: transport.on.bind(transport) };
}
