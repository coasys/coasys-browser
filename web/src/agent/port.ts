/**
 * A conversation with the agent of the node, as the page sees it. The node runs it: the model, the history, the loop and the
 * tools are there, and a reply goes on when this page is closed. The page starts one, sends what the person writes, shows
 * what comes and stops it. No model is called from here.
 */
export interface Turn {
  id: string;
  who: 'person' | 'agent' | 'tool';
  text: string;
  /** Of a tool: what it was called with, in short. */
  detail?: string;
  state: 'running' | 'done' | 'failed' | 'stopped';
  why?: string;
}
export interface Talk { id: string; title: string; at: string }
export interface Agents {
  /** Whether there can be one here, and why not. */
  ready(): Promise<{ open: true; model: string } | { open: false; why: string; /** Where on the page of the node that is set up. */ at?: string; /** It needs rights this session was not given. */ rights?: true }>;
  /** Whether this session has the right to it at all, whatever the node has. */
  allowed?(): boolean;
  /** The conversations about one space, the latest first. */
  list(space: string): Promise<Talk[]>;
  /** A new one. Its tools can read this space and nothing else. */
  start(space: string, title: string): Promise<Talk>;
  turns(id: string): Promise<Turn[]>;
  send(id: string, text: string): Promise<void>;
  stop(id: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** Something of a conversation is new. */
  watch(heard: (id: string) => void): () => void;
}
