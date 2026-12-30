/**
 * Who is around. The space holds one of these and asks it.
 * The signals, who looks, and who is present live here.
 *
 * Who is where: by signals to everybody in the space, for as long as they are there.
 */
import type { Status } from '../node/source';
import { Offers } from '../kinds/shapes';
import type { Tree } from '../engine/tree';
import { Around } from './around';
import { Presence } from './presence';

const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
const pending = n('PENDING');
const refusal = (kind: string, what: string): Tree => n('REFUSAL', null, n('KIND', kind), n('WHAT', what));

export class Where {
  private presence?: Presence;
  private around?: Around;
  private deaf?: () => void;
  /** Whether this space can tell others where one is. Not known until it was asked. */
  private airs?: boolean;
  private airTries = 0;
  private airing?: ReturnType<typeof setTimeout>;
  private lookers = new Set<() => void>();
  private joining?: ReturnType<typeof setInterval>;

  constructor(private need: {
    me(): string;
    /** The address who is here is asked at. */
    at: string;
    /** How often the members are asked for again, while somebody looks. */
    membersEvery: number;
    social(): boolean;
    mayOpen(): boolean;
    uuid(): string;
    shared(): string | undefined;
    ask(key: string, work: () => Promise<void>): void;
    carries(): Promise<string[]>;
    /** What the space can carry, when that is another than what was known. */
    carried(carries: string[]): void;
    online(uuid: string): Promise<{ did: string; links: Status[] }[]>;
    own(uuid: string): Promise<Status[]>;
    set(uuid: string, links: Status[]): Promise<unknown>;
    broadcast(uuid: string, links: Status[]): Promise<unknown>;
    hear(uuid: string, heard: (author: string, links: Status[]) => void, back: () => void): () => void;
    face(): string | undefined;
    faced(did: string, face: string): void;
    /** Remember a person so their name can be read. */
    know(did: string): void;
    /** The member list is known. */
    knownMembers(): boolean;
    hasMember(did: string): boolean;
    askMembers(): void;
    /** Who is in a call changed: the places and the page are told. */
    moved(): void;
    bots(did: string): Tree[];
  }) {}

  /** Who is at a place, made the first time it is asked. The id of the space is the one it had then. */
  get there(): Presence {
    if (this.presence) return this.presence;
    const uuid = this.need.uuid();
    const me = this.need.me();
    return (this.presence = new Presence({
      me,
      device: `${me}#${crypto.randomUUID().slice(0, 13)}`,
      everybody: () => this.need.online(uuid),
      own: () => this.need.own(uuid),
      set: (links) => this.need.set(uuid, links),
      changed: () => { this.need.moved(); },
    }));
  }
  /** Already made, or nothing. Does not start one. */
  held(): Presence | undefined {
    return this.presence;
  }
  /** The signals, once they are heard. */
  room(): Around | undefined {
    return this.around;
  }
  /** Whether this space can tell others where one is. */
  signalled(): boolean | undefined {
    return this.airs;
  }
  airTimer(): ReturnType<typeof setTimeout> | undefined {
    return this.airing;
  }
  unhear(): (() => void) | undefined {
    return this.deaf;
  }
  watchers(): Set<() => void> {
    return this.lookers;
  }
  joinTimer(): ReturnType<typeof setInterval> | undefined {
    return this.joining;
  }
  near(look: () => void): () => void {
    this.lookers.add(look);
    this.listen();
    // Who joins and is not here now says nothing: while somebody is in the space its members are asked for again.
    this.joining ??= setInterval(() => (this.lookers.size ? this.need.askMembers() : (clearInterval(this.joining), (this.joining = undefined))), this.need.membersEvery);
    return () => void this.lookers.delete(look);
  }
  listen(): void {
    if (this.around || !this.need.social() || !this.need.mayOpen()) return;
    if (!this.airs) {
      if (this.airing || !this.lookers.size) return;
      // The language of a space one has just joined says no until it runs: a no is asked again, and believed after some tries.
      this.airing = setTimeout(() => (this.airing = undefined, this.listen()), Math.min(30_000, 1000 * 2 ** this.airTries));
      return this.need.ask(this.need.at, async () => {
        const carries = await this.need.carries();
        const had = this.airs;
        this.airs = carries.includes('signals') || (++this.airTries >= 5 ? false : undefined);
        this.need.carried(carries);
        if (this.airs) clearTimeout(this.airing), (this.airing = undefined), this.listen();
        if (this.airs !== had) for (const f of this.lookers) f();
      });
    }
    const uuid = this.need.uuid();
    let calls = '';
    this.around = new Around({
      me: this.need.me(), device: crypto.randomUUID().slice(0, 13),
      tell: (links) => this.need.broadcast(uuid, links),
      face: () => this.need.face(),
      faced: (did, face) => this.need.faced(did, face),
      changed: () => {
        for (const s of this.around!.list()) this.need.know(s.did);
        // Somebody nobody knew of is here: they joined since the list was read.
        if (this.need.knownMembers() && this.around!.list().some((s) => !this.need.hasMember(s.did))) this.need.askMembers();
        for (const f of this.lookers) f();
        // Who is in a call is a part of the page. Where somebody is or points is not.
        const now = `${this.around!.knows} ` + this.around!.list().map((s) => `${s.did} ${s.call?.id ?? ''}`).sort().join();
        if (now === calls) return;
        calls = now;
        this.need.moved();
      },
    });
    this.deaf = this.need.hear(uuid, (author, links) => this.around!.hear({ author, links }), () => this.around!.again());
    void this.around.ask();
  }
  everywhere(): Tree {
    const tree = n('GROUP', null, n('NAME', this.need.at), n('OF', 'person'));
    if (!this.need.shared()) tree[3].push(n('MISSING', 'Only you are in this space.'));
    else if (this.airs === false) tree[3].push(n('MISSING', 'This space carries no signals: who is here now is not known.'));
    else if (!this.around) tree[3].push(pending);
    else {
      tree[3].push(this.offersAround());
      // Asked, and those who are here have not had the time to answer.
      if (!this.around.knows) tree[3].push(pending);
      for (const s of this.around.list()) {
        tree[3].push(['WHO', s.did, true, [n('DEVICE', s.device), n('PATH', null, ...s.path.map((a) => n('VALUE', a))), ...this.need.bots(s.did), ...(s.on ? [n('ON', s.on)] : []), ...(s.back ? [n('BACK', true)] : []), ...(s.hidden ? [n('HIDDEN', true)] : []),
          ...(s.call ? [n('CALL', s.call.id, n('AT', s.call.at), ...(s.call.note ? [n('NOTE', s.call.note)] : []), ...(s.call.how ? [n('HOW', s.call.how)] : []), ...(s.call.turn ? [n('TURN', s.call.turn)] : []))] : []), ...(s.point ? [n('POINT', s.point.on, n('X', s.point.x), n('Y', s.point.y))] : [])]]);
      }
    }
    return tree;
  }
  /** My name or my picture is another. */
  faceNow(): void {
    this.around?.faceNow();
  }
  private offersAround = (): Tree => new Offers(new Map()).around(this.need.at);
  be(what: Tree): Tree {
    if (!this.around) return refusal('unavailable', 'who is here can not be told in this space');
    const given = new Map((what[3][2]?.[3][0]?.[3] ?? []).map((e) => [String(e[3][0][1]), e[3][1]?.[0] === 'LIST' ? e[3][1][3].map((v) => String(v[1])) : e[3][1]?.[1]]));
    const name = what[3][1]?.[1];
    const call = given.get('call');
    if (name === 'be') void this.around.be({ path: (given.get('path') as string[]) ?? [], ...(given.get('on') ? { on: String(given.get('on')) } : {}), ...(given.get('back') ? { back: true } : {}), ...(given.get('hidden') ? { hidden: true } : {}), ...(call ? { call: { id: String(call), at: String(given.get('at') ?? ''), ...(given.get('note') ? { note: String(given.get('note')) } : {}), ...(given.get('how') ? { how: String(given.get('how')) } : {}), ...(given.get('turn') ? { turn: Number(given.get('turn')) } : {}) } } : {}) });
    else if (name === 'point') void this.around.point(given.get('on') === undefined ? undefined : { on: String(given.get('on')), x: Number(given.get('x')), y: Number(given.get('y')) });
    else if (name === 'leave') void this.around.be(undefined);
    else return refusal('not-found', `${String(name)}: not an action of who is here`);
    return n('RECEIPT', this.need.at);
  }
}
