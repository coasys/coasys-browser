/**
 * The machine a node runs on: what no executor can answer when it is off. Is it running, start and stop it, the last
 * lines of its log file, its data folder, its version. The same three calls and the same trees as any other source, and
 * the same page draws it. A program on the machine gives a `Machine`; a web page has none, and says so.
 *
 *   ""              NODE ( running, version … , GROUP … )
 *   "Identity"      GROUP ( RECORD Identity/- … )      what else the program carries: a `Thing`, one or a list
 *   "Setup"         GUIDE ( STEP ( AT "machine|Identity", … ) … )      what a person is led through the first time
 */
import { Log } from '../engine/log';
import { type Change, node as n, type PageSource, part, textOf, type Tree } from '../engine/tree';

/** What else a machine can say about itself, in the words it has for it. */
export interface Fact { name: string; label: string; whatFor: string; value: string }
export interface Param { name: string; label: string; type: string; whatFor?: string; secret?: boolean; optional?: boolean; file?: string; options?: { value: string; label: string }[]; now?: string }
/** `run` answers what there is to say when it is done. What it throws is said as it is: a sentence for people, with no kind before it. */
export interface Deed { name: string; label: string; whatFor?: string; kind?: string; confirm?: string; params?: Param[]; run(values: Record<string, unknown>): Promise<string | void> }
export interface One { id: string; title: string; values: Record<string, string | boolean | undefined>; deeds: Deed[] }
export interface Thing { name: string; label: string; oneLabel?: string; whatFor: string; section?: string; one?: boolean; urgent?: string; fields: { name: string; label: string; type?: string; whatFor?: string }[]; /** Undefined while it is not known. */ all: One[] | undefined; /** Why there is nothing. */ why?: string }
export interface Step { name: string; label: string; whatFor: string; /** A source and an address in it; without a source it is the node's. */ at: string; /** The actions offered here, in this order; without them its fields are written. */ deeds?: string[]; /** It is over when this field has a value, or one of these. */ done: string; when?: string[]; skip: string; /** What is asked for on the same page once it is over, until that field of it has a value. */ then?: string; thenDone?: string }
export interface Machine {
  /** `busy`: it starts or stops now, whoever asked for it. */
  state(): { running: boolean; busy?: boolean; version: string; folder: string; facts?: Fact[] };
  start(): Promise<void>;
  stop(): Promise<void>;
  restart?(): Promise<void>;
  openFolder?(): void;
  /** The last lines of the log file. It is there when the node is off, too. */
  lines(many: number): string[];
  things?(): Thing[];
  steps?(): Step[];
  /** Any of it is another now. */
  changed(look: () => void): void;
}
const no = (what: string): Tree => n('REFUSAL', null, n('KIND', 'not-supported'), n('WHAT', what));
export const NONE = 'Not available in a web page: only a program on this machine can see and start the host while it is off';

const field = (name: string, label: string, type: string, whatFor: string) => n('FIELD', null, n('NAME', name), n('LABEL', label), n('TYPE', type), n('WHAT_FOR', whatFor), n('FIXED'));

export class MachineSource implements PageSource {
  private log = new Log();
  private ticket = 0;
  private busy = '';
  private last = new Map<string, Tree>();
  constructor(private machine: Machine | undefined, private changed: () => void, private more: () => Thing[] = () => []) {
    machine?.changed(() => this.tell());
  }
  /** Something it shows is another now. */
  tell(address = '', last?: Tree): void {
    if (last) this.last.set(address, last);
    this.log.push(...(last ? [{ address, last }] : []), { address: '' });
    this.changed();
  }
  private things = (): Thing[] => [...(this.machine?.things?.() ?? []), ...this.more()];

  /** Whether this machine can do it at all, and whether now. */
  private own(now: boolean): Deed[] {
    const m = this.machine;
    if (!m) return [];
    const { running, busy } = m.state();
    const free = !this.busy && !busy;
    const all: [Deed | undefined, boolean][] = [
      [{ name: 'start', label: 'Start the host', run: () => m.start() }, !running && free],
      [{ name: 'stop', label: 'Stop the host', confirm: 'Stop the host? Your spaces do not answer until it runs again.', run: () => m.stop() }, running && free],
      [m.restart && { name: 'restart', label: 'Start the host again', confirm: 'Start the host again? It is away for some seconds.', run: () => m.restart!() }, running && free],
      [m.openFolder && { name: 'folder', label: 'Open its folder', run: async () => m.openFolder!() }, true],
    ];
    return all.filter(([d, may]) => d && (may || !now)).map(([d]) => d!);
  }
  private find(address: string): { thing: Thing; one?: One } | undefined {
    const [name, id] = address.split(/\/(.*)/s);
    const thing = this.things().find((t) => t.name === name);
    return thing && { thing, one: id === undefined ? undefined : thing.all?.find((o) => o.id === id) };
  }
  private can = (deeds: Deed[]): Tree => ['CAN', '', true, deeds.map((d) => n('ACTION', null, n('NAME', d.name), n('KIND', d.kind ?? 'start'), n('LABEL', d.label), ...(d.whatFor ? [n('HINT', d.whatFor)] : []), n('GUARD', 'own'),
    n('PARAMS', null, ...(d.params ?? []).map((p) => n('PARAM', null, n('NAME', p.name), n('LABEL', p.label), n('TYPE', p.options ? 'choice' : p.type), ...(p.whatFor ? [n('HINT', p.whatFor)] : []), ...(p.optional ? [] : [n('REQUIRED')]), ...(p.secret ? [n('SECRET')] : []), ...(p.file ? [n('FILE', p.file)] : []), ...(p.now === undefined ? [] : [n('NOW', p.now)]), ...(p.options ? [n('ONE_OF', null, ...p.options.map((o) => n('VALUE', o.value, n('LABEL', o.label))))] : [])))),
    ...(d.confirm ? [n('CONFIRM', d.confirm)] : [])))];
  private record(thing: Thing, o: One): Tree {
    const address = `${thing.name}/${o.id}`;
    const last = this.last.get(address);
    return n('RECORD', address, n('OF', thing.name), n('NAME', o.title), ...thing.fields.filter((f) => o.values[f.name] !== undefined && o.values[f.name] !== '').map((f) => n(f.name, o.values[f.name] as string)), this.can(this.busy === address ? [] : o.deeds), ...(last ? [last] : []));
  }

  open(address: string, ask?: Tree): Tree | null {
    const m = this.machine;
    if (address === 'Setup') return m?.steps ? n('GUIDE', address, ...m.steps().map((s) => n('STEP', null, n('NAME', s.name), n('LABEL', s.label), n('WHAT_FOR', s.whatFor), n('AT', s.at), ...(s.deeds ?? []).map((d) => n('DEED', d)), n('DONE', s.done, ...(s.when ?? []).map((w) => n('VALUE', w))), n('SKIP', s.skip), ...(s.then ? [n('THEN', s.then, n('DONE', s.thenDone ?? ''))] : [])))) : null;
    if (address) {
      const at = this.find(address);
      if (!at) return null;
      const { thing, one } = at;
      if (ask?.[0] === 'DESCRIBE') {
        const kids = [n('KIND', 'RECORD'), n('NAME', thing.name), n('LABEL', thing.oneLabel ?? thing.label), n('WHAT_FOR', thing.whatFor), ...thing.fields.map((f) => field(f.name, f.label, f.type ?? 'string', f.whatFor ?? ''))];
        return address.includes('/') ? n('DESCRIPTION', address, ...kids) : n('DESCRIPTION', address, n('KIND', 'GROUP'), n('NAME', thing.name), n('LABEL', thing.label), n('WHAT_FOR', thing.whatFor), n('EACH', null, ...kids));
      }
      if (address.includes('/')) return one ? this.record(thing, one) : null;
      return n('GROUP', null, ...this.head(thing)[3], ...(thing.all ?? []).map((o) => this.record(thing, o)));
    }
    if (ask?.[0] === 'DESCRIBE') return n('DESCRIPTION', '', n('KIND', 'NODE'), n('NAME', 'This machine'), n('WHAT_FOR', 'What carries the host: it is here also when the host is off'), n('KEPT_BY', 'me'), ...(m ? [
      field('running', 'running', 'boolean', 'Whether the host runs now'), field('version', 'version', 'string', 'The version that is installed here'), field('folder', 'data folder', 'string', 'Where the host keeps everything'), ...(m.state().facts ?? []).map((f) => field(f.name, f.label, 'string', f.whatFor)), field('lines', 'log file', 'lines', 'The last lines the host wrote'),
      ...this.own(false).map((d) => n('ACTION', null, n('NAME', d.name), n('LABEL', d.label), ...(d.confirm ? [n('CONFIRM', d.confirm)] : [])))] : [n('MISSING', NONE.replace(/^N/, 'n'))]),
      ...this.things().map((t) => n('INSIDE', null, n('NAME', t.name), n('KIND', 'GROUP'), n('LABEL', t.label), n('WHAT_FOR', t.whatFor), n('SECTION', t.section ?? ''), ...(t.urgent ? [n('URGENT', t.urgent)] : []), ...(t.one ? [n('ONE')] : []))));
    if (!m) return n('NODE', 'machine', n('NAME', 'This machine'), no(NONE), ...this.things().map(this.head));
    const { running, version, folder, facts = [] } = m.state();
    const last = this.last.get('');
    return n('NODE', 'machine', n('NAME', 'This machine'), n('running', running), n('version', version), n('folder', folder), ...facts.map((f) => n(f.name, f.value)), n('lines', null, ...m.lines(400).map((l) => n('VALUE', l))), ...this.things().map(this.head), this.can(this.own(true)), ...(last ? [last] : []));
  }
  private head = (t: Thing): Tree => n('GROUP', null, n('NAME', t.name), n('OF', t.name), n('LABEL', t.label), ...(t.why ? [no(t.why)] : t.all ? [n('COUNT', t.all.length)] : [n('PENDING')]));

  act(action: Tree): Tree {
    const op = action[3][0];
    const [address, name] = [String(op?.[3][0]?.[1] ?? ''), String(op?.[3][1]?.[1] ?? '')];
    const deed = action[0] === 'EMIT' && op?.[0] === 'OP' && op[1] === 'act' ? (address ? this.find(address)?.one?.deeds : this.own(true))?.find((d) => d.name === name) : undefined;
    if (!deed) return this.machine ? no(`${name || 'This'} can not be done now`) : no(NONE);
    if (this.busy === address && address) return no('It is under way');
    const values: Record<string, unknown> = {};
    for (const e of op[3][2]?.[3][0]?.[3] ?? []) values[String(e[3][0][1])] = e[3][1]?.[1];
    for (const p of deed.params ?? []) if (!p.optional && (values[p.name] === undefined || values[p.name] === null || values[p.name] === '')) return n('REFUSAL', null, n('KIND', 'invalid'), n('WHAT', `${p.label} is needed`));
    const ticket = ++this.ticket;
    this.busy = address || name;
    const end = (...how: Tree[]) => ((this.busy = ''), this.tell(address, n('LAST', null, n('ACTION', deed.label), n('TICKET', ticket), ...how)));
    // What was said before is over.
    this.last.delete(address);
    void deed.run(values).then((said) => end(n('OK'), ...(said ? [n('RESULT', said)] : [])), (e: Error) => end(n('REFUSAL', null, n('KIND', 'said'), n('WHAT', e.message))));
    this.tell();
    return n('RECEIPT', address, n('TICKET', ticket));
  }
  changes(since: number): [number, Change[]] {
    return this.log.since(since, (a) => this.open(a));
  }
}
