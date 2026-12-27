/**
 * The program this page runs in, when it is the desktop app (`desktop/`): it carries a node of its own. What it gives is
 * in `window.coasysHost` (`desktop/electron/preload.cjs`) and nowhere else. In a web page there is none.
 */
import type { Fact, Machine } from './index';

export interface HostState {
  phase: 'off' | 'starting' | 'running' | 'stopping' | 'failed';
  words: string;
  /** The last lines of its log, when it ended by itself. */
  lines: string[];
  /** There was no agent before. */
  first: boolean;
  access?: { url: string; token: string };
  facts: { browser: string; executor: string; commit: string; universe: string; folder: string; key: '' | 'keyring' | 'file' };
}
interface Bridge {
  state(): Promise<HostState>;
  onState(f: (s: HostState) => void): void;
  lines(many: number): Promise<string[]>;
  start(): Promise<void>;
  stop(): Promise<void>;
  restart(): Promise<void>;
  openFolder(): Promise<string>;
}

/** The log is read again when somebody looks and it is older than this. */
const AGAIN = 1000;

export class Host implements Machine {
  private look = new Set<() => void>();
  private log: string[] = [];
  private read = 0;
  private constructor(private bridge: Bridge, public now: HostState) {
    bridge.onState((s) => ((this.now = s), (this.read = 0), this.tell()));
  }
  static async find(): Promise<Host | undefined> {
    const bridge = (window as { coasysHost?: Bridge }).coasysHost;
    return bridge && new Host(bridge, await bridge.state());
  }
  private tell = () => this.look.forEach((f) => f());
  changed(f: () => void): void {
    this.look.add(f);
  }
  state(): ReturnType<Machine['state']> {
    const { facts: f, phase } = this.now;
    const facts: Fact[] = [
      { name: 'browser', label: 'this app', whatFor: 'The version of Coasys Browser', value: f.browser },
      { name: 'commit', label: 'made from', whatFor: 'The commit of AD4M this node was built from', value: f.commit },
      { name: 'universe', label: 'universe', whatFor: 'Which neighbourhoods it can find: development has those of the development builds of AD4M', value: f.universe },
      { name: 'key', label: 'key of the agent', whatFor: 'Where the passphrase of your agent is. It was made by itself and is never asked for', value: { keyring: 'sealed by the keyring of this system', file: 'in a file only you can read: this system has no keyring that answers', '': 'not made yet' }[f.key] },
    ];
    return { running: phase === 'running', busy: phase === 'starting' || phase === 'stopping', version: f.executor || 'known when it runs', folder: f.folder, facts };
  }
  start = () => this.done(this.bridge.start());
  stop = () => this.done(this.bridge.stop());
  restart = () => this.done(this.bridge.restart());
  /** What went wrong is in the state, not in the answer. */
  private async done(work: Promise<void>): Promise<void> {
    await work;
    this.now = await this.bridge.state();
    if (this.now.phase === 'failed') throw new Error(this.now.words);
  }
  openFolder = () => void this.bridge.openFolder();
  lines(many: number): string[] {
    if (Date.now() - this.read > AGAIN) {
      this.read = Date.now();
      void this.bridge.lines(many).then((l) => {
        if (l.length === this.log.length && l.at(-1) === this.log.at(-1)) return;
        this.log = l;
        this.tell();
      });
    }
    return this.log;
  }
}
