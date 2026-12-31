/**
 * Me, the host and this app. The page holds one of these and asks it.
 * The sheet, what is known of me, and who the host is, live here.
 */
import { CHECKS } from '../app/build';
import { CONNECT } from '../app/universe';
import { watch } from '../engine/engine';
import { textOf } from '../engine/tree';
import type { Device, Opens } from '../home/myside';
import { hueOf } from '../kinds/names';
import { byHand, canHere, desktopStep, identityPage, keyUrl, thisHand, whenSeen, type Holder, type IdentityPage, type KeyAct } from '../me/id';
import { layer, layerOpen, type Layer } from '../me/layer';
import { mePage, PARTS, type KeyPlan, type MePage, type Part } from '../me/page';
import type { Change, MeKnown } from '../me/words';
import { homeOf, PAGES, Sheet, type Place } from '../panels/sheet';
import { coded, split } from '../workspace/levels';
import { MACHINES, sheets } from '../workspace/mount';
import { doorway } from '../workspace/way';
import type { Shown } from '../workspace/world';

/** The line to the host, as far as Me asks it anything. */
interface Line { call(type: string, params?: Record<string, unknown>): Promise<unknown> }
/** A host this sign-in is on. */
interface SignedIn {
  url: string;
  host?: { who(): Promise<{ name?: string; byCoasys: boolean }> };
  faceNow(): Promise<void>;
}

/** A part of me that waits for a sign-in that may change it: one comes back to it, and to the place one was in. */
const AGAIN = 'me-again';
/** The same host the sign-in page uses. A universe can name its own identity page: see `identityPage`. */
const SIGN_IN = CONNECT;

export class Account {
  /** The host and this app. Me is `page`. */
  readonly layers: Record<'host' | 'app', Layer>;
  /** Me: my picture, my name, my Coasys ID, my devices and my key log. */
  readonly page: MePage;
  /** What stands in a layer is made when it opens, and let go when it closes. */
  private held?: { it: Sheet; of: string; stop: () => void };
  /** What of a page somebody was sent to. */
  private aim = '';
  /** Who the host said it is, for the address it was asked at. */
  private hostIs?: { of: string; name?: string; byCoasys: boolean; url: string };
  private meKnown: MeKnown = {};
  private meTicket = 0;
  /** The identity page, asked for when Me is read: a press on a phone can not wait for the host. */
  private idAt?: IdentityPage;
  /** The line it was asked over. */
  private idLine?: Line;
  /** The devices the program listed for a removal, as the names were shown. */
  private toRemove: NonNullable<Holder['devices']> = [];
  /** Whether this sign-in may change what is known, the last time Me was shown it. */
  private mayNow?: boolean;

  constructor(private need: {
    /** The line to the host. There is one where this sign-in may write. */
    line(): Line | undefined;
    /** What the host answers about the person in front of Me. */
    read(line: Line): Promise<MeKnown>;
    /** A name as it is written: a last name stays one, where there was one. */
    named(name: string, last: boolean): { name: string; last: string };
    /** No host is connected, and there is no machine under the page. */
    offline(): boolean;
    /** The program around this page runs its host itself. */
    program(): boolean;
    /** Logging out of that program, where it can. */
    programOut?: () => void;
    /** A host is connected. */
    signedIn(): SignedIn | undefined;
    /** The real world is showing. */
    live(): boolean;
    world: Shown;
    /** Asks again until it is there, or the moment has passed. */
    soon(get: () => unknown, ms: number): Promise<unknown>;
    /** The public perspective, opened as a place of its own. Filled in once that exists. */
    editPublic(): void;
    /** To one thing of the host or of this app, or to the pages of who hosts others. */
    toPlace(name: string): void;
  }) {
    this.layers = Object.fromEntries((['host', 'app'] as const).map((place) => {
      const it: Layer = layer(place, `${place}-title`, (page) => this.inSheet(place, page, it.body), () => this.noSheet());
      document.body.append(it.el);
      return [place, it];
    })) as Record<'host' | 'app', Layer>;
    this.page = mePage(() => (this.need.offline() ? [] : PAGES).filter((p) => p.place === 'me').map((p) => ({ text: p.label, sub: p.sum, icon: p.icon, run: () => this.need.toPlace(p.key) })), {
      save: (change) => this.save(change),
      out: () => (this.need.programOut ? [{ text: 'Log out', run: this.need.programOut }] : this.need.program() || !this.need.signedIn() ? [] : [{ text: 'Log out', run: () => doorway.logOut() }, { text: 'Use another Coasys ID', run: () => doorway.logOut(true) }]),
      again: (what) => { sessionStorage.setItem(AGAIN, what); this.page.close(); void doorway.anew().then((yes) => yes || sessionStorage.removeItem(AGAIN)); },
      turn: (page, body) => (page ? this.inSheet('me', page, body) : this.noSheet()),
      key: (act, index) => this.onKey(act, index),
      editPublic: () => this.need.editPublic(),
    });
    document.body.append(this.page.el);
    // Coming back from the identity page, or to this one, reads the key log again. A message from that window is not a way in.
    whenSeen(() => { const line = this.need.line(); if (this.page.opened && line) this.hear(line); });
  }

  /** What the sheet is showing, when one is open. */
  sheet(): Sheet | undefined { return this.held?.it; }

  /** What anybody may know of the host, once it said so. */
  who(): { of: string; name?: string; byCoasys: boolean; url: string } | undefined {
    const on = this.need.signedIn();
    const url = on?.url;
    if (!url || !on?.host) return undefined;
    if (this.hostIs?.of !== url) {
      this.hostIs = { of: url, url, byCoasys: false };
      void on.host.who().then((it) => { if (this.hostIs?.of === url) (this.hostIs = { of: url, url, ...it }), Sheet.lookAll(); }, () => {});
    }
    return this.hostIs;
  }

  /** To one thing of the host or of this app, by its name, or to a place itself. */
  go(name: string): void {
    const { place, page, focus = '' } = homeOf(name);
    this.aim = focus;
    if (place === 'me' && this.need.offline()) return this.layers.app.open();
    const it = place === 'me' ? this.page : this.layers[place];
    if (it.opened && it.page === page) this.held?.it.go(page, focus), (this.aim = '');
    else it.open(page);
  }

  /** The host is another, or none is there any more: what is open is drawn of that one. */
  newHost(): void {
    const now = layerOpen();
    if (!now || !this.held) return;
    if (now === this.layers.host || now === this.layers.app) this.inSheet(now === this.layers.host ? 'host' : 'app', now.page, now.body);
  }

  /** Who I am: as a space that knows me says it, or as the host does. */
  me(): { name: string; did: string; hue: number; picture?: string } {
    const on = this.need.signedIn();
    const did = (on && this.need.live() && this.need.world.me(split(this.need.world.node).source)) || '';
    // What the host says of its own agent, then what a space knows.
    const own = on && this.need.live() ? sheets.open(split(this.need.world.node).source, '') : null;
    if (own && textOf(own, 'CALLED')) return { name: textOf(own, 'CALLED')!, did, hue: hueOf(did || 'me'), picture: textOf(own, 'PICTURE') };
    const known = did ? this.need.world.known(did) : undefined;
    return { name: known?.name || 'Me', did, hue: hueOf(did || 'me'), picture: known?.picture };
  }

  /** The device I am connected to, or on the way to. */
  device(): Device | undefined {
    const [kept, { way }] = [this.need.live() ? this.need.world.carrier() : undefined, doorway];
    if (kept) return { name: kept.here ? 'This computer' : kept.host || way.host || 'My host', here: kept.here, state: way.away ? 'away' : 'on' };
    return way.now === 'going' ? { name: way.host ?? 'My host', here: false, state: way.slow ? 'slow' : 'going' } : undefined;
  }

  /** Where I, my device and this app are opened. All ways there lead over this, so that they can lead to other pages. */
  opens(what: Opens): void {
    // What was read of me at the sign-in is shown at once, and asked for again.
    if (what === 'me' && !this.need.offline()) {
      this.told();
      this.page.open();
      const line = this.need.line();
      if (line) this.hear(line);
      return;
    }
    this.need.toPlace(what === 'device' ? 'host' : 'app');
  }

  /** A sign-in came or went: Me is read again over this line. */
  hear(line?: Line): void {
    const turn = ++this.meTicket;
    const tell = (known: MeKnown): void => { if (turn === this.meTicket) (this.meKnown = known), this.told(); };
    // What one host named says nothing of another.
    if (line !== this.idLine) (this.idLine = line), (this.idAt = undefined);
    if (!line) return this.page.close(), tell({});
    // Drawn anew only where that changes what Me shows: what was read before could stand over a change just made.
    void this.identityOf().then((page) => { if (turn !== this.meTicket) return; const was = this.otherPage(); this.idAt = page; if (this.otherPage() !== was) this.told(); });
    void this.need.read(line).then(tell, () => {});
  }

  /** Me is open, and whether this sign-in may write has changed: it is shown again. */
  since(): void {
    if (this.page.opened && this.may() !== this.mayNow) this.told();
  }

  /** A part of me that waits for a sign-in that may change it. */
  waits(): Part | undefined { return PARTS.find((p) => p === sessionStorage.getItem(AGAIN)); }

  /** Here again with a new sign-in: the part one wanted to change is open. */
  async back(): Promise<void> {
    const what = this.waits();
    if (!what || !(await this.need.soon(() => this.may() !== undefined, 20_000))) return;
    sessionStorage.removeItem(AGAIN);
    this.opens('me');
    this.told();
    this.page.edit(what);
  }

  private noSheet(): void { this.held?.stop(); this.held?.it.dispose(); this.held = undefined; }

  /** `body`: where the pages one deep of Me go. */
  private inSheet(place: Place, page: string, body: HTMLElement): void {
    const sources = [...new Set([split(this.need.world.node).source, ...MACHINES])];
    const of = `${place} ${sources.join()}`;
    if (this.held?.of !== of) {
      this.noSheet();
      const it = new Sheet(this.need.world, sheets, sources, place, body, this.need.toPlace);
      const stops = sources.map((x) => watch(x, () => it.look()));
      this.held = { it, of, stop: () => stops.forEach((f) => f()) };
    }
    this.held!.it.go(page, this.aim);
    this.aim = '';
  }

  /** Whether the picture can be chosen from here. */
  private canPicture(): boolean {
    if (this.need.offline()) return false;
    const { source } = split(this.need.world.node);
    const one = sheets.open(source, 'Profile')?.[3].find((r) => r[0] === 'RECORD');
    return Boolean(one && this.need.world.panel(`${source}|${coded(String(one[1]))}`)?.fields.some((f) => f.name === 'picture' && f.write));
  }

  /** Whether this sign-in may write who I am, as the host says. Nothing while that is not known. */
  private may(): boolean | undefined {
    if (this.need.offline()) return undefined;
    const { source } = split(this.need.world.node);
    const one = sheets.open(source, 'Profile')?.[3].find((r) => r[0] === 'RECORD');
    return one ? this.canPicture() : undefined;
  }

  /** Changes my name, my picture or the line about me where everybody reads them: why not, or nothing. */
  private async save(change: Change): Promise<string> {
    const { source } = split(this.need.world.node);
    const one = sheets.open(source, 'Profile')?.[3].find((r) => r[0] === 'RECORD');
    if (!one) return 'Your host does not answer. Nothing was changed.';
    const { name, ...rest } = change;
    const no = await this.need.world.does(source, String(one[1]), 'edit', { ...rest, ...(name === undefined ? {} : this.need.named(name, Boolean(textOf(one, 'last')))) });
    if (no) return `It was not changed: ${no.replace(/\.$/, '')}.`;
    await this.need.signedIn()?.faceNow().catch((e) => console.warn('my face', e));
    this.hear(this.need.line());
    return '';
  }

  /** What is known of me, with whether this sign-in may change it: the host says that a moment later. */
  private told(): void {
    this.mayNow = this.may();
    this.page.show({ ...this.meKnown, ...(this.mayNow === undefined ? {} : { may: this.mayNow }), ...(this.otherPage() ? { otherPage: this.otherPage() } : {}) });
  }

  /** The domain of an identity page that is not known. */
  private otherPage(): string | undefined { return this.idAt && !this.idAt.known ? new URL(this.idAt.origin).host : undefined; }

  private async identityOf(): Promise<IdentityPage | undefined> {
    let universe: { identityServices?: string | null } | null | undefined;
    const line = this.need.line();
    if (line) {
      try {
        const info = await line.call('runtime.info') as { universe?: { identityServices?: string | null } | null };
        universe = info?.universe;
      } catch { /* the sign-in host remains */ }
    }
    return identityPage(universe, SIGN_IN, import.meta.env.DEV || CHECKS);
  }

  /** The program around this page, when it has an identity window. */
  private keeper() {
    const bridge = (window as { coasysHost?: { step?: (step: object) => Promise<{ no?: string } | void>; person?: () => Promise<unknown>; state?: () => Promise<{ person?: Holder | null }> } }).coasysHost;
    return bridge?.step ? bridge : undefined;
  }

  /** The web page for an act, for a phone or as a code. A page that is not known says so, and gets no recovery phrase. */
  private toPage(page: IdentityPage, act: KeyAct): KeyPlan | undefined {
    if (!page.known && act === 'phrase') return undefined;
    return { where: byHand(thisHand()) ? 'phone' : 'computer', url: keyUrl(page.origin, act), ...(page.known ? {} : { unknown: new URL(page.origin).host }) };
  }

  private async inProgram(bridge: NonNullable<ReturnType<Account['keeper']>>, page: IdentityPage, act: KeyAct, index?: number): Promise<KeyPlan | undefined> {
    await bridge.person?.();
    const holder = (await bridge.state?.())?.person;
    // Where this computer can not do it, the phone can: the same code as on any computer.
    const phone = (): KeyPlan | undefined => { const plan = this.toPage(page, act); return plan && { ...plan, where: 'computer', inProgram: true }; };
    const url = keyUrl(page.origin, act);
    if (!canHere(act, holder, this.meKnown.id)) return phone();
    if (act === 'remove' && index === undefined) {
      this.toRemove = holder!.devices ?? [];
      return { where: 'choose', url, names: this.toRemove.map((d) => d.name || 'A device') };
    }
    const step = desktopStep(act, index === undefined ? undefined : this.toRemove[index]?.keyId);
    if (!step) return phone();
    try { if ((await bridge.step!(step))?.no !== undefined) return phone(); }
    finally { const line = this.need.line(); if (line) this.hear(line); }
    return { where: 'program', url };
  }

  /** A master-key act. In the program it is the identity window. Otherwise the identity page, for a phone or as a code. */
  private onKey(act: KeyAct, index?: number): KeyPlan | undefined | Promise<KeyPlan | undefined> {
    const bridge = this.keeper();
    if (!bridge && this.idAt) return this.toPage(this.idAt, act);
    return this.identityOf().then((page) => (!page ? undefined : bridge ? this.inProgram(bridge, page, act, index) : this.toPage(page, act)));
  }
}
