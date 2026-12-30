/**
 * Who a key writes as, from links the host has judged. The latest valid link wins for a face: a later valid link that is not a bot
 * clears it. One item is a bot when any of its links by that author was valid and by a bot. A revoked, flagged or unchecked link
 * sets nothing and clears nothing. The profile's own bot flag is not read.
 *
 * The space holds one of these and asks it. The maps live here.
 */
import { authorOf } from '../kinds/botof';
import { textOf, type Tree } from '../engine/tree';
import { LONG_AWAY, beforeGap } from './lately';
import type { LinkSeen } from './reader';

const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];

export class Bots {
  private botOf = new Map<string, string>();
  private botAt = new Map<string, string>();
  /** A person's did:scid, and a device did:key that speaks for them. Their name is on that key. */
  private deviceOf = new Map<string, string>();
  private itemBot = new Map<string, Map<string, { bot?: string }>>();
  private judgedOnce = false;
  /** The whole space has been read once. Without that a short gap has nothing to add to. */
  private whole = false;

  constructor(private need: {
    me(): string;
    /** Remember a person so their name can be read. */
    know(did: string): void;
    since(): ((uuid: string, from: string) => Promise<LinkSeen[]>) | undefined;
    uuid(): string;
    records(): Iterable<[string, { tree?: Tree | null }]>;
    /** The people address and the around address, told with every restamp. */
    people: string;
    around: string;
    /** Records that were marked, and the page, are told. */
    told(addresses: string[]): void;
  }) {}

  /** The device key whose profile carries this person's name. */
  device(did: string): string | undefined {
    return this.deviceOf.get(did);
  }
  /** The person, when the helper says this link is a bot. */
  private botPerson(link: LinkSeen): string | undefined {
    return authorOf(link, () => 'named').kind === 'bot' ? link.person!.trim() : undefined;
  }
  /** A valid link by a person records which device key speaks for that did:scid. A bot's key is not that. */
  private noteDevice(link: LinkSeen): boolean {
    if (link.verdict?.kind !== 'valid' || this.botPerson(link)) return false;
    const person = link.person?.trim() ?? '';
    const author = link.author;
    if (!person || !author || person === author) return false;
    const had = this.deviceOf.get(person);
    if (had === author || (had && author !== this.need.me())) {
      this.need.know(had ?? author);
      return false;
    }
    this.deviceOf.set(person, author);
    this.need.know(author);
    return true;
  }
  noteVerdict(link: LinkSeen): boolean {
    if (!link.author || !link.verdict?.kind || link.gone) return false;
    const deviceChanged = this.noteDevice(link);
    const author = link.author;
    const items = this.itemBot.get(link.source) ?? new Map();
    this.itemBot.set(link.source, items);
    const before = items.get(author);
    const person = this.botPerson(link);
    const next = { bot: person || before?.bot };
    items.set(author, next);
    let authorChanged = false;
    if (link.verdict.kind === 'valid') {
      const at = link.at ?? '';
      if ((this.botAt.get(author) ?? '') <= at) {
        this.botAt.set(author, at);
        const was = this.botOf.get(author);
        if (person) {
          if (was !== person) authorChanged = true;
          this.botOf.set(author, person);
          this.need.know(person);
        } else if (was !== undefined) {
          this.botOf.delete(author);
          authorChanged = true;
        }
      }
    }
    return authorChanged || deviceChanged || before?.bot !== next.bot;
  }
  /** The person an item was written by a bot of, once a verdict for that item was seen. No verdict: nothing is invented. */
  ofRecord(id: string, author: string | undefined): string | undefined {
    if (!author) return undefined;
    return this.itemBot.get(id)?.get(author)?.bot;
  }
  botNode(did: string): Tree[] {
    const owner = this.botOf.get(did);
    if (owner) this.need.know(owner);
    return owner ? [n('BOT_OF', owner)] : [];
  }
  private stamp(tree: Tree, person: string | undefined): boolean {
    const had = textOf(tree, 'BOT_OF');
    if ((person ?? '') === (had ?? '')) return false;
    tree[3] = tree[3].filter((c) => c[0] !== 'BOT_OF');
    if (person) tree[3].push(n('BOT_OF', person));
    return true;
  }
  /** What is already held is marked again. Faces and counts are built when they are asked for. */
  restamp(): void {
    const touched = [''];
    for (const [id, held] of this.need.records()) {
      const tree = held.tree;
      if (!tree || tree[0] !== 'RECORD') continue;
      if (this.stamp(tree, this.ofRecord(id, textOf(tree, 'BY')))) touched.push(id);
    }
    touched.push(this.need.people, this.need.around);
    this.need.told(touched);
  }
  /**
   * Links already in the space. The model of a record does not carry the verdict, so it is read from the links. `away`: the node
   * was not heard for so long. After a short gap what was made since is read. After a long one all of it, and what was
   * learnt before is forgotten: a statement may be gone.
   */
  askJudgements(away?: number): void {
    const since = this.need.since();
    if (!since) return;
    const full = away === undefined || away > LONG_AWAY || !this.whole;
    const start = full ? new Date(0).toISOString() : beforeGap(away);
    const pull = (again?: boolean): void => {
      void since(this.need.uuid(), start).then((links) => {
        let changed = false;
        if (full && again) {
          changed = this.botOf.size + this.itemBot.size > 0;
          for (const map of [this.botOf, this.botAt, this.deviceOf, this.itemBot]) map.clear();
        }
        for (const l of links) if (this.noteVerdict(l)) changed = true;
        if (full) this.whole = true;
        if (changed) this.restamp();
      }).catch(() => {
        // Read in part, or not at all: the next gap reads all of it.
        this.whole = false;
      });
    };
    pull(away !== undefined);
    if (!this.judgedOnce) {
      this.judgedOnce = true;
      setTimeout(pull, 4000);
    }
  }
}
