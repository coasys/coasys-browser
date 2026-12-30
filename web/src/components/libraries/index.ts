/** The libraries this browser has. A view knows them by their addresses. */
import { type Library, type Part, register } from '../registry';
import { coasys, graph } from './coasys';
import { html } from './html';
import { THEIRS } from './theirs';
import { we } from './we';
import { takes } from './we.list';

/** What a view from a space can not say in another way, also after a yes. */
const FIXED: Record<string, NonNullable<Part['fixed']>> = {
  // A player gets no right of the page, and can not lead the page elsewhere.
  iframe: () => ({ allow: '', sandbox: 'allow-scripts allow-same-origin allow-presentation allow-popups' }),
  // In its place, and no sheet over the browser.
  'location-picker': ({ height, width }) => ({ inline: true, height: height ?? '220px', width: width ?? '100%' }),
  CaptureBar: () => ({ followKeyboard: false }),
};
/** They stay in their own box as well. */
const BOXED = ['iframe', 'location-picker'];
/** As WE has it, but: a template of WE asks for a graph of its own data, which is not here, and our part knows what there is and says what there is not. */
const ours: Library = {
  ...we,
  get(name) {
    if (name === 'GraphView') return { kind: 'solid', component: graph, takes: takes('GraphView') };
    const part = we.get(name);
    return part?.asks ? { ...part, ...(THEIRS[name] ? { theirs: THEIRS[name] } : {}), ...(FIXED[name] ? { fixed: FIXED[name] } : {}), ...(BOXED.includes(name) ? { holds: true as const } : {}) } : part;
  },
};

register(ours);
// Views from before know ours as `builtin:browser`, and the engine asks there for what a view is drawn in.
register(coasys, ['builtin:browser']);
register(html);
