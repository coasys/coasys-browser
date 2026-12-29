/**
 * The second mock-up: the home begins with me, and the shore moves. `?mock=me`, only in the build for the checks; the first round is
 * behind `&layout=a|b`, and Shift + B goes to its layout B. What is mine is one piece of land with the green line as its upper edge.
 *
 *   home      I stand on the line, my device beside me; the land is the one the page draws
 *   out       in a shared place: the land has gone down, but for a small hill at the lower right, and there I stand with my device
 *   mine      in a place of my own: the land has come up and is the ground of it, the line has gone out at the top; I stand in the same corner
 *   half      a press on me: the land comes up by about half, with me, my devices and my private places
 *   full      my private places: it goes on up, and what I was in stays as a strip above the line
 *
 * More for the pictures: `still` (nothing moves), `many=32`, `call`, `share` (my screen is shared), `away` (the host does not answer),
 * `zoom=left` (minus and plus at my left: tried, and not taken). The first drawings, with me at the upper right, are the commit before.
 */
import './me.css';
import './shore.css';
import { icon } from '../icon';
import { type Home, sigil, SIGNS } from '../home';
import { boxOf, lineAt, reserved, type Shore } from '../land';
import { tintOf } from '../look';
import { el } from '../panel';
import type { Plane } from '../plane';
import type { Look } from '../theme';
import type { Shown } from '../world';
import { faceOf, LAPTOP, many, ME, nodeTree, type Place, PLACES, treeOf } from './data';
import { mocked } from './hook';
import { pill } from './inside';
import { type Can, inner, onPhone, type Opened } from './mine';

interface Page { app: HTMLElement; stage: HTMLElement; plane: Plane; world: Shown; home: Home; look: Look; say(t: string): void; tell(): void; nav(): number; phone(): boolean }
/** The page itself, as the checks see it. */
const seen = () => (window as unknown as { browser?: { map: { show(id: string): void; ground(): { seat(id: string): { x: number; y: number } | undefined } } } }).browser?.map;
type Base = 'home' | 'out' | 'mine';
type Lift = '' | 'half' | 'full';
type Dev = 'host' | 'laptop' | 'phone' | 'browser';
interface Spot { x: number; y: number; d: number; words?: 'under' | 'right'; w?: number; off?: boolean }

/** The way into a place, in ms: longer than the 460 of today, for more is to be followed with the eyes. */
const WAY = 820;
/** So long the land needs to come up and to sink where one stays in the place. */
const RISE = 560;
/** How far below the top of the piece of land its line is, at the edges. */
const EDGE = 60;

export function mockShore({ stage, plane, world, home, look, say, tell, nav, phone }: Page): void {
  const q = new URLSearchParams(location.search);
  const root = document.documentElement;
  const all = [...PLACES, ...many(Number(q.get('many') ?? 0))];
  const own = all.filter((p) => !p.people);
  const asleep = LAPTOP.filter((p) => !p.people);
  const away = q.has('away');
  root.dataset.mock = 'me';
  root.dataset.shore = '';
  root.style.setProperty('--me-pic', `url("${ME.picture}")`);
  root.style.setProperty('--gap', '0px');
  root.style.setProperty('--reach', '99999px');
  root.style.setProperty('--way', `${WAY}ms`);
  root.style.setProperty('--rise', `${RISE}ms`);
  root.dataset.shZoom = q.get('zoom') === 'left' ? 'left' : 'up';
  root.toggleAttribute('data-still', q.has('still'));
  root.toggleAttribute('data-sh-away', away);
  mocked.enter = q.has('still') ? 1 : WAY;

  // ---- what the page reads from a node ----
  for (const p of all) world.hold(p.id, treeOf(p));
  world.hold('mock-host', nodeTree('host'));
  world.makes = () => ([['join', 'Join with a link', 'out', true], ['new', 'New place, only me', 'mine', false]] as const).map(([name, label, side, link]) => ({ name, label, side, link, kits: [], ask: () => { throw new Error('mock'); } }));
  home.make = () => say('Making and joining a place is as it is today. It is not part of the mock-up.');
  home.el.dataset.lit = 'yes';

  // ---- where one is ----
  let base: Base = 'home';
  let lift: Lift = '';
  /** While my screen is shared my places are a number, till I say that they may be seen. */
  let share = q.has('share');
  let shown = false;
  let open: Opened = '';
  let call = q.has('call');
  let list = false;
  const idOf = (path: string[]): string => (path[1] ?? '').split('|')[0];
  const baseOf = (path: string[]): Base => (path.length < 2 ? 'home' : own.some((p) => p.id === idOf(path)) ? 'mine' : 'out');
  /** Where one is, or is on the way to. */
  let here: string[] = [];
  const nameHere = (): string => all.find((p) => p.id === idOf(here))?.name ?? (base === 'home' ? 'Home' : 'Examples');
  const shoreNow = (): Shore => { if (!world.land) world.links(world.root); return world.land!.shore; };
  const scrolled = (): number => (home as unknown as { up: number }).up;
  const H = (): number => innerHeight;
  const W = (): number => innerWidth;
  /** Where the line of the home is in the window, at its edges. */
  const homeLine = (): number => { const s = shoreNow(); return nav() + s.line - (s.h - s.view) + scrolled(); };
  const field = (): number => (phone() ? 65 : 72);
  /** What the panel of a chosen thing takes away at the right: I stand beside it. */
  const east = (): number => parseFloat(root.style.getPropertyValue('--east')) || 0;
  /** The hill in the corner: the middle of its top, and how round it is. */
  const hill = (): { x: number; y: number; r: number } => (phone() ? { x: W() - 46, y: H() - 50, r: 74 } : { x: W() - east() - 70, y: H() - 52, r: 200 });
  const onHill = (x: number): number => { const h = hill(); return h.y + h.r - Math.sqrt(h.r ** 2 - (x - h.x) ** 2); };
  const callRow = (): number => (call ? (phone() ? 66 : 72) : 0);
  /** Where the line is now, at its edges. */
  function line(): number {
    if (lift === 'full') return nav() + callRow() + (phone() ? 66 : 92);
    if (lift === 'half') return phone() ? H() - 372 : Math.round(Math.min(H() * 0.5, H() - 392));
    return base === 'home' ? homeLine() : H() + bow() + 12;
  }
  const bow = (): number => shoreNow().bow;

  // ---- the land that moves ----
  const land = el('div', 'sh-land');
  const slab = el('div', 'sh-slab');
  /** The same ground behind the things of a place that is only mine. */
  const under = el('div', 'sh-under');
  const strip = el('button', 'sh-strip');
  strip.type = 'button';
  const grounds = [document.createElementNS('http://www.w3.org/2000/svg', 'svg'), document.createElementNS('http://www.w3.org/2000/svg', 'svg')];
  slab.append(grounds[0]);
  under.append(grounds[1]);
  land.append(slab);
  const mound = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  mound.setAttribute('class', 'sh-hill');
  stage.prepend(under);

  let drawn = '';
  function ground(): void {
    const s = shoreNow();
    const now = JSON.stringify([s, H()]);
    if (now === drawn) return;
    drawn = now;
    const [w, h] = [s.w, H() + s.ground + 400];
    const arc = (y: number, b: number): string => `M0 ${y.toFixed(1)}Q${w / 2} ${(y - 2 * b).toFixed(1)} ${w} ${y.toFixed(1)}`;
    grounds.forEach((svg, n) => {
      const id = `sh${n}`;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.setAttribute('class', 'sh-ground');
      svg.style.height = `${h}px`;
      const mine = `${arc(EDGE, s.bow)}L${w} ${EDGE + s.ground}L0 ${EDGE + s.ground}Z`;
      svg.innerHTML = `<defs><linearGradient id="${id}-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="g1"/><stop offset="1" class="g2"/></linearGradient><radialGradient id="${id}-l" cx=".5" cy="0" r=".9" gradientTransform="scale(1 .55)"><stop offset="0" class="lit"/><stop offset="1" class="none"/></radialGradient><linearGradient id="${id}-d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="g2"/><stop offset="1" class="g3"/></linearGradient><filter id="${id}-s" x="-10%" y="-300%" width="120%" height="700%"><feGaussianBlur stdDeviation="5"/></filter></defs>
        <rect class="deep" x="0" y="${EDGE + s.ground - 1}" width="${w}" height="${H()}" fill="url(#${id}-d)"/><path class="top" d="${mine}" fill="url(#${id}-g)"/><path class="top" d="${mine}" fill="url(#${id}-l)"/>
        ${[0.36, 0.7, 1.15, 1.7, 2.3].map((k) => `<path class="far" d="${arc(EDGE + s.ground * k, s.bow * (1 + k * 1.4))}" opacity=".45"/>`).join('')}
        <path class="glow" d="${arc(EDGE, s.bow)}" filter="url(#${id}-s)"/><path class="line" d="${arc(EDGE, s.bow)}"/>`;
    });
  }

  /** What stays of the land in a place. The land that sinks lies over it, and so uncovers it. */
  function rise(): void {
    const { x, y, r } = hill();
    const w = Math.ceil(Math.sqrt(Math.max(0, r ** 2 - (r - (H() - y) - 14) ** 2)));
    const right = Math.ceil(W() - east() - x);
    const [vw, vh] = [w + right, H() - y + 40];
    mound.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    Object.assign(mound.style, { width: `${vw}px`, height: `${vh}px`, right: `${east()}px` });
    const top = 26;
    const at = (dx: number): number => top + r - Math.sqrt(Math.max(0, r ** 2 - dx ** 2));
    const d = `M0 ${at(w)}A${r} ${r} 0 0 1 ${vw} ${at(right)}`;
    mound.innerHTML = `<defs><linearGradient id="shh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="g1"/><stop offset="1" class="g2"/></linearGradient><filter id="shb" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="4"/></filter></defs><path class="mass" fill="url(#shh)" d="${d}V${vh}H0Z"/><path class="glow" d="${d}" filter="url(#shb)"/><path class="line" d="${d}"/>`;
  }

  // ---- my places on it ----
  const orbs = new Map<string, HTMLElement>();
  for (const p of [...own, ...asleep]) {
    const e = el('div', 'onland sh-place');
    Object.assign(e.dataset, { kind: 'private', tint: tintOf(p.hue), tier: 'near', side: 'mine', id: p.id });
    const orb = el('button', 'orb');
    orb.setAttribute('type', 'button');
    orb.setAttribute('aria-label', `${p.name}, only me`);
    const inside = el('div', 'inner');
    inside.innerHTML = sigil(p.name);
    orb.append(inside);
    const tag = el('div', 'under-it');
    const kind = el('span', 'kind');
    kind.innerHTML = SIGNS.private;
    kind.append(el('em', '', 'Only me'));
    tag.append(el('b', '', p.name), kind, el('span', 'for', p.what));
    e.append(orb, tag);
    if (asleep.includes(p)) e.dataset.faint = '';
    orb.onclick = (ev) => {
      ev.stopPropagation();
      if (asleep.includes(p)) return say(`“${p.name}” is on Laptop, which is asleep or off.`);
      go([world.root, `${p.id}|`]);
    };
    orbs.set(p.id, e);
    slab.append(e);
  }
  const heads = { title: el('button', 'sh-head title'), host: el('div', 'sh-head'), laptop: el('div', 'sh-head'), more: el('button', 'sh-head more'), fresh: pill('New place, only me', () => home.make?.('new', undefined as never), 'sh-new', 'plus'), app: pill('This app', () => show('app'), 'sh-this', 'gear') };
  heads.title.append(el('span', '', 'My private places'), icon('caret-right'));
  heads.host.append(icon('hard-drives'), el('span', '', 'On dev.ad4m.dev'));
  heads.laptop.append(icon('laptop'), el('span', '', 'On Laptop, asleep or off'));
  heads.title.onclick = (e) => { e.stopPropagation(); if (share) shown = true; setLift(lift === 'full' ? 'half' : 'full'); };
  heads.more.onclick = (e) => { e.stopPropagation(); setLift('full'); };
  heads.fresh.addEventListener('click', (e) => e.stopPropagation());
  heads.app.addEventListener('click', (e) => e.stopPropagation());
  const hid = el('div', 'sh-hid');
  hid.append(icon('monitor-arrow-up'), el('p', '', `${own.length + asleep.length} places. You share your screen, so their names stay hidden.`), pill('Show them', () => { shown = true; paint(); }, 'small'));
  slab.append(...Object.values(heads), hid);

  type Seat = { x: number; y: number; d: number } | undefined;
  /** Where each of my places stands on the piece of land, from its line at the edges. */
  function seats(): { at: Map<string, Seat>; head: Record<keyof typeof heads, [number, number] | undefined>; left: number } {
    const at = new Map<string, Seat>();
    const head: Record<keyof typeof heads, [number, number] | undefined> = { title: undefined, host: undefined, laptop: undefined, more: undefined, fresh: undefined, app: undefined };
    const w = W();
    const small = phone();
    if (!lift) {
      const s = shoreNow();
      for (const p of own) { const spot = world.land!.at.get(`${p.id}|`); if (spot) { const b = boxOf(s, spot); at.set(p.id, { x: b.x, y: b.y - s.line, d: b.d }); orbs.get(p.id)!.style.setProperty('--wide', `${Math.round(b.w)}px`); } }
      return { at, head, left: 0 };
    }
    const room = H() - line();
    const full = lift === 'full';
    if (!full) {
      const y0 = small ? 106 : 128;
      const cell = small ? w / 4 : 160;
      const d = small ? 60 : 100;
      const cols = small ? 3 : Math.max(1, Math.min(own.length, Math.floor((Math.min(w - 80, 1100) - cell - 40) / cell)));
      const x0 = small ? 0 : (w - (cols + 1) * cell - 40) / 2;
      const pad = small ? 14 : 22;
      const n = own.length > cols ? cols - 1 : own.length;
      const y = y0 + (small ? 50 : 62) + d / 2;
      own.slice(0, n).forEach((p, i) => at.set(p.id, { x: x0 + (i + 0.5) * cell, y, d }));
      if (n < own.length) head.more = [x0 + (n + 0.5) * cell, y];
      const next = x0 + cols * cell + (small ? 0 : 40);
      asleep.slice(0, 1).forEach((p) => at.set(p.id, { x: next + cell / 2, y, d }));
      head.title = [x0 + pad, y0];
      head.host = [x0 + pad, y0 + (small ? 32 : 38)];
      head.laptop = [next + (small ? 2 : pad), y0 + (small ? 32 : 38)];
      head.fresh = small ? [w - 14, y0] : [next + cell - 6, y0];
      head.app = [small ? 14 : 24, room - (small ? 30 : 36)];
      return { at, head, left: own.length - n };
    }
    const y0 = small ? 96 : 104;
    const [cell, high, d] = small ? (own.length > 6 ? [w / 4, 104, 60] : [w / 3, 126, 76]) : own.length > 6 ? [156, 176, 100] : [180, 220, 130];
    const pad = small ? 14 : Math.max(40, (w - 1180) / 2);
    const most = Math.max(1, Math.floor((w - 2 * pad - cell - 50) / cell));
    const rows0 = Math.max(1, Math.floor((room - y0 - 90) / high));
    const cols0 = Math.min(most, Math.max(own.length > most * rows0 ? most : Math.ceil(own.length / rows0), Math.min(own.length, 4)));
    const total = small ? w - 2 * pad : cols0 * cell + 50 + Math.max(cell, 180);
    const x0 = small ? pad : (w - total) / 2;
    head.title = [x0, y0];
    head.fresh = small ? [w - 14, y0] : [x0 + total, y0];
    let hidden = 0;
    const block = (ps: Place[], x: number, y: number, cols: number, rows: number): void => ps.forEach((p, i) => {
      if (i >= cols * rows - (ps.length > cols * rows ? 1 : 0)) { hidden++; head.more = [x + ((cols - 0.5) * cell), y + (rows - 0.5) * high]; return; }
      at.set(p.id, { x: x + ((i % cols) + 0.5) * cell, y: y + Math.floor(i / cols) * high + d / 2 + 8, d });
    });
    if (small) {
      const cols = own.length > 6 ? 4 : 3;
      const rows = Math.min(Math.ceil(own.length / cols), Math.max(1, Math.floor((room - y0 - 76 - high - 54) / high)));
      head.host = [pad, y0 + 38];
      block(own, 0, y0 + 56, cols, rows);
      const next = y0 + 56 + rows * high + 6;
      head.laptop = [pad, next];
      block(asleep, 0, next + 16, cols, 1);
    } else {
      head.host = [x0, y0 + 48];
      block(own, x0 - 10, y0 + 70, cols0, rows0);
      const next = x0 + cols0 * cell + 50;
      head.laptop = [next, y0 + 48];
      block(asleep, next - 10, y0 + 70, 1, rows0);
    }
    return { at, head, left: hidden };
  }

  // ---- me and my devices: one of each, wherever they are ----
  const me = el('button', 'me-orb sh-me');
  me.type = 'button';
  me.dataset.who = 'yes';
  const ring = el('span', 'ring');
  ring.style.backgroundImage = `url("${ME.picture}")`;
  const said = el('span', 'words');
  me.append(ring, said);
  const devs = Object.fromEntries((['host', 'laptop', 'phone', 'browser'] as Dev[]).map((n) => {
    const e = el('div', 'me-node sh-dev');
    e.dataset.n = n;
    const b = el('button', 'ring');
    b.setAttribute('type', 'button');
    b.append(icon({ host: 'hard-drives', laptop: 'laptop', phone: 'device-mobile', browser: 'browser' }[n]), el('i', 'state'));
    b.onclick = (ev) => { ev.stopPropagation(); if (n === 'phone') onPhone(can(), 'add'); else show(n === 'browser' ? 'me' : n); };
    const [name, sub] = { host: ['dev.ad4m.dev', away ? 'Doesn’t answer' : 'Connected'], laptop: ['Laptop', 'Asleep or off'], phone: ['Phone', phone() ? 'Master key' : 'Has your master key'], browser: ['This browser', 'You are here'] }[n];
    b.setAttribute('aria-label', `${name}. ${sub}`);
    const w = el('div', 'words');
    w.append(el('b', '', name), el('span', '', sub));
    e.append(b, w);
    e.dataset.tone = n === 'host' ? (away ? 'bad' : 'lit') : '';
    e.dataset.can = n === 'laptop' ? 'asleep' : n === 'phone' ? 'never' : 'yes';
    if (n === 'host') e.toggleAttribute('data-linked', !away);
    return [n, e];
  })) as unknown as Record<Dev, HTMLElement>;
  me.onclick = (e) => { e.stopPropagation(); if (!small()) show('me'); };

  /** At home, with the line out of the window: then I am in the corner too. */
  const gone = (): boolean => base === 'home' && (list || homeLine() > H() - 24);
  const small = (): boolean => !lift && (base !== 'home' || gone());
  function spots(): { me: Spot } & Record<Dev, Spot> {
    const w = W();
    const p = phone();
    const L = line();
    const off = (at: Spot): Spot => ({ ...at, d: Math.min(at.d, 20), off: true });
    if (small()) {
      const h = hill();
      const c: Spot = p ? { x: h.x - 6, y: h.y, d: 46 } : { x: h.x - 22, y: onHill(h.x - 22), d: 56 };
      const x = p ? h.x + 20 : h.x + 34;
      return { me: c, host: { x, y: onHill(x) + (p ? 10 : 0), d: p ? 24 : 32 }, laptop: off({ ...c, x }), phone: off(c), browser: off({ ...c, x }) };
    }
    const mid = w / 2;
    const at = lineAt(shoreNow(), mid) - shoreNow().line + L;
    const beside = (dx: number): number => lineAt(shoreNow(), mid + dx) - shoreNow().line + L;
    if (lift === 'half') {
      const one = (dx: number, d: number, wide: number): Spot => ({ x: mid + dx, y: beside(dx), d, words: 'under', w: wide });
      if (p) return { me: one(0, 66, 150), host: one(122, 42, 104), laptop: one(-122, 42, 104), phone: off(one(-122, 20, 0)), browser: off(one(122, 20, 0)) };
      return { me: one(0, 92, 220), host: one(150, 50, 130), laptop: one(-150, 50, 130), browser: one(300, 42, 130), phone: one(-300, 42, 150) };
    }
    const m: Spot = { x: mid, y: at, d: p ? 62 : 78, words: 'under', w: 170 };
    if (p) return { me: m, host: { x: mid + 28, y: at + 20, d: 30 }, laptop: off(m), phone: off(m), browser: off(m) };
    return { me: m, host: { x: mid + 108, y: beside(108), d: 42, words: 'under', w: 116 }, laptop: { x: mid - 108, y: beside(108), d: 42, words: 'under', w: 116 }, phone: off(m), browser: off(m) };
  }
  function put(e: HTMLElement, at: Spot): void {
    e.style.left = `${at.x}px`;
    e.style.top = `${at.y}px`;
    e.style.setProperty('--d', `${at.d}px`);
    e.style.setProperty('--w', `${at.w ?? 0}px`);
    e.dataset.words = at.words ?? 'none';
    e.toggleAttribute('data-off', Boolean(at.off));
  }

  // ---- the lower right ----
  const corner = el('button', 'sh-corner');
  corner.type = 'button';
  const seat = el('i', 'socket');
  seat.append(icon('caret-down'));
  corner.append(seat);
  /** What a pointer that rests there is told, and what is said without one when my device does not answer. */
  const tip = el('div', 'sh-tip');
  const peek = (on: boolean): void => { root.dataset.shPeek = on && small() && !sail ? 'yes' : ''; };
  corner.onpointerenter = (e) => e.pointerType === 'mouse' && peek(true);
  corner.onpointerleave = () => peek(false);
  corner.onfocus = () => corner.matches(':focus-visible') && peek(true);
  corner.onblur = () => peek(false);

  // ---- the line one writes in, and the row of a call: as they are being built, drawn here ----
  const ask = el('form', 'sh-ask');
  const to = el('div', 'ask-to');
  const input = el('input');
  let who: 'chat' | 'agent' = 'chat';
  const toWhom = (): void => {
    [...to.children].forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.to === who)));
    input.placeholder = phone() ? (who === 'agent' ? 'Ask' : 'Write') : who === 'agent' ? 'Ask the agent' : base === 'mine' ? 'Write a note to yourself' : `Write to ${nameHere()}`;
  };
  for (const [k, sign, text] of [['chat', 'chat-circle', 'Chat'], ['agent', 'sparkle', 'Agent']] as const) { const b = el('button'); b.type = 'button'; b.dataset.to = k; b.append(icon(sign), el('span', '', text)); b.onclick = () => { who = k; toWhom(); }; to.append(b); }
  const plus = el('button', 'plus');
  plus.type = 'button';
  plus.setAttribute('aria-label', 'Make something');
  plus.append(icon('plus'));
  const send = el('button', 'send');
  send.append(icon('arrow-up'));
  send.setAttribute('aria-label', 'Send');
  input.setAttribute('aria-label', 'What you want to say');
  ask.append(plus, to, input, el('kbd', '', '/'), send);
  ask.onsubmit = (e) => { e.preventDefault(); if (input.value) say('Nothing is sent from the mock-up.'); input.value = ''; };
  // On a phone whoever writes has all of the lower edge for it, and I am out of the way.
  input.onfocus = () => { root.dataset.shWrites = 'yes'; if (phone() && lift) setLift(''); };
  input.onblur = () => { root.dataset.shWrites = ''; };
  const calls = el('div', 'sh-call');
  calls.setAttribute('role', 'toolbar');
  calls.setAttribute('aria-label', 'Your call in Garden plan');
  const mine = el('span', 'who');
  mine.style.backgroundImage = `url("${ME.picture}")`;
  calls.append(mine, ...['microphone', 'video-camera', 'monitor-arrow-up', 'text-aa', 'dots-three'].map((n) => { const b = el('button'); b.type = 'button'; b.append(icon(n)); if (n === 'monitor-arrow-up') { b.dataset.share = ''; b.setAttribute('aria-label', 'Share my screen'); } b.onclick = () => (n === 'monitor-arrow-up' ? setShare(!share) : say('The call is drawn. It is not part of the mock-up.')); return b; }));
  const end = el('button', 'end');
  end.type = 'button';
  end.setAttribute('aria-label', 'Leave the call');
  end.append(icon('phone-x'));
  end.onclick = () => setCall(false);
  calls.append(end);
  const setCall = (on: boolean): void => { call = on; if (!on) share = false; paint(); tell(); };
  function setShare(on: boolean): void { share = on; shown = false; paint(); say(on ? 'You share your screen. This is only drawn.' : 'You no longer share your screen.'); }
  /** Who is in the call stands at what they look at, as on the page. */
  const crowd = el('div', 'sh-crowd');
  const there = ([['Tomas', 3], ['Noor', 9], ['Lev', 15]] as const).map(([name, n]) => { const f = el('i'); f.title = name; f.style.backgroundImage = `url("${faceOf(name)}")`; crowd.append(f); return [f, `g${n}`] as const; });
  function stand(): void { for (const [f, id] of there) { const s = call && base === 'out' && !plane.moving ? seen()?.ground().seat(id) : undefined; f.hidden = !s; if (s) f.style.translate = `${s.x}px ${s.y}px`; } }
  mocked.call = () => (base === 'out' && idOf(plane.currentPath) !== '~examples' ? { label: call ? 'In a call' : 'Call', live: call, mine: call } : null);

  const level = el('div', 'me-level sh-level');
  document.body.append(crowd, mound, strip, land, ask, calls, ...Object.values(devs), me, corner, tip, level);

  // ---- what is opened of it ----
  const can = (): Can => ({ open: show, say, look, again: () => fillLevel(), away, host: level.classList.contains('on') ? level : document.body });
  let from: HTMLElement = me;
  function fillLevel(): void {
    const y = level.querySelector('.me-cols')?.scrollTop ?? 0;
    const bar = el('div', 'sh-out');
    bar.append(pill('Back', () => show(''), '', 'arrow-left'), el('span', '', base === 'home' ? 'to Home' : lift ? 'to my side' : `to ${nameHere()}`));
    level.replaceChildren(bar, inner(open, can()));
    level.querySelector('.me-cols')!.scrollTop = y;
  }
  /** What one was in before, so that one way back leads there. */
  let before: Opened = '';
  function show(what: Opened): void {
    if (!what && before && open) { what = before; before = ''; } else if (what && open && what !== open) before = open === 'app' ? '' : open;
    else if (!what) before = '';
    const fresh = !open;
    open = what;
    document.querySelector('body > .sh-over')?.remove();
    if (what) {
      if (fresh) {
        from = what === 'host' || what === 'laptop' ? devs[what] : what === 'app' ? heads.app : me;
        const r = (from.querySelector('.ring') ?? from).getBoundingClientRect();
        level.style.setProperty('--x', `${r.x + r.width / 2}px`);
        level.style.setProperty('--y', `${r.y + r.height / 2 - nav()}px`);
        level.style.top = `${nav()}px`;
        level.classList.remove('on');
        void level.offsetWidth;
      }
      fillLevel();
      level.querySelector('.me-cols')!.scrollTop = 0;
      level.classList.add('on');
    } else level.classList.remove('on');
    paint();
    tell();
  }

  // ---- all of it ----
  let sail: '' | 'out' | 'mine' | 'through' | 'down' = '';
  let timer = 0;
  /** My places are put where the home has them, though one is not there yet. */
  let homely = false;
  const jump = (f: () => void): void => { root.setAttribute('data-sh-now', ''); f(); void land.offsetWidth; void me.offsetWidth; getComputedStyle(slab).translate; getComputedStyle(me).left; root.removeAttribute('data-sh-now'); };
  function paint(): void {
    ground();
    const L = line();
    Object.assign(root.dataset, { shBase: base, shLift: lift, shShare: share && !shown ? 'yes' : '', shSharing: share ? 'yes' : '', shSmall: small() ? 'yes' : 'no', shOpen: open, shSail: sail, mockOpen: open, mockSize: 'small', mockLink: 'on', mockId: 'yes', mockLayout: 'shore', shCall: call ? 'yes' : '', shAsk: base !== 'home' && lift !== 'full' ? 'yes' : '' });
    root.toggleAttribute('data-strip', call);
    slab.style.translate = `0 ${(sail === 'through' ? -EDGE - 80 : L - EDGE).toFixed(1)}px`;
    under.style.translate = `0 ${((base === 'mine' ? -EDGE - 60 : homeLine() - EDGE)).toFixed(1)}px`;
    rise();
    // The line one writes in belongs to the place: the land takes it up with it.
    const over = (phone() ? 33 : 46) + 14;
    ask.style.bottom = `${lift ? Math.min(H() - nav() - callRow() - 60, H() - (L - bow()) + over) : phone() ? 0 : 12}px`;
    const { at, head, left } = seats();
    // Gone down with the land they stay where they stood on it.
    if (lift || base === 'home' || homely) for (const [id, e] of orbs) {
      const s = at.get(id);
      e.toggleAttribute('data-gone', !s);
      if (!s) continue;
      e.style.left = `${s.x}px`;
      e.style.top = `${s.y + EDGE}px`;
      e.style.setProperty('--d', `${s.d}px`);
      if (lift) e.style.setProperty('--wide', `${Math.round(Math.max(phone() ? 88 : 126, s.d * 1.3))}px`);
    }
    if (lift || base === 'home') for (const [k, e] of Object.entries(heads) as [keyof typeof heads, HTMLElement][]) {
      const s = head[k];
      e.toggleAttribute('data-gone', !s);
      if (s) Object.assign(e.style, { left: `${s[0]}px`, top: `${s[1] + EDGE}px` });
    }
    if (lift) Object.assign(hid.style, { top: `${(head.host?.[1] ?? 0) + EDGE + (phone() ? 34 : 50)}px` });
    heads.more.textContent = `+${left}`;
    heads.more.setAttribute('aria-label', `${left} more`);
    const sp = spots();
    put(me, sp.me);
    for (const k of Object.keys(devs) as Dev[]) put(devs[k], sp[k]);
    said.replaceChildren(el('b', '', ME.name), ...(lift === 'half' ? [el('span', '', phone() ? 'You' : 'You: picture, devices, keys')] : phone() ? [el('span', '', away ? 'dev.ad4m.dev · doesn’t answer' : 'dev.ad4m.dev · connected')] : []));
    me.setAttribute('aria-label', `${ME.name}: your picture, devices and keys`);
    me.tabIndex = small() ? -1 : 0;
    corner.setAttribute('aria-label', lift ? 'Let my side sink' : base === 'home' ? 'Back to me' : share ? 'My side (M)' : `My side: ${ME.name}, on dev.ad4m.dev, ${away ? 'which doesn’t answer' : 'connected'} (M)`);
    corner.setAttribute('aria-expanded', String(Boolean(lift)));
    const state = el('span', '', away ? 'dev.ad4m.dev doesn’t answer' : 'dev.ad4m.dev, connected');
    state.prepend(el('i', 'state'));
    tip.replaceChildren(...(share ? [el('b', '', 'My side')] : [el('b', '', ME.name), state]));
    strip.replaceChildren(icon('arrow-up'), el('span', '', phone() ? 'Back' : `Back to ${nameHere()}`));
    strip.style.top = `${nav()}px`;
    strip.style.height = `${lift === 'full' ? L - nav() : 0}px`;
    strip.style.setProperty('--row', `${callRow()}px`);
    strip.setAttribute('aria-label', `Back to ${nameHere()}`);
    strip.tabIndex = lift === 'full' ? 0 : -1;
    heads.laptop.querySelector('span')!.textContent = phone() && lift !== 'full' ? 'On Laptop' : 'On Laptop, asleep or off';
    heads.title.querySelector('we-icon')!.setAttribute('name', lift === 'full' ? 'caret-left' : 'caret-right');
    toWhom();
    stand();
  }
  /** What was on its way is there. */
  function rest(): void {
    sail = '';
    if (base !== 'home' || lift) root.dataset.shSail = '';
    jump(paint);
    // The map is drawn a moment later, and only then says where its things are.
    for (const ms of [300, 900]) setTimeout(stand, ms);
  }
  /** One goes to another place: from here on all of it moves together, for as long as the camera does. */
  function leave(path: string[]): void {
    const next = baseOf(path);
    here = path;
    const was = base;
    clearTimeout(timer);
    peek(false);
    root.dataset.shHaste = '';
    if (next === was && !lift) return;
    if (lift && next !== 'home') {
      // From my side straight into a place: into one of my own the land goes on up, into a shared one it goes down.
      sail = next === 'mine' ? 'through' : 'out';
    } else {
      sail = next === 'home' ? (was === 'mine' && !lift ? 'mine' : 'out') : next;
      // It begins exactly where the home has it, or ends there.
      if (!lift) jump(() => { homely = true; paint(); homely = false; });
    }
    base = next;
    lift = '';
    shown = false;
    if (open) { open = ''; level.classList.remove('on'); }
    paint();
    timer = window.setTimeout(rest, q.has('still') ? 0 : WAY + 40);
  }
  const go = (path: string[]): void => {
    // The same place again: only my side goes.
    if (path.at(-1) === plane.current) return setLift('');
    void plane.go(path);
  };
  function setLift(to: Lift): void {
    if (to === lift || (to && base === 'home') || (to && sail && sail !== 'down')) return;
    clearTimeout(timer);
    peek(false);
    const was = lift;
    const turned = sail === 'down';
    sail = '';
    root.dataset.shHaste = 'yes';
    // It begins with the land under the lower edge and with me where I stand in the corner.
    if (!was && !turned) jump(() => {
      const c = spots();
      const L = line();
      lift = to;
      paint();
      slab.style.translate = `0 ${L - EDGE}px`;
      put(me, c.me);
      for (const k of Object.keys(devs) as Dev[]) put(devs[k], c[k]);
      ask.style.bottom = phone() ? '0px' : '12px';
    });
    lift = to;
    if (!to) sail = 'down', shown = false;
    paint();
    timer = window.setTimeout(rest, q.has('still') ? 0 : RISE + 40);
    tell();
  }
  strip.onclick = () => setLift('');
  corner.onclick = () => { if (base === 'home') toShore(); else setLift(lift ? '' : 'half'); };
  /** At home the line, and I with it, may be scrolled out of the window: then this leads back to it. */
  function toShore(): void {
    if (list) return void document.querySelector<HTMLElement>('.bar [data-mode="data"]')?.click();
    const h = home as unknown as { up: number; scroll(to: number): void };
    const [a, t0] = [h.up, performance.now()];
    const step = (): void => { const p = Math.min(1, (performance.now() - t0) / 420); h.scroll(a * (1 - p) ** 3); if (p < 1) requestAnimationFrame(step); };
    step();
  }

  // ---- a finger, and a press on the place above ----
  // A finger: up from the lower edge brings it, up again my places, down lets it sink.
  let pull: { x: number; y: number; from: string } | undefined;
  addEventListener('pointerdown', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (lift === 'half' && !open && t && !t.closest('.sh-slab, .sh-corner, .sh-me, .sh-dev, .sh-ask, .sh-call, .sh-over, .bar')) { setLift(''); swallow = Date.now() + 500; e.preventDefault(); e.stopPropagation(); return; }
    pull = e.pointerType === 'mouse' || open ? undefined : t?.closest('.sh-slab, .sh-me, .sh-dev') && lift ? { x: e.clientX, y: e.clientY, from: 'land' } : !lift && base !== 'home' && e.clientY > H() - field() - 14 ? { x: e.clientX, y: e.clientY, from: 'edge' } : undefined;
  }, true);
  const pulled = (x: number, y: number): void => {
    if (!pull) return;
    const [dx, dy] = [x - pull.x, y - pull.y];
    if (Math.abs(dy) < 34 || Math.abs(dy) < Math.abs(dx) * 1.4) return;
    const was = pull;
    pull = undefined;
    if (was.from === 'edge' && dy < 0) input.blur(), setLift('half');
    else if (was.from === 'land') setLift(dy < 0 ? 'full' : lift === 'full' ? 'half' : '');
    swallow = Date.now() + 350;
  };
  let swallow = 0;
  addEventListener('touchmove', (e) => { const t = e.touches[0]; pulled(t.clientX, t.clientY); }, { passive: true });
  addEventListener('click', (e) => { if (Date.now() < swallow) e.preventDefault(), e.stopPropagation(), (swallow = 0); }, true);

  addEventListener('keydown', (e) => {
    const typing = e.composedPath().some((n) => n instanceof HTMLElement && (/^(input|textarea|select)$/i.test(n.tagName) || n.isContentEditable));
    const stop = (): void => { e.preventDefault(); e.stopImmediatePropagation(); };
    const box = document.querySelector('.sh-over');
    if (e.key === 'Escape' && (box || open || lift || typing)) {
      stop();
      if (box) box.remove(); else if (open) show(''); else if (typing) (e.target as HTMLElement).blur(); else setLift(lift === 'full' ? 'half' : '');
      return;
    }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'B' && e.shiftKey) { stop(); location.search = '?mock=me&layout=b&scene=4'; }
    else if (e.key === 'm') { stop(); if (open) show(''); else if (base === 'home') { if (gone()) toShore(); else show('me'); } else setLift(lift ? '' : 'half'); }
    else if (e.key === '/' && base !== 'home' && lift !== 'full') { stop(); input.focus(); }
  }, true);

  // ---- with the page ----
  plane.listeners.bound.add(leave);
  let sure = '';
  plane.listeners.path.add((path) => { const b = baseOf(path); if (b !== base) leave(path); toWhom(); });
  const again = (): void => { list = world.modeOf(world.root) !== 'data'; if (!plane.moving && !sail) { const now = JSON.stringify([shoreNow(), scrolled(), list, base, lift, small(), east()]); if (now !== sure) { const was = root.dataset.shSmall; sure = now; if (was === (small() ? 'yes' : 'no')) jump(paint); else paint(); } } stand(); };
  plane.listeners.states.add(again);
  plane.listeners.camera.add(again);
  // The page takes the room of its own call's row away, where it knows of no call.
  new MutationObserver(() => { if (root.hasAttribute('data-strip') !== call) root.toggleAttribute('data-strip', call); }).observe(root, { attributes: true, attributeFilter: ['data-strip'] });
  // With the panel of a chosen thing I go to its left, and back.
  let beside = 0;
  new MutationObserver(() => { if (east() !== beside) { beside = east(); root.dataset.shHaste = 'yes'; if (!sail) paint(); } }).observe(root, { attributes: true, attributeFilter: ['style'] });
  addEventListener('resize', () => setTimeout(() => { drawn = ''; sure = ''; again(); }, 60));

  reserved.gap = 178;
  reserved.rects = (s) => {
    const mid = s.w / 2;
    const at = (dx: number): number => lineAt(s, mid + dx);
    const box = (dx: number, half: number, up: number, down: number) => ({ left: mid + dx - half, right: mid + dx + half, top: at(dx) - up, bottom: at(dx) + down });
    return s.phone ? [box(0, 36, 40, 36), box(0, 92, 0, 74)] : [box(0, 46, 48, 66), box(108, 64, 28, 62), box(-108, 64, 28, 62)];
  };
  mocked.me = () => ME;
  mocked.crumb = () => (open === 'me' ? ME.name : open === 'host' ? 'dev.ad4m.dev' : open === 'laptop' ? 'Laptop' : open === 'app' ? 'This app' : lift === 'full' ? 'My private places' : '');
  mocked.press = { me: () => undefined, gear: () => undefined, out: () => { const had = Boolean(open) || Boolean(lift); if (open) before = '', show(''); if (lift && plane.currentPath.length > 1) setLift(''); return had; } };
  world.connect(all.map((p) => p.id), ['mock-host'], '');
  world.links(world.root);
  jump(paint);
  tell();
  Object.assign(window, { mock: { go, show, setLift, setCall, setShare, choose: (id: string) => (window as unknown as { browser: { hands: { choosing(id: string): void } } }).browser.hands.choosing(id), phone: (w: string) => onPhone(can(), w), get state() { return { base, lift, share, open, call, sail, small: small() }; } } });
}
