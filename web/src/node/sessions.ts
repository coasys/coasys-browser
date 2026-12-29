/**
 * The executor's AI sessions (`ai.session*`) as conversations. A session gets one capability: to read the one space it is about.
 * With the right to write there the executor would let it change records, and the links shapes are made of, and ask nobody
 * (tried on 0.13.1-staging.31): so it has none, and what it wants to change goes through the page as a proposal.
 */
import { AI_BY_CONNECT, ASK_AI, NO_AI } from './byConnect';
import type { Agents, Talk, Turn } from '../agent/port';
import type { Caller, Method, Verdict } from './caller';
import { may } from './caller';
import type { Rpc, RpcError } from './rpc';

const AI = { create: 'ai.sessionCreate', list: 'ai.sessionList', send: 'ai.sessionSend', messages: 'ai.sessionMessages', cancel: 'ai.sessionCancel', remove: 'ai.sessionDelete', model: 'ai.getDefaultModel', models: 'ai.models', status: 'ai.modelStatus' };
/** What sets one up. A guest of a node may not: that is for whoever runs it. */
const ADD = 'ai.addModel';
/** Where on the page of the node a model is chosen: an AI of its own, or for who may not see that the models. */
const SETUP = { own: 'LocalAi', read: 'ai.localStatus', models: 'Model' };
const TOLD = 'ai-session-changed';
/** How ours are told from others the person has on the same node. */
const TITLE = 'Coasys Browser: ';
interface Row { id: string; title: string; defaultPerspective?: string | null; updatedAt: string }
interface Message { id: string; seq: number; role: 'user' | 'assistant' | 'tool'; content: { text?: string; name?: string; arguments?: unknown; error?: unknown }; status?: string | null; error?: string | null }
const STATES: Record<string, Turn['state']> = { running: 'running', failed: 'failed', cancelled: 'stopped', interrupted: 'failed' };

export const turnOf = (m: Message): Turn => ({
  id: m.id, who: m.role === 'user' ? 'person' : m.role === 'tool' ? 'tool' : 'agent', text: m.role === 'tool' ? (m.content.name ?? '') : (m.content.text ?? ''),
  ...(m.role === 'tool' ? { detail: JSON.stringify(m.content.arguments ?? {}).slice(0, 200) } : {}), state: STATES[m.status ?? ''] ?? 'done',
  ...(m.error || m.content.error ? { why: String(m.error ?? (typeof m.content.error === 'string' ? m.content.error : JSON.stringify(m.content.error))).slice(0, 300) } : {}),
});
/** What a session may do: read one space. */
export const rightsFor = (uuid: string): object[] => [{ with: { domain: 'perspective', pointers: [uuid] }, can: ['READ'] }];

export function sessions(rpc: Rpc, caller: Caller, methods: Record<string, Method>): Agents {
  const heard = new Set<(id: string) => void>();
  rpc.on((type, frame) => { if (type === TOLD) for (const f of heard) f(String((frame as { sessionId?: string }).sessionId ?? (frame.payload as { sessionId?: string } | undefined)?.sessionId ?? '')); });
  let end: (() => void) | undefined;
  rpc.onBack(() => { if (heard.size) for (const f of heard) f(''); });
  const can = (name: string): Verdict => (methods[name] ? may(name, methods[name], caller) : { open: false, kind: 'not-supported', what: 'this node has no agent: it needs a newer AD4M' });
  const call = <T>(name: string, params: Record<string, unknown> = {}): Promise<T> => rpc.call(name, params).catch((e: RpcError) => { throw new Error(e.message); }) as Promise<T>;
  /** The model that answers: the one the node uses by default, else the first for words it has. Only who may change the node can say which is the default. */
  const model = async (): Promise<{ id: string; name: string; named?: true } | undefined> => {
    const one = await call<{ id: string; name: string } | null>(AI.model, { modelType: 'LLM' }).catch(() => null);
    if (one || !can(AI.models).open) return one ?? undefined;
    const all = await call<{ id: string; name: string; modelType: string }[]>(AI.models).catch(() => []);
    const first = all.find((m) => m.modelType === 'LLM');
    return first && { id: first.id, name: first.name, named: true };
  };
  const talk = (r: Row): Talk => ({ id: r.id, title: r.title.replace(TITLE, ''), at: r.updatedAt });
  return {
    async ready() {
      for (const name of [AI.create, AI.messages]) {
        const v = can(name);
        if (!v.open) return v.kind === 'not-allowed' && !AI_BY_CONNECT ? { open: false, why: NO_AI } : v.kind === 'not-allowed' ? { open: false, rights: true, why: ASK_AI } : { open: false, why: v.what };
      }
      const own = can(ADD).open;
      const setup = own ? { at: can(SETUP.read).open ? SETUP.own : SETUP.models } : {};
      const one = await model();
      if (!one) return { open: false, ...setup, why: `The agent needs a language model, and ${own ? 'your node has none yet.' : 'this node has none yet. Whoever runs it can set one up.'}` };
      const at = await call<{ state?: string } | null>(AI.status, { id: one.id }).catch(() => null);
      return at?.state === 'ENDPOINT_DOWN' ? { open: false, ...setup, why: `The model “${one.name}” does not answer at the moment.` } : { open: true, model: one.name };
    },
    allowed: () => can(AI.create).open && can(AI.messages).open,
    list: async (space) => (await call<Row[]>(AI.list)).filter((r) => r.defaultPerspective === space && r.title.startsWith(TITLE)).map(talk).sort((a, b) => b.at.localeCompare(a.at)),
    start: async (space, title) => { const one = await model(); return talk(await call<Row>(AI.create, { title: TITLE + title.slice(0, 60), defaultPerspective: space, ...(one?.named ? { model: one.id } : {}), capabilities: rightsFor(space) })); },
    turns: async (sessionId) => (await call<Message[]>(AI.messages, { sessionId, limit: 200 })).sort((a, b) => a.seq - b.seq).map(turnOf),
    send: async (sessionId, text) => void (await call(AI.send, { sessionId, text })),
    stop: async (sessionId) => void (await call(AI.cancel, { sessionId })),
    remove: async (id) => void (await call(AI.remove, { id })),
    watch(f) {
      heard.add(f);
      end ??= rpc.watch('sessions', [TOLD]);
      return () => {
        heard.delete(f);
        if (heard.size) return;
        end?.();
        end = undefined;
      };
    },
  };
}
