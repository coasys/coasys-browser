/**
 * The home, drawn: the land with its line, the places on it, the card of the one that is lit, and the question when one is
 * pulled over the line. Where everything stands is worked out in `land.ts`, what is known of a place comes from `levels.ts`.
 * The browser draws all of it: no place has a say in how it looks here, but for its name, sentence, colour and picture.
 *
 * The land lies behind the plane and goes with its camera. On the way into a place it gives way to the ground of that place.
 */
import { appLink } from '../workspace/goto';
import { botSign, botWords, countWords } from '../kinds/botof';
import { dressForm, mayLook } from '../appearance/dressing';
import { APP, BEGIN } from '../app/brand';
import type { Ask } from '../workspace/hands';
import { type Box, boxOf, fixed, held, meOn, type Shore, sizeAt, type Spot, xy } from './land';
import { icon as icon2 } from '../appearance/icon';
import type { Flows } from '../how/flow';
import { flow, openRing, stand } from '../how/ring';
import { EXAMPLES, type Levels, type Seen, split } from '../workspace/levels';
import { tintOf } from '../appearance/look';
import { el } from '../panels/panel';
import type { Plane } from '../workspace/plane';
import type { Way } from '../workspace/way';

const icon = (d: string): string => `<svg viewBox="0 0 18 18" aria-hidden="true">${d}</svg>`;
export const SIGNS = {
  private: icon('<circle cx="9" cy="9" r="6.5"/><circle cx="9" cy="9" r="3.2"/>'),
  shared: icon('<circle cx="6.5" cy="7" r="2.3"/><circle cx="12.5" cy="8" r="1.8"/><path d="M2.5 14c.5-2.4 2-3.5 4-3.5s3.5 1.1 4 3.5M12 11c1.8 0 3 .9 3.5 2.7"/>'),
  read: icon('<path d="M1.5 9S4.5 4.5 9 4.5 16.5 9 16.5 9 13.5 13.5 9 13.5 1.5 9 1.5 9Z"/><circle cx="9" cy="9" r="1.8"/>'),
  call: icon('<path d="M3.5 10V9a5.5 5.5 0 0 1 11 0v1"/><rect x="2.5" y="10" width="3" height="4.500" rx="1.2"/><rect x="12.5" y="10" width="3" height="4.500" rx="1.2"/>'),
  sync: icon('<path d="M3.5 9a5.5 5.5 0 0 1 9.600-3.600M14.5 9a5.5 5.5 0 0 1-9.600 3.600"/><path d="M13.5 2.500v3h-3M4.500 15.5v-3h3"/>'),
  off: icon('<path d="M9 2.500 16 15H2ZM9 7v4M9 13h.01"/>'),
  ok: icon('<path d="m4 9.500 3.500 3.500L14 5.500"/>'), plus: icon('<path d="M9 4v10M4 9h10"/>'), gear: icon('<circle cx="9" cy="9" r="2.4"/><path d="M9 2v2.4M9 13.6V16M2 9h2.4M13.6 9H16M4.050 4.050l1.7 1.7M12.250 12.250l1.7 1.7M13.950 4.050l-1.7 1.7M5.750 12.250l-1.7 1.7"/>'),
  link: icon('<path d="M7.5 10.500a3 3 0 0 0 4.200 0l2.300-2.300a3 3 0 0 0-4.200-4.200l-.8.8M10.500 7.500a3 3 0 0 0-4.200 0L4 9.800A3 3 0 0 0 8.200 14l.8-.8"/>'),
  node: icon('<rect x="3" y="4" width="12" height="10" rx="2.500"/><path d="M6 8h.01M6 11h.01M9 8h4M9 11h4"/>'),
  near: icon('<path d="M9 4v10M5 10l4 4 4-4"/>'), far: icon('<path d="M9 14V4M5 8l4-4 4 4"/>'), open: icon('<path d="M3 7V3h4M15 11v4h-4M3 3l5 5M15 15l-5-5"/>'),
};
/** How it stands with the others, said short and in a sentence. Nothing is said of what is not known. */
export const STATES: Record<string, { word: string; say: string; sign: string }> = {
  sharing: { word: 'Sharing it…', say: 'Your host is making a language for it and publishing it. This can take a minute.', sign: SIGNS.sync },
  joining: { word: 'Joining', say: 'Your host is joining. Nothing of it is here yet.', sign: SIGNS.sync },
  coming: { word: 'Syncing', say: 'Not all of it has come from the others yet.', sign: SIGNS.sync },
  away: { word: 'No answer', say: 'What connects it with the others does not answer. Your host tries again by itself, and what you write waits.', sign: SIGNS.off },
  broken: { word: 'Not connected', say: 'What connects it with the others could not be installed on your host. What you write here stays here.', sign: SIGNS.off },
};
/** While it is being shared neither word is true yet. */
export const kindWord = (p: Seen, long = true): string => {
  if (p.state === 'sharing') return '';
  if (p.kind === 'private') return 'Only me';
  if (p.kind === 'read') return 'Read only';
  if (p.kind === 'examples') return 'To look at';
  if (p.kind === 'unknown') return '';
  const bots = p.bots ?? 0;
  if (bots > 0) {
    const words = countWords(p.people, bots);
    return long ? `Shared · ${words}` : words;
  }
  return p.people > 1 ? (long ? `Shared · ${p.people} people` : `${p.people} people`) : 'Shared';
};

/** A picture for a place that has none: drawn from its name, the same on four sides, in its colour. */
export function sigil(name: string): string {
  let s = 0;
  for (const c of name) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  const next = (): number => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const [cell, o] = [12, 20];
  const shape = (t: number, x: number, y: number, turn: number, c: string): string => {
    const [cx, cy] = [x + cell / 2, y + cell / 2];
    return t === 0 ? `<circle class="${c}" cx="${cx}" cy="${cy}" r="4.300"/>` : t === 1 ? `<path class="${c}" d="M${x + 1} ${y + 11}H${x + 11}V${y + 1}Z" transform="rotate(${turn} ${cx} ${cy})"/>` : t === 2 ? `<path class="${c}" d="M${cx} ${y + 0.8}L${x + 11.2} ${cy}L${cx} ${y + 11.2}L${x + 0.8} ${cy}Z"/>` : t === 3 ? `<rect class="${c}" x="${x + 1.5}" y="${y + 1.5}" width="9" height="9" rx="1.200"/>` : '';
  };
  let g = '';
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    if (i === 2 && j === 2) continue;
    const [t, c] = [Math.floor(next() * 5.4), ['a', 'b', 'a', 'c'][Math.floor(next() * 4)]];
    for (const [mx, my, turn] of [[0, 0, 0], [1, 0, 90], [1, 1, 180], [0, 1, 270]]) {
      if ((i === 2 && mx) || (j === 2 && my)) continue;
      g += shape(t, o + (mx ? 4 - i : i) * cell, o + (my ? 4 - j : j) * cell, turn, c);
    }
  }
  return `<svg class="sigil" viewBox="0 0 100 100" aria-hidden="true">${g}${shape(Math.floor(next() * 4), o + 24, o + 24, 0, 'a')}</svg>`;
}

const press = (text: string, run: () => void, cls = '', sign = ''): HTMLButtonElement => {
  const b = el('button', `pill ${cls}`.trim());
  b.type = 'button';
  b.innerHTML = sign;
  b.append(el('span', '', text));
  b.onclick = run;
  return b;
};
/** A point where a finger rests so long takes a place up. Before that it moves the land. */
const LIFT = 240;

export interface HomeHost {
  /** Draws what is asked for into a box. */
  ask(ask: Ask, box: HTMLElement, over: () => void): void;
  door(): void;
  /** Nobody is signed in, and it is done with the Coasys ID: not so in the program that runs its own host. */
  begins(): boolean;
  /** How far the way to a node is, and what one can press on it. */
  way: { way: Way; begin(): void; signIn(): void; other(): void };
  call(id: string): void;
  say(text: string): void;
  nav(): number;
  /** Shows the names that are hidden while others see my screen. */
  unveil(): void;
  /** How this app looks and works. */
  app(): void;
}

export class Home {
  /** Behind the plane: the ground, the line, the words and buttons on it. */
  readonly el = el('div', 'landed');
  readonly card = el('div', 'land-card');
  private tag = el('div', 'land-tag');
  private words = el('div', 'land-words');
  private svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private drawn = '';
  private said = '';
  private shown = '';
  private lit?: string;
  private asking?: HTMLElement;
  /** How far one has scrolled up, away from me. */
  private up = 0;
  private timer = 0;
  private looked = '';
  private last?: Shore;
  private wakes = 0;

  constructor(app: HTMLElement, stage: HTMLElement, private plane: Plane, private world: Levels, private host: HomeHost) {
    this.el.append(this.svg, this.words);
    this.svg.setAttribute('aria-hidden', 'true');
    stage.prepend(this.el);
    this.card.hidden = this.tag.hidden = true;
    this.card.setAttribute('role', 'dialog');
    document.body.append(this.card, this.tag);
    (world as { scrolled?: (id: string) => number }).scrolled = (id) => (id === world.root && this.on ? this.up : 0);
    plane.listeners.camera.add(() => this.follow());
    // Another window is another land: the line goes with the places, and never a moment later.
    plane.listeners.states.add(() => {
      const shore = this.on ? world.land?.shore : undefined;
      if (!shore || shore === this.last) return this.dress();
      this.last = shore;
      this.look();
    });
    plane.listeners.moving.add((on) => on && this.light(undefined));
    // Before the plane hears of it, and only what is on the plane: the bar is beside it.
    const on = <E extends Event>(f: (e: E) => void) => (e: Event): void => { if (e.target instanceof Node && stage.contains(e.target)) f(e as E); };
    app.addEventListener('pointerdown', on(this.down), true);
    app.addEventListener('click', on(this.click), true);
    app.addEventListener('wheel', on(this.wheel), { capture: true, passive: false });
    this.card.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); const id = this.lit; this.light(undefined); if (id) this.orb(id)?.focus({ preventScroll: true }); } });
    document.addEventListener('visibilitychange', () => this.here && !document.hidden && world.glance());
  }
  /** Whether the home is shown as the land. */
  private get on(): boolean {
    return this.world.modeOf(this.world.root) === 'data';
  }
  private get here(): boolean {
    return this.on && this.plane.current === this.world.root;
  }
  private get shore(): Shore | undefined {
    if (!this.world.land) this.world.links(this.world.root);
    return this.world.land?.shore;
  }
  /** How far one has scrolled, for who stands on the land. */
  get scrolled(): number {
    return this.up;
  }
  /** Back to where the line is in the window, and I on it. */
  toLine(): void {
    const [from, t0] = [this.up, performance.now()];
    const step = (): void => { const p = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, (performance.now() - t0) / 420); this.scroll(from * (1 - p) ** 3); if (p < 1) requestAnimationFrame(step); };
    step();
  }
  private frame = (id: string): HTMLElement | undefined => this.plane.element([this.world.root, id]);
  private orb = (id: string): HTMLElement | undefined => this.frame(id)?.querySelector<HTMLElement>(':scope > .orb') ?? undefined;

  /** Something changed: another level, another window, or what is known of a place. */
  look(): void {
    const s = this.shore;
    if (!s) return;
    if (!this.on) this.light(undefined);
    this.up = Math.max(0, Math.min(s.h - s.view, this.up));
    // Each place is looked at from outside when it comes, and now and then as long as somebody is here.
    const who = this.plane.current === this.world.root ? this.world.land!.stays.map((p) => p.id).join() : '';
    if (who && who !== this.looked) this.world.glance();
    this.looked = who;
    if (who && !this.timer) this.timer = window.setInterval(() => document.hidden || this.world.glance(), 13_000);
    else if (!who) clearInterval(this.timer), (this.timer = 0);
    const { asked } = this.world;
    if (asked && this.world.seen(asked.id).note) {
      this.host.say(this.world.seen(asked.id).note);
      this.world.askAt(undefined);
      this.world.forget(asked.id);
      this.plane.loose([this.world.root, asked.id]);
      this.plane.ease(() => {});
    } else if (asked && this.world.seen(asked.id).side === 'out' && this.sending) {
      const { id } = asked;
      this.sending = false;
      this.world.askAt(undefined);
      this.plane.loose([this.world.root, id]);
      this.plane.ease(() => {});
      this.host.say(`“${this.world.seen(id).name}” is shared now. Whoever has its link can join.`);
      setTimeout(() => this.here && this.light(id), 600);
    }
    this.ground(s);
    this.write(s);
    this.dress();
    this.follow();
    if (this.lit) this.tell();
  }
  private sending = false;

  // ---- the ground ----

  private ground(s: Shore): void {
    const now = JSON.stringify([s, this.host.nav()]);
    if (now === this.drawn) return;
    this.drawn = now;
    const { w, h, line, bow, horizon } = s;
    const round = document.documentElement.style;
    round.setProperty('--land', String(s.f));
    this.el.style.setProperty('--top', `${this.host.nav() + s.view - h}px`);
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.svg.style.height = this.words.style.height = `${h}px`;
    const arc = (y: number, b: number): string => `M0 ${y.toFixed(1)}Q${w / 2} ${(y - 2 * b).toFixed(1)} ${w} ${y.toFixed(1)}`;
    const span = line - horizon;
    const mine = `${arc(line, bow)}L${w} ${h}L0 ${h}Z`;
    this.svg.innerHTML = `<defs><radialGradient id="land-haze"><stop offset="0" class="haze"/><stop offset="1" class="none"/></radialGradient><linearGradient id="land-mine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="g1"/><stop offset="1" class="g2"/></linearGradient><radialGradient id="land-lit" cx=".5" cy="0" r=".9" gradientTransform="scale(1 .55)"><stop offset="0" class="lit"/><stop offset="1" class="none"/></radialGradient><filter id="land-soft" x="-10%" y="-300%" width="120%" height="700%"><feGaussianBlur stdDeviation="5"/></filter></defs>
      <ellipse cx="${w / 2}" cy="${horizon}" rx="${w * 0.62}" ry="${Math.min(span, s.view) * 0.46}" fill="url(#land-haze)"/>
      ${Array.from({ length: 7 }, (_, i) => { const q = i ? 0.6 ** i : 0; return `<path class="far" d="${arc(horizon + span * q, bow * (0.2 + 0.8 * q))}" opacity="${i ? (0.22 + 0.6 * q).toFixed(2) : 0.9}"/>`; }).join('')}
      <path d="${mine}" fill="url(#land-mine)"/><path d="${mine}" fill="url(#land-lit)"/>
      ${[0.36, 0.7].map((q) => `<path class="far" d="${arc(line + s.ground * q, bow * (1 + q * 1.4))}" opacity=".45"/>`).join('')}
      <path class="glow" d="${arc(line, bow)}" filter="url(#land-soft)"/><path class="line" d="${arc(line, bow)}"/>`;
  }
  /** The words and the buttons on the land, each on the side of the line it is about. */
  private write(s: Shore): void {
    const { world, host } = this;
    const makes = world.makes();
    const kept = world.carrier();
    const { note } = world.making();
    const none = !world.land!.stays.some((p) => p.id !== EXAMPLES);
    const { way } = host.way;
    const begins = !kept && host.begins();
    this.words.toggleAttribute('data-begins', begins);
    const veils = world.veils() && world.land!.stays.some((p) => p.side === 'mine');
    const now = JSON.stringify([s, makes.map((m) => [m.name, m.label, m.side]), kept, note, none, way, veils, begins]);
    if (now === this.said) return;
    this.said = now;
    const at = fixed(s);
    const put = (e: HTMLElement, style: string): HTMLElement => ((e.style.cssText = style), e);
    const short = (m: (typeof makes)[number]): string => (!s.phone ? m.label : m.link ? 'Join' : m.side === 'out' ? 'Shared' : 'New');
    const button = (m: (typeof makes)[number]): HTMLButtonElement => {
      const b = press(short(m), () => this.make(m.name, b), m.side === 'mine' ? 'own' : '', m.link ? SIGNS.link : SIGNS.plus);
      b.dataset.make = m.name;
      b.setAttribute('aria-label', m.label);
      return b;
    };
    const app = (): HTMLButtonElement => { const b = press(s.phone ? '' : 'This app', () => host.app(), 'quiet', SIGNS.gear); b.dataset.my = 'app'; b.setAttribute('aria-label', 'This app'); return b; };
    const row = (side: 'mine' | 'out'): HTMLElement[] => makes.filter((m) => m.side === side).sort((a, b) => Number(b.link) - Number(a.link)).map(button);
    const right = s.w - at.join.right;
    const kids: HTMLElement[] = [
      put(el('span', 'side out', 'Shared with others'), `left:24px;top:${at.out.top + 6}px`),
      put(el('span', 'side own', 'Only you'), `left:24px;top:${at.mine.top + 5}px`),
    ];
    if (veils) {
      const shows = put(press('Show names', () => host.unveil(), 'veil'), `left:24px;top:${at.mine.top + 26}px`);
      shows.title = 'You share your screen, so the names of your private perspectives are hidden.';
      kids.push(shows);
    }
    if (none) {
      const say = (side: 'mine' | 'out', head: string, text: string, buttons: HTMLElement[], top: number): void => {
        const box = put(el('div', 'none'), `top:${top}px`);
        const line = el('div', 'row');
        line.append(...buttons);
        box.append(el('h2', '', head), el('p', '', text), line);
        kids.push(box);
      };
      if (!begins) say('out', 'With others', kept ? 'Were you sent a link? Join with it. Or make a perspective and invite people to it.' : 'Perspectives you share or join stand on this side of the line.', row('out'), s.horizon + (s.line - s.horizon) * 0.26);
      const low = s.line + Math.max(s.ground * 0.16, meOn(s).me.d / 2 + 10);
      const anew = press('Sign in anew', () => host.way.signIn(), 'quiet');
      if (!kept && way.now === 'going') say('mine', `Connecting to ${way.host}…`, way.slow ? 'It is slow to answer. You are still signed in, and this page goes on trying.' : 'You are signed in. Your perspectives stand here in a moment.', way.slow ? [anew] : [], low);
      else if (!kept && way.now === 'looking') say('mine', 'One moment…', 'Looking whether you are signed in.', [], low);
      else if (begins) {
        // One thing with the round I will stand in: it hangs on it, and both do the same (`myside.ts`).
        const { y, d } = meOn(s).me;
        const [box, line] = [put(el('div', 'none'), `top:${y + d / 2 - 9}px`), el('div', 'row')];
        const other = press('Use a certain host', () => host.way.other(), 'quiet');
        line.append(...(way.host ? [other] : []), press('Look around first', () => void this.plane.go([world.root, EXAMPLES]), 'quiet'));
        box.append(press(BEGIN, () => host.way.begin(), 'fill begin'), el('p', '', way.host ? `You were at ${way.host} the last time. One press, and your perspectives stand here.` : 'You need a Coasys ID to use this app. Make one or sign in on the next page.'), line);
        kids.push(box, put(el('div', 'acts'), `right:${right}px;top:${at.make.top}px`));
        kids.at(-1)!.append(app());
      }
      else say('mine', 'Begin here.', !kept ? 'Connect your host, and your perspectives stand here.' : `Make a perspective for your notes and tasks. ${kept.here ? 'Nobody else sees it' : `It is not shared with anybody. Your host is kept at ${kept.host}`}. You can share it later.`, kept ? [...row('mine').map((b) => (b.classList.add('fill'), b)), app()] : [press('Connect your host', () => host.door(), 'fill')], low);
    } else {
      const [up, down] = [put(el('div', 'acts'), `right:${right}px;top:${at.join.top}px`), put(el('div', 'acts'), `right:${right}px;top:${at.make.top}px`)];
      up.append(...row('out'));
      down.append(...row('mine'), app());
      kids.push(up, down);
    }
    // That something is on its way the page says (`ad4m/making.ts`). Why it did not come stands here, where it was asked for.
    if (note) {
      const line = put(el('div', 'refused'), `right:${right}px;top:${at.make.bottom + 8}px`);
      line.setAttribute('role', 'status');
      line.append(el('span', '', note), press('Good', () => world.forget(world.root)));
      kids.push(line);
    }
    this.words.replaceChildren(...kids);
  }

  // ---- the places ----

  /** What a place looks like here: its orb, and what is written under it for how far it is. */
  private dress(): void {
    const land = this.on ? this.world.land : undefined;
    if (!land) return;
    const from = this.plane.currentPath;
    if (from.length > 2) return;
    for (const p of land.stays) {
      const f = this.frame(p.id);
      if (!f) continue;
      const spot = this.world.asked?.id === p.id ? this.world.asked.spot : land.at.get(p.id)!;
      this.paint(f, p.id, boxOf(land.shore, spot, p.state), spot);
    }
  }
  private paint(f: HTMLElement, id: string, b: Box, spot: Spot): void {
    const p = this.stands(this.world.shownAs(id));
    if (p.kind === 'shared' || p.kind === 'read') { const word = this.world.seen(id); queueMicrotask(() => this.flows?.sync(split(id).source, word.order ? 'in-order' : word.state)); }
    const s = this.world.land!.shore;
    const pending = this.world.asked?.id === id;
    this.others(f, p, b);
    const now = JSON.stringify([p, b.tier, Math.round(b.w), spot.t < 0, pending, s.phone, this.lit === id]);
    if (f.dataset.land === now) return;
    f.dataset.land = now;
    f.classList.add('onland');
    Object.assign(f.dataset, { tier: b.tier, kind: p.kind, tint: tintOf(p.hue), side: spot.t < 0 ? 'mine' : 'out' });
    f.toggleAttribute('data-call', p.call.length > 0 || f.hasAttribute('data-glow'));
    f.toggleAttribute('data-off', p.state === 'broken' || p.state === 'joining');
    f.toggleAttribute('data-pending', pending);
    f.toggleAttribute('data-lit', this.lit === id);
    f.style.setProperty('--wide', `${Math.round(b.w)}px`);
    let orb = f.querySelector<HTMLElement>(':scope > .orb');
    let tag = f.querySelector<HTMLElement>(':scope > .under-it');
    if (!orb || !tag) {
      orb = el('div', 'orb');
      orb.tabIndex = 0;
      orb.setAttribute('role', 'button');
      orb.addEventListener('keydown', (e) => this.key(e, id));
      tag = el('div', 'under-it');
      f.append(orb, tag);
    }
    const state = p.call.length ? { word: `Call · ${p.call.length}`, sign: SIGNS.call } : STATES[p.state];
    orb.setAttribute('aria-label', [p.name, kindWord(p).toLowerCase(), p.call.length ? 'a call is open' : '', STATES[p.state]?.word.toLowerCase() ?? ''].filter(Boolean).join(', '));
    orb.setAttribute('aria-expanded', String(this.lit === id));
    const ring = f.querySelector(':scope > .ring');
    const face = p.picture ? `url(${JSON.stringify(p.picture)})` : p.name;
    if (orb.dataset.face !== face) {
      orb.dataset.face = face;
      const inner = el('div', 'inner');
      if (p.picture) inner.style.backgroundImage = face;
      else inner.innerHTML = sigil(p.name);
      orb.replaceChildren(inner);
    }
    const sign = { private: SIGNS.private, shared: SIGNS.shared, read: SIGNS.read, examples: SIGNS.read, unknown: '' }[p.kind];
    const line = (cls: string, sign: string, text: string): HTMLElement => { const e = el('span', cls); e.innerHTML = sign; e.append(el('em', '', text)); return e; };
    const name = el('b', '', p.name);
    name.title = p.name;
    const near = b.tier === 'near' && !s.phone;
    tag.replaceChildren(name,
      ...(b.tier !== 'far' && !(state && b.tier === 'mid') && !(state && s.phone) && kindWord(p) ? [line('kind', sign, kindWord(p, near))] : []),
      ...(near && p.whatFor && !(state && ring) ? [el('span', state || ring ? 'for one' : 'for', p.whatFor)] : []),
      ...(state ? [line('state', state.sign, state.word)] : []));
  }

  /** One that is behind because nobody answers is told apart from one that is getting something. */
  private stands = (p: Seen): Seen => (p.state === 'coming' && this.flows?.of(split(p.id).source).off ? { ...p, state: 'away' } : p);
  /** What moves between the places and the others (`how/flow.ts`). */
  flows?: Flows;
  /** Who is in a shared place stands on the ground below it (`how/ring.ts`). */
  private others(f: HTMLElement, p: Seen, b: Box): void {
    let ring = f.querySelector<HTMLElement>(':scope > .ring');
    if (p.kind === 'private' || p.kind === 'examples' || p.kind === 'unknown') return ring?.remove();
    const it = { over: p.over ?? { way: 'unknown' as const, name: '', host: '' }, faces: p.faces.filter((x) => x.did !== p.me).map((x) => (['away', 'broken'].includes(p.state) ? { ...x, on: false } : x)), state: p.state, small: b.tier === 'far', letters: b.d >= 95, phone: this.shore?.phone };
    const now = JSON.stringify(it);
    if (ring?.dataset.now !== now) {
      if (!ring) {
        f.append((ring = el('div', 'faces ring')));
        f.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') this.open(p.id, f, true); });
        f.addEventListener('pointerleave', () => this.open(p.id, f, false));
        f.addEventListener('focusin', () => this.open(p.id, f, true));
        f.addEventListener('focusout', () => this.open(p.id, f, false));
      }
      ring.dataset.now = now;
      stand(ring, it);
    }
    this.moves(p.id);
  }
  /** Somebody looks at a place, with the pointer, by the keys, or because it is lit: it rises over its ring. */
  private open(id: string, f: HTMLElement, yes: boolean): void {
    if (yes ? this.here && !this.plane.moving : this.lit !== id && !f.matches(':hover') && !f.contains(document.activeElement)) openRing(f, yes);
  }
  /** Lights run there as long as something comes or goes. */
  private moves(id: string): void {
    const ring = this.here ? this.frame(id)?.querySelector<HTMLElement>(':scope > .ring') : undefined;
    if (ring && this.flows) flow(ring, this.flows.of(split(id).source));
  }
  /** Something moves in a place, or no more; or it stopped answering. */
  stirs(source: string): void {
    this.moves(`${source}|`);
    if (this.here) this.dress();
  }
  /** Whether somebody can see it at home now. */
  sees(source: string): boolean {
    const r = this.here ? this.frame(`${source}|`)?.getBoundingClientRect() : undefined;
    return Boolean(r && !document.hidden && r.bottom > -80 && r.top < innerHeight + 80);
  }

  /** Where the land is on the screen now: it goes with the camera, and gives way when one goes into a place. */
  private follow(): void {
    const { root } = this.world;
    const c = this.on ? this.plane.seen([root]) : { x: 0, y: 0, k: 99 };
    // The levels below are hundreds of times as deep: there is nothing of it to be seen.
    const gone = c.k > 5 || c.k < 0.05;
    const now = gone ? 'gone' : `${c.x.toFixed(1)} ${c.y.toFixed(1)} ${c.k.toFixed(4)}`;
    if (now === this.shown) return;
    this.shown = now;
    this.el.style.visibility = gone ? 'hidden' : '';
    if (gone) return;
    const r = this.plane.resting(root);
    const still = c.k > 0.999 && c.k < 1.001;
    this.el.style.transform = still ? `translate(${Math.round(c.x - r.x)}px, ${Math.round(c.y - r.y)}px)` : `translate(${c.x - r.x * c.k}px, ${c.y - r.y * c.k}px) scale(${c.k})`;
    this.el.style.opacity = String(Math.max(0, Math.min(1, 1 - (c.k - 1.25) / 2.6)));
    this.words.style.opacity = String(Math.max(0, Math.min(1, 1 - Math.abs(c.k - 1) * 3)));
    this.words.style.pointerEvents = still ? '' : 'none';
  }

  // ---- hands ----

  private at = (e: Event): string | undefined => {
    const f = e.target instanceof Element ? e.target.closest<HTMLElement>('.frame.onland') : null;
    const land = this.world.land;
    return f && land ? land.stays.find((p) => this.frame(p.id) === f)?.id : undefined;
  };
  /** A point of the screen, on the land. */
  private point(e: PointerEvent): [number, number] {
    const s = this.shore!;
    return [e.clientX, e.clientY - this.host.nav() + s.h - s.view - this.up];
  }
  private moved = false;
  private down = (e: PointerEvent): void => {
    this.moved = false;
    if (!this.here || this.plane.moving || e.button || (e.target instanceof Element && e.target.closest('.landed button, .edit'))) return;
    const s = this.shore!;
    const id = this.at(e);
    const rest = Math.abs(this.plane.seen([this.world.root]).k - 1) < 0.001;
    if (!rest) return;
    e.stopPropagation();
    if (id && e.pointerType !== 'touch') return this.take(e, id);
    // A finger on a place moves the land too, or it could not be moved where many places are. It takes the place when it rests.
    const from = { y: e.clientY, up: this.up };
    let on = false;
    const lift = id ? setTimeout(() => { if (!on) { end(); navigator.vibrate?.(12); this.take(e, id); } }, LIFT) : undefined;
    const move = (m: PointerEvent): void => {
      if (!on && Math.abs(m.clientY - from.y) < 7) return;
      on = this.moved = true;
      clearTimeout(lift);
      this.scroll(from.up + m.clientY - from.y);
    };
    const end = (): void => {
      clearTimeout(lift);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
    };
    if (s.h - s.view < 1 && !id) return;
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  };
  private scroll(to: number): void {
    const s = this.shore!;
    const up = Math.max(0, Math.min(s.h - s.view, to));
    if (up === this.up) return;
    this.up = up;
    this.light(undefined);
    this.plane.still();
  }
  /** It scrolls the land where not all of it fits, and does nothing else: also over me and my host, who stand on it. */
  wheel = (e: WheelEvent): void => {
    if (!this.here) return;
    e.preventDefault();
    e.stopPropagation();
    // The turn that led out of a place is over here: what is left of it does not move the land.
    if (this.plane.spent(e) || this.plane.moving || this.shore!.h - this.shore!.view < 1 || e.ctrlKey || e.metaKey) return;
    this.scroll(this.up - e.deltaY * (e.deltaMode === 1 ? 16 : 1));
  };

  /** Take a place and put it elsewhere. It stops at the line, and is over it only when the pointer clearly is. */
  private take(e: PointerEvent, id: string): void {
    const { world, plane } = this;
    const land = world.land!;
    const s = land.shore;
    const p = land.stays.find((x) => x.id === id)!;
    const f = this.frame(id)!;
    const [x0, y0] = xy(s, land.at.get(id)!);
    const [px, py] = this.point(e);
    const { x: cx, y: cy } = plane.resting(world.root);
    let now: { spot: Spot; over: boolean } | undefined;
    let raf = 0;
    const draw = (): void => {
      raf = 0;
      if (!now) return;
      const [x, y] = xy(s, now.spot);
      const d = sizeAt(s, now.spot.t);
      f.style.setProperty('--d', `${d}px`);
      f.style.transform = `translate(${x - cx}px, ${y - (cy - this.host.nav()) - (s.h - s.view)}px)`;
      this.paint(f, id, boxOf(s, now.spot, p.state), now.spot);
      this.el.classList.toggle('crossing', now.over);
      this.tag.hidden = !now.over;
    };
    const move = (m: PointerEvent): void => {
      const [mx, my] = this.point(m);
      if (!now) {
        if (Math.hypot(mx - px, my - py) < 6 && e.pointerType !== 'touch') return;
        this.light(undefined);
        f.classList.add('held');
      }
      this.moved = true;
      now = held(s, p.side, mx - px + x0, my - py + y0, my, p.state);
      this.tag.textContent = p.side === 'mine' ? 'Let go: the browser asks before anything is shared' : 'Let go to see what this can do';
      this.tag.style.left = `${Math.max(170, Math.min(innerWidth - 170, m.clientX))}px`;
      this.tag.style.top = `${m.clientY - 26}px`;
      raf ||= requestAnimationFrame(draw);
    };
    const end = (m: PointerEvent): void => {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      this.el.classList.remove('crossing');
      this.tag.hidden = true;
      f.classList.remove('held');
      if (!now) return;
      plane.loose([world.root, id]);
      if (m.type === 'pointercancel') return plane.ease(() => {});
      if (!now.over) return plane.ease(() => world.putPlace(id, now!.spot));
      const { spot } = now;
      plane.ease(() => world.askAt(id, spot));
      this.over(id, spot);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  }

  private click = (e: MouseEvent): void => {
    if (!this.here || this.plane.moving || (e.target instanceof Element && e.target.closest('.landed button, .edit'))) return;
    const id = this.at(e);
    e.stopPropagation();
    if (this.moved) return;
    if (!id) return this.light(undefined);
    if (this.lit === id) void this.plane.enter(id);
    else this.light(id);
  };
  private key(e: KeyboardEvent, id: string): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === 'Enter' || e.key === ' ') {
      if (this.lit === id) void this.plane.enter(id);
      else this.light(id), this.card.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    } else if (way) {
      const { shore, stays, at } = this.world.land!;
      const [x, y] = xy(shore, at.get(id)!);
      const next = stays.filter((p) => p.id !== id).map((p) => { const [a, b] = xy(shore, at.get(p.id)!); const [dx, dy] = [a - x, b - y]; const along = dx * way[0] + dy * way[1]; return { id: p.id, y: b, cost: along <= 4 ? Infinity : along + 2 * Math.abs(way[0] ? dy : dx) }; }).sort((a, b) => a.cost - b.cost)[0];
      if (next && next.cost < Infinity) {
        // One that is not in the window is brought in.
        const top = shore.h - shore.view - this.up;
        if (next.y < top + 60 || next.y > top + shore.view - 60) this.scroll(shore.h - shore.view - (next.y - shore.view / 2));
        this.orb(next.id)?.focus({ preventScroll: true });
      }
    } else if (e.key === 'Escape' && this.lit) this.light(undefined);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  // ---- the card of the one that is lit ----

  light(id: string | undefined): void {
    if (id === this.lit) return;
    const was = this.lit;
    this.lit = id;
    for (const one of [was, id]) { const f = one && this.frame(one); if (f) this.open(one, f, one === id); }
    this.plane.chosen = id;
    this.dress();
    this.card.hidden = !id;
    if (!id) return;
    this.tell();
    // The second press of a double one is for the place, also where the card came under the pointer.
    this.card.style.pointerEvents = 'none';
    clearTimeout(this.wakes);
    this.wakes = window.setTimeout(() => (this.card.style.pointerEvents = ''), 420);
  }
  private tell(): void {
    const id = this.lit!;
    const { world } = this;
    const p = this.stands(world.shownAs(id));
    const land = world.land;
    const spot = land?.at.get(id);
    if (!land || !spot) return this.light(undefined);
    const kept = world.carrier();
    const again = (go: () => void) => () => { this.plane.ease(go); this.tell(); };
    const row = (sign: string, cls = '', ...kids: (Node | string)[]): HTMLElement => { const r = el('div', `r ${cls}`.trim()); r.innerHTML = sign; const t = el('span', 't'); t.append(...kids); r.append(t); return r; };
    const strong = (t: string): HTMLElement => el('strong', '', t);
    const head = el('div', 'k');
    head.innerHTML = p.kind === 'private' ? SIGNS.private : p.kind === 'shared' ? SIGNS.shared : SIGNS.read;
    head.append(kindWord(p));
    const rows: HTMLElement[] = [];
    if (p.faces.length) {
      const faces = el('span', 'fs');
      for (const m of p.faces.slice(0, 5)) {
        const d = el('span', 'dot', m.picture ? '' : ([...m.name][0] ?? '?').toUpperCase());
        d.dataset.tint = tintOf(m.hue);
        d.title = m.ofName ? `${m.name || 'Somebody'}, ${botWords(m.ofName)}` : (m.name || 'a member');
        if (m.picture) d.style.backgroundImage = `url(${JSON.stringify(m.picture)})`;
        if (m.ofName) d.append(botSign(m.ofName));
        faces.append(d);
      }
      const names = p.faces.map((m) => (m.ofName ? `${m.name || 'Somebody'}, ${botWords(m.ofName)}` : m.name)).filter(Boolean);
      const all = p.people + (p.bots ?? 0);
      const more = all - Math.min(3, names.length);
      rows.push(row('', 'people', faces, names.length ? `${names.slice(0, 3).join(', ')}${more > 0 ? ` and ${more} more` : ''}` : countWords(p.people, p.bots ?? 0)));
    }
    if (p.call.length) {
      const join = press('Join call', () => this.host.call(id));
      const names = p.call.map((m) => m.name).filter(Boolean);
      const r = row(SIGNS.call, 'calling', strong('A call is open'), names.length ? ` · ${names.join(', ')}` : '');
      r.append(join);
      rows.push(r);
    }
    if (p.kind === 'private' && p.state !== 'sharing') rows.push(!kept || kept.here ? row(SIGNS.node, '', 'Only on your host, ', strong('this computer'), '. It is never sent.') : row(SIGNS.node, '', 'On your host, which is kept at ', strong(world.veils() ? 'a computer elsewhere' : kept.host), '. Not shared with anybody.'));
    const state = STATES[p.state];
    if (state) rows.push(row(state.sign, '', strong(state.word), ` · ${state.say}`));
    else if (p.order) rows.push(row(SIGNS.ok, '', strong('In order'), ' · your host has what the others have.'));
    const [open, near, far] = [press('Open', () => void this.plane.enter(id), 'fill', SIGNS.open), press('Nearer', again(() => world.stepPlace(id, -1, true)), '', SIGNS.near), press('Further', again(() => world.stepPlace(id, 1, true)), '', SIGNS.far)];
    open.dataset.go = 'yes';
    for (const [b, way] of [[near, -1], [far, 1]] as const) {
      b.dataset.step = String(way);
      b.disabled = !world.stepPlace(id, way);
      if (b.disabled) b.title = 'It is as far as it can go on this side';
    }
    const buttons = [open, near, far];
    if (p.kind === 'private' && world.carried(id, 'share')) buttons.push(press('Share…', () => this.over(id, { u: spot.u, t: 0.3 })));
    if (p.address) buttons.push(press('Copy the link', () => this.copy(p)));
    if (world.carried(id, 'delete')) buttons.push(press(p.kind === 'private' ? 'Remove…' : 'Leave…', () => this.leave(id), 'quiet'));
    const row2 = el('div', 'bt');
    row2.append(...buttons);
    const name = el('h3', '', p.name);
    name.id = 'land-name';
    // Who may say how it looks does so by a press on its name: one goes in, and the form stands over it.
    const source = split(id).source;
    const looks = p.kind !== 'examples' && mayLook(source);
    if (looks) {
      const b = el('button', 'named', p.name);
      b.type = 'button';
      b.title = 'Change how it looks';
      b.onclick = () => (void this.plane.enter(id), dressForm(source, (t) => this.host.say(t)));
      name.replaceChildren(b);
    }
    this.card.setAttribute('aria-labelledby', name.id);
    // What was pressed is pressed again: the focus stays on it.
    const had = document.activeElement instanceof HTMLElement && this.card.contains(document.activeElement) ? document.activeElement.textContent : undefined;
    const at = Math.round(this.up);
    const now = JSON.stringify([p, spot, kept, at, land.shore, looks, buttons.map((b) => [b.textContent, b.disabled])]);
    if (this.card.dataset.now !== now) {
      this.card.dataset.now = now;
      this.card.replaceChildren(head, name, ...(p.whatFor ? [el('p', '', p.whatFor)] : []), ...rows, row2);
      if (had) [...this.card.querySelectorAll('button')].find((b) => b.textContent === had)?.focus({ preventScroll: true });
    }
    this.beside(land.shore, boxOf(land.shore, spot, land.stays.find((x) => x.id === id)?.state));
  }
  /** Beside the place it is of, and never over it; where it covers as few others as can be. */
  private beside(s: Shore, b: Box): void {
    if (s.phone) return void (this.card.style.left = this.card.style.top = '');
    const [w, h] = [this.card.offsetWidth, this.card.offsetHeight];
    const top = this.host.nav() - (s.h - s.view) + this.up;
    const mid = Math.max(this.host.nav() + 8, Math.min(innerHeight - h - 8, b.y + top - h / 2));
    const x = Math.max(8, Math.min(innerWidth - w - 8, b.x - w / 2));
    const spots = [[b.right + 14, mid], [b.left - 14 - w, mid], [x, b.top + top - h - 12], [x, b.bottom + top + 12]].filter(([l, t]) => l >= 8 && l + w <= innerWidth - 8 && t >= this.host.nav() + 4 && t + h <= innerHeight - 4);
    const { stays, at } = this.world.land!;
    const covers = ([l, t]: number[]): number => stays.reduce((n, p) => { const o = boxOf(s, at.get(p.id)!, p.state); return n + Math.max(0, Math.min(l + w, o.right) - Math.max(l, o.left)) * Math.max(0, Math.min(t + h, o.bottom + top) - Math.max(t, o.top + top)); }, 0);
    const [l, t] = spots.sort((a, c) => covers(a) - covers(c))[0] ?? [b.x > s.w / 2 ? 8 : innerWidth - w - 8, mid];
    Object.assign(this.card.style, { left: `${Math.round(l)}px`, top: `${Math.round(t)}px` });
  }
  private copy(p: Seen): void {
    const url = appLink({ to: p.address });
    void navigator.clipboard.writeText(url).then(() => this.host.say('The link is copied. Whoever opens it is led into this place, and can join it.'), () => this.host.say(url));
  }

  // ---- one more place ----

  /** What it needs is asked for beside the button. */
  make(name: string, by: HTMLElement): void {
    this.light(undefined);
    this.asking?.remove();
    const it = this.world.makes().find((m) => m.name === name);
    if (!it) return;
    // What is on its way is said on the side where it will stand.
    document.documentElement.dataset.making = it.side;
    const box = (this.asking = el('div', 'edit land-ask'));
    const r = by.getBoundingClientRect();
    document.body.append(box);
    /** Beside the button on its side of the line, and whole in the window however small that is. */
    const settle = (): void => {
      const wide = Math.min(320, innerWidth - 24);
      const top = this.host.nav() + 8;
      box.style.cssText = `width:${wide}px;max-height:${innerHeight - top - 8}px;overflow-y:auto;left:${Math.max(12, Math.min(innerWidth - wide - 12, r.right - wide))}px`;
      const h = box.offsetHeight;
      const [over, under] = [r.top - 8 - h, r.bottom + 8];
      const fits = (y: number): boolean => y >= top && y + h <= innerHeight - 8;
      const y = (it.side === 'mine' ? [under, over] : [over, under]).find(fits) ?? Math.max(top, Math.min(innerHeight - 8 - h, over));
      box.style.top = `${y}px`;
    };
    // Also when the window changes: a phone that is turned has no room where the box stood.
    const turned = (): void => (box.isConnected ? settle() : removeEventListener('resize', turned));
    addEventListener('resize', turned);
    // What stands beside the name grows when it is opened: the box is put where it is whole again.
    const ask = (a: Ask): void => { box.replaceChildren(); this.host.ask(a, box, () => { box.remove(); this.look(); }); settle(); if (a.extra) new ResizeObserver(() => box.isConnected && settle()).observe(a.extra); };
    if (!it.kits.length) return ask(it.ask());
    // First what it begins with: nothing, or the kinds of things of a kit. What several share is seldom begun with nothing.
    const shut = (): void => { box.remove(); removeEventListener('pointerdown', away, true); };
    const away = (e: Event): void => { if (!(e.target instanceof Node && box.contains(e.target))) shut(); };
    const row = (key: string, sign: string, label: string, why: string, a: () => Ask): HTMLButtonElement => {
      const b = el('button', 'kit');
      b.type = 'button';
      b.dataset.kit = key;
      b.append(icon2(sign), el('b', '', label), el('span', '', why));
      b.onclick = () => { removeEventListener('pointerdown', away, true); ask(a()); };
      return b;
    };
    const kits = el('div', 'kits');
    const empty = row('', 'circle-dashed', 'Empty perspective', 'It begins with nothing.', () => it.ask());
    const more = it.kits.map((k) => row(k.key, k.icon, k.label, k.whatFor, () => k.ask()));
    kits.append(...(it.side === 'out' ? [...more, empty] : [empty, ...more]));
    box.append(el('span', 'what', it.label), kits);
    settle();
    box.onkeydown = (e) => { if (e.key !== 'Escape' || !box.contains(kits)) return; e.preventDefault(); e.stopPropagation(); shut(); by.focus(); };
    addEventListener('pointerdown', away, true);
    kits.querySelector('button')!.focus({ preventScroll: true });
  }

  // ---- the question at the line ----

  /** It was pulled over the line, or somebody pressed "Share": nothing is done before this is answered. */
  over(id: string, spot: Spot): void {
    const { world } = this;
    const p = world.seen(id);
    const back = (): void => { world.askAt(undefined); this.plane.loose([world.root, id]); this.plane.ease(() => {}); };
    this.light(undefined);
    if (p.side === 'mine') {
      const it = world.carried(id, 'share');
      if (!it) return this.ask({ head: `“${p.name}” can not be shared from here.`, say: ['This session may not do on your host what that takes: making a language for the perspective, and publishing it. Nothing was changed.'], options: [{ text: 'Put it back', run: back, back: true }] });
      const kept = world.carrier();
      const line = world.linking?.();
      return this.ask({
        extra: line?.el,
        head: `Share “${p.name}” with other people?`,
        say: [`Now only you can see it${kept && !kept.here ? `, and it is kept at ${kept.host}` : ', and it is only on your host'}. If you share it:`],
        list: ['everything in it goes to each person who joins, and stays on their hosts;', 'you can not take that back later;', 'it gets a link. Whoever has the link can join, so you choose who by whom you give it to.'],
        note: 'Your host does this in three steps: it makes a language for this perspective, publishes it, and then the perspective. That can take a minute, and until then the perspective is only yours.',
        options: [{ text: 'Share it', cls: 'fill', run: () => {
          world.wantAt('out', spot);
          world.askAt(id, spot);
          this.sending = true;
          const no = line?.missing() ?? it.send({});
          if (no) this.sending = false, this.host.say(no), back();
          else this.plane.sync();
        } }, { text: 'No, keep it only mine', run: back, back: true }],
      });
    }
    const near: Spot = { u: spot.u, t: 0.001 };
    this.ask({
      head: p.kind === 'examples' ? 'The examples are not yours.' : `“${p.name}” can not become only yours.`,
      say: [p.kind === 'examples' ? 'They are only there to be looked at, so they stay on the other side.' : `${p.people > 1 ? `${p.people} people have it on their hosts.` : 'It is shared, and others may have it on their hosts.'} Moving it to your side does not change that, so it stays on the shared side.`],
      options: [{ text: 'Keep it close', why: 'It stands at the front, as near as a shared perspective can be.', cls: 'fill', run: () => { world.askAt(undefined); this.plane.loose([world.root, id]); this.plane.ease(() => world.putPlace(id, near)); } }, { text: 'Put it back', run: back, back: true }],
    });
  }
  private leave(id: string): void {
    const p = this.world.seen(id);
    const it = this.world.carried(id, 'delete', () => this.look());
    if (!it) return;
    this.light(undefined);
    this.ask({
      head: p.kind === 'private' ? `Remove “${p.name}”?` : `Leave “${p.name}”?`,
      say: [p.kind === 'private' ? 'It is only on your host, so it is gone then, with everything in it. This can not be taken back.' : 'It is removed from your host. The others keep the perspective, and all you wrote in it. To come back you need its link.'],
      options: [{ text: p.kind === 'private' ? 'Remove it' : 'Leave it', cls: 'danger', run: () => { const no = it.send({}); if (no) this.host.say(no); } }, { text: 'No', run: () => {}, back: true }],
    });
  }
  private ask(q: { head: string; say: string[]; list?: string[]; /** Something to see and to change before the answer. */ extra?: HTMLElement; note?: string; options: { text: string; why?: string; cls?: string; back?: boolean; run: () => void }[] }): void {
    const box = el('dialog', 'trust land-question');
    const head = el('h3', '', q.head);
    head.id = 'land-question';
    box.setAttribute('aria-labelledby', head.id);
    const list = el('ul');
    list.append(...(q.list ?? []).map((t) => el('li', '', t)));
    const end = el('div', 'end');
    let done = false;
    const answer = (run: () => void) => () => { if (done) return; done = true; box.close(); box.remove(); run(); };
    for (const o of q.options) {
      const b = press(o.text, answer(o.run), o.cls);
      if (o.back) b.dataset.back = 'yes';
      end.append(b, ...(o.why ? [el('span', 'why', o.why)] : []));
    }
    // Esc is a no.
    const no = answer(q.options.find((o) => o.back)!.run);
    box.addEventListener('cancel', (e) => { e.preventDefault(); no(); });
    box.append(el('p', 'who', `${APP} asks`), head, ...q.say.map((t) => el('p', '', t)), ...(q.list ? [list] : []), ...(q.extra ? [q.extra] : []), ...(q.note ? [el('p', 'for', q.note)] : []), end);
    document.body.append(box);
    box.showModal();
    box.querySelector<HTMLElement>('[data-back]')?.focus();
  }
}
