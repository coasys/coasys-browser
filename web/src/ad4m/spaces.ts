/**
 * Every perspective of one executor, each a source of its own. A uuid is a name on one executor only, so a source is
 * called `<executor>/<uuid>`. That is a name for this page: another machine has the same neighbourhood under another
 * one. What is to be kept or sent goes by the shared address, the `ADDRESS` of the space.
 */
import { addPort, dropPort, pokeAll } from '../engine/engine';
import type { Agents } from '../agent/port';
import type { NodeSource, Writer } from '../node/source';
import type { MediaSession } from '../calls/call';
import { joinMedia } from './media';
import { roomOf } from './we';
import { connect, type Reader } from './reader';
import { Ad4mSpace } from './space';

/** What an executor is called in the names of its sources: where it is. */
export const executorOf = (url: string): string => new URL(url).host;
export const sourceOf = (url: string, name: string): string => `${executorOf(url)}/${name}`;

export class Ad4mSpaces {
  private spaces = new Map<string, Ad4mSpace>();

  /** The agent of the node these are on, when it can be asked. */
  agents?: Agents;
  /** What the node calls the space of a source. */
  spaceOf = (source: string): string | undefined => { const uuid = source.slice(executorOf(this.url).length + 1); return source === sourceOf(this.url, uuid) && this.spaces.has(uuid) ? uuid : undefined; };

  private constructor(private reader: Reader, readonly url: string, private token: string, private writer?: Writer) {}

  /** `changed`: a perspective came, went, has another name or is shared since now: not when only how it stands changed. Without a `writer` the spaces are for reading. `reader`: a line that is there or on its way. */
  static async open(url: string, token: string, changed: () => void, writer?: Writer, reader: Promise<Reader> = connect(url, token)): Promise<Ad4mSpaces> {
    const all = new Ad4mSpaces(await reader, url, token, writer);
    // What whoever is told reads of the list: which there are, their names and addresses. How one stands is told by the space itself.
    let told: string | undefined;
    all.reader.spaces((list) => {
      const now = new Set(list.map((h) => h.uuid));
      for (const [uuid, space] of all.spaces)
        if (!now.has(uuid)) {
          space.dispose();
          dropPort(sourceOf(all.url, uuid));
          all.spaces.delete(uuid);
        }
      for (const handle of list) {
        const had = all.spaces.get(handle.uuid);
        if (had) had.now(handle);
        else {
          const space = new Ad4mSpace(all.reader, handle, () => pokeAll(sourceOf(url, handle.uuid)), writer, changed);
          space.passed = (author) => all.passed?.(sourceOf(url, handle.uuid), author);
          space.stated = (status) => all.stated?.(sourceOf(url, handle.uuid), status);
          all.spaces.set(handle.uuid, space);
          addPort(sourceOf(url, handle.uuid), space);
        }
      }
      const said = JSON.stringify(list.map((h) => [h.uuid, h.name, h.sharedUrl]));
      if (said !== told) (told = said), changed();
    });
    return all;
  }

  /** Something was written in one of them, or taken away, and by whom. */
  passed?: (source: string, author: string) => void;
  /** What the node said of how one of them stands. */
  stated?: (source: string, status: unknown) => void;
  /** What the node knows of how one of them is shared (`how/how.ts`). */
  how(source: string) {
    const [uuid, w] = [this.spaceOf(source), this.writer];
    return uuid === undefined || !w ? undefined : { status: () => w.status!(uuid), wrote: (after?: number) => w.wrote!(uuid, after), online: async () => (w.knows(uuid) ? (await w.online(uuid)).map((a) => a.did) : undefined), holochain: () => w.holochain!() };
  }

  /** The sound and pictures of a call in one of them. */
  media(source: string, room: string, carries: string[], own: Promise<MediaStream>): Promise<MediaSession> {
    const uuid = source.slice(executorOf(this.url).length + 1);
    return joinMedia({ url: this.url, token: this.token }, uuid, this.spaces.get(uuid)?.handle.sharedUrl ?? '', (async () => roomOf(await this.spaces.get(uuid)?.callKind(room), room))(), carries.includes('relay'), own);
  }
  /** The speech model of this node, for what is said into this computer. */
  hears = (): ReturnType<Writer['hears']> => this.writer?.hears() ?? Promise.resolve({ why: 'This connection is for reading only.' });
  transcribe = (...a: Parameters<Writer['transcribe']>): ReturnType<Writer['transcribe']> => this.writer!.transcribe(...a);
  /** The node refused the token on the line of these spaces. */
  onRefused(refused: (why: string) => void): void {
    this.reader.onRefused(refused);
  }
  renew(token: string): void {
    this.token = token;
    this.reader.renew(token);
  }
  /** What this session may do is another now. */
  rights(): void {
    for (const space of this.spaces.values()) space.rights();
  }
  has = (uuid: string): boolean => this.spaces.has(uuid);
  /** The address of the shared place behind a source, by which anybody finds it. Nothing for one that is only mine. */
  addressOf = (source: string): string | undefined => { const uuid = this.spaceOf(source); return uuid === undefined ? undefined : this.spaces.get(uuid)?.handle.sharedUrl; };
  /** The source of the shared place with this address, when it is here. */
  placeAt = (address: string): string | undefined => { const uuid = [...this.spaces].find(([, s]) => s.handle.sharedUrl === address)?.[0]; return uuid === undefined ? undefined : sourceOf(this.url, uuid); };
  /** The host itself: what this sign-in may do there, and what anybody may know of it. */
  host?: Pick<NodeSource, 'verdictOn' | 'who' | 'caller'>;
  /** I have another name or picture: read anew here, and said to who is in a space with me. */
  faceNow = async (): Promise<void> => {
    await this.reader.anew(this.reader.me);
    for (const space of this.spaces.values()) space.faceNow();
  };
  /** One is missing: the list is read again. */
  again = (): void => this.reader.again();
  /** The names of the sources they are. */
  sources(): string[] {
    return [...this.spaces.keys()].map((uuid) => sourceOf(this.url, uuid));
  }

  close(): void {
    for (const [uuid, space] of this.spaces) {
      space.dispose();
      dropPort(sourceOf(this.url, uuid));
    }
    this.spaces.clear();
    this.reader.close();
  }
}
