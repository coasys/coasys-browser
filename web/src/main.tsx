import '@we/tokens/css';
import '@we/themes';
import '@we/components/styles';
import '@we/block-solid/styles';
import '@we/primitives';
import './plane.css';

import { injectDSInteropStyles } from '@we-src/dsInterop';
import { applyThemeVars } from '@we/schema-shared';

import mark from './mark.svg?raw';
import { addPort, engine, engineCosts, pokeAll, trust, hold, missingFunctions, mountView, refused } from './engine';
import { TemplateGraph, TreeCanvas, treeCost } from './graph';
import { handWorld } from './hand';
import { coded } from './levels';
import { CHECKS } from './build';
import { Calls, type Media, type MediaSession } from './call';
import { Hands } from './hands';
import { door } from './ad4m/door';
import type { Ad4mSpaces } from './ad4m/spaces';
import { traffic, trial } from './ad4m/reader';
import { calibrate, motions, screenInterval, stats } from './meter';
import { allowed, arranging, Panel } from './panel';
import { Plane, type World } from './plane';
import { MACHINES, sheets } from './mount';
import { provide } from './renderer';
import { MachineSource } from './machine';
import { fakeMachine } from './machine/fake';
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
applyThemeVars(document.documentElement, world.theme('glow') as never, { crossFade: false });
// The scene of stage (a) stays: the same plane with frames mounted by hand.
const shown: World = q.get('scene') === 'hand' ? handWorld(num('copies', 7), num('nodes', 300)) : world;

const stage = document.createElement('div');
stage.className = 'stage';
const top = document.createElement('div');
top.className = 'bar';
const meter = document.createElement('div');
meter.className = 'meter';
document.getElementById('app')!.append(stage, top, meter);

// Beside and below the plane. The plane asks how much room they take before they are there.
let panel: Panel | undefined;
let tray: Tray | undefined;
const side = new Side((id) => (shown === world ? world.at(id) : undefined), world.theme('glow'), () => plane.moving || plane.settle(), q.has('why'), (did) => {
  // A person's page is in the space it is of, wherever one is in it.
  const [source] = plane.current.split('|');
  const at = plane.currentPath.findIndex((id) => id === `${source}|`);
  if (at >= 0) void plane.go([...plane.currentPath.slice(0, at + 1), `${source}|${coded(did)}`]);
});
const plane = new Plane(stage, shown, {
  liveCap: num('cap', 5),
  previewCap: num('previews', 10),
  forceLive: q.has('live') ? num('live', 1) : undefined,
  layers: (q.get('layers') as 'always') ?? 'always',
  navHeight: 60,
  side: (id) => (panel?.open && innerWidth >= 900 && shown === world && world.panel(id) ? 384 : side.width(id)),
  foot: (id) => (shown === world && tray && world.hasTray(id) ? tray.height : 0),
});
document.body.append(side.el);

/** What carries the sound and pictures of a call: the connection that is there. */
let carrier: Pick<Ad4mSpaces, 'media'> | undefined;
const alone: MediaSession = { others: () => [], changed: () => {}, send: async () => {}, say: () => {}, over: () => '', leave: () => Promise.resolve() };
const media: Media = (source, room, carries, own) => (carries.includes('self') ? Promise.resolve(alone) : (carrier?.media(source, room, carries, own) ?? Promise.reject(new Error('nothing here carries a call'))));
const calls = new Calls(world.theme('glow'), media, () => tell(), (why) => {
  lastMotion = '';
  said = why;
  tell();
});
document.body.append(calls.el);
const hands = new Hands(plane, world);
tray = new Tray(() => (shown === world ? world.tray(plane.current) : undefined), (ask, box, over) => hands.askIn(ask, box, over), (x, y) => plane.spot(x, y), (id, at) => at && plane.ease(() => world.move(plane.current, world.idOf(plane.current, id), at)));
const word = (id?: string) => void (id && plane.go([...plane.currentPath, id]));
/** A field of a place is written in its row beside the plane. */
const inRow = (id: string, row: HTMLElement) => {
  const box = document.createElement('div');
  box.className = 'edit';
  row.append(box);
  row.classList.add('writing');
  hands.askIn(world.ask([id]), box, () => (box.remove(), row.classList.remove('writing'), panel?.look()));
};
panel = new Panel(() => (shown === world ? world.panel(plane.current) : undefined), inRow, () => word(world.wordOf(plane.current)), () => (shown === world ? [...arranging(world, plane), ...allowed(trust, world.at(plane.current)?.source, () => panel?.look())] : []));
document.body.append(tray.el, panel.el);
world.onWord = word;
sheets.ask = (ask, box, over) => hands.askIn(ask, box, over);
world.live = (id) => { const at = world.at(id); return Boolean(at && calls.at(at)?.live); };
/** What is beside the plane now, and whether the plane has another room. */
const beside = (): void => {
  tray!.look();
  panel!.look();
  side.el.hidden = !panel!.el.hidden;
  if (!plane.moving) plane.settle();
};
/** The first time somebody comes into a place: one line that says what it is for. */
const hello = document.createElement('div');
hello.className = 'hello';
hello.hidden = true;
document.body.append(hello);
const KNOWN = 'been-in';
const greet = (): void => {
  const it = shown === world ? world.intro(plane.current) : undefined;
  const been = JSON.parse(localStorage.getItem(KNOWN) ?? '[]') as string[];
  if (!it || been.includes(it.key)) return;
  localStorage.setItem(KNOWN, JSON.stringify([...been.slice(-200), it.key]));
  hello.textContent = it.text;
  hello.hidden = false;
  setTimeout(() => (hello.hidden = true), 9000);
};
world.press = hands.press;
world.onGone = (id) => void (plane.current === id && plane.out());
world.onRefused = (id, values, params) => hands.keep(id, values, params);

// ---- the bar: a tree like any other view, with the way through the levels as its host value ----

const MODES: Record<Mode, { label: string; icon: string }> = { view: { label: 'Template', icon: 'layout' }, data: { label: 'Data', icon: 'circles-three' }, raw: { label: 'Raw', icon: 'tree-structure' } };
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
  'zoom.about': () => (panel!.toggle(), beside(), tell()),
  'zoom.show': (mode: Mode) => {
    if (world.modeOf(plane.current) === mode) return;
    world.setMode(plane.current, mode);
    plane.refresh();
    tell();
  },
});
bar.session.provide('brand', { mark: `data:image/svg+xml,${encodeURIComponent(mark)}` });
bar.setLive(true);

let said = 'Double click a circle to go in. Esc, or a double click beside it, goes out.';
let lastMotion = '';
function tell(): void {
  const id = plane.current;
  const c = plane.counts();
  bar.session.provide('zoom', {
    path: plane.currentPath.map((level, i, all) => ({ key: all.slice(0, i + 1).join('>'), id: level, name: shown.label(level).name })),
    call: shown === world ? calls.button(world.at(id)) : null,
    callWhy: calls.why,
    dna: shown === world && world.wordOf(id) !== undefined && !world.page(id),
    about: panel!.open,
    node: id === world.node,
    place: shown === world && Boolean(world.at(id)),
    back: at > 0,
    forward: at < went.length - 1,
    mode: shown === world ? world.modeOf(id) : '',
    modes: shown === world ? world.modes(id).map((m) => ({ id: m, ...MODES[m] })) : [],
  });
  meter.textContent = `${lastMotion || said} · ${c.live} live, ${c.preview} preview, ${c.label} label · ${(1000 / screenInterval()).toFixed(0)} Hz`;
}
plane.listeners.path.add((path) => {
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
world.onChange = () => {
  if (plane.moving) late = true;
  else {
    plane.sync();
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
    plane.sync();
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
  greet();
  beside();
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
    }),
  );
setInterval(() => plane.moving || world.leave(plane.currentPath), 30_000);
// Who is in a call is asked for only while somebody looks at it: the bar does.
setInterval(() => plane.moving || tell(), 20_000);
refused.add((what) => {
  // Only what somebody asked for: some views call their host while they are being set up.
  if (!navigator.userActivation.isActive) return;
  lastMotion = '';
  said = what;
  tell();
});
// Load for the measurement: one record of every source changes this often (`?tick=250`).
if (q.has('tick')) setInterval(world.disturb, num('tick', 250));
setTimeout(() => void calibrate().then(tell), 1200);
tell();

// Start somewhere else, for the measurement: `?at=coasys|&mode=data`.
if (q.has('at')) {
  if (q.has('mode')) world.setMode(q.get('at')!, q.get('mode') as Mode);
  await plane.go(['home', q.get('at')!]);
  motions.length = 0;
}

if (CHECKS) Object.assign(window, { browser: { calls, side, tray, panel, traffic, tryWrite: () => trial.write?.(), cutLine: () => trial.cut(), plane, motions, stats, screenInterval, world: shown, engine, engineCosts, treeCost, missingFunctions } });
