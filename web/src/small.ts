/** Stage (b): one small tree through the engine and the renderer, as a frame on the plane. */
import circle from '../../trees/data/circle.tree?raw';
import host from '../../trees/host/circle.tree?raw';
import polls from '../../trees/polls.tree?raw';
import { engine, mountView, start } from './engine';
import type { World } from './plane';

export async function smallWorld(): Promise<World> {
  await start();
  engine.addSource('circle', circle);
  engine.addView('polls', polls);
  return {
    root: 'home',
    label: (id) => ({ name: id === 'home' ? 'Home' : 'Polls', hue: 200 }),
    links: (id) => (id === 'home' ? [{ child: 'polls', x: 0, y: 0.03, d: 0.6 }] : []),
    hasContent: (id) => id === 'polls',
    mount: (_, el) => mountView(el, 'polls', 'circle', host, ''),
  };
}
