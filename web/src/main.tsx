import '@we/tokens/css';
import '@we/tokens/css/fonts';
import '@we/themes';
import '@we/components/styles';
import '@we/block-solid/styles';
import '@we/primitives';
import './plane.css';
import './agent.css';

import { injectDSInteropStyles } from '@we-src/dsInterop';

import mark from './mark.svg?raw';
import { addPort, engine, engineCosts, pokeAll, send, trust, hold, missingFunctions, mountView, refused } from './engine';
import { TemplateGraph, TreeCanvas, treeCost } from './graph';
import { handWorld } from './hand';
import { coded, EXAMPLES, split } from './levels';
import { CHECKS } from './build';
import { Calls, type Media, type MediaSession } from './call';
import { Hands } from './hands';
import { door } from './ad4m/door';
import type { Ad4mSpaces } from './ad4m/spaces';
import { traffic, trial } from './ad4m/reader';
import { calibrate, motions, screenInterval, stats } from './meter';
import { Ground, Hints, Horizon, Mine, Rail, sizes } from './chrome';
import { allowed, arranging, el, Panel } from './panel';
import { tintOf } from './look';
import { hueOf, plainly } from './names';
import { Look } from './theme';
import { textOf } from './tree';
import { Plane, type World } from './plane';
import { MACHINES, sheets } from './mount';
import { provide } from './renderer';
import { MachineSource } from './machine';
import { fakeMachine } from './machine/fake';
import { change, DnaPages, install } from './dna-page';
import { AgentPanel, type Spot } from './agent/panel';
import { Preview } from './preview';
import { Side } from './side';
import { Tray } from './tray';
import { type Mode, Shown } from './world';

const q = new URLSearchParams(location.search);
const num = (name: string, fallback: number) => (q.has(name) ? Number(q.get(name)) : fallback);

injectDSInteropStyles();
provide('TreeCanvas', TreeCanvas);
provide('GraphView', TemplateGraph);

// `?cards=0`: things without the views for their kind, to measure what these cost.
const world = await Shown.load(num('copies', 0), q.get('cards') !== '0');
// The machine below the node. A web page can not see it; the checks have one that is not real.
addPort(MACHINES[0], new MachineSource(CHECKS && q.has('machine') ? fakeMachine() : undefined, () => pokeAll(MACHINES[0])));
const look = new Look((id) => world.theme(id));
const shown: World = q.get('scene') === 'hand' ? handWorld(num('copies', 7), num('nodes', 300)) : world;
const ground = new Ground();
const top = el('div', 'bar');
const stage = el('div', 'stage');
/** What a flight cost, for the measurement. */
const meter = el('div', 'meter');
meter.hidden = !q.has('meter');
document.getElementById('app')!.append(ground.el, stage, top, meter);
/** What did not work, in words: a line for some seconds. */
const saying = el('div', 'saying');
saying.setAttribute('role', 'status');
saying.hidden = true;
let quiet = 0;
const say = (text: string): void => {
  saying.textContent = text;
  saying.hidden = !text;
  clearTimeout(quiet);
  quiet = window.setTimeout(() => (saying.hidden = true), 9000);
};

// ---- beside a level: one panel, with Talk, About and Agent ----

/** The connection that is there: what carries the sound and pictures of a call, and the agent. */
let carrier: Pick<Ad4mSpaces, 'media' | 'agents' | 'spaceOf'> | undefined;

const phone = (): boolean => innerWidth < 700;
/** Which of the two somebody wants. It is shut at first, and what one chose is there the next time. */
type Tab = '' | 'talk' | 'about' | 'agent';
let want = (localStorage.getItem('dock') ?? '') as Tab;
let panel: Panel | undefined;
let tray: Tray | undefined;
const side = new Side((id) => (shown === world ? world.at(id) : undefined), q.has('why'), (did) => {
  // A person's page is in the space it is of, wherever one is in it.
  const [source] = plane.current.split('|');
  const at = plane.currentPath.findIndex((id) => id === `${source}|`);
  if (at >= 0) void plane.go([...plane.currentPath.slice(0, at + 1), `${source}|${coded(did)}`]);
});
/** Which one is there at a level: Talk only where one can talk. */
const docked = (id: string): Tab => {
  if (!want || shown !== world || id === world.root || id === world.node || world.modeOf(id) === 'raw') return '';
  if (want === 'talk') return side.offers(id) ? 'talk' : '';
  if (want === 'agent') return agent.offers(spotOf(id)) ? 'agent' : '';
  return world.panel(id) ? 'about' : '';
};
const preview = new Preview();
/** The agent of the node, for the space a level is in. */
const agent = new AgentPanel((source) => (carrier?.spaceOf(source) ? carrier.agents : undefined), world.brings, preview);
const spotOf = (id: string): Spot | undefined => {
  if (shown !== world || id === world.root || id === world.node || !world.has(id)) return undefined;
  const { source } = split(id);
  const space = carrier?.spaceOf(source);
  return space ? { source, space, place: world.label(`${source}|`).name, at: world.label(id).name } : undefined;
};
const wide = (): number => (innerWidth >= 2000 ? 440 : 360);
const plane = new Plane(stage, shown, {
  liveCap: num('cap', 5),
  previewCap: num('previews', 10),
  forceLive: q.has('live') ? num('live', 1) : undefined,
  layers: (q.get('layers') as 'always') ?? 'always',
  nav: () => (phone() ? 44 : 48),
  side: (id) => (!phone() && docked(id) ? wide() : 0),
  // The same on every level: so that nothing changes its size on the way.
  edges: () => (phone() ? { left: 12, right: 12, top: 46, bottom: 84 } : innerWidth < 1100 ? { left: 24, right: 24, top: 52, bottom: 92 } : { left: 136, right: 136, top: 52, bottom: 92 }),
});
const dock = el('aside', 'dock');
const tabs = el('div', 'tabs');
dock.append(tabs, side.el, agent.el);
document.body.append(saying, dock);


const alone: MediaSession = { others: () => [], changed: () => {}, send: async () => {}, say: () => {}, over: () => '', leave: () => Promise.resolve() };
const media: Media = (source, room, carries, own) => (carries.includes('self') ? Promise.resolve(alone) : (carrier?.media(source, room, carries, own) ?? Promise.reject(new Error('nothing here carries a call'))));
const calls = new Calls(media, () => tell(), (why) => (say(why), tell()));
document.body.append(calls.el);
const hands = new Hands(plane, world, (id) => {
  if (shown !== world) return undefined;
  const row = plane.current === world.root && world.movable(world.root, id) ? sizes(world, id) : undefined;
  if (!phone() || !plane.hasInside(id)) return row;
  // A finger has no double click one could know of: a chosen thing says that it can be opened.
  const go = el('button', '', 'Open');
  go.type = 'button';
  go.dataset.open = 'yes';
  go.onclick = () => void plane.enter(id);
  const both = el('span', 'opens');
  both.append(go, ...(row ? [row] : []));
  return both;
});
tray = new Tray(() => (plane.current === world.root ? 'Make' : 'Drag onto the canvas'), () => (shown === world ? world.tray(plane.current) : undefined), (ask, box, over) => hands.askIn(ask, box, over), (x, y) => plane.spot(x, y), (id, at) => at && plane.ease(() => world.move(plane.current, world.idOf(plane.current, id), at)));
const word = (id?: string) => void (id && plane.go([...plane.currentPath, id]));
/** A field of a place is written in its row beside the plane. */
const inRow = (id: string, row: HTMLElement) => {
  const box = el('div', 'edit');
  row.append(box);
  row.classList.add('writing');
  hands.askIn(world.ask([id]), box, () => (box.remove(), row.classList.remove('writing'), panel?.look()));
};
const mode = (m: Mode) => {
  if (world.modeOf(plane.current) === m) return;
  world.setMode(plane.current, m);
  plane.refresh();
  beside();
  tell();
};
/** The tree of a place as it is, for who wants to know: it is not one of the ways to look at a place. */
const raw = () => {
  const b = el('button', 'dna', 'Show it as a tree');
  b.type = 'button';
  b.dataset.raw = 'yes';
  b.onclick = () => mode('raw');
  return world.modes(plane.current).includes('raw') ? [b] : [];
};
panel = new Panel(() => (shown === world ? world.panel(plane.current) : undefined), inRow, () => word(world.wordOf(plane.current)), () => (shown === world ? [...arranging(world, plane, () => rail.think()), ...allowed(trust, world.at(plane.current)?.source, () => panel?.look()), ...raw()] : []));
dock.append(panel.el);
const rail = new Rail(world, plane);
const horizon = new Horizon(world, plane);
const hints = new Hints();
document.body.append(tray.el, rail.el, rail.line, horizon.el, hints.el);
world.onWord = word;
agent.changed = () => pokeAll(split(plane.current).source);
const dna = new DnaPages(world.brings, (source, did) => world.at(`${source}|`)?.person(did) ?? plainly(did), preview, say);
world.pages = dna;
world.onDeed = (source, what) => void dna.press(source, what);
/** Why a level is not drawn by the view somebody made for it. */
const wrong = el('div', 'wrong');
wrong.setAttribute('role', 'status');
document.body.append(preview.el, wrong);
sheets.ask = (ask, box, over) => hands.askIn(ask, box, over);
world.live = (id) => { const at = world.at(id); return Boolean(at && calls.at(at)?.live); };
const open = (which: Tab): void => {
  want = which;
  localStorage.setItem('dock', want);
  beside();
  tell();
};
/** What is around the level now, and whether the plane has another room. */
const beside = (): void => {
  const id = plane.current;
  const now = docked(id);
  const level = shown === world && world.modeOf(id) === 'data';
  side.open(now === 'talk');
  panel!.toggle(now === 'about');
  dock.hidden = !now;
  document.documentElement.toggleAttribute('data-dock', Boolean(now));
  document.documentElement.toggleAttribute('data-home', id === world.root);
  agent.look(spotOf(id), now === 'agent');
  const tab = (which: 'talk' | 'about' | 'agent', text: string) => {
    const b = el('button', 'tab', text);
    b.type = 'button';
    b.dataset.tab = which;
    b.setAttribute('aria-pressed', String(now === which));
    b.onclick = () => open(which);
    return b;
  };
  const shut = el('button', 'x', '×');
  shut.type = 'button';
  shut.setAttribute('aria-label', 'Close');
  shut.onclick = () => open('');
  tabs.replaceChildren(...(now && side.offers(id) ? [tab('talk', 'Talk')] : []), ...(now && world.panel(id) ? [tab('about', 'About')] : []), ...(now && agent.offers(spotOf(id)) ? [tab('agent', 'Agent')] : []), shut);
  wrong.textContent = shown === world ? world.wrong(id) : '';
  wrong.hidden = !wrong.textContent;
  tray!.look();
  ground.look(id === world.root);
  horizon.look(shown === world);
  rail.look(level);
  hints.look(id === world.root, shown === world && (level || id === world.root) && !phone() && !now);
  if (!plane.moving) plane.settle();
};
/** The first time somebody comes into a place: one line that says what it is for. */
const hello = el('div', 'hello');
hello.hidden = true;
document.body.append(hello);
const KNOWN = 'been-in';
const greet = (): void => {
  const it = shown === world ? world.intro(plane.current) : undefined;
  const been = JSON.parse(localStorage.getItem(KNOWN) ?? '[]') as string[];
  if (!it || been.includes(it.key)) return;
  localStorage.setItem(KNOWN, JSON.stringify([...been.slice(-200), it.key]));
  hello.dataset.tint = document.documentElement.dataset.ground;
  const got = el('button', '', 'Got it');
  got.type = 'button';
  got.onclick = () => (hello.hidden = true);
  hello.replaceChildren(el('b', '', world.label(plane.current).name), el('span', 'say', it.text), got);
  hello.hidden = false;
};
world.press = (path) => { plane.chosen = path[path.length - 1]; world.touch(plane.chosen); return hands.press(path); };
world.onGone = (id) => void (plane.current === id && plane.out());
world.onRefused = (id, values, params) => hands.keep(id, values, params);
addEventListener('pagehide', () => world.close());

/** Who I am: as a space that knows me says it, or as the node does. */
const me = (): { name: string; did: string; hue: number; picture?: string } => {
  const did = (carrier && shown === world && world.me(split(world.node).source)) || '';
  const known = did ? world.known(did) : undefined;
  return { name: known?.name || 'Me', did, hue: hueOf(did || 'me'), picture: known?.picture };
};
world.who = me;
const mine = new Mine(look, () => { const { name, did } = me(); return { name: name === 'Me' ? 'You' : name, did, node: did ? split(world.node).source.split('/')[0] : '' }; }, () => document.querySelector<HTMLButtonElement>('.ad4m > .open')?.click());
document.body.append(mine.el);

// ---- the bar: a tree like any other view, with the way through the levels as its host value ----

const MODES: Record<Mode, { label: string; icon: string }> = { view: { label: 'View', icon: 'layout' }, data: { label: 'Canvas', icon: 'circles-three' }, raw: { label: 'As a tree', icon: 'tree-structure' } };
/** Every place somebody was, as a browser's back and forward. */
let went: string[][] = [plane.currentPath];
let at = 0;
let moving = false;
const visit = async (i: number) => {
  if (i < 0 || i >= went.length || plane.moving) return;
  moving = true;
  at = i;
  await plane.go(went[i]);
  moving = false;
  tell();
};
const bar = mountView(top, 'bar', 'circle', '', '', {
  'zoom.go': (i: number) => void plane.go(plane.currentPath.slice(0, i + 1)),
  'zoom.back': () => void visit(at - 1),
  'zoom.forward': () => void visit(at + 1),
  'zoom.call': () => void calls.press(world.at(plane.current)),
  'zoom.dna': () => word(world.wordOf(plane.current)),
  'zoom.node': () => void (plane.current === world.node ? plane.out() : plane.go([world.root, world.node])),
  'zoom.about': () => open(docked(plane.current) === 'about' ? '' : 'about'),
  'zoom.talk': () => open(docked(plane.current) === 'talk' ? '' : 'talk'),
  'zoom.me': () => mine.open(),
  'zoom.show': mode,
});
bar.session.provide('brand', { mark: `data:image/svg+xml,${encodeURIComponent(mark)}` });
bar.setLive(true);

let lastMotion = '';
function tell(): void {
  const id = plane.current;
  const c = plane.counts();
  bar.session.provide('zoom', {
    path: plane.currentPath.map((level, i, all) => ({ key: all.slice(0, i + 1).join('>'), id: level, name: shown.label(level).name.replace(/^\p{Ll}/u, (c) => c.toUpperCase()) })),
    call: shown === world ? calls.button(world.at(id)) : null,
    callWhy: calls.why,
    dna: shown === world && id !== world.node && world.wordOf(id) !== undefined && !world.page(id),
    about: docked(id) === 'about',
    talk: shown === world && side.offers(id),
    talking: docked(id) === 'talk',
    faces: shown === world ? (world.at(id) ? (world.label(`${split(id).source}|`).faces ?? []) : []).slice(0, 4).map((f) => ({ name: plainly(f.name), initial: f.picture ? '' : ([...f.name][0] ?? '?').toUpperCase(), tint: tintOf(f.hue), picture: f.picture ?? '' })) : [],
    more: Math.max(0, (shown === world && world.at(id) ? (world.label(`${split(id).source}|`).faces ?? []).length : 0) - 4),
    me: { ...me(), initial: me().picture ? '' : ([...me().name][0] ?? '').toUpperCase() },
    phone: phone(),
    node: id === world.node,
    place: shown === world && id !== world.node && Boolean(world.at(id)),
    back: at > 0,
    forward: at < went.length - 1,
    mode: shown === world ? world.modeOf(id) : '',
    modes: shown === world && id !== world.node ? world.modes(id).filter((m) => m !== 'raw' || world.modeOf(id) === 'raw').map((m) => ({ id: m, ...MODES[m] })) : [],
  });
  if (!meter.hidden) meter.textContent = `${lastMotion} · ${c.live} live, ${c.preview} preview, ${c.label} label · ${(1000 / screenInterval()).toFixed(0)} Hz`;
}
plane.listeners.path.add((path) => {
  hints.use(path.length > went[at].length ? 'in' : 'out');
  if (!moving) {
    went = [...went.slice(0, at + 1), path];
    at = went.length - 1;
  }
  tell();
});
plane.listeners.states.add(tell);
// `?hold=0`: views change while the camera moves, to measure what that costs.
if (q.get('hold') !== '0') plane.listeners.moving.add(hold);
plane.listeners.motion.add((m) => {
  motions.push(m);
  const s = stats(m.frames);
  lastMotion = `zoom: median ${s.median.toFixed(1)}, p95 ${s.p95.toFixed(1)}, worst ${s.worst.toFixed(1)} ms, ${s.dropped} of ${s.n + s.dropped} dropped`;
  tell();
});
// What an executor answers can come while the camera moves: it is drawn when it stops.
let late = false;
/** Draw it as it is now: in one movement when somebody moved something, or something came. */
const draw = (): void => {
  world.links(plane.current);
  const glide = world.gliding;
  world.gliding = false;
  if (glide) plane.ease(() => {});
  else plane.sync();
};
world.onChange = () => {
  if (plane.moving) late = true;
  else {
    draw();
    hands.look();
    side.look(plane.current);
    beside();
    tell();
  }
};
plane.listeners.moving.add((on) => {
  if (on) return;
  setTimeout(() => {
    if (!late || plane.moving) return;
    late = false;
    draw();
    hands.look();
    side.look(plane.current);
    beside();
    tell();
  });
});
plane.listeners.path.add((path) => {
  world.arrived(path);
  side.look(plane.current);
  hello.hidden = true;
  beside();
  greet();
});
if (shown === world)
  document.body.append(
    door(async (spaces, beside, origin) => {
      const before = world.links(world.root).length;
      carrier = spaces;
      world.connect(spaces?.sources(), beside, origin);
      // The level one is in goes with the space it is of. At the start all circles are to be seen.
      if (!world.has(plane.current)) await plane.go([world.root]);
      else if (plane.current === world.root && before !== world.links(world.root).length) plane.refresh();
      tell();
    }),
  );
setInterval(() => plane.moving || world.leave(plane.currentPath), 30_000);
// Who is in a call is asked for only while somebody looks at it: the bar does.
setInterval(() => plane.moving || tell(), 20_000);
refused.add((what) => {
  // Only what somebody asked for: some views call their host while they are being set up.
  if (!navigator.userActivation.isActive) return;
  say(what);
});
// Load for the measurement: one record of every source changes this often (`?tick=250`).
if (q.has('tick')) setInterval(world.disturb, num('tick', 250));
setTimeout(() => void calibrate().then(tell), 1200);
beside();
tell();

// Start somewhere else, for the measurement: `?at=coasys|&mode=data`.
if (q.has('at')) {
  if (q.has('mode')) world.setMode(q.get('at')!, q.get('mode') as Mode);
  await plane.go(world.wayTo(...q.get('at')!.split(' > ')));
  motions.length = 0;
}

if (CHECKS) Object.assign(window, { browser: { look, open, agent, preview, dna, install, change, send, pokeAll, rail, calls, side, tray, panel, traffic, tryWrite: () => trial.write?.(), cutLine: () => trial.cut(), plane, motions, stats, screenInterval, world: shown, engine, engineCosts, treeCost, missingFunctions } });
