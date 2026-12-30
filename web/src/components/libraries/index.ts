/** The libraries this browser has. A view knows them by their addresses. */
import { type Library, register } from '../registry';
import { coasys, graph } from './coasys';
import { html } from './html';
import { we } from './we';
import { takes } from './we.list';

/** A template of WE asks for a graph of its own data, which is not here: our part knows what there is, and says what there is not. */
const withGraph: Library = { ...we, get: (name) => (name === 'GraphView' ? { kind: 'solid', component: graph, takes: takes('GraphView') } : we.get(name)) };

register(withGraph);
// Views from before know ours as `builtin:browser`, and the engine asks there for what a view is drawn in.
register(coasys, ['builtin:browser']);
register(html);
