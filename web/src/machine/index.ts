/**
 * The machine a node runs on: what no executor can answer when it is off. Is it running, start and stop it, the last
 * lines of its log file, its data folder, its version. The same three calls and the same trees as any other source, and
 * the same page draws it. A program on the machine gives a `Machine`; a web page has none, and says so.
 */
import { Log } from '../log';
import { type Change, node as n, type PageSource, part, textOf, type Tree } from '../tree';

/** What else a machine can say about itself, in the words it has for it. */
export interface Fact { name: string; label: string; whatFor: string; value: string }
export interface Machine {
  /** `busy`: it starts or stops now, whoever asked for it. */
  state(): { running: boolean; busy?: boolean; version: string; folder: string; facts?: Fact[] };
  start(): Promise<void>;
  stop(): Promise<void>;
  restart?(): Promise<void>;
  openFolder?(): void;
  /** The last lines of the log file. It is there when the node is off, too. */
  lines(many: number): string[];
  /** Any of it is another now. */
  changed(look: () => void): void;
}
const no = (what: string): Tree => n('REFUSAL', null, n('KIND', 'not-supported'), n('WHAT', what));
export const NONE = 'Not available in a web page: only a program on this machine can see and start the node while it is off';

const field = (name: string, label: string, type: string, whatFor: string) => n('FIELD', null, n('NAME', name), n('LABEL', label), n('TYPE', type), n('WHAT_FOR', whatFor), n('FIXED'));
const DEEDS = [{ name: 'start', label: 'Start the node', confirm: '' }, { name: 'stop', label: 'Stop the node', confirm: 'Stop the node? Your spaces do not answer until it runs again.' }, { name: 'restart', label: 'Start the node again', confirm: 'Start the node again? It is away for some seconds.' }, { name: 'folder', label: 'Open its folder', confirm: '' }];
/** Whether this machine can do it at all, and whether now. */
const can = (m: Machine, name: string): boolean => (name === 'restart' ? Boolean(m.restart) : name === 'folder' ? Boolean(m.openFolder) : true);
const now = (name: string, running: boolean): boolean => name === 'folder' || (name !== 'start') === running;

export class MachineSource implements PageSource {
  private log = new Log();
  private ticket = 0;
  private busy = '';
  constructor(private machine: Machine | undefined, private changed: () => void) {
    machine?.changed(() => this.tell());
  }
  private tell(last?: Tree): void {
    this.log.push(...(last ? [{ address: '', last }] : []), { address: '' });
    this.changed();
  }

  open(address: string, ask?: Tree): Tree | null {
    if (address) return null;
    const m = this.machine;
    if (ask?.[0] === 'DESCRIBE') return n('DESCRIPTION', '', n('KIND', 'NODE'), n('NAME', 'This machine'), n('WHAT_FOR', 'What carries the node: it is here also when the node is off'), n('KEPT_BY', 'me'), ...(m ? [
      field('running', 'running', 'boolean', 'Whether the node runs now'), field('version', 'version', 'string', 'The version that is installed here'), field('folder', 'data folder', 'string', 'Where the node keeps everything'), ...(m.state().facts ?? []).map((f) => field(f.name, f.label, 'string', f.whatFor)), field('lines', 'log file', 'lines', 'The last lines the node wrote'),
      ...DEEDS.filter((d) => can(m, d.name)).map((d) => n('ACTION', null, n('NAME', d.name), n('LABEL', d.label), ...(d.confirm ? [n('CONFIRM', d.confirm)] : [])))] : [n('MISSING', NONE.replace(/^N/, 'n'))]));
    if (!m) return n('NODE', 'machine', n('NAME', 'This machine'), no(NONE));
    const { running, busy, version, folder, facts = [] } = m.state();
    const may = DEEDS.filter((d) => can(m, d.name) && now(d.name, running) && (d.name === 'folder' || (!this.busy && !busy)));
    return n('NODE', 'machine', n('NAME', 'This machine'), n('running', running), n('version', version), n('folder', folder), ...facts.map((f) => n(f.name, f.value)), n('lines', null, ...m.lines(400).map((l) => n('VALUE', l))),
      ['CAN', '', true, may.map((d) => n('ACTION', null, n('NAME', d.name), n('KIND', 'start'), n('LABEL', d.label), n('PARAMS'), ...(d.confirm ? [n('CONFIRM', d.confirm)] : [])))]);
  }
  act(action: Tree): Tree {
    const op = action[3][0];
    const name = String(op?.[3][1]?.[1] ?? '');
    const can = part(this.open('')!, 'CAN')?.[3] ?? [];
    if (action[0] !== 'EMIT' || op?.[0] !== 'OP' || op[1] !== 'act' || !can.some((a) => textOf(a, 'NAME') === name)) return this.machine ? no(`${name || 'This'} can not be done now`) : no(NONE);
    const ticket = ++this.ticket;
    if (name === 'folder') {
      this.machine!.openFolder!();
      return n('RECEIPT', '', n('TICKET', ticket));
    }
    this.busy = name;
    const end = (how: Tree) => ((this.busy = ''), this.tell(n('LAST', null, n('ACTION', name), n('TICKET', ticket), how)));
    void this.machine![name as 'start' | 'stop' | 'restart']!().then(() => end(n('OK')), (e: Error) => end(n('REFUSAL', null, n('KIND', 'unavailable'), n('WHAT', e.message))));
    this.tell();
    return n('RECEIPT', '', n('TICKET', ticket));
  }
  changes(since: number): [number, Change[]] {
    return this.log.since(since, (a) => this.open(a));
  }
}
