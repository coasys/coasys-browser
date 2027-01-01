/**
 * Headless paint for the host-mode check. The wasm engine resolves the trees.
 * A mini-DOM receives the patches. The browser uses hostMount.ts instead, because
 * this file reads the wasm bytes from disk and Node cannot load engine.ts.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import init, { Engine } from '../wasm/engine_wasm.js';
import { openHostPort } from '../node/hostAct.ts';

const here = dirname(fileURLToPath(import.meta.url));
const events = ['click', 'change', 'input', 'mouseenter', 'mouseleave'];

let engine;
const views = new Set();

async function ready() {
  if (engine) return engine;
  const bytes = readFileSync(join(here, '../wasm/engine_wasm_bg.wasm'));
  await init({ module_or_path: bytes });
  engine = new Engine(() => null);
  return engine;
}

function tagOf(type) {
  if (!type || type === '#' || type === 'text') return '';
  return String(type).split('#').pop().replace(/:/g, '-').toLowerCase();
}

class Screen {
  constructor(eng, session, root, after) {
    this.eng = eng;
    this.session = session;
    this.root = root;
    this.after = after;
    this.nodes = new Map();
    this.childIds = new Map();
    this.doc = root.ownerDocument ?? root;
  }

  flush() {
    const raw = this.eng.flush(this.session);
    if (!raw) return;
    for (const patch of JSON.parse(raw)) this.apply(patch);
    for (const [id, kids] of this.childIds) {
      const el = this.nodes.get(id);
      if (el) this.kids(el, kids);
    }
    this.childIds.clear();
    const root = this.nodes.get(0);
    if (root && root.parent !== this.root) {
      this.root.replaceChildren();
      this.root.append(root);
    }
  }

  apply(patch) {
    const kind = patch[0];
    if (kind === 'new') {
      const node = patch[2] ?? {};
      const tag = tagOf(node.type);
      const el = tag ? this.doc.createElement(tag) : this.doc.createTextNode(node.text ?? '');
      if (tag) {
        el._fire = node.on ?? {};
        this.props(el, node.props ?? {});
        if (node.text) el.append(String(node.text));
        for (const event of events) {
          el.addEventListener(event, (e) => {
            const id = el._fire?.[event];
            if (id != null) this.fire(id, e);
          });
        }
      } else if ('text' in el) el.text = node.text ?? '';
      this.nodes.set(patch[1], el);
      if (node.kids) this.childIds.set(patch[1], node.kids);
      return;
    }
    if (kind === 'gone') {
      for (const id of patch[1] ?? []) {
        this.nodes.get(id)?.remove?.();
        this.nodes.delete(id);
      }
      return;
    }
    const el = this.nodes.get(patch[1]);
    if (!el) return;
    if (kind === 'props') this.props(el, patch[2] ?? {});
    else if (kind === 'on') el._fire = patch[2] ?? {};
    else if (kind === 'text') {
      if (el.nodeType === 3) el.text = patch[2] ?? '';
      else el.textContent = patch[2] ?? '';
    } else if (kind === 'kids') this.childIds.set(patch[1], patch[2] ?? []);
  }

  props(el, props) {
    for (const [key, value] of Object.entries(props)) {
      if (value && typeof value === 'object') continue;
      if (value === false || value == null) el.removeAttribute?.(key);
      else el.setAttribute?.(key, String(value));
    }
  }

  kids(el, ids) {
    if (!el.append) return;
    const list = ids.map((id) => this.nodes.get(id)).filter(Boolean);
    el.replaceChildren?.();
    for (const kid of list) el.append(kid);
  }

  fire(handler, event) {
    const json = this.eng.fire(this.session, handler, JSON.stringify({ type: event?.type ?? 'click', key: event?.key, detail: event?.detail ?? null }));
    this.after(this.session, json);
    this.flush();
  }
}

function take(eng, session, json, onPage) {
  if (!json) return;
  let list = [];
  try {
    list = JSON.parse(json);
  } catch {
    return;
  }
  if (!Array.isArray(list)) return;
  for (const effect of list) {
    if (effect?.profile === 'page' && effect?.name === 'go') onPage(String(effect.args?.[0] ?? ''));
    if (effect?.call != null) take(eng, session, eng.answered(session, effect.call, true, 'null'), onPage);
  }
}

/** Mount the rail and the page into two elements. `call` is the fake or real Rpc. */
export async function paintHost(opts) {
  const eng = await ready();
  for (const tree of opts.trees ?? []) {
    if (views.has(tree.name)) continue;
    const nodes = eng.addView(tree.name, tree.text);
    if (!nodes) throw new Error(`${tree.name} did not parse`);
    views.add(tree.name);
  }
  const call = (type, params) => opts.rpc.call(type, params);
  let thing = opts.thing;
  let pageId = String(thing.fields?.page ?? 'dashboard');
  let closed = false;
  const port = openHostPort(call, { url: opts.rpc.url, onRow: (row) => opts.onRow?.(row), onJoin: (fields) => opts.onJoin?.(fields), onStop: () => opts.onStop?.(), on: opts.rpc.on?.bind(opts.rpc) });
  port.listen();
  const ask = (action) => JSON.stringify(port.act(JSON.parse(action)));
  eng.addPort('host', {
    open() {
      return null;
    },
    act(action) {
      return JSON.stringify(port.act(JSON.parse(action)));
    },
    changes(since) {
      return JSON.stringify(port.changes(Number(since) || 0));
    },
  });
  const onPage = (page) => {
    if (!closed) opts.onPage?.(page);
  };
  const after = (session, json) => take(eng, session, json, onPage);

  const railId = eng.mount('host/rail', 'host', '', '', ask);
  eng.provide(railId, 'thing', JSON.stringify(thing));
  const rail = new Screen(eng, railId, opts.rail, after);
  rail.flush();

  let pageIdNum = 0;
  let page;
  const mountPage = () => {
    if (pageIdNum) eng.unmount(pageIdNum);
    opts.page.replaceChildren();
    const view = opts.view(pageId);
    pageIdNum = eng.mount(view, 'host', '', '', ask);
    eng.provide(pageIdNum, 'thing', JSON.stringify(thing));
    page = new Screen(eng, pageIdNum, opts.page, after);
    page.flush();
  };
  mountPage();

  return {
    update(next) {
      if (closed) return;
      thing = next;
      const nextPage = String(thing.fields?.page ?? pageId);
      eng.provide(railId, 'thing', JSON.stringify(thing));
      rail.flush();
      if (nextPage !== pageId) {
        pageId = nextPage;
        mountPage();
        return;
      }
      eng.provide(pageIdNum, 'thing', JSON.stringify(thing));
      page.flush();
    },
    close() {
      if (closed) return;
      closed = true;
      if (pageIdNum) eng.unmount(pageIdNum);
      eng.unmount(railId);
      pageIdNum = 0;
    },
  };
}
