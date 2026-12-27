/**
 * One AD4M perspective behind the engine's port. The port is asked and answers at once, an executor
 * does not: `open` gives what is known, marked `PENDING` while something is missing, asks for the rest,
 * and reports a change when it is there.
 *
 * What it asks for is what somebody looks at: a count per shape for the space, the records that answer a
 * question (`ask.ts`), the named records for a reference. Whoever asks for more than `WHOLE` records gets
 * so many and `PARTIAL`, with how many there are.
 *
 * `act` takes the same `EMIT ( OP act ( ARG address, ARG action, ARG values ) )` as the node, and nothing
 * else: what a view writes otherwise was made one of these before (`asAct`). It sends only what the CAN of that address holds at that moment, over the line it was given for writing. The executor answers
 * later: that is a `LAST` at the address, with the `TICKET` of the receipt.
 */
import { Log } from '../log';
import { type Change, type PageSource, part, type Tree } from '../tree';
import { before, both, type Query, queryOf } from './ask';
import { UNREAD } from '../node/caller';
import { refused, type Writer } from '../node/source';
import { copies, intoOf, isReference, Offers, readInto, SELF, type Tie, valuesFor } from './can';
import { sameName } from './people';
import { Presence } from './presence';
import { clip, titleOf } from '../names';
import type { RpcError } from '../node/rpc';
import type { Handle, LinkSeen, Reader, Row, Shape } from './reader';

/** The most records one question is answered with. */
export const WHOLE = 1000;
/** Changes of this long are looked at together. */
const TOGETHER = 200;
/** What nobody looked at for so long is let go, and after that the whole space rests: it is not watched any more. */
export const REST = { after: 3 * 60_000 };
/** A question that failed is asked again when somebody still looks: after the first rest, and each time after twice as long. */
export const RETRY = { first: 2000, most: 60_000 };
/** Questions and tied groups that are kept, the last ones that were asked. */
const KEEP = 40;
/** The group of the people in a space, and before the address of a node: who is there now. */
const PEOPLE = 'people:';
const HERE = 'here:';
const isDid = (address: string): boolean => address.startsWith('did:');
/** Nobody tells when somebody joins: while the group is looked at it is asked for again. */
const MEMBERS = 10_000;
/** So many people are asked for their names to find those with the same one. */
const NAMES = 200;

const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
const ref = (symbol: string, id: string): Tree => [symbol, id, true, []];
const pending = n('PENDING');
const refusal = (kind: string, what: string): Tree => n('REFUSAL', null, n('KIND', kind), n('WHAT', what));

interface Group {
  /** Its name in the space: the shape's, or the whole class address when two shapes share a name. */
  name: string;
  shape: Shape;
  count?: number;
  staleCount: boolean;
  /** By question. */
  answers: Map<string, Answer>;
  /** Only the records tied to one node: the part of a question that says so, and the predicate it hangs on. */
  tied?: { tie: Tree; path: string };
}
/** Which records answer a question. Without `ids` it is on its way. */
interface Answer {
  ask?: Tree;
  query: Query;
  ids?: string[];
  total?: number;
  left: string[];
  /** All of it has to be asked for again, when somebody looks. */
  stale: boolean;
  /** The next time it is asked it is asked whole, and not of the named records only. */
  whole: boolean;
  /** Only these records can be in it now and were not, or the other way, or stand elsewhere. */
  named: Set<string>;
  /** Whether how many there are can be another. */
  recount: boolean;
  /** The predicate of the list it goes by. */
  list?: string;
  /** A change of it was told and nobody has asked since. */
  told: boolean;
  /** When it was looked at last. */
  at: number;
}
interface Held { tree?: Tree | null; stale: boolean; told: boolean; at: number }

export class Ad4mSpace implements PageSource {
  private groups?: Map<string, Group>;
  private offers?: Offers;
  /** The records tied to a node, by the address its CAN gives for them. */
  private tied = new Map<string, Group>();
  private last = new Map<string, Tree[]>();
  private ticket = 0;
  /** How often the shapes changed, which of these was asked for last, and which one the offers are made from. */
  private shapesNow = 1;
  private shapesAsked = 0;
  private shapesRead = 0;
  /** A record's tree, null when the space has none of a known shape there, undefined while it is on its way. */
  private records = new Map<string, Held>();
  /** Records that were let go: when one changes, whoever may still show it is told to look. */
  private dropped = new Set<string>();
  private wanted = new Set<string>();
  private unsorted = new Set<string>();
  /** Those a question went out for and no answer came. */
  private asking = new Set<string>();
  /** Questions under way, and whether each was asked again meanwhile. */
  private busy = new Map<string, boolean>();
  private problems = new Map<string, Tree>();
  /** How often each of these failed one after the other, and when it may be asked again. */
  private waits = new Map<string, { times: number; timer: ReturnType<typeof setTimeout> }>();
  /** Creates nobody knows the end of, from before they are sent: the same one again has the same id, so there can not be two of it. */
  private unsure = new Map<string, { id: string; lost: boolean; going?: Promise<unknown> }>();
  private log = new Log();
  private unwatch?: () => void;
  private seen = { links: [] as LinkSeen[], all: false, timer: 0 as unknown as ReturnType<typeof setTimeout> | 0 };
  private looked = Date.now();
  private swept = Date.now();
  private offGap: () => void;
  /** Who is in it, as far as the executor knows. */
  private members?: { list: string[]; at: number };
  private membersTimer?: ReturnType<typeof setInterval>;
  private peopleAt = 0;
  /** Everybody whose name was asked for here, and what they said. */
  private people = new Set<string>();
  private presence?: Presence;

  constructor(private reader: Reader, public handle: Handle, private changed: () => void, private writer?: Writer) {
    // Another person's client may have written while this one was away.
    this.offGap = reader.onGap(() => this.unwatch && this.missed());
  }

  private get address(): string {
    return this.handle.sharedUrl ?? `ad4m://perspective/${this.handle.uuid}`;
  }
  dispose(): void {
    this.unwatch?.();
    this.offGap();
    clearTimeout(this.seen.timer);
    clearTimeout(this.telling);
    clearInterval(this.membersTimer);
    this.relieve();
    this.presence?.stop();
  }

  // ---- the port ----

  open(address: string, ask?: Tree): Tree | null {
    if (address === '' && ask && part(ask, 'LIMIT')?.[1] === 0) return this.itself();
    this.looked = Date.now();
    if (this.staleShapes) this.loadShapes();
    if (address === '') return this.space();
    if (isDid(address)) return this.person(address);
    if (address === PEOPLE && this.social) return this.everybody(ask);
    if (address.startsWith(HERE) && this.signals) return this.here(address.slice(HERE.length));
    const group = this.groups?.get(address) ?? this.into(address);
    if (group) {
      const tree = this.answer(group, ask);
      const can = this.canOf(address);
      if (can && this.canWrite) tree[3].splice(2, 0, can);
      tree[3].push(...(this.last.get(address) ?? []));
      return tree;
    }
    const record = this.record(address);
    const of = record?.[3].find((c) => c[0] === 'OF')?.[1];
    if (!record || !this.canWrite || !of) return record;
    return ['RECORD', address, false, [...record[3].filter((c) => c[0] !== 'CAN'), ...(this.signals ? [ref('HERE', HERE + address)] : []), this.offers!.record(String(of), address, clip(titleOf(record), 80)), ...(this.last.get(address) ?? [])]];
  }

  /** The offers are of shapes as they were: until others are read, nothing may be sent by them. */
  private get staleShapes(): boolean {
    return this.shapesRead !== this.shapesNow;
  }

  private get canWrite(): boolean {
    return Boolean(this.offers && this.writer?.may(this.handle.uuid).open);
  }

  act(action: Tree): Tree {
    const what = action[3][0];
    const may = this.writer?.may(this.handle.uuid);
    if (!may?.open) return refusal('read-only', `${what ? `${what[0]} ${String(what[1] ?? '')}` : 'This'}: ${may ? `${may.what}, ` : ''}“${this.handle.name}” is open for reading only`);
    if (action[0] !== 'EMIT' || !what) return refusal('malformed', 'an action is EMIT with one operation');
    if (this.staleShapes || this.seen.all || this.seen.links.some(ofShape)) {
      this.loadShapes();
      return refusal('unavailable', 'what can be done here is being read again: nothing was sent, try once more in a moment');
    }
    const acts = what[0] === 'OP' && what[1] === 'act';
    const [address, name] = acts ? [String(what[3][0]?.[1] ?? ''), String(what[3][1]?.[1] ?? '')] : ['', ''];
    const given = new Map<string, unknown>();
    if (acts) for (const e of what[3][2]?.[3][0]?.[3] ?? []) given.set(String(e[3][0][1]), e[3][1]?.[0] === 'LIST' ? e[3][1][3].map((v) => v[1]) : e[3][1]?.[1]);
    const offer = name && this.canOf(address)?.[3].find((a) => a[0] === 'ACTION' && a[3][0][1] === name);
    if (!offer) return refusal('not-found', `${name || `${what[0]} ${String(what[1] ?? '')}`}: not an action of ${address || 'this space'}`);
    if (offer[3][1][1] === 'copy') return refusal('not-supported', 'this is for copying, nothing is sent');
    const values = valuesFor(offer, given, name === 'edit');
    if (typeof values === 'string') return refusal('invalid', values);
    const same = JSON.stringify([address, name, values]);
    const again = this.unsure.get(same);
    const id = ['edit', 'delete', 'put', 'take'].includes(String(offer[3][1][1])) ? address : again?.id ?? `ad4m://obj/${Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => 'abcdefghijklmnopqrstuvwxyz'[b % 26]).join('')}`;
    const label = String(offer[3].find((c) => c[0] === 'LABEL')![1]);
    const of = (g?: string) => this.groups!.get(g ?? '')!.shape.cls;
    const kind = String(this.records.get(address)?.tree?.[3][0][1] ?? '');
    const [through, to] = readInto(address) ?? [name!, address || SELF];
    const tie = this.offers!.tie(through);
    const been = address.startsWith(HERE) ? address.slice(HERE.length) : undefined;
    const op =
      been !== undefined ? {} :
      through === name && /\.(put|take)$/.test(name!) && !tie ? { op: 'update', class: of(kind), id: address, [name!.endsWith('put') ? 'add' : 'remove']: Object.fromEntries(Object.entries(values).map(([k, v]) => [k, [v]])) }
      : name === 'delete' ? { op: 'delete', class: of(kind), id }
      : name === 'edit' ? { op: 'update', class: of(kind), id, set: values }
      : !tie ? { op: 'create', class: of(address), id, values }
      : tie.held ? { op: 'create', class: of(tie.of), id, values, parent: { id: to, relation: tie.field.name, model: of(tie.name.slice(0, tie.name.lastIndexOf('.'))) } }
      : { op: 'create', class: of(tie.of), id, values: { ...values, [tie.field.name!]: to } };
    const ticket = ++this.ticket;
    const say = (outcome: Tree) => {
      const had = (this.last.get(address) ?? []).filter((l) => l[3][2][1] !== ticket && (l[3][3][0] === 'PENDING' || (l[3][3][0] !== 'OK' && l[3][1][1] !== name))).slice(0, 4);
      const last = n('LAST', null, n('ACTION', label), n('NAME', name!), n('TICKET', ticket), outcome);
      this.last.set(address, [last, ...had]);
      this.log.push({ address, last }, { address });

    };
    say(pending);
    // One entry of a list: the same twice is the same once, so it does not matter that somebody else wrote just then.
    const twice = ['put', 'take'].includes(String(offer[3][1][1]));
    const write = async (left = 5): Promise<unknown> => {
      try {
        return await this.writer!.write(this.handle.uuid, [op]);
      } catch (e) {
        if (!twice || !left || (e as RpcError).code !== 409) throw e;
        await new Promise((r) => setTimeout(r, 40 + Math.random() * 120));
        return write(left - 1);
      }
    };
    // Pressed twice before an answer came: it is sent once, and both are told how that went.
    const going = again?.going ?? (been === undefined ? write() : this.there[name as 'put' | 'take'](been));
    const lost = Boolean(again?.lost);
    if (id !== address) this.unsure.set(same, { id, lost, going });
    const over = () => void (this.unsure.get(same)?.going === going && this.unsure.delete(same));
    void going.then(
      () => (over(), say(n('OK'))),
      (e: RpcError) => {
        // Without a line it was not sent: the first try is as open as before.
        if (e.lost || (!e.code && lost)) this.unsure.get(same)?.going === going && this.unsure.set(same, { id, lost: true });
        else over();
        // Sent again, and it is there: the first one was saved.
        say(e.code === 409 && lost ? n('OK') : refused({ ...e, message: e.message.replace(/^op \d+: /, '') }));
      },
    ).then(() => this.tell());
    return n('RECEIPT', id, n('TICKET', ticket));
  }

  /** What this session may do is another now: what was refused may be tried again. */
  rights(): void {
    this.relieve();
    if (this.offers && this.handle.sharedUrl && this.canWrite) this.askCarries();
    this.log.push({ address: '' });
    this.tell();
  }

  /** What may be done at an address now. Nothing for a record that is not known to be there. */
  private canOf(address: string): Tree | undefined {
    if (address === '') return this.canHere();
    if (address === PEOPLE) return this.social ? this.canPeople() : undefined;
    if (isDid(address)) return this.canPerson(address);
    if (address.startsWith(HERE)) return this.signals ? this.offers!.here(address) : undefined;
    if (this.groups?.has(address)) return this.offers?.group(address);
    const [through, to] = readInto(address) ?? [];
    const tie = through === undefined ? undefined : this.offers?.tie(through);
    if (tie) return this.offers!.into(tie, to!);
    const of = this.records.get(address)?.tree?.[3][0][1];
    return of ? this.offers?.record(String(of), address, '') : undefined;
  }

  /** The records tied to one node, as a group of their own. */
  private into(address: string): Group | undefined {
    const had = this.tied.get(address);
    if (had) return had;
    const [name, id] = readInto(address) ?? [];
    const tie: Tie | undefined = name === undefined ? undefined : this.offers?.tie(name);
    if (!tie) return undefined;
    const group: Group = { name: intoOf(tie, id!), shape: tie.shape, staleCount: true, answers: new Map(), tied: { tie: n('TIE', null, ref('NODE', id!), n(tie.held ? 'LIST' : 'FIELD', tie.field.name!)), path: tie.field.path } };
    this.tied.set(address, group);
    return group;
  }

  changes(since: number): [number, Change[]] {
    this.looked = Date.now();
    return this.log.since(since, (address) => {
      if (isDid(address)) return this.person(address);
      const held = this.records.get(address);
      // One that has to be read again is on its way: whoever shows it asks for it.
      if (held?.tree && !held.stale) return held.tree;
      return !held?.tree && this.groups?.has(address) || readInto(address) || address === PEOPLE || address.startsWith(HERE) ? n('GROUP', null, n('NAME', address), n('OF', address)) : n('RECORD', address, pending);
    });
  }

  // ---- what is known, as trees ----

  /** What it is, without its content. */
  private itself(): Tree {
    const { name, uuid, sharedUrl, state } = this.handle;
    const tree = n(sharedUrl ? 'NEIGHBOURHOOD' : 'PERSPECTIVE', uuid, n('NAME', name), n('ADDRESS', this.address), n('ME', this.reader.me));
    if (state) tree[3].push(n('STATE', state));
    return tree;
  }
  private space(): Tree {
    const tree = this.itself();
    const problem = this.problems.get('shapes');
    if (problem) tree[3].push(problem);
    else if (!this.groups) tree[3].push(pending);
    // All of them, those without a record too: what a view asks for can be compared with it.
    if (this.groups) tree[3].push(n('SHAPES', null, ...[...this.groups.keys()].map((name) => n('VALUE', name))));
    let counting = false;
    for (const g of this.groups?.values() ?? []) {
      if (g.staleCount) this.count(g);
      // A shape nobody has used yet is not something to go into.
      if (g.count === 0 && !(this.canWrite && this.offers!.creates(g.name))) continue;
      const head = this.head(g);
      const why = this.problems.get(`${g.name} count`);
      if (g.count === undefined && why) head[3].push(why);
      if (g.count === undefined && !why) counting = true;
      else tree[3].push(head);
    }
    // Not a group yet: it would be asked for its records before it is known to have any.
    if (counting) tree[3].push(pending);
    if (this.social) tree[3].push(this.peopleHead());
    const can = this.canHere();
    if (can) tree[3].push(can);
    tree[3].push(...(this.last.get('') ?? []));
    return tree;
  }

  // ---- people ----

  /** Whether it is known who is in it: it is shared, and this session may ask. */
  private get social(): boolean {
    return Boolean(this.handle.sharedUrl && this.writer?.knows(this.handle.uuid));
  }
  private get signals(): boolean {
    return this.canWrite && this.offers!.carries.includes('signals');
  }
  private invite(): Tree[] {
    const url = this.handle.sharedUrl;
    return url ? [copies('invite', 'Invite', url, 'Whoever has this link can join, or ask to join.')] : [];
  }
  /** Of the space: what can be added, when one may write, and the link when it is shared. */
  private canHere(): Tree | undefined {
    const [invite, can] = [this.invite(), this.canWrite ? this.offers!.space() : undefined];
    return can ? [can[0], can[1], can[2], [...invite, ...can[3]]] : invite.length ? ['CAN', '', true, invite] : undefined;
  }
  private canPeople = (): Tree => ['CAN', PEOPLE, true, this.invite()];
  private canPerson = (did: string): Tree => ['CAN', did, true, [copies('did', 'Copy the DID', did, 'What this person is known by. A name anybody can give themselves.')]];

  private peopleHead(): Tree {
    const tree = n('GROUP', null, n('NAME', PEOPLE), n('OF', 'person'), n('LABEL', 'People'));
    this.askMembers();
    if (this.members) tree[3].push(n('COUNT', this.members.list.length));
    return tree;
  }
  private everybody(ask?: Tree): Tree {
    this.peopleAt = Date.now();
    this.membersTimer ??= setInterval(() => {
      if (Date.now() - this.peopleAt < REST.after) return void this.askMembers(true);
      clearInterval(this.membersTimer);
      this.membersTimer = undefined;
    }, MEMBERS);
    const tree = this.peopleHead();
    tree[3].push(this.canPeople());
    const problem = this.problems.get(PEOPLE);
    if (!this.members) return tree[3].push(problem ? problem : pending), tree;
    const left = ['WHERE', 'ORDER', 'TEXT', 'TIE'].filter((w) => ask && part(ask, w)).map((w) => n('VALUE', w.toLowerCase()));
    if (left.length) tree[3].push(n('LEFT', null, ...left));
    const number = (w: string) => (ask && !left.length ? (part(ask, w)?.[1] as number | undefined) : undefined);
    const from = number('FROM') ?? 0;
    // Me first, then by name; those without one last.
    const name = (did: string) => (did === this.reader.me ? ' ' : sameName(this.said(did)?.name || '\uffff'));
    const list = this.members.list.map((did) => [name(did), did]).sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : 1)).map(([, did]) => did);
    if (from) tree[3].push(n('FROM', from));
    for (const did of list.slice(from, from + (number('LIMIT') ?? Infinity))) tree[3].push(this.person(did));
    return tree;
  }
  private askMembers(again = false): void {
    if (!this.social || (this.members && !again) || this.problems.has(PEOPLE)) return;
    if (this.busy.has(PEOPLE)) return;
    this.ask(PEOPLE, async () => {
      const list = [...new Set([this.reader.me, ...(await this.writer!.members(this.handle.uuid))])];
      if (this.members && JSON.stringify(this.members.list) === JSON.stringify(list)) return;
      this.members = { list, at: Date.now() };
      for (const did of list.slice(0, NAMES)) this.said(did);
      this.log.push({ address: PEOPLE });
    });
  }

  private said(did: string) {
    this.people.add(did);
    return this.reader.profile(did, this.named);
  }
  /** Somebody's name came, or is another. It can be the name of somebody else too. */
  private named = (did: string): void => {
    const name = sameName(this.reader.profile(did, this.named)?.name ?? '');
    for (const other of this.people) if (other === did || (name && sameName(this.reader.profile(other, this.named)?.name ?? '') === name)) this.log.push({ address: other });
    this.tell();
  };
  private person(did: string): Tree {
    // Somebody else may have the same name, and nobody has looked at them.
    this.askMembers();
    const said = this.said(did);
    const tree = n('RECORD', did, n('OF', 'person'));
    if (said?.name) {
      tree[3].push(n('NAME', said.name));
      const same = sameName(said.name);
      if (['you', ''].includes(same) || isDid(same) || [...this.people].some((other) => other !== did && sameName(this.reader.profile(other, this.named)?.name ?? '') === same)) tree[3].push(n('ALIKE'));
    }
    if (said?.picture) tree[3].push(n('PICTURE', said.picture));
    if (said?.about) tree[3].push(n('about', said.about));
    if (said?.bot) tree[3].push(n('kind', 'a program'));
    tree[3].push(n('DID', did));
    if (said === undefined) tree[3].push(pending);
    tree[3].push(this.canPerson(did));
    return tree;
  }

  private get there(): Presence {
    const { uuid } = this.handle;
    return (this.presence ??= new Presence({
      me: this.reader.me,
      device: `${this.reader.me}#${crypto.randomUUID().slice(0, 13)}`,
      everybody: () => this.writer!.online(uuid),
      own: () => this.writer!.ownStatus(uuid),
      set: (links) => this.writer!.setStatus(uuid, links),
      changed: () => {
        for (const at of this.placesAsked) this.log.push({ address: HERE + at });
        this.tell();
      },
    }));
  }
  /** Who is at a node now. */
  private here(node: string): Tree {
    this.placesAsked.delete(node);
    this.placesAsked.add(node);
    for (const old of [...this.placesAsked].slice(0, -KEEP)) this.placesAsked.delete(old);
    const list = this.there.at(node);
    const tree = n('GROUP', null, n('NAME', HERE + node), n('OF', 'person'));
    if (list) tree[3].push(n('COUNT', list.length), ...list.map((did) => ref('REF', did)));
    else tree[3].push(pending);
    tree[3].push(this.offers!.here(HERE + node), ...(this.last.get(HERE + node) ?? []));
    return tree;
  }
  private placesAsked = new Set<string>();

  /** Its count is of the records that answer the question. */
  private head(g: Group, a?: Answer): Tree {
    const tree = n('GROUP', null, n('NAME', g.name), n('OF', g.tied ? this.nameOf(g.shape) : g.name));
    const count = a ? (a.total ?? (a.query.where || a.query.list ? undefined : g.count)) : g.count;
    if (count !== undefined) tree[3].push(n('COUNT', count));
    return tree;
  }

  private nameOf(shape: Shape): string {
    return this.groups?.has(shape.name) ? shape.name : shape.cls;
  }

  private answer(g: Group, ask?: Tree): Tree {
    const key = JSON.stringify(ask ?? null);
    let a = g.answers.get(key);
    if (!a) {
      const query = queryOf(g.tied ? n('ASK', null, ...(ask?.[3] ?? []), g.tied.tie) : ask, g.shape);
      g.answers.set(key, (a = { ask, query, left: query.left, stale: true, whole: true, named: new Set(), recount: false, told: false, at: 0 }));
    }
    a.told = false;
    a.at = Date.now();
    if (a.stale) this.load(g, key, a);
    const tree = this.head(g, a);
    const problem = this.problems.get(`${g.name} ${key}`);
    if (problem) tree[3].push(problem);
    else if (!a.ids) tree[3].push(pending);
    if (a.left.length) tree[3].push(n('LEFT', null, ...a.left.map((w) => n('VALUE', w))));
    const { from, limit } = a.query;
    if (ask && part(ask, 'FROM') && !a.left.length) tree[3].push(n('FROM', from));
    // As many as were asked for, or as there are: any fewer is said.
    const due = a.left.length ? (a.total ?? 0) : Math.min(limit ?? Infinity, Math.max(0, (a.total ?? 0) - from));
    if (a.ids && a.ids.length < due) tree[3].push(n('PARTIAL', a.total!));
    for (const id of a.ids ?? []) this.push(tree, id);
    return tree;
  }

  private push(tree: Tree, id: string): void {
    const held = this.records.get(id);
    if (!held?.tree || held.stale) this.want(id);
    if (!held?.tree) return;
    held.told = false;
    held.at = Date.now();
    tree[3].push(held.tree);
  }

  private record(id: string): Tree | null {
    const held = this.records.get(id);
    if (held) (held.told = false), (held.at = Date.now());
    if (!held || held.stale) this.want(id);
    if (held?.tree !== undefined) return held.tree;
    const problem = this.problems.get('records');
    return n('RECORD', id, problem ? problem : pending);
  }

  /** A row as the client hydrated it, as a record. */
  private toTree(g: Group, row: Row): Tree {
    const tree = n('RECORD', row.id, n('OF', this.nameOf(g.shape)));
    const text = (v: unknown): Tree[1] => (typeof v === 'object' ? JSON.stringify(v) : (v as Tree[1]));
    for (const p of g.shape.properties) {
      const field = p.name;
      const value = field ? row[field] : undefined;
      // A fixed value only says which shape this is.
      if (!field || p.has_value !== undefined || value === undefined || value === null || value === '') continue;
      if (isReference(p)) {
        if (Array.isArray(value)) tree[3].push(n('GROUP', null, n('NAME', field), n('COUNT', value.length), ...value.map((v) => ref('REF', String(v)))));
        else tree[3].push(ref(field, String(value)));
      } else if (Array.isArray(value)) tree[3].push(n(field, null, ...value.map((v) => n('VALUE', text(v)))));
      else tree[3].push(n(field, text(value)));
    }
    if (row.author) tree[3].push(n('BY', String(row.author)));
    if (row.createdAt) tree[3].push(n('AT', String(row.createdAt)));
    // What may be done comes with the record itself, not with every one of a list.
    tree[3].push(ref('CAN', row.id));
    return tree;
  }

  // ---- asking ----

  /** One call at a time per question. What it changed is told afterwards, never while the port is being asked. */
  private ask(key: string, work: () => Promise<void>, retry?: () => void): void {
    if (this.busy.has(key)) return void this.busy.set(key, true);
    this.busy.set(key, false);
    void Promise.resolve()
      .then(work)
      .then(
        () => {
          this.problems.delete(key);
          clearTimeout(this.waits.get(key)?.timer);
          this.waits.delete(key);
        },
        (e: unknown) => {
          const why = e instanceof Error ? e.message : String(e);
          console.warn(`AD4M, ${this.handle.name}, ${key}: ${why}`);
          const may = this.writer?.may(this.handle.uuid);
          const blind = may && !may.open && may.kind === 'not-known';
          this.problems.set(key, (e as Partial<RpcError>).code !== 403 ? refusal('unavailable', why.slice(0, 200)) : blind ? refusal('not-known', UNREAD) : refusal('not-allowed', why.slice(0, 200)));
          this.wait(key, retry);
        },
      )
      .then(() => {
        const again = this.busy.get(key);
        this.busy.delete(key);
        // What came back may be older than the change that made somebody ask again.
        if (again) this.ask(key, work, retry);
        this.tell();
      });
  }

  /** Until then the problem stands, and nobody who looks asks. Then whoever looks does. */
  private wait(key: string, retry?: () => void): void {
    const times = this.waits.get(key)?.times ?? 0;
    clearTimeout(this.waits.get(key)?.timer);
    const timer = setTimeout(() => {
      if (!this.problems.delete(key)) return;
      retry?.();
      this.log.push({ address: '' });
      this.tell();
    }, Math.min(RETRY.most, RETRY.first * 2 ** times));
    this.waits.set(key, { times: times + 1, timer });
  }
  /** The line is another, or nobody is here: no rest of before counts. */
  private relieve(): void {
    for (const { timer } of this.waits.values()) clearTimeout(timer);
    this.waits.clear();
    this.problems.clear();
    this.unanswered();
  }

  /** Answers that come together are told together: each telling lays the page out again. */
  private tell(): void {
    this.telling ||= setTimeout(() => {
      this.telling = 0;
      this.changed();
    }, 8);
  }
  private telling: ReturnType<typeof setTimeout> | 0 = 0;

  private loadShapes(): void {
    if (this.problems.has('shapes') || (this.busy.has('shapes') && this.shapesAsked === this.shapesNow)) return;
    this.shapesAsked = this.shapesNow;
    this.unwatch ??= this.reader.watch(this.handle.uuid, this.link);
    this.ask('shapes', async () => {
      const read = this.shapesNow;
      const shapes = (await this.reader.shapes(this.handle.uuid)).filter((s) => !s.abstract);
      const names = new Map<string, number>();
      for (const s of shapes) names.set(s.name, (names.get(s.name) ?? 0) + 1);
      const old = this.groups;
      this.groups = new Map(
        shapes.map((shape) => {
          const name = names.get(shape.name) === 1 ? shape.name : shape.cls;
          const had = old?.get(name);
          if (had && JSON.stringify(had.shape) !== JSON.stringify(shape)) {
            // Its questions mean something else now.
            for (const a of had.answers.values()) Object.assign(a, { query: queryOf(a.ask, shape), stale: true, whole: true });
            had.staleCount = true;
            for (const r of this.records.values()) if (r.tree?.[3][0][1] === name) r.stale = true;
          }
          return [name, had ? Object.assign(had, { shape }) : { name, shape, staleCount: true, answers: new Map() }];
        }),
      );
      this.offers = new Offers(new Map([...this.groups].map(([name, g]) => [name, g.shape])));
      this.shapesRead = read;
      this.tied.clear();
      if (this.handle.sharedUrl && this.canWrite) this.askCarries();
      // A record that had no shape may have one now, and views may have asked for a shape that was not here.
      for (const r of this.records.values()) if (!r.tree) r.stale = true;
      for (const name of this.groups.keys()) this.log.push({ address: name });
    });
  }

  private askCarries(): void {
    this.ask('carries', async () => void (this.offers!.carries = await this.writer!.carries(this.handle.uuid)), () => this.askCarries());
  }

  private count(g: Group): void {
    if (this.problems.has(`${g.name} count`)) return;
    g.staleCount = false;
    this.ask(`${g.name} count`, async () => {
      try {
        g.count = (await this.reader.query(this.handle.uuid, g.shape.cls, { limit: 0, count: true })).total ?? 0;
      } catch (e) {
        g.staleCount = true;
        throw e;
      }
    });
  }

  /** How many records of a question are kept: as many as were asked for, and never more than the most. */
  private most(a: Answer): number {
    return a.left.length ? WHOLE : Math.min(a.query.limit ?? WHOLE, WHOLE);
  }

  /** Ask for an answer again: all of it, or only what the named records change in it. */
  private load(g: Group, key: string, a: Answer, whole = true): void {
    if (this.problems.has(`${g.name} ${key}`)) return;
    a.stale = false;
    // A page that does not begin at the start moves with all that is before it.
    a.whole ||= whole || !a.ids || a.query.from > 0;
    this.ask(`${g.name} ${key}`, async () => {
      try {
        if (a.whole || !(await this.renew(g, a))) await this.all(g, a);
      } catch (e) {
        a.whole = a.stale = true;
        throw e;
      }
      if (!a.query.where && !a.query.list) g.count = a.total ?? g.count;
      // Also when it is empty, or the same: whoever asked is waiting for the answer.
      a.told = true;
      this.log.push({ address: this.nameOf(g.shape) });
    });
  }
  private async all(g: Group, a: Answer): Promise<void> {
    const { query } = a;
    a.whole = a.recount = false;
    a.named.clear();
    const left = [...query.left];
    if (query.list) {
      a.list = await this.listOf(query.list.id, query.list.name);
      if (!a.list) left.push('tie');
    }
    a.left = left;
    // A count alone is asked for with one record: with none AD4M takes a thousand times as long for some conditions.
    const page = left.length ? { limit: WHOLE } : { limit: Math.max(1, this.most(a)), offset: query.from };
    const { rows, total } = await this.reader.query(this.handle.uuid, g.shape.cls, { ...this.fitting(a), order: query.order, ...page, count: true });
    for (const row of rows) this.keep(row.id, this.toTree(g, row));
    a.ids = rows.map((r) => r.id).slice(0, this.most(a));
    a.total = total;
  }
  private fitting(a: Answer, ...more: Record<string, unknown>[]): object {
    const all = [...(a.query.where ? [a.query.where] : []), ...more];
    return { where: all.length ? both(all) : undefined, parent: a.query.list && a.list ? { id: a.query.list.id, predicate: a.list } : undefined };
  }

  /**
   * An answer after some records changed: the question is asked of those records only, and each one that fits is
   * put where it belongs. False when that leaves a place at the end empty: who comes there only the executor knows.
   */
  private async renew(g: Group, a: Answer): Promise<boolean> {
    const named = [...a.named];
    const { recount } = a;
    a.named.clear();
    a.recount = false;
    if (!named.length) return true;
    const { rows } = await this.reader.query(this.handle.uuid, g.shape.cls, { ...this.fitting(a, { id: named }), order: a.query.order });
    for (const row of rows) this.keep(row.id, this.toTree(g, row));
    const fit = new Set(rows.map((r) => r.id));
    // One that fits no longer may be shown elsewhere.
    for (const id of named) if (!fit.has(id) && this.records.get(id)?.tree) this.want(id);
    const all = a.ids!.length === a.total;
    const ids = a.ids!.filter((id) => !named.includes(id));
    const tree = (id: string) => this.records.get(id)?.tree;
    for (const { id } of rows) {
      const mine = tree(id)!;
      const at = ids.findIndex((other) => { const t = tree(other); return t && before(mine, t, a.query.order); });
      if (at >= 0) ids.splice(at, 0, id);
      // After the last one there may be others that nobody here knows.
      else if (all) ids.push(id);
    }
    if (all) a.total = ids.length;
    else if (recount) a.total = (await this.reader.query(this.handle.uuid, g.shape.cls, { ...this.fitting(a), limit: 1, properties: [], count: true })).total;
    a.ids = ids.slice(0, this.most(a));
    return a.ids.length >= Math.min(this.most(a), a.total ?? 0);
  }

  /** The predicate of a list a node has, by the name its own shape gives it. */
  private async listOf(id: string, name: string): Promise<string | undefined> {
    const known = this.records.get(id)?.tree?.[3][0][1];
    const names = known ? [String(known)] : ((await this.reader.classesOf(this.handle.uuid, [id]))[id] ?? []);
    for (const g of this.groups!.values()) if (names.includes(g.name) || names.includes(g.shape.cls) || names.includes(g.shape.name)) {
      const list = g.shape.properties.find((p) => p.name === name);
      if (list) return list.path;
    }
    return undefined;
  }

  /** Records named by references: all that are asked for in one turn go in one question per shape. */
  private want(id: string): void {
    if (!this.groups || this.problems.has('records')) return;
    const held = this.records.get(id);
    if (held) held.stale = false;
    else this.records.set(id, { stale: false, told: false, at: Date.now() });
    this.dropped.delete(id);
    this.wanted.add(id);
    this.ask('records', async () => {
      const ids = [...this.wanted];
      this.wanted.clear();
      if (!ids.length) return;
      for (const id of ids) this.asking.add(id);
      // Which shape one has is known, unless that may be what changed.
      const of = (id: string) => { const r = this.records.get(id); return r?.tree && !this.unsorted.has(id) ? String(r.tree[3][0][1]) : undefined; };
      const ask = ids.filter((id) => !of(id));
      for (const id of ask) this.unsorted.delete(id);
      const classes = ask.length ? await this.reader.classesOf(this.handle.uuid, ask) : {};
      const byGroup = new Map<Group, string[]>();
      for (const id of ids) {
        const g = (classes[id] ?? [of(id) ?? ''])?.map((c) => this.groups!.get(c) ?? [...this.groups!.values()].find((x) => x.shape.cls === c || x.shape.name === c)).find(Boolean);
        if (g) byGroup.set(g, [...(byGroup.get(g) ?? []), id]);
        else this.keep(id, null);
      }
      await Promise.all(
        [...byGroup].map(async ([g, of]) => {
          const { rows } = await this.reader.query(this.handle.uuid, g.shape.cls, { where: { id: of } });
          const got = new Map(rows.map((r) => [r.id, r]));
          for (const id of of) this.keep(id, got.has(id) ? this.toTree(g, got.get(id)!) : null);
        }),
      );
      for (const id of ids) this.asking.delete(id);
    }, () => this.unanswered());
  }

  private unanswered(): void {
    for (const id of this.asking) if (this.records.has(id)) this.records.get(id)!.stale = true;
    this.asking.clear();
  }

  private keep(id: string, tree: Tree | null): void {
    const had = this.records.get(id);
    this.records.set(id, { tree, stale: had?.stale ?? false, told: had?.told ?? false, at: had?.at ?? Date.now() });
    if (had?.tree !== undefined && equal(had.tree, tree)) return;
    this.records.get(id)!.told = true;
    if (tree) this.log.push({ address: id });
    else this.log.push({ address: id, gone: had?.tree ? String(had.tree[3][0][1]) : '' });
  }

  // ---- others write ----

  private link = (link: LinkSeen): void => {
    this.seen.links.push(link);
    this.seen.timer ||= setTimeout(this.lookAgain, TOGETHER);
  };
  private missed(): void {
    this.seen.all = true;
    this.seen.timer ||= setTimeout(this.lookAgain, TOGETHER);
  }

  /**
   * What the new links can have changed is asked for again: the records they name, as far as somebody looks at
   * them, and the questions that one of these records may answer otherwise now.
   */
  private lookAgain = (): void => {
    const { links, all } = this.seen;
    this.seen = { links: [], all: false, timer: 0 };
    const failed = all && this.problems.size > 0;
    // Otherwise each problem has its own time: a busy space would ask for it again with every change.
    if (all) this.relieve();
    // Of what came meanwhile nobody knows: whoever looks again gets all of it again.
    if (all) this.unknown();
    if (all || links.some(ofShape)) this.shapesNow++;
    let tell = all || this.staleShapes || failed;
    /** Records that are read with an answer they are in. */
    const asked = new Set<string>();
    for (const g of all ? [] : [...(this.groups?.values() ?? []), ...this.tied.values()]) {
      const by = new Map(g.shape.properties.map((p) => [p.path, p]));
      const hit = links.filter((l) => by.has(l.predicate));
      /** The link says that a record is one of this shape, or is not any more. */
      const flag = (l: LinkSeen) => { const p = by.get(l.predicate)!; return p.has_value !== undefined ? l.target.endsWith(p.has_value) : Boolean(p.min_count) && !this.records.get(l.source)?.tree; };
      const came = new Set(hit.filter(flag).map((l) => l.source));
      if (came.size) {
        for (const id of came) if (this.records.has(id)) this.unsorted.add(id);
        tell = g.staleCount = true;
      }
      if (hit.length && this.forgot.delete(g.name)) {
        this.log.push({ address: this.nameOf(g.shape) });
        tell = true;
      }
      for (const [key, a] of g.answers) {
        const named = new Set(came);
        const touches = (fields: Set<string>) => hit.filter((l) => fields.has(by.get(l.predicate)!.name ?? ''));
        const inOrOut = touches(a.query.reads);
        for (const l of [...inOrOut, ...touches(a.query.sorts)]) named.add(l.source);
        // In a list of a node it is the other end that comes or goes.
        const tied = a.list ? links.filter((l) => l.predicate === a.list && l.source === a.query.list?.id) : [];
        for (const l of tied) named.add(l.target);
        if (!named.size) continue;
        if (a.stale) continue;
        if (a.told && !this.busy.has(`${g.name} ${key}`)) {
          // It changed before, and nobody came to see. Whoever comes back has to ask.
          a.stale = tell = true;
          this.log.push({ address: this.nameOf(g.shape) });
          continue;
        }
        for (const id of named) {
          a.named.add(id);
          if (a.ids?.includes(id)) asked.add(id);
        }
        a.recount ||= came.size > 0 || inOrOut.length > 0 || tied.length > 0;
        this.load(g, key, a, false);
      }
    }
    for (const id of new Set(links.map((l) => l.source))) {
      const held = this.records.get(id);
      if (asked.has(id) || held?.stale) continue;
      if (held && !held.told) this.want(id);
      else if (held || this.dropped.delete(id)) {
        if (held) held.stale = true;
        this.log.push({ address: id });
        tell = true;
      }
    }
    this.sweep();
    if (tell) this.changed();
  };
  /** Groups with answers that were let go. */
  private forgot = new Set<string>();

  /** All of it may be different: what is known stays to be seen until it is asked for again. */
  private unknown(): void {
    for (const r of this.records.values()) r.stale = true;
    for (const g of [...(this.groups?.values() ?? []), ...this.tied.values()]) {
      g.staleCount = true;
      for (const a of g.answers.values()) a.stale = a.whole = true;
    }
    this.log.push({ address: '' });
  }

  /** Let go of what nobody looks at. Only here, after a change: without one nothing grows. */
  private sweep(): void {
    const now = Date.now();
    if (now - this.swept < REST.after / 3) return;
    this.swept = now;
    const late = <T extends { at: number }>(m: Map<string, T>) => [...m].sort(([, a], [, b]) => b.at - a.at).slice(KEEP).map(([k]) => k);
    for (const g of [...(this.groups?.values() ?? []), ...this.tied.values()])
      for (const key of late(g.answers)) {
        g.answers.delete(key);
        this.forgot.add(g.name);
      }
    for (const [address, g] of [...this.tied].slice(0, -KEEP)) if (!g.answers.size) this.tied.delete(address);
    for (const [address, last] of [...this.last].slice(0, -KEEP)) if (!last.some((l) => part(l, 'PENDING'))) this.last.delete(address);
    const shown = new Set([...(this.groups?.values() ?? []), ...this.tied.values()].flatMap((g) => [...g.answers.values()].flatMap((a) => a.ids ?? [])));
    for (const [id, r] of this.records) {
      if (shown.has(id) || now - r.at < REST.after) continue;
      this.records.delete(id);
      this.dropped.add(id);
    }
    if (this.dropped.size > 5000) {
      this.dropped.clear();
      this.log.push({ address: '' });
      this.changed();
    }
    // Those who show something of it ask for the changes when they are told of one. Nobody did, for long.
    if (now - this.looked < REST.after) return;
    this.changed();
    setTimeout(() => this.looked < now && this.rest(), 1000);
  }
  /** Nobody is here. The next one who asks finds it as at the start. */
  private rest(): void {
    this.relieve();
    this.unwatch?.();
    this.unwatch = undefined;
    this.groups = this.offers = undefined;
    this.shapesRead = 0;
    this.tied.clear();
    this.records.clear();
    this.dropped.clear();
    this.forgot.clear();
    this.log.clear();
  }
  /** What it holds at the moment, for the check. */
  get held(): { records: number; answers: number; log: number; watched: boolean } {
    return { records: this.records.size, answers: [...(this.groups?.values() ?? [])].reduce((s, g) => s + g.answers.size, 0), log: this.log.length, watched: Boolean(this.unwatch) };
  }
}

/** A shape is links too: `sh://` ones, on the shape's own address. */
const ofShape = ({ predicate: p }: LinkSeen): boolean => p.startsWith('sh://') || p.startsWith('http://www.w3.org/ns/shacl#') || p === 'ad4m://shape' || p === 'ad4m://has_shape';

/** The same tree. */
function equal(a: Tree | null, b: Tree | null): boolean {
  if (a === b) return true;
  return Boolean(a && b) && a![0] === b![0] && a![1] === b![1] && a![2] === b![2] && a![3].length === b![3].length && a![3].every((c, i) => equal(c, b![3][i]));
}
