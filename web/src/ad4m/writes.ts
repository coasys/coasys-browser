/** What a page sends, and what it shows before the host has it. Ad4mSpace is the page; this is that part of it. */
import type { Part } from './space';
import { AROUND, FOUND, HERE, LOST, OWN, Promised, TENDS, action, n, newId, pending, refusal } from './part';
import { shapeIn, treeIn, VIEWS } from '../dna';
import { textOf, type Tree } from '../tree';
import { before, both } from './ask';
import { refused, type Signed } from '../node/source';
import { SPOTS } from '../spots';
import { readInto, SELF, valuesFor } from '../shapes';
import { MARK, MARK_SHAPE } from './kinds';
import { ONLY } from './found';
import coasys from './coasys.json';
import { answersOf, BEGIN, callValues, COLLECTION, COMMENT, commentOps, LINE, SAY, RESPONDS, threadOf } from './we';
import { type Deed, type Hand, LATE, Sent } from './sent';
import { placeOps } from './flows';
import type { RpcError } from '../node/rpc';

export interface Writes {
  hold(action: Tree, as?: Promised): Tree;
  settled(): void;
  told(address: string, name: Tree[1] | undefined, ticket: number, outcome: Tree, label?: string): void;
  act(action: Tree, as?: Promised): Tree;
  deeds(ops: object[]): Deed[];
  lay(ops: object[], judged: string[], keep: boolean): { yes(): void; no(): void; lost(): void } | undefined;
  askAfter(): void;
  tend(): void;
  steps(address: string, label: string, name: string, id: string, as: { ticket?: number } | undefined, work: () => Promise<unknown>): Tree;
  mark(ids: string[], by: string): Promise<void>;
  remember(id: string, whole: boolean): Promise<void>;
  putBack(id: string): Promise<void>;
}

export const writes = {
  /**
   * What may be done here is being read again. That is common right after a space was shared: the node then tells of every
   * link of its shapes once more. Nothing is sent by the old offers: it is looked at again once the new ones are there.
   */
  hold(this: Part, action: Tree, as?: Promised): Tree {
    if (this.staleShapes) this.loadShapes();
    const problem = this.problems.get('shapes');
    if (problem) return problem;
    const [op] = action[3];
    const [address, name] = op[1] === 'act' ? [String(op[3][0]?.[1] ?? ''), op[3][1]?.[1]] : ['', undefined];
    const same = JSON.stringify(action);
    const does = this.canOf(address)?.[3].find((a) => a[0] === 'ACTION' && a[3][0][1] === name)?.[3][1][1];
    // One that waited before it could be sent waits on, with what it was promised.
    if (as?.id !== undefined) return this.waiting.push({ action, id: as.id, ticket: as.ticket!, until: as.until }), n('RECEIPT', as.id, n('TICKET', as.ticket!));
    const id = OWN.includes(String(does)) ? address : (this.waiting.find((w) => JSON.stringify(w.action) === same)?.id ?? newId());
    const ticket = ++this.ticket;
    this.waiting.push({ action, id, ticket, until: as?.until });
    this.told(address, name, ticket, pending);
    return n('RECEIPT', id, n('TICKET', ticket));
  },

  /** The shapes were read, or could not be. */
  settled(this: Part): void {
    if (!this.waiting.length) return;
    const problem = this.problems.get('shapes');
    // What came and was not looked at yet is looked at soon, and this is called again then.
    if (!problem && this.unsettled) return void (this.staleShapes && this.loadShapes());
    for (const { action, id, ticket, until } of this.waiting.splice(0)) {
      const out = problem ?? this.act(action, { id, ticket, until });
      if (out[0] !== 'REFUSAL') continue;
      const [op] = action[3];
      this.told(op[1] === 'act' ? String(op[3][0]?.[1] ?? '') : '', op[3][1]?.[1], ticket, out);
    }
  },

  told(this: Part, address: string, name: Tree[1] | undefined, ticket: number, outcome: Tree, label = String(name ?? '')): void {
    const had = (this.last.get(address) ?? []).filter((l) => l[3][2][1] !== ticket && (l[3][3][0] === 'PENDING' || (l[3][3][0] !== 'OK' && l[3][1][1] !== name))).slice(0, 4);
    const last = n('LAST', null, n('ACTION', label), n('NAME', name ?? ''), n('TICKET', ticket), outcome);
    this.last.set(address, [last, ...had]);
    this.log.push({ address, last }, { address });
  },

  /** `as`: it waited, and this was promised for it. */
  act(this: Part, action: Tree, as?: Promised): Tree {
    const what = action[3][0];
    const may = this.writer?.may(this.handle.uuid);
    if (!may?.open) return refusal('read-only', `${what ? `${what[0]} ${String(what[1] ?? '')}` : 'This'}: ${may ? `${may.what}, ` : ''}“${this.name}” is open for reading only`);
    if (action[0] !== 'EMIT' || !what) return refusal('malformed', 'an action is EMIT with one operation');
    if (what[1] === 'act' && what[3][0]?.[1] === AROUND) return this.beAround(what);
    if (this.unsettled) return this.hold(action, as);
    const acts = what[0] === 'OP' && what[1] === 'act';
    const [address, name] = acts ? [String(what[3][0]?.[1] ?? ''), String(what[3][1]?.[1] ?? '')] : ['', ''];
    const given = new Map<string, unknown>();
    if (acts && !treeIn(action)) for (const e of what[3][2]?.[3][0]?.[3] ?? []) given.set(String(e[3][0][1]), e[3][1]?.[0] === 'LIST' ? e[3][1][3].map((v) => v[1]) : e[3][1]?.[1]);
    const offer = name && this.canOf(address)?.[3].find((a) => a[0] === 'ACTION' && a[3][0][1] === name);
    if (!offer) return refusal('not-found', `${name || `${what[0]} ${String(what[1] ?? '')}`}: not an action of ${address || 'this space'}`);
    if (offer[3][1][1] === 'copy') return refusal('not-supported', 'this is for copying, nothing is sent');
    if (name === BEGIN) return this.beginTalk(as);
    if (offer[3][1][1] === 'rules') return name === 'flow' ? this.flow(treeIn(action, 'FLOW'), as) : name === 'bring' ? this.bring(treeIn(action, 'BUNDLE'), as) : this.kind(shapeIn(action), as);
    // Of an edit, and of how it looks, what is given empty is taken away.
    const values = valuesFor(offer, given, name === 'edit' || name === 'look');
    if (typeof values === 'string') return refusal('invalid', values);
    if (address === VIEWS) return this.install(name!, values, as);
    if (address === SPOTS) return this.putSpots(values, as);
    const does = String(offer[3][1][1]);
    if (does === 'back') return this.steps(address, 'Put back', 'back', address, as, () => this.putBack(address));
    const same = JSON.stringify([address, name, values]);
    const again = this.unsure.get(same);
    // What is a step of its own is asked for once too, and a new place has an id of its own.
    const own = OWN.includes(does);
    const made = again?.id ?? (own ? undefined : as?.id) ?? newId();
    const id = own ? address : made;
    const label = String(offer[3].find((c) => c[0] === 'LABEL')![1]);
    const of = (g?: string) => this.groups!.get(g ?? '')!.shape.cls;
    const kind = String(this.shown(address)?.[3][0][1] ?? '');
    const [through, to] = readInto(address) ?? [name!, address || SELF];
    const tie = this.offers!.tie(through);
    const been = address.startsWith(HERE) ? address.slice(HERE.length) : undefined;
    const node = this.groups!.get(String(values.node ?? ''))?.shape.cls ?? String(values.node ?? '');
    const at = this.levelOf(address);
    const list = name === COMMENT && does === 'say' ? answersOf(this.groups!.get(kind)!.shape)?.name : undefined;
    const ops = name === SAY && does === 'say' ? [{ op: 'create', class: LINE, id, values: { ...values, source: 'typed' }, parent: { id: this.talk!.home, relation: 'children', model: COLLECTION } }]
      : does === 'say' ? commentOps(id, newId(), String(values.textContent), address, of(kind), list)
      : does === 'place' ? placeOps(this.canvas!, at!, this.places.get(at!)?.list.find((p) => p.node === node), node, String(this.records.get(node)?.tree?.[3][0][1] ?? ''), Number(values.x), Number(values.y), made) : [];
    if (does === 'place' && !again?.going) this.move(at!, node, Number(values.x), Number(values.y));
    const op =
      been !== undefined || does === 'judge' || does === 'find' || does === 'step' || does === 'place' || does === 'say' || does === 'look' || does === 'rename' || !address && name === 'edit' ? undefined
      : through === name && /\.(put|take)$/.test(name!) && !tie ? { op: 'update', class: of(kind), id: address, [name!.endsWith('put') ? 'add' : 'remove']: Object.fromEntries(Object.entries(values).map(([k, v]) => [k, [v]])) }
      : name === 'delete' ? { op: 'delete', class: of(kind), id }
      : name === 'edit' ? { op: 'update', class: of(kind), id, set: values }
      : address === '' && name === 'call' ? { op: 'create', class: COLLECTION, id, values: callValues(values) }
      : !tie ? { op: 'create', class: of(address), id, values }
      : tie.held ? { op: 'create', class: of(tie.of), id, values, parent: { id: to, relation: tie.field.name, model: of(tie.name.slice(0, tie.name.lastIndexOf('.'))) } }
      : { op: 'create', class: of(tie.of), id, values: { ...values, [tie.field.name!]: to } };
    // Who writes a line into something typed it, unless it says otherwise: We tells the two apart, and so do its readers. A text that stands by itself is none.
    if (op && 'values' in op && op.values && 'parent' in op && op.class === LINE && !op.values.source) op.values = { ...op.values, source: 'typed' };
    const ticket = as?.ticket ?? ++this.ticket;
    const say = (outcome: Tree) => this.told(address, name!, ticket, outcome, label);
    say(pending);
    // Seen at once, and taken back when the node says no. Pressed twice it is there once.
    const hand = again?.going ? undefined : this.lay(op ? [op] : does === 'say' ? ops : [], does === 'judge' && name !== 'only' ? [address] : does === 'find' && name === 'all' ? this.found!.at(address.slice(FOUND.length)).open : [], name !== 'skip');
    const uuid = this.handle.uuid;
    // One entry of a list: the same twice is the same once, so it does not matter that somebody else wrote just then.
    const twice = ['put', 'take'].includes(String(offer[3][1][1]));
    const write = async (left = 5): Promise<unknown> => {
      try {
        if (op?.class === COLLECTION && name === 'call') {
          const root = await this.root().catch(() => undefined);
          if (root) Object.assign(op, { parent: { id: root, relation: 'children', model: COLLECTION } });
        }
        if (name === SAY && does === 'say') await this.makeHome();
        if (name === 'delete' || (does === 'judge' && name === 'keep')) await this.remember(address, name === 'keep');
        return await (op || ops.length ? this.writer!.write(uuid, op ? [op] : ops).then((done) => (name === 'edit' ? this.owned(address, Object.keys(values)).then(() => done)
          // The line is saved: that it counts in a thread is We's bookkeeping, and no reason to say it was not.
          : name === COMMENT && does === 'say' && !list ? this.writer!.state(uuid, [threadOf(address, id)]).then(() => done, () => done) : done)) : does === 'judge' ? (name === 'only' ? this.writer!.note(uuid, address, ONLY, () => 'coasys://yes') : this.judge(address, name === 'keep')) : does === 'find' ? this.find(address.slice(FOUND.length), name!) : does === 'step' ? this.step(address, offer, values) : does === 'rename' ? this.callBy(String(values.NAME ?? '')) : does === 'look' ? this.redress(values) : this.writer!.rename(uuid, String(values.NAME)));
      } catch (e) {
        if (!twice || !left || (e as RpcError).code !== 409) throw e;
        await new Promise((r) => setTimeout(r, 40 + Math.random() * 120));
        return write(left - 1);
      }
    };
    // Pressed twice before an answer came: it is sent once, and both are told how that went.
    // What is done to a thing that is still being saved waits for that, and so does what is done to the same thing right after.
    const first = [own ? address : this.sent.makes(to) ? to : ''].flatMap((at) => this.line.get(at) ?? []);
    const going = again?.going ?? (been !== undefined ? this.there[name as 'put' | 'take'](been) : first.length || as?.until ? Promise.allSettled(first).then(() => as?.until ?? true).then((yes) => (yes ? write() : Promise.reject({ code: 0, message: 'It was not sent' } satisfies RpcError))) : write());
    if (!again?.going && (op || ops.length)) {
      const mine = going.catch(() => {});
      this.line.set(id, mine);
      void mine.then(() => this.line.get(id) === mine && this.line.delete(id));
    }
    const lost = Boolean(again?.lost);
    const once = id !== address || ['step', 'place', 'judge', 'find'].includes(does);
    if (once) this.unsure.set(same, { id: made, lost, going });
    const over = () => void (this.unsure.get(same)?.going === going && this.unsure.delete(same));
    void going.then(
      () => (over(), hand?.yes(), say(n('OK'))),
      (e: RpcError) => {
        // Without a line it was not sent: the first try is as open as before.
        if (e.lost || (!e.code && lost)) this.unsure.get(same)?.going === going && this.unsure.set(same, { id: made, lost: true });
        else over();
        // Sent again, and it is there: the first one was saved.
        if (e.code === 409 && lost) hand?.yes();
        else if (e.lost) hand?.lost();
        else hand?.no();
        say(e.code === 409 && lost ? n('OK') : refused({ ...e, message: e.message.replace(/^op \d+: /, '') }));
      },
    ).then(() => this.tell());
    return n('RECEIPT', id, n('TICKET', ticket));
  },

  /** Votes and steps, what others have to say too, and what somebody else would lose are not here: these are seen when the node has done them. */
  deeds(this: Part, ops: object[]): Deed[] {
    const named = (cls: string) => [...this.groups!].find(([, g]) => g.shape.cls === cls)?.[0];
    return (ops as { op: string; class: string; id: string; values?: Record<string, unknown>; set?: Record<string, unknown>; add?: Record<string, unknown[]>; remove?: Record<string, unknown[]>; parent?: { id: string; relation?: string; model?: string; predicate?: string } }[]).flatMap(({ op, class: cls, id, values, set, add, remove, parent }): Deed[] => {
      const kind = named(cls);
      if (!kind) return [];
      const of = parent && (parent.model ? named(parent.model) : textOf(this.shown(parent.id) ?? n(''), 'OF'));
      if (op === 'create') return [{ id, kind, made: { values: values ?? {} } }, ...(of ? [{ id: parent!.id, kind: of, add: { [parent!.relation ?? RESPONDS.name!]: [id] }, quiet: true }] : [])];
      if (op === 'delete') return [{ id, kind, ...(textOf(this.shown(id) ?? n(''), 'BY') === this.reader.me ? { gone: true } : {}) }];
      return [{ id, kind, ...(set ? { set } : {}), ...(add ? { add } : {}), ...(remove ? { remove } : {}) }];
    });
  },

  lay(this: Part, ops: object[], judged: string[], keep: boolean): { yes(): void; no(): void; lost(): void } | undefined {
    const deeds = this.deeds(ops);
    for (const id of judged) {
      const [kind, mark] = [textOf(this.shown(id) ?? n(''), 'OF'), this.found!.mark(id)];
      if (!kind || !mark) continue;
      this.judged.set(id, { keep });
      // How far it is no model says (`judge`): it is not seen for a moment either.
      const says = keep && mark.kind === 'create' ? this.saysHow(kind) : undefined;
      if (says && mark.values.some(([p]) => p === says.path)) deeds.push({ id, kind, set: { [says.name]: null } });
      else if (keep) deeds.push({ id, kind });
      else if (mark.kind === 'create') deeds.push({ id, kind, gone: true });
    }
    if (!deeds.length && !judged.length) return undefined;
    const hand: Hand = this.sent.begin(deeds);
    const tell = () => {
      for (const d of hand.mine) this.log.push({ address: d.id, ...(this.shown(d.id) ? {} : { gone: d.kind }) }, { address: d.kind });
      for (const call of judged.length ? this.hung.calls : []) this.log.push({ address: FOUND + call });
      if (judged.length || hand.mine.some((d) => d.made || d.gone)) this.log.push({ address: '' });
      this.tell();
      this.tend();
    };
    const said = (how: { yes?: number; lost?: boolean } | undefined) => { for (const id of judged) { const j = this.judged.get(id); if (!j) continue; if (how) Object.assign(j, how); else this.judged.delete(id); } if (judged.length) this.hung.stale = true; tell(); };
    tell();
    // Then it is said that it is still on its way.
    if (deeds.length) setTimeout(() => hand.mine.some((d) => d.yes === undefined && this.sent.all.includes(d)) && tell(), LATE + 20);
    return { yes: () => (this.sent.yes(hand), said({ yes: this.sent.begins() })), no: () => (this.sent.no(hand), said(undefined)), lost: () => (this.sent.lost(hand), said({ lost: true }), this.askAfter()) };
  },

  /** A line broke: what became of mine is asked by its name, once there is a line again. */
  askAfter(this: Part): void {
    setTimeout(() => {
      for (const id of this.sent.back()) this.want(id);
      for (const j of this.judged.values()) if (j.lost) Object.assign(j, { lost: false, yes: this.sent.begins() }), (this.hung.stale = true), this.found?.heard([], true);
      this.tell();
      this.tend();
    }, LOST);
  },

  /** Mostly the node tells of the change and it is read then. Where it did not, it is read all the same. */
  tend(this: Part): void {
    this.tending ||= setTimeout(() => {
      this.tending = undefined;
      for (const id of this.sent.tend((id) => this.records.get(id)?.read ?? 0)) this.want(id);
      if (this.sent.any) this.tend();
    }, TENDS);
  },

  /** Something that is sent in more than one step: a receipt now, and the answer to its ticket when all of it is done. */
  steps(this: Part, address: string, label: string, name: string, id: string, as: { ticket?: number } | undefined, work: () => Promise<unknown>): Tree {
    const ticket = as?.ticket ?? ++this.ticket;
    const say = (outcome: Tree) => this.told(address, name, ticket, outcome, label);
    say(pending);
    void work().then(() => say(n('OK')), (e: RpcError) => say(refused({ ...e, code: e.code ?? 0, message: e.message.replace(/^op \d+: /, '') }))).then(() => this.tell());
    return n('RECEIPT', id, n('TICKET', ticket));
  },

  /** A model made these, for the person: it is said at each of them. */
  async mark(this: Part, ids: string[], by: string): Promise<void> {
    await this.need(MARK_SHAPE);
    await this.writer!.write(this.handle.uuid, ids.map((record) => ({ op: 'create', class: MARK, id: newId(), values: { record, with: by } })));
    for (const id of ids) this.made.set(id, by), this.log.push({ address: id });
    this.tell();
  },

  async remember(this: Part, id: string, whole: boolean): Promise<void> {
    // What can not be remembered is done all the same: then it can not be taken back.
    const links = await (async () => this.writer!.around(this.handle.uuid, id))().catch(() => undefined);
    if (!links) return;
    this.was.delete(id);
    this.was.set(id, { links, whole });
    for (const old of [...this.was.keys()].slice(0, -200)) this.was.delete(old);
  },

  async putBack(this: Part, id: string): Promise<void> {
    const { uuid } = this.handle;
    const was = this.was.get(id)!;
    this.judged.delete(id);
    const key = (l: Signed): string => JSON.stringify([l.author, l.timestamp, l.data.source, l.data.predicate, l.data.target]);
    const [now, had] = [(await this.writer!.around(uuid, id)) ?? [], new Set(was.links.map(key))];
    const there = new Set(now.map(key));
    const lack = was.links.filter((l) => !there.has(key(l)));
    // What leads to it comes after it.
    await this.writer!.again(uuid, lack.filter((l) => l.data.source === id), was.whole ? now.filter((l) => l.data.source === id && !had.has(key(l))) : []);
    await this.writer!.again(uuid, lack.filter((l) => l.data.source !== id));
    this.was.delete(id);
    this.dropped.delete(id);
    if (this.finds) this.found!.heard([], true);
    this.hung.stale = true;
  },
};
