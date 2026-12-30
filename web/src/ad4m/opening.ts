/** What a page reads of a space, and what it may do there. Ad4mSpace is the page; this is that part of it. */
import type { Part } from './space';
import { AROUND, FACE, FOUND, Group, HERE, PEOPLE, PERSON, action, isDid, n, ofShape, pending, ref, refusal } from './part';
import { VIEWS, viewsCan } from '../dna';
import { part, textOf, type Tree } from '../tree';
import { refused } from '../node/source';
import { SPOTS } from '../spots';
import { groupOf, insideOf, intoOf, kindOf, readInto, runTree, SELF, type Tie } from '../shapes';
import { MARK, SPOT, VIEW } from './kinds';
import { DRAFT_NAME, SAYS as PUBLIC } from '../me/public';
import { ANSWERED, MESSAGE, onlySaid } from './we';
import { SINCE } from '../since';
import { clip, titleOf } from '../names';
import { PLACE } from '../place-name';
import { BOOKS, placesOf } from './flows';

export interface Opening {
  kindOf(id: string): Promise<string | undefined>;
  open(address: string, ask?: Tree): Tree | null;
  describe(address: string): Tree;
  onlySaid(name: string): boolean;
  books(): string[];
  proof(id: string): Tree;
  levelOf(address: string): string | undefined;
  placed(address: string): Tree[];
  nameAt(node: string): string;
  withPlaces(can: Tree, id?: string): Tree;
  readonly staleShapes: boolean;
  readonly canWrite: boolean;
  readonly unsettled: boolean;
  rights(): void;
  canOf(address: string): Tree | undefined;
  canOfRecord(address: string, of: string): Tree | undefined;
  withoutSaid(of: string, can: Tree): Tree;
  readonly isDraft: boolean;
  renames(can: Tree): Tree;
  into(address: string): Group | undefined;
}

export const opening = {
  /** The class of a record. One that is not known here is asked for: everybody has to say the same. */
  async kindOf(this: Part, id: string): Promise<string | undefined> {
    const known = this.groups?.get(String(part(this.shown(id) ?? n(''), 'OF')?.[1] ?? ''))?.shape.cls;
    if (known) return known;
    const names = (await this.reader.classesOf(this.handle.uuid, [id]))[id] ?? [];
    return [...(this.groups?.values() ?? [])].find((g) => names.includes(g.shape.cls) || names.includes(g.shape.name))?.shape.cls;
  },

  /**
   * Of which kind a call is, for the name of its room: of the kind calls have here, also while its record can not be read yet. Without that whoever began
   * one was at times in another room than those who came to it: each on the list of the other, and no line ever tried.
   */
  async callKind(this: Part, id: string): Promise<string | undefined> {
    return (await this.kindOf(id).catch(() => undefined)) ?? this.form?.call;
  },

  // ---- the port ----
  open(this: Part, address: string, ask?: Tree): Tree | null {
    if (ask?.[0] === 'DESCRIBE') return this.describe(address);
    // The head of a group as it is known: what may be made in it, and nobody is asked for its records.
    if (address && this.groups?.has(address) && ask?.[3].length === 1 && part(ask, 'LIMIT')?.[1] === 0) {
      const head = this.head(this.groups.get(address)!);
      const can = this.canOf(address);
      return can && this.canWrite ? n('GROUP', null, ...head[3], can) : head;
    }
    if (address === '' && ask && part(ask, 'LIMIT')?.[1] === 0) return part(ask, 'FACE') && this.lookFrom(), this.itself();
    if (address === AROUND) return this.everywhere();
    this.looked = Date.now();
    if (this.staleShapes) this.loadShapes();
    if (address === '') return this.space();
    if (isDid(address)) return this.person(address);
    if (address === PEOPLE && this.social) return this.everybody(ask);
    if (address.startsWith(HERE) && this.signals) return this.here(address.slice(HERE.length));
    if (address === VIEWS) return this.brings();
    if (address === SPOTS) return this.spotted();
    if (address.startsWith(SINCE)) return this.since(address.slice(SINCE.length));
    if (address.startsWith(FOUND) && this.finds) return this.finding(address.slice(FOUND.length));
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
    if (record && of && ask && part(ask, 'PROOF')) return ['RECORD', address, false, [...record[3], this.proof(address)]];
    if (!record || !of) return record;
    const runs = this.standing(address, String(of), false);
    const about = [...record[3].filter((c) => c[0] !== 'CAN'), ...(this.signals ? [ref('HERE', HERE + address)] : []), ...(this.made.has(address) ? [n('MADE_WITH', this.made.get(address)!)] : []), ...runs.map(runTree), ...this.placed(address), ...this.marked(address, record)];
    if (this.books().includes(String(of))) return ['RECORD', address, false, [...about, ref('CAN', address)]];
    const can = this.withPlaces(this.withTalk(this.withoutSaid(String(of), this.offers!.record(String(of), address, clip(titleOf(record), 80), runs, this.reader.me)), record), address);
    return ['RECORD', address, false, this.canWrite ? [...about, can, ...(this.last.get(address) ?? [])] : [...about, ref('CAN', address), ...this.shows(can[3])]];
  },

  // ---- what it says about itself ----

  /** AD4M keeps a hint for a shape, a field and a flow. It keeps none for a space, and nobody who keeps its rules. */
  describe(this: Part, address: string): Tree {
    if (!this.groups || this.staleShapes) this.loadShapes();
    if (!this.groups) return n('DESCRIPTION', address, this.problems.get('shapes') ? n('MISSING', String(part(this.problems.get('shapes')!, 'WHAT')?.[1])) : pending);
    if (address === PEOPLE || isDid(address) || address === 'person') return n('DESCRIPTION', address, ...(address === PEOPLE ? [n('KIND', 'GROUP'), n('NAME', 'person'), n('LABEL', 'People'), n('WHAT_FOR', 'Who is in this space'), n('EACH', null, ...PERSON)] : PERSON));
    const shapes = new Map([...this.groups].map(([name, g]) => [name, g.shape]));
    const tie = readInto(address);
    const of = this.groups.has(address) ? address : tie && this.offers!.tie(tie[0])?.of;
    if (of) return groupOf(address, of, shapes, this.flows);
    if (address) {
      const record = this.record(address);
      const kind = record && part(record, 'OF')?.[1];
      return kind ? n('DESCRIPTION', address, ...kindOf(String(kind), shapes, this.flows)) : record && part(record, 'PENDING') ? n('DESCRIPTION', address, pending) : refusal('not-found', address);
    }
    const shared = Boolean(this.handle.sharedUrl);
    const draft = this.isDraft;
    return n('DESCRIPTION', '', n('KIND', shared ? 'NEIGHBOURHOOD' : 'PERSPECTIVE'), n('NAME', draft ? PUBLIC.title : this.name),
      n('FIELD', null, n('NAME', 'NAME'), n('LABEL', 'name'), n('TYPE', 'string'), n('REQUIRED'), n('WHAT_FOR', 'What this space is called on your node. Others may call it something else.'), ...(this.writer?.renames(this.handle.uuid) && !draft ? [] : [n('FIXED')])),
      n('FIELD', null, n('NAME', 'ADDRESS'), n('LABEL', 'address'), n('TYPE', 'string'), n('FIXED'), n('WHAT_FOR', shared ? 'Whoever has it can join.' : 'Only your own node knows it.')),
      ...insideOf(shapes, this.books()).map((i) => (this.onlySaid(textOf(i, 'NAME')!) ? ['INSIDE', i[1], i[2], [...i[3].filter((c) => c[0] !== 'IS'), n('IS', MESSAGE)]] as Tree : i)),
      shared ? n('KEPT_BY', 'group', n('WHAT', 'Every member can change the kinds of things here: no other rule is checked by the node today')) : n('KEPT_BY', 'me'),
      n('MISSING', 'what this space is for'));
  },

  /** Whether things of a kind are nothing but talk here: they stand in the chat, on no map, and are made by saying something. */
  onlySaid(this: Part, name: string): boolean {
    return onlySaid([...(this.groups?.values() ?? [])].map((g) => g.shape)).includes(this.groups?.get(name)?.shape.cls ?? '');
  },

  /** Shapes whose records are about other records, and are shown at those. */
  books(this: Part): string[] {
    return [...(this.groups ?? [])].filter(([, g]) => BOOKS.includes(g.shape.cls) || g.shape.cls === VIEW || g.shape.cls === MARK || g.shape.cls === SPOT || g.shape.cls.startsWith('ad4m://') || g.shape === this.canvas?.shape).map(([name]) => name);
  },

  proof(this: Part, id: string): Tree {
    const known = this.proofs.get(id);
    if (known) return n('PROOF', known);
    this.ask(`proof ${id}`, async () => void this.proofs.set(id, await this.reader.proof(this.handle.uuid, id)));
    return this.problems.has(`proof ${id}`) ? n('PROOF', 'unknown') : n('PROOF', null, pending);
  },

  // ---- where the items of a level stand ----

  /** A level that has an address in the space: the space, and a record. A group has none, so nothing can be said about it. */
  levelOf(this: Part, address: string): string | undefined {
    return (address === '' ? SELF : this.records.get(address)?.tree ? address : undefined);
  },

  placed(this: Part, address: string): Tree[] {
    const level = this.canvas && this.levelOf(address);
    if (!level) return [];
    const had = this.places.get(level);
    if (!had || had.stale) {
      this.places.set(level, { list: had?.list ?? [], stale: false });
      this.ask(`places ${level}`, async () => {
        this.places.set(level, { list: await placesOf(this.reader, this.handle.uuid, this.canvas!, level), stale: false });
        this.log.push({ address });
      });
    }
    return had?.list.length ? [n('PLACES', null, ...had.list.map((p) => n('PLACE', null, n('NODE', this.nameAt(p.node)), n('X', p.x), n('Y', p.y), n('BY', p.by), n('AT', p.at))))] : [];
  },

  /** A group has no address of its own in a space: what stands for it is the address of its class. */
  nameAt(this: Part, node: string): string {
    return [...this.groups!.values()].find((g) => g.shape.cls === node)?.name ?? node;
  },

  /** With what one can say to a suggestion. */
  withPlaces(this: Part, can: Tree, id?: string): Tree {
    if (id !== undefined && this.finds && this.maybe(id)) can = [can[0], can[1], can[2], [action('keep', 'judge', 'Keep'), action('skip', 'judge', 'Skip'), ...can[3]]];
    else if (id !== undefined && this.finds && this.hung.kept.has(id)) can = [can[0], can[1], can[2], [action('only', 'judge', 'Only in the call'), ...can[3]]];
    if (!this.canvas) return can;
    const p = (name: string, type: string, ...more: Tree[]) => n('PARAM', null, n('NAME', name), n('TYPE', type), n('LABEL', name), ...more);
    return ['CAN', can[1], true, [...can[3], n('ACTION', null, n('NAME', 'place'), n('KIND', 'place'), n('LABEL', 'Move'), n('PARAMS', null, p('node', 'string', n('REQUIRED')), p('x', 'number', n('REQUIRED')), p('y', 'number', n('REQUIRED'))))]];
  },

  /** The offers are of shapes as they were: until others are read, nothing may be sent by them. */
  staleShapes(this: Part): boolean {
    return this.shapesRead !== this.shapesNow;
  },

  canWrite(this: Part): boolean {
    return Boolean(this.offers && this.writer?.may(this.handle.uuid).open);
  },

  /** Whether other shapes may be here than those the offers are made from. */
  unsettled(this: Part): boolean {
    return this.staleShapes || this.seen.all || this.seen.links.some(ofShape);
  },

  /** What this session may do is another now: what was refused may be tried again. */
  rights(this: Part): void {
    this.relieve();
    if (this.offers && this.handle.sharedUrl && this.canWrite) this.askCarries();
    this.log.push({ address: '' });
    this.tell();
  },

  /** What may be done at an address now. Nothing for a record that is not known to be there. */
  canOf(this: Part, address: string): Tree | undefined {
    if (address === '') return this.canHere();
    if (address === VIEWS) return this.canWrite && this.writer!.shapes(this.handle.uuid) ? viewsCan() : undefined;
    if (address === SPOTS) return part(this.spotted(), 'CAN');
    if (address === PEOPLE) return this.social ? this.canPeople() : undefined;
    if (isDid(address)) return this.canPerson(address);
    if (address.startsWith(FOUND)) return this.finds ? this.canFind(address.slice(FOUND.length)) : undefined;
    if (address.startsWith(HERE)) return this.signals ? this.offers!.here(address) : undefined;
    if (this.groups?.has(address)) return this.books().includes(address) || this.onlySaid(address) ? undefined : this.offers?.group(address);
    const [through, to] = readInto(address) ?? [];
    const tie = through === undefined ? undefined : this.offers?.tie(through);
    if (tie) return this.offers!.into(tie, to!);
    const of = this.shown(address)?.[3][0][1];
    // Taken back: it is offered to who asks for it by its name, and stands in no list of what can be done.
    const back = this.was.has(address) ? action('back', 'back', 'Put back') : undefined;
    if (!of) return back && this.canWrite ? n('CAN', address, back) : undefined;
    if (back) return ((can: Tree | undefined) => can && [can[0], can[1], can[2], [...can[3], back]] as Tree)(this.canOfRecord(address, String(of)));
    return this.canOfRecord(address, String(of));
  },

  canOfRecord(this: Part, address: string, of: string): Tree | undefined {
    return of && !this.books().includes(String(of)) ? this.withPlaces(this.withTalk(this.withoutSaid(String(of), this.offers!.record(String(of), address, '', this.standing(address, String(of), false), this.reader.me)), this.shown(address)!), address) : undefined;
  },

  /** What is only talk here is not offered as something to make at a thing: it would stand nowhere. A call and a line take theirs. */
  withoutSaid(this: Part, of: string, can: Tree): Tree {
    return (this.onlySaid(of) ? can : [can[0], can[1], can[2], can[3].filter((a) => !(a[0] === 'ACTION' && textOf(a, 'KIND') === 'add' && this.onlySaid(textOf(a, 'OF') ?? '')))]);
  },

  /** The private place the public profile is edited in. A shared one is never it, whatever it is called. */
  isDraft(this: Part): boolean { return this.handle.name === DRAFT_NAME && !this.handle.sharedUrl; },

  /** Its name is the node's to write, by whoever may. */
  renames(this: Part, can: Tree): Tree {
    // The draft is found by its name. Renaming it would make another, and the first would be lost.
    if (!this.isDraft && this.writer?.renames(this.handle.uuid)) can[3].push(n('ACTION', null, n('NAME', 'edit'), n('KIND', 'edit'), n('LABEL', 'Rename'), n('PARAMS', null, n('PARAM', null, n('NAME', 'NAME'), n('TYPE', 'string'), n('LABEL', 'name'), n('REQUIRED')))));
    return can;
  },

  /** The records tied to one node, as a group of their own. */
  into(this: Part, address: string): Group | undefined {
    const had = this.tied.get(address);
    if (had) return had;
    const [name, id] = readInto(address) ?? [];
    const tie: Tie | undefined = name === undefined ? undefined : (this.offers?.tie(name) ?? this.answers(name));
    if (!tie) return undefined;
    const group: Group = { name: intoOf(tie, id!), shape: tie.shape, staleCount: true, answers: new Map(), tied: { tie: n('TIE', null, ref('NODE', id!), n(tie.held ? 'LIST' : 'FIELD', tie.field.name!)), path: tie.field.path, ...(tie.name === name && this.answers(name) ? { where: ANSWERED } : {}) } };
    this.tied.set(address, group);
    return group;
  },
};
