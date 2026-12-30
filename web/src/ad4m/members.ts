/** Who is in a space, and who is around. Ad4mSpace is the page; this is that part of it. */
import type { Part } from './space';
import { AROUND, HERE, HOW, MEMBERS, NAMES, PEOPLE, REST, action, isDid, n, pending, refusal } from './part';
import { part, type Tree } from '../tree';
import { copies, Offers } from '../shapes';
import { NOTE } from './kinds';
import { sameName } from './people';
import { Around } from './around';
import { Presence } from './presence';
import { type Handle, type Reader, SCHEME } from './reader';
import type { Profile } from './people';

export interface Members {
  member(did: string): Tree;
  canPeople(): Tree;
  canPerson(did: string): Tree;
  peopleHead(): Tree;
  everybody(ask?: Tree): Tree;
  askMembers(again?: boolean): void;
  said(did: string): Profile | null | undefined;
  deviceFor(did: string): string | undefined;
  voice(did: string): ReturnType<Reader['profile']>;
  person(did: string): Tree;
  readonly there: Presence;
  now(handle: Handle): void;
  near(look: () => void): () => void;
  listen(): void;
  everywhere(): Tree;
  offersAround(): Tree;
  beAround(what: Tree): Tree;
}

export const members = {
  /** Somebody who is in it, with the name and the picture they gave themselves. */
  member(this: Part, did: string): Tree {
    const said = this.people.has(did) ? this.said(did) : undefined;
    return n('MEMBER', did, ...(said?.name ? [n('NAME', said.name)] : []), ...(said?.picture ? [n('PICTURE', said.picture)] : []), ...(this.face.on?.includes(did) ? [n('ONLINE')] : []), ...this.botNode(did));
  },

  canPeople(this: Part): Tree {
    return ['CAN', PEOPLE, true, this.invite()];
  },

  canPerson(this: Part, did: string): Tree {
    return ['CAN', did, true, [copies('did', 'Copy the DID', did, 'What this person is known by. A name anybody can give themselves.')]];
  },

  peopleHead(this: Part): Tree {
    const tree = n('GROUP', null, n('NAME', PEOPLE), n('OF', 'person'), n('LABEL', 'People'), n('UNIT', 'person'), n('UNITS', 'people'));
    this.askMembers();
    if (this.members) tree[3].push(n('COUNT', this.members.list.length));
    return tree;
  },

  everybody(this: Part, ask?: Tree): Tree {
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
  },

  askMembers(this: Part, again = false): void {
    if (!this.social || (this.members && !again) || this.problems.has(PEOPLE)) return;
    if (this.busy.has(PEOPLE)) return;
    this.ask(PEOPLE, async () => {
      const list = [...new Set([this.reader.me, ...(await this.writer!.members(this.handle.uuid))])];
      if (this.members && JSON.stringify(this.members.list) === JSON.stringify(list)) return;
      // Whether this node can carry a call for all goes by who is in it: the first who comes from elsewhere ends that.
      if (this.members && this.canWrite) this.askCarries();
      this.members = { list, at: Date.now() };
      for (const did of list.slice(0, NAMES)) this.said(did);
      this.log.push({ address: PEOPLE });
      // The space says how many it has.
      if (again) this.log.push({ address: '' });
    });
  },

  said(this: Part, did: string) {
    this.people.add(did);
    return this.reader.profile(did, this.named);
  },

  /** The device key whose profile carries this person's name. The verdict names the did:scid. */
  deviceFor(this: Part, did: string): string | undefined {
    if (this.reader.identity && did === this.reader.identity) return this.reader.me;
    return this.deviceOf.get(did);
  },

  /**
   * The profile a name is read from. Me and the faces read the device key. A did:scid has no such profile,
   * so the name is taken from the key that speaks for it, and a profile still on its way stays pending.
   */
  voice(this: Part, did: string): ReturnType<Reader['profile']> {
    const own = this.said(did);
    const device = this.deviceFor(did);
    if (!device || device === did) return own;
    const theirs = this.said(device);
    if (theirs?.name || own?.name) return theirs?.name ? theirs : own;
    if (theirs === undefined) return undefined;
    return theirs ?? own;
  },

  /** Somebody's name came, or is another. It can be the name of somebody else too. */
  named(this: Part, did: string): void {
    const name = sameName(this.reader.profile(did, this.named)?.name ?? '');
    for (const other of this.people) {
      const via = this.deviceFor(other);
      if (other === did || via === did || (name && sameName(this.reader.profile(other, this.named)?.name ?? '') === name)) this.log.push({ address: other });
    }
    this.tell();
  },

  person(this: Part, did: string): Tree {
    // Somebody else may have the same name, and nobody has looked at them.
    this.askMembers();
    const said = this.voice(did);
    const tree = n('RECORD', did, n('OF', 'person'));
    if (said?.name) {
      tree[3].push(n('NAME', said.name));
      const same = sameName(said.name);
      if (['you', ''].includes(same) || isDid(same) || [...this.people].some((other) => other !== did && sameName(this.reader.profile(other, this.named)?.name ?? '') === same)) tree[3].push(n('ALIKE'));
    }
    if (said?.picture) tree[3].push(n('PICTURE', said.picture));
    if (said?.about) tree[3].push(n('about', said.about));
    tree[3].push(...this.botNode(did));
    for (const href of said?.links ?? []) tree[3].push(n('LINK', href));
    tree[3].push(n('DID', did));
    if (said === undefined) tree[3].push(pending);
    tree[3].push(this.canPerson(did));
    return tree;
  },

  there(this: Part): Presence {
    const { uuid } = this.handle;
    return (this.presence ??= new Presence({
      me: this.reader.me,
      device: `${this.reader.me}#${crypto.randomUUID().slice(0, 13)}`,
      everybody: () => this.writer!.online(uuid),
      own: () => this.writer!.ownStatus(uuid),
      set: (links) => this.writer!.setStatus(uuid, links),
      changed: () => {
        for (const at of this.placesAsked) this.log.push({ address: HERE + at });
        if (this.hung.calls.length) this.hungNow();
        this.tell();
      },
    }));
  },

  /** The node calls it another thing now, or it is shared since a moment: whoever wanted to know who is here is told from then on. */
  now(this: Part, handle: Handle): void {
    const { name: had, author } = this.handle;
    this.handle = handle;
    if (handle.author !== author) this.log.push({ address: '' }), this.tell();
    // A name one gave it oneself is what the page reads. The list says it changed: the open place is told.
    if (handle.name !== had && !handle.name.startsWith(SCHEME)) {
      this.log.push({ address: '' });
      this.tell();
      this.renamed();
    }
    if (this.lookers.size) this.listen();
  },

  near(this: Part, look: () => void): () => void {
    this.lookers.add(look);
    this.listen();
    // Who joins and is not here now says nothing: while somebody is in the space its members are asked for again.
    this.joining ??= setInterval(() => (this.lookers.size ? this.askMembers(true) : (clearInterval(this.joining), (this.joining = undefined))), 3 * MEMBERS);
    return () => void this.lookers.delete(look);
  },

  listen(this: Part): void {
    if (this.around || !this.social || !this.writer!.may(this.handle.uuid).open) return;
    if (!this.airs) {
      if (this.airing || !this.lookers.size) return;
      // The language of a space one has just joined says no until it runs: a no is asked again, and believed after some tries.
      this.airing = setTimeout(() => (this.airing = undefined, this.listen()), Math.min(30_000, 1000 * 2 ** this.airTries));
      return this.ask(AROUND, async () => {
        const carries = await this.writer!.carries(this.handle.uuid);
        const had = this.airs;
        this.airs = carries.includes('signals') || (++this.airTries >= 5 ? false : undefined);
        if (this.offers && carries.join() !== this.offers.carries.join()) (this.offers.carries = carries), this.log.push({ address: '' });
        if (this.airs) clearTimeout(this.airing), (this.airing = undefined), this.listen();
        if (this.airs !== had) for (const f of this.lookers) f();
      });
    }
    const { uuid } = this.handle;
    let calls = '';
    this.around = new Around({
      me: this.reader.me, device: crypto.randomUUID().slice(0, 13),
      tell: (links) => this.writer!.broadcast(uuid, links),
      face: () => this.reader.face(this.reader.me, this.named),
      faced: (did, face) => this.reader.faced(did, face, this.named),
      changed: () => {
        for (const s of this.around!.list()) this.said(s.did);
        // Somebody nobody knew of is here: they joined since the list was read.
        if (this.members && this.around!.list().some((s) => !this.members!.list.includes(s.did))) this.askMembers(true);
        for (const f of this.lookers) f();
        // Who is in a call is a part of the page. Where somebody is or points is not.
        const now = `${this.around!.knows} ` + this.around!.list().map((s) => `${s.did} ${s.call?.id ?? ''}`).sort().join();
        if (now === calls) return;
        calls = now;
        for (const at of this.placesAsked) this.log.push({ address: HERE + at });
        if (this.hung.calls.length) this.hungNow();
        this.tell();
      },
    });
    this.deaf = this.writer!.hear(uuid, (author, links) => this.around!.hear({ author, links }), () => this.around!.again());
    void this.around.ask();
  },

  everywhere(this: Part): Tree {
    const tree = n('GROUP', null, n('NAME', AROUND), n('OF', 'person'));
    if (!this.handle.sharedUrl) tree[3].push(n('MISSING', 'Only you are in this space.'));
    else if (this.airs === false) tree[3].push(n('MISSING', 'This space carries no signals: who is here now is not known.'));
    else if (!this.around) tree[3].push(pending);
    else {
      tree[3].push(this.offersAround());
      // Asked, and those who are here have not had the time to answer.
      if (!this.around.knows) tree[3].push(pending);
      for (const s of this.around.list()) {
        tree[3].push(['WHO', s.did, true, [n('DEVICE', s.device), n('PATH', null, ...s.path.map((a) => n('VALUE', a))), ...this.botNode(s.did), ...(s.on ? [n('ON', s.on)] : []), ...(s.back ? [n('BACK', true)] : []), ...(s.hidden ? [n('HIDDEN', true)] : []),
          ...(s.call ? [n('CALL', s.call.id, n('AT', s.call.at), ...(s.call.note ? [n('NOTE', s.call.note)] : []), ...(s.call.how ? [n('HOW', s.call.how)] : []), ...(s.call.turn ? [n('TURN', s.call.turn)] : []))] : []), ...(s.point ? [n('POINT', s.point.on, n('X', s.point.x), n('Y', s.point.y))] : [])]]);
      }
    }
    return tree;
  },

  /** My name or my picture is another. */
  faceNow(this: Part): void {
    return this.around?.faceNow();
  },

  offersAround(this: Part): Tree {
    return new Offers(new Map()).around(AROUND);
  },

  beAround(this: Part, what: Tree): Tree {
    if (!this.around) return refusal('unavailable', 'who is here can not be told in this space');
    const given = new Map((what[3][2]?.[3][0]?.[3] ?? []).map((e) => [String(e[3][0][1]), e[3][1]?.[0] === 'LIST' ? e[3][1][3].map((v) => String(v[1])) : e[3][1]?.[1]]));
    const name = what[3][1]?.[1];
    const call = given.get('call');
    if (name === 'be') void this.around.be({ path: (given.get('path') as string[]) ?? [], ...(given.get('on') ? { on: String(given.get('on')) } : {}), ...(given.get('back') ? { back: true } : {}), ...(given.get('hidden') ? { hidden: true } : {}), ...(call ? { call: { id: String(call), at: String(given.get('at') ?? ''), ...(given.get('note') ? { note: String(given.get('note')) } : {}), ...(given.get('how') ? { how: String(given.get('how')) } : {}), ...(given.get('turn') ? { turn: Number(given.get('turn')) } : {}) } } : {}) });
    else if (name === 'point') void this.around.point(given.get('on') === undefined ? undefined : { on: String(given.get('on')), x: Number(given.get('x')), y: Number(given.get('y')) });
    else if (name === 'leave') void this.around.be(undefined);
    else return refusal('not-found', `${String(name)}: not an action of who is here`);
    return n('RECEIPT', AROUND);
  },
};
