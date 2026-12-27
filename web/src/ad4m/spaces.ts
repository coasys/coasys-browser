/** Every perspective of one executor, each a source of its own under its uuid. */
import { addPort, dropPort, pokeAll, watch } from '../engine';
import type { Writer } from '../node/source';
import type { MediaSession } from '../call';
import { joinMedia } from './media';
import { connect, type Reader } from './reader';
import { Ad4mSpace } from './space';

export class Ad4mSpaces {
  private spaces = new Map<string, Ad4mSpace>();
  private stops: (() => void)[] = [];

  private constructor(private reader: Reader, readonly url: string, private token: string) {}

  /** `changed`: a perspective came, went or has another name. Without a `writer` the spaces are for reading. */
  static async open(url: string, token: string, changed: () => void, writer?: Writer): Promise<Ad4mSpaces> {
    const all = new Ad4mSpaces(await connect(url, token), url, token);
    all.reader.spaces((list) => {
      const now = new Set(list.map((h) => h.uuid));
      for (const [uuid, space] of all.spaces)
        if (!now.has(uuid)) {
          space.dispose();
          dropPort(uuid);
          all.spaces.delete(uuid);
        }
      for (const handle of list) {
        const had = all.spaces.get(handle.uuid);
        if (had) had.handle = handle;
        else {
          const space = new Ad4mSpace(all.reader, handle, () => pokeAll(handle.uuid), writer);
          all.spaces.set(handle.uuid, space);
          addPort(handle.uuid, space);
        }
      }
      changed();
    });
    return all;
  }

  /** The sound and pictures of a call in one of them. */
  media(uuid: string, room: string, carries: string[], own: MediaStream): Promise<MediaSession> {
    return joinMedia({ url: this.url, token: this.token }, uuid, this.spaces.get(uuid)?.handle.sharedUrl ?? '', room, carries.includes('relay'), own);
  }
  renew(token: string): void {
    this.token = token;
    this.reader.renew(token);
  }
  get me(): string {
    return this.reader.me;
  }
  /** Neighbourhoods first, then by name. */
  list(): Ad4mSpace[] {
    return [...this.spaces.values()].sort((a, b) => Number(!a.handle.sharedUrl) - Number(!b.handle.sharedUrl) || a.handle.name.localeCompare(b.handle.name));
  }
  space(uuid: string): Ad4mSpace | undefined {
    return this.spaces.get(uuid);
  }
  follow(uuid: string, look: () => void): void {
    this.stops.push(watch(uuid, look));
  }

  /**
   * What a ported template is lent: who is looking, where, and its own pages, which are in the host tree
   * of its test data. Other people's names are not asked for.
   */
  host(uuid: string, like = ''): string {
    const q = JSON.stringify;
    const me = `ENTRY ( NAME did, VALUE ${q(this.reader.me)} ), ENTRY ( NAME name, VALUE "You" )`;
    const mine = `LIST ( VALUE ${q(this.reader.me)} )`;
    const at = like.indexOf('  VIEW_NAV\n');
    return `HOST
  PROFILE currentDataset ( VALUE ${q(uuid)} )
  PROFILE me ( ${me} )
  PROFILE identity ( ENTRY ( NAME ownDids, ${mine} ), ENTRY ( NAME memberDids, ${mine} ), ENTRY ( NAME profiles, LIST ( OBJECT ( ${me} ) ) ) )
  PROFILE spaceSettings ( ENTRY ( NAME currentSpace, OBJECT ( ENTRY ( NAME name, VALUE ${q(this.spaces.get(uuid)?.handle.name ?? '')} ) ) ) )
${at < 0 ? '' : like.slice(at).replace(/"\/space\/[\w-]+\//g, `"/space/${uuid}/`)}`;
  }

  close(): void {
    for (const f of this.stops) f();
    for (const [uuid, space] of this.spaces) {
      space.dispose();
      dropPort(uuid);
    }
    this.spaces.clear();
    this.reader.close();
  }
}
