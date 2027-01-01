/**
 * The program this page runs in, when it is the desktop app (`desktop/`): it carries a node of its own. What it gives is
 * in `window.coasysHost` (`desktop/electron/preload.cjs`) and nowhere else. In a web page there is none.
 */
import { APP } from '../app/brand';
import type { Deed, Fact, Machine, One, Param, Step, Thing } from './index';
import { identityGuide, NO_IDENTITY_STORE, noIdentityStore } from './store';
import { looksLikeInvite, readInvite } from '../node/host';

/**
 * The step of the identity window that adds a hosted device, from what the person pasted: an invite link gives the host
 * and its secret, and custody skips its own invite screen. Anything else is the host's address, as custody reads it
 * (`hosted::host_url`); a host that wants an invite then asks for one in the window. Text with a `#` or a `secret=` in it
 * that is no invite is refused: it may hold a secret, and an address is shown in the window.
 */
export function hostedStep(text: string): { kind: 'add-hosted-device'; host: { kind: 'address'; url: string }; invite?: string } {
  const typed = text.trim();
  if (!typed) throw new Error("Paste the invite link, or the host's address.");
  const invite = readInvite(typed);
  if (invite) return { kind: 'add-hosted-device', host: { kind: 'address', url: invite.host }, invite: invite.secret };
  if (looksLikeInvite(typed) || typed.includes('#') || /secret=/i.test(typed)) throw new Error("That invite link isn't complete. Ask the host for a new one.");
  return { kind: 'add-hosted-device', host: { kind: 'address', url: typed } };
}

export interface HostState {
  phase: 'off' | 'starting' | 'running' | 'stopping' | 'failed';
  words: string;
  /** The last lines of its log, when it ended by itself. */
  lines: string[];
  /** There was no agent before. */
  first: boolean;
  access?: { url: string; token: string };
  /** What is public of the person, from the keeper of their master key. Null while it is not known. */
  person?: Person | null;
  /** The public profile of the identity this computer joined, as it was before. */
  was?: Was | null;
  /** A model somebody chose, on its way: how far it is, or why it ended. */
  model?: Fetching;
  /** Little room on the disk: a sentence. */
  note?: string;
  facts: { browser: string; executor: string; commit: string; universe: string; folder: string; key: '' | 'keyring' | 'file' };
}
interface Person {
  did: string | null; holdsMaster: { index: number | null } | null; blocked: string | null; pending: string | null; masterWaiting: boolean; unsent: boolean; encMismatch: boolean; anotherCopy: boolean;
  devices: { keyId: string; name: string; kind: unknown; holdsMaster: boolean | string }[];
  requests: { id: string; kind: string; device?: string; code?: string; keyId?: string }[];
}
/** What the node takes of this machine: bytes, percent of one core, and when it started. What can not be measured is not there. */
export interface Load { memory?: number; processor?: number; free?: number; data?: number; since?: number }
export interface Was { did: string; links: { source: string; predicate: string; target: string }[] }
export interface Fetching { phase: string; id: string; done: number; total: number; problem: string }
export interface Choice { id: string; size: number; memory: number; licence: string; params: string; here: boolean; on: boolean }
interface Said<T> { ok?: T; no?: string }
interface Bridge {
  state(): Promise<HostState>;
  onState(f: (s: HostState) => void): void;
  lines(many: number): Promise<string[]>;
  load?(): Promise<Load>;
  start(): Promise<void>;
  stop(): Promise<void>;
  restart(): Promise<void>;
  openFolder(): Promise<string>;
  person(): Promise<void>;
  step(step: object): Promise<Said<'done' | 'cancelled' | 'failed'>>;
  file(how: 'open' | 'save', name: string): Promise<string>;
  saveLogs(file: string): Promise<Said<void>>;
  saveCopy(file: string, password: string): Promise<Said<void>>;
  bringCopy(file: string, password: string): Promise<Said<void>>;
  choices?(): Promise<Choice[]>;
  useModel?(id: string, others: string[]): Promise<Said<void>>;
  stopModel?(): Promise<void>;
  holding(what: string): Promise<void>;
  logOut?(): Promise<void>;
}
const sure = <T>({ ok, no }: Said<T>): T => { if (no !== undefined) throw new Error(no); return ok as T; };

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
      { name: 'browser', label: 'this app', whatFor: `The version of ${APP}`, value: f.browser },
      { name: 'commit', label: 'made from', whatFor: 'The commit of AD4M this host was built from', value: f.commit },
      { name: 'universe', label: 'universe', whatFor: 'Which neighbourhoods it can find: development has those of the development builds of AD4M', value: f.universe },
      { name: 'key', label: 'key of the agent', whatFor: 'Where the passphrase of your agent is. It was made by itself and is never asked for', value: { keyring: 'sealed by the keyring of this system', file: 'in a file only you can read: this system has no keyring that answers', '': 'not made yet' }[f.key] },
    ];
    return { running: phase === 'running', busy: phase === 'starting' || phase === 'stopping', version: f.executor || 'known when it runs', folder: f.folder, facts };
  }
  load = async (): Promise<Load> => (await this.bridge.load?.()) ?? {};
  /** Choosing a model: only where the program around this page can fetch one. */
  get chooser() {
    const b = this.bridge;
    return b.choices && { choices: () => b.choices!(), use: async (id: string, others: string[]) => void sure(await b.useModel!(id, others)), stop: () => void b.stopModel!(), now: () => this.now.model, was: () => this.now.was ?? undefined, changed: (f: () => void) => this.changed(f) };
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
  /** Log out of the program: it asks in a window of the system, and starts again. */
  get logOut() {
    const b = this.bridge;
    return b.logOut && (() => void b.logOut!());
  }
  /** The person chooses a file in the window of the system. */
  file = (how: 'open' | 'save', name: string) => this.bridge.file(how, name);
  private held = '';
  /** What quitting would cut off, in a sentence, or nothing. */
  holding(what: string): void {
    if (what !== this.held) void this.bridge.holding((this.held = what));
  }

  /** One step of the identity window. What is typed there is not known here: only how it ended. */
  private step = (name: string, label: string, whatFor = '', more: object = {}, kind = 'start'): Deed => ({ name, label, whatFor, kind, run: () => this.go({ kind: name, ...more }) });
  private async go(step: object): Promise<string | undefined> {
    const how = sure(await this.bridge.step(step));
    if (how === 'failed') throw new Error('It did not work. The window said why, and you can try again');
    return how === 'cancelled' ? 'Stopped: nothing was changed' : undefined;
  }
  /** A pasted invite link is read here, to open the window on its host: the window still shows and asks the rest. */
  private hosted = (): Deed => ({
    name: 'add-hosted-device', label: 'Add a hosted device', kind: 'start', whatFor: "Keep a copy of your ID on a host you trust, such as a friend's computer. Paste the invite link from the host.",
    params: [{ name: 'link', label: 'Invite link or address', type: 'string', secret: true, whatFor: 'The link from the host, or its address' }],
    run: async (v) => this.go(hostedStep(String(v.link ?? ''))),
  });
  private identity(): Thing {
    const { person: p, phase } = this.now;
    const master = p?.holdsMaster;
    const deeds = !p || p.blocked ? [] : !p.did ? [
      this.step('create', p.pending ? 'Finish making your ID' : 'Make a new ID', 'Your recovery phrase is shown once, to write on paper. Then a page of Coasys ID opens in your browser and checks your email address'),
      this.step('show-code', 'Link this computer', 'On your phone, open Coasys ID, tap Add a device and scan the code shown here. A computer with your ID in the Coasys app scans it the same way'),
      this.step('restore', 'Restore your ID', 'With the recovery phrase you wrote down'),
    ] : [
      ...(p.masterWaiting ? [this.step('take-master', 'Take the master key that was sent here')] : []),
      ...(p.unsent ? [this.step('retry-send', 'Send the master key again')] : []),
      ...(master ? [this.step('scan-device', 'Link another device'), this.step('add-device', 'Link a host, with an address'), this.hosted(), this.step('add-bot', 'Link a bot'), this.step('rotate-master', 'Replace master key'), this.step('remove-master', 'Remove the master key from here', '', {}, 'delete')] : [this.step('ask-master', 'Ask another device for the master key')]),
    ];
    return {
      name: 'Identity', label: 'Your ID', oneLabel: 'ID', section: 'You', one: true, whatFor: 'Who you are on all your devices. Its recovery phrase and keys are shown and typed in a window of its own, and never on this page',
      fields: [{ name: 'state', label: 'state' }, { name: 'did', label: 'address', whatFor: 'The same on all your devices' }, { name: 'master', label: 'master key', whatFor: 'It links and removes your devices' }, { name: 'warning', label: 'to know' }],
      why: phase !== 'running' ? 'It is known when the host runs' : undefined,
      all: phase === 'running' && p ? [{ id: '-', title: 'Your ID', deeds, values: {
        state: p.did ? 'made' : p.blocked ? 'not possible now' : p.pending ? 'begun and not finished' : 'none yet. This computer speaks only for itself', did: p.did ?? undefined,
        master: p.did ? (master ? 'kept here, sealed with your passphrase' : 'on another device') : undefined,
        warning: noIdentityStore(p.blocked) ? NO_IDENTITY_STORE : (p.blocked ?? (p.encMismatch ? 'This computer lost the key that opens what your other devices send it. Lock it out from another device, and link it again' : undefined)),
      } }] : undefined,
    };
  }
  private devices(): Thing {
    const p = this.now.person;
    return { name: 'Device', label: 'Your devices', oneLabel: 'device', section: 'You', whatFor: 'Each has a key of its own', fields: [{ name: 'key', label: 'number' }, { name: 'kind', label: 'kind' }, { name: 'master', label: 'master key' }],
      all: (p?.devices ?? []).map((d): One => ({ id: d.keyId, title: d.name || d.keyId, values: { key: d.keyId, kind: typeof d.kind === 'string' ? d.kind : undefined, master: d.holdsMaster === true ? 'has it' : d.holdsMaster === 'offered' ? 'was sent to it' : 'has it not' }, deeds: p?.holdsMaster ? [
        this.step('rename', 'Give it another name', '', { keyId: d.keyId }), this.step('unlink', 'Remove it', 'It signs nothing new. What it did stays yours', { keyId: d.keyId }, 'delete'), this.step('revoke', 'Lock it out', 'For a lost or stolen device. What it does from a time you choose is not trusted', { keyId: d.keyId }, 'delete')] : [] })) };
  }
  private requests(): Thing {
    return { name: 'Request', label: 'Your devices ask', oneLabel: 'question', section: 'You', urgent: 'Another device of yours asks for something', whatFor: 'What another device of yours wants from this one', fields: [{ name: 'kind', label: 'what' }, { name: 'code', label: 'code', whatFor: 'The other device shows the same' }],
      all: (this.now.person?.requests ?? []).map((r) => ({ id: r.id, title: r.device || r.keyId || 'a device', values: { kind: r.kind, code: r.code }, deeds: [this.step('answer-request', 'Answer it', '', { id: r.id })] })) };
  }
  private copies(): Thing {
    const secret: Param = { name: 'password', label: 'Password for this copy', type: 'string', secret: true, whatFor: 'At least 12 characters. Without it nobody can open the copy, and nobody can tell you what it was' };
    const day = new Date().toISOString().slice(0, 10);
    return { name: 'Copy', label: 'Copies', oneLabel: 'copy', whatFor: 'A copy of everything of this app: your agent with its keys, your spaces, your settings. Without the models, which can be downloaded again', one: true, fields: [{ name: 'about', label: 'what it is' }],
      all: [{ id: '-', title: 'Copies', values: { about: 'One file, sealed with a password. It is the only way to have this agent on another computer, or again after the disk broke' }, deeds: [
        { name: 'save', label: 'Save a copy of everything', params: [{ name: 'file', label: 'Where', type: 'file', file: `coasys-browser-${day}.copy` }, secret], confirm: 'Seal a copy of everything into {file}? It holds your agent with its keys, your spaces and settings. It opens only with the password you give it here.', run: async (v) => (sure(await this.bridge.saveCopy(String(v.file), String(v.password))), `Saved: ${String(v.file)}`) },
        { name: 'bring', label: 'Restore a copy', params: [{ name: 'file', label: 'Which file', type: 'file', file: 'open' }, { ...secret, whatFor: 'The one it was saved with' }], confirm: 'Put this copy in the place of what is here now? This app starts again with it. What is here now is kept in a folder beside.', run: async (v) => void sure(await this.bridge.bringCopy(String(v.file), String(v.password))) },
        { name: 'logs', label: 'Save the logs', whatFor: 'To give to somebody who looks for a fault', params: [{ name: 'file', label: 'Where', type: 'file', file: `coasys-browser-logs-${day}.tar.gz` }], run: async (v) => (sure(await this.bridge.saveLogs(String(v.file))), `Saved: ${String(v.file)}. Names of spaces and addresses can stand in them`) },
      ] }] };
  }
  things = (): Thing[] => [this.identity(), ...(this.now.person?.did ? [this.devices()] : []), ...(this.now.person?.requests?.length ? [this.requests()] : []), this.copies()];
  steps = (): Step[] => [
    { name: 'who', label: 'Who are you?', then: '|Profile/-', thenDone: 'name', whatFor: identityGuide(this.now.person?.blocked, 'You can begin without an ID. Make spaces, share them with a link, join others, write and call. With an ID, all your devices sign in as you, and you can sign in to this host from a web page. You can make one later, behind your picture, in the settings under “Your ID”. What you made before stays yours.'), at: 'machine|Identity/-', deeds: ['create', 'show-code', 'restore', 'take-master'], done: 'did', skip: 'Begin without one' },
    { name: 'name', label: 'What shall others call you?', whatFor: 'Your name and picture are shown beside what you write in shared spaces. Both can be changed at any time.', at: '|Profile/-', done: 'name', skip: 'Later' },
    { name: 'ai', label: 'An AI of your own?', whatFor: 'A model can run on this computer: what you write to it stays here. Nothing is downloaded before you press the button.', at: '|LocalAi/-', deeds: ['choose', 'install', 'cancel', 'start'], done: 'state', when: ['running', 'stopped', 'downloading', 'starting'], skip: 'Not now' },
  ];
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
