import '@we/tokens/css';
import '@we/themes';
import '@we/components/styles';
import '@we/primitives';
import './plane.css';

import { injectDSInteropStyles } from '@we-src/dsInterop';
import { applyThemeVars } from '@we/schema-shared';
import { createSignal, For, Show } from 'solid-js';
import { render } from 'solid-js/web';

import { handWorld } from './hand';
import { smallWorld } from './small';
import { calibrate, motions, screenInterval, stats } from './meter';
import { Plane, type World } from './plane';

const q = new URLSearchParams(location.search);
const num = (name: string, fallback: number) => (q.has(name) ? Number(q.get(name)) : fallback);

injectDSInteropStyles();
applyThemeVars(document.documentElement, { polarity: 'dark', accentHue: 160, neutralHue: 278 } as never, { crossFade: false });

const world: World = q.get('scene') === 'small' ? await smallWorld() : handWorld(num('copies', 7), num('nodes', 300));

function App() {
  let stage!: HTMLDivElement;
  const [path, setPath] = createSignal<string[]>([world.root]);
  const [line, setLine] = createSignal('');
  const [plane, setPlane] = createSignal<Plane>();
  queueMicrotask(() => {
    const p = new Plane(stage, world, {
      liveCap: num('cap', 5),
      previewCap: num('previews', 10),
      forceLive: q.has('live') ? num('live', 1) : undefined,
      layers: (q.get('layers') as 'always') ?? 'always',
      navHeight: 48,
    });
    setPlane(p);
    let lastMotion = 'zoom to measure';
    const say = () => {
      const c = p.counts();
      setLine(`${lastMotion}\n${c.live} live · ${c.preview} preview · ${c.label} label · screen ${(1000 / screenInterval()).toFixed(0)} Hz`);
    };
    p.listeners.path.add(setPath);
    p.listeners.states.add(say);
    p.listeners.motion.add((m) => {
      motions.push(m);
      const s = stats(m.frames);
      lastMotion = `last zoom: median ${s.median.toFixed(1)} · p95 ${s.p95.toFixed(1)} · worst ${s.worst.toFixed(1)} ms · ${s.dropped} dropped of ${s.n + s.dropped} · on arrival ${Math.max(...m.after).toFixed(0)} ms`;
      say();
    });
    void calibrate().then(say);
    Object.assign(window, { browser: { plane: p, motions, stats, screenInterval, world } });
  });
  return (
    <>
      <div class="stage" ref={stage} />
      <div class="nav">
        <button disabled={path().length < 2} onClick={() => void plane()?.out()}>← Back</button>
        <For each={path()}>
          {(id, i) => (
            <>
              <Show when={i()}><span>›</span></Show>
              <button class="crumb" onClick={() => void plane()?.go(path().slice(0, i() + 1))}>{world.label(id).name}</button>
            </>
          )}
        </For>
        <span class="grow" />
        <div class="meter">{line()}</div>
      </div>
    </>
  );
}

render(() => <App />, document.getElementById('app')!);
