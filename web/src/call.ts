/**
 * Calls at a place. One is offered where the `CAN` has an action that makes a call here (its shape has
 * the interface the call view is FOR: a call has the same form as any event, so its form alone says
 * nothing) and the space says how it can carry one: by signals between people, or by this executor when
 * everybody is at it.
 *
 * The call, when it began and ended and who is in it are records, written through the CAN like any other.
 * The media is not: `media` gives a session of the backend, and this draws its streams.
 */
import { applyThemeVars } from '@we/schema-shared';

import { offered, type Offered } from './can';
import { answerTo, engine, mountView, open, page, part, send, textOf, type Tree, watch } from './engine';
import { plainly } from './names';
import { provide } from './renderer';
import type { Place } from './side';
import { node } from './tree';

export interface MediaSession {
  others(): { id: string; who: string; stream: MediaStream }[];
  changed(look: () => void): void;
  leave(): Promise<void>;
}
export type Media = (source: string, room: string, carries: string[], own: MediaStream) => Promise<MediaSession>;
/** One that nobody ended is over by then: somebody's machine went off. */
const LONGEST = 12 * 3600_000;

interface Here { place: Place; action: Offered; carries: string[]; words: { started: string; ended: string; present: string }; live?: Tree }

export class Calls {
  readonly el = document.createElement('div');
  private tiles = document.createElement('div');
  private in?: Here & { id: string; own: MediaStream; session?: MediaSession; note: string; view: ReturnType<typeof mountView>; stop: () => void };
  private starting = false;
  /** A start nobody knows the end of, by its place: tried again it is the same call, and not a second one. */
  private unsure = new Map<string, string>();
  why = '';

  /** `refused`: a call that was not to be, with the reason. */
  constructor(theme: unknown, private media: Media, private changed: () => void, private refused: (why: string) => void) {
    this.el.className = 'call';
    this.el.hidden = true;
    applyThemeVars(this.el, theme as never, { crossFade: false });
    this.tiles.className = 'tiles';
    provide('CallMedia', () => this.tiles);
    // Best effort: a page that is closed says so, but may not be heard.
    addEventListener('pagehide', () => this.in && this.say(this.in, 'take'));
  }

  /** What a place offers, or nothing. `why` says what is missing. */
  at(place: Place | undefined): Here | undefined {
    const can = place?.tree && part(place.tree, 'CAN');
    const no = (why: string) => void (this.why = why);
    if (!place?.tree || !can) return no('nothing can be done here');
    const interfaces = engine.fits('call');
    const action = offered(place.tree).find((a) => a.kind === 'add' && a.is.some((i) => interfaces.includes(i)));
    if (!action) return no('nothing that can be added here says it is a call');
    const carries = can[3].filter((c) => c[0] === 'CARRIES').map((c) => String(c[1]));
    if (!carries.length) return no('this space can carry neither signals nor media');
    // The fields of the interface, by their anchors: what they are called in this shape is its own matter.
    const base = action.is.find((i) => interfaces.includes(i))!.replace(/Shape$/, '');
    const word = (w: string) => action.params.find((p) => p.anchor === `${base}.${w}`)?.name;
    const [started, ended, present] = ['started', 'ended', 'present'].map(word);
    if (!started || !ended || !present) return no('its call has no start, end or list of who is in it');
    const words = { started, ended, present };
    // Those nobody has ended, the last to start first.
    const open_ = node('WHERE', null, node('OBJECT', null, node('ENTRY', null, node('NAME', ended), node('OBJECT', null, node('ENTRY', null, node('NAME', 'exists'), node('VALUE', false))))));
    const late = node('ORDER', null, node('OBJECT', null, node('ENTRY', null, node('NAME', started), node('VALUE', 'desc'))));
    const live = open(place.source, action.into, page(0, 20, open_, late))?.[3].find((r) => r[0] === 'RECORD' && textOf(r, started) && !textOf(r, ended) && Date.now() - Date.parse(textOf(r, started)!) < LONGEST);
    this.why = `by ${carries.join(' or ')}`;
    return { place, action, carries, words, live };
  }
  private who = (call: Tree | null | undefined, words: Here['words']): string[] =>
    (call?.[3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === words.present)?.[3] ?? []).filter((r) => r[0] === 'REF').map((r) => String(r[1]));

  /** For the bar: nothing, a call to start, or one to join. */
  button(place: Place | undefined): { label: string; live: boolean } | null {
    if (this.in) return { label: 'In a call', live: true };
    if (this.starting) return { label: 'Calling…', live: true };
    const here = this.at(place);
    if (!here) return null;
    return here.live ? { label: `Join · ${this.who(here.live, here.words).length}`, live: true } : { label: 'Call', live: false };
  }

  async press(place: Place | undefined): Promise<void> {
    if (this.in || this.starting) return;
    const here = this.at(place);
    if (!here?.place.me) return;
    this.starting = true;
    this.changed();
    await this.begin(here).finally(() => (this.starting = false));
    this.changed();
  }

  private async begin(here: Here): Promise<void> {
    const own = await navigator.mediaDevices.getUserMedia({ audio: true, video: true }).catch(() => navigator.mediaDevices.getUserMedia({ audio: true })).catch(() => new MediaStream());
    const note = own.getTracks().length ? '' : 'No microphone and no camera: you can hear and see the others.';
    const { started, present } = here.words;
    const place = `${here.place.source}|${here.action.into}`;
    const at = this.unsure.get(place) ?? new Date().toISOString();
    const answer = here.live
      ? this.say({ ...here, id: String(here.live[1]) }, 'put')
      : send(here.place.source, here.place.address, here.action.name, { [started]: at, [present]: [here.place.me] });
    // Media only for a call that is there and has me in it: the others are offered the record, not the sound.
    const how = await answerTo(here.place.source, answer);
    this.unsure.delete(place);
    if (how?.state === 'unknown' && !here.live) this.unsure.set(place, at);
    if (how?.state !== 'done') {
      for (const t of own.getTracks()) t.stop();
      return this.refused(`Call: ${how?.text ?? 'the connection is gone'}`);
    }
    const id = here.live ? String(here.live[1]) : String(answer[1]);
    const view = mountView(this.el, 'call', here.place.source, '', '', { 'call.leave': () => void this.leave() });
    const now: NonNullable<Calls['in']> = { ...here, id, own, note, view, stop: watch(here.place.source, () => this.fill()) };
    this.in = now;
    view.setLive(true);
    this.el.hidden = false;
    this.fill();
    this.changed();
    try {
      const session = await this.media(here.place.source, id, here.carries, own);
      if (this.in !== now) return void session.leave();
      now.session = session;
      session.changed(() => this.fill());
    } catch (e) {
      now.note = `No sound or picture: ${e instanceof Error ? e.message : String(e)}`;
    }
    this.fill();
  }

  /** I am in it, or not any more: one entry of the list, my own. */
  private say(at: Here & { id: string }, how: 'put' | 'take'): Tree {
    return send(at.place.source, at.id, `${at.words.present}.${how}`, { [at.words.present]: at.place.me });
  }

  async leave(): Promise<void> {
    const at = this.in;
    if (!at) return;
    this.in = undefined;
    at.stop();
    at.view.dispose();
    this.tiles.replaceChildren();
    this.el.hidden = true;
    for (const t of at.own.getTracks()) t.stop();
    const others = this.who(open(at.place.source, at.id), at.words).filter((d) => d !== at.place.me);
    // The last one out ends it.
    if (!others.length && (at.session?.others().length ?? 0) === 0) send(at.place.source, at.id, 'edit', { [at.words.ended]: new Date().toISOString() });
    else if (!at.session?.others().some((o) => o.who === at.place.me)) this.say(at, 'take');
    this.changed();
    await at.session?.leave();
  }

  private fill(): void {
    const at = this.in;
    if (!at) return;
    const call = open(at.place.source, at.id);
    const me = at.place.me;
    const present = new Set([...this.who(call, at.words), ...(at.session?.others().map((o) => o.who) ?? [])]);
    at.view.session.provide('call', { place: at.place.name, present: [...present].map((d) => (d === me ? 'You' : plainly(d))), note: at.note });
    at.view.session.flush();
    const want = [{ id: 'own', stream: at.own }, ...(at.session?.others() ?? [])];
    for (const v of [...this.tiles.children]) if (!want.some((w) => w.id === (v as HTMLElement).dataset.id)) v.remove();
    for (const { id, stream } of want) {
      let v = [...this.tiles.children].find((c) => (c as HTMLElement).dataset.id === id) as HTMLVideoElement | undefined;
      if (!v) {
        v = document.createElement('video');
        v.dataset.id = id;
        v.autoplay = v.playsInline = true;
        v.muted = id === 'own';
        this.tiles.append(v);
      }
      if (v.srcObject !== stream) v.srcObject = stream;
    }
  }
}
