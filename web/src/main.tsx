import '@we/tokens/css';
import '@we/themes';
import '@we/components/styles';
import '@we/block-solid/styles';
import '@we/primitives';
import './plane.css';

import { injectDSInteropStyles } from '@we-src/dsInterop';
import { applyThemeVars } from '@we/schema-shared';

import mark from './mark.svg?raw';
import { engine, engineCosts, hold, missingFunctions, mountView, refused } from './engine';
import { TemplateGraph, TreeCanvas, treeCost } from './graph';
import { handWorld } from './hand';
import { coded } from './levels';
import { CHECKS } from './build';
import { Calls, type Media } from './call';
import { Hands } from './hands';
import { door } from './ad4m/door';
import type { Ad4mSpaces } from './ad4m/spaces';
import { traffic, trial } from './ad4m/reader';
import { calibrate, motions, screenInterval, stats } from './meter';
import { Plane, type World } from './plane';
import { provide } from './renderer';
import { Side } from './side';
import { type Mode, Shown } from './world';

const q = new URLSearchParams(location.search);
const num = (name: string, fallback: number) => (q.has(name) ? Number(q.get(name)) : fallback);

injectDSInteropStyles();
provide('TreeCanvas', TreeCanvas);
provide('GraphView', TemplateGraph);

const world = await Shown.load(num('copies', 0));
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
  side: side.width,
});
document.body.append(side.el);

/** What carries the sound and pictures of a call: the connection that is there. */
let carrier: Pick<Ad4mSpaces, 'media'> | undefined;
const media: Media = (...call) => carrier?.media(...call) ?? Promise.reject(new Error('nothing here carries a call'));
const calls = new Calls(world.theme('glow'), media, () => tell(), (why) => {
  lastMotion = '';
  said = why;
  tell();
});
document.body.append(calls.el);
const hands = new Hands(plane, world);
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
    tell();
  });
});
plane.listeners.path.add((path) => {
  world.arrived(path);
  side.look(plane.current);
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

if (CHECKS) Object.assign(window, { browser: { calls, side, traffic, tryWrite: () => trial.write?.(), cutLine: () => trial.cut(), plane, motions, stats, screenInterval, world: shown, engine, engineCosts, treeCost, missingFunctions } });
