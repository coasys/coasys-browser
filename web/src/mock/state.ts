/** What the mock-up is showing: who I am, which node, what is opened. One object, changed by presses and by the scenes. */
import type { At } from './data';
export type Node = At | 'phone';
export interface State {
  layout: 'a' | 'b';
  /** Whether it is known who I am. `window`: the sign-in window is open. */
  id: 'no' | 'window' | 'yes';
  link: 'none' | 'going' | 'on';
  /** The node one is connected to, or was last. */
  node: At;
  /** How far the way to it is, 0 to 1. */
  far: number;
  open: '' | 'me' | 'node' | 'app';
  /** The node that is opened. */
  into: At;
  /** The node whose card is open. */
  card: '' | Node | 'other';
  trouble: '' | 'away' | 'ended' | 'slow';
  /** The laptop is awake, and holds places of its own. */
  two: boolean;
}
export const first: State = { layout: 'b', id: 'no', link: 'none', node: 'host', far: 0, open: '', into: 'host', card: '', trouble: '', two: false };
const on = { id: 'yes', link: 'on', far: 1 } as const;
export const SCENES: Record<string, { label: string; s: Partial<State> }> = {
  1: { label: 'First time ever', s: {} },
  2: { label: 'Signed in, no node', s: { id: 'yes' } },
  3: { label: 'Connecting', s: { id: 'yes', link: 'going', far: 0.66 } },
  4: { label: 'Every day', s: on },
  5: { label: 'Me, opened', s: { ...on, open: 'me' } },
  6: { label: 'A node, opened', s: { ...on, open: 'node' } },
  '6b': { label: 'A node of my own, opened', s: { ...on, two: true, open: 'node', into: 'laptop' } },
  7: { label: 'This app', s: { ...on, open: 'app' } },
  8: { label: 'Two nodes', s: { ...on, two: true, card: 'laptop' } },
  9: { label: 'Host away', s: { ...on, trouble: 'away' } },
  '9b': { label: 'Session ended', s: { ...on, trouble: 'ended' } },
  '9c': { label: 'Slow node', s: { ...on, trouble: 'slow' } },
};
export const NAMES: Record<Node, string> = { host: 'dev.ad4m.dev', laptop: 'Laptop', phone: 'Phone' };
export const ICONS: Record<Node, string> = { host: 'hard-drives', laptop: 'laptop', phone: 'device-mobile' };
