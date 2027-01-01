/**
 * The browser mount. The engine draws the rail tree and the page tree.
 * This file is loaded only in a browser: the check paints with hostPaint.js.
 */
import '../components/libraries';
import { addPort, addView, mountView, pokeAll, start } from '../engine/engine';
import { openHostPort } from './hostAct';
import type { Tree } from '../engine/tree';

export interface HostTreeText {
  name: string;
  text: string;
}

export interface HostThing {
  fields: Record<string, string>;
  values: Record<string, unknown>;
}

export interface HostMounted {
  update(thing: HostThing): void;
  close(): void;
}

const added = new Set<string>();

/**
 * Mount `host/rail` and the page view. `onPage` runs when a tree calls `page.go`.
 * `onStop` runs after the stop deed has been accepted.
 */
export async function mountHostViews(opts: {
  rail: HTMLElement;
  page: HTMLElement;
  trees: HostTreeText[];
  thing: HostThing;
  rpc: { url?: string; call(type: string, params?: Record<string, unknown>): Promise<unknown>; on?(heard: (type: string, payload: Record<string, unknown>) => void): void };
  onRow?(row: Record<string, unknown>): void;
  onJoin?(fields: Record<string, string>): void;
  view(page: string): string;
  onPage(page: string): void;
  onStop(): void;
}): Promise<HostMounted> {
  await start();
  for (const tree of opts.trees) {
    if (added.has(tree.name)) continue;
    addView(tree.name, tree.text, true);
    added.add(tree.name);
  }
  const call = (type: string, params?: Record<string, unknown>) => opts.rpc.call(type, params);
  let thing = opts.thing;
  let pageName = thing.fields.page ?? 'dashboard';
  let closed = false;
  const port = openHostPort(call, { url: opts.rpc.url, onRow: opts.onRow, onJoin: opts.onJoin, onStop: () => opts.onStop(), onTell: () => pokeAll('host'), on: opts.rpc.on?.bind(opts.rpc) });
  port.listen();
  addPort('host', {
    open: () => null,
    act: (action: Tree) => port.act(action),
    changes: (since: number) => port.changes(since),
  });
  const calls = {
    'page.go': (page: string) => {
      if (!closed && page) opts.onPage(page);
    },
  };
  const rail = mountView(opts.rail, 'host/rail', 'host', '', '', calls);
  const show = (session: { provide(name: string, value: unknown): void; flush(): void }) => {
    session.provide('thing', thing);
    session.flush();
  };
  show(rail.session);
  let page = mountView(opts.page, opts.view(pageName), 'host', '', '', calls);
  show(page.session);
  return {
    update(next) {
      if (closed) return;
      const nextPage = next.fields.page ?? pageName;
      thing = next;
      show(rail.session);
      if (nextPage !== pageName) {
        pageName = nextPage;
        page.dispose();
        opts.page.replaceChildren();
        page = mountView(opts.page, opts.view(pageName), 'host', '', '', calls);
      }
      show(page.session);
    },
    close() {
      if (closed) return;
      closed = true;
      page.dispose();
      rail.dispose();
    },
  };
}
