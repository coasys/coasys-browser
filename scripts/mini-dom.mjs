/**
 * A small DOM, enough for the host layer: elements, inert, aria, bubbling clicks, and focus.
 * The checks use it. A browser is not required for the gate.
 */

function walk(el, out) {
  for (const child of el.children ?? []) {
    out.push(child);
    walk(child, out);
  }
}

function matches(el, sel) {
  if (!el || el.nodeType === 3) return false;
  let i = 0;
  let any = false;
  let ok = true;
  while (i < sel.length && ok) {
    const c = sel[i];
    if (c === '[') {
      const end = sel.indexOf(']', i);
      const body = sel.slice(i + 1, end);
      const eq = body.indexOf('=');
      if (eq < 0) ok = Object.prototype.hasOwnProperty.call(el.attrs, body);
      else {
        let value = body.slice(eq + 1);
        if (value.startsWith('"') || value.startsWith("'")) value = value.slice(1, -1);
        ok = el.attrs[body.slice(0, eq)] === value;
      }
      i = end + 1;
      any = true;
    } else if (c === '.') {
      const name = sel.slice(i + 1).match(/^[\w-]+/)[0];
      ok = (el.attrs.class ?? '').split(/\s+/).includes(name);
      i += 1 + name.length;
      any = true;
    } else if (c === '#') {
      const name = sel.slice(i + 1).match(/^[\w-]+/)[0];
      ok = el.attrs.id === name;
      i += 1 + name.length;
      any = true;
    } else if (/[A-Za-z]/.test(c)) {
      const name = sel.slice(i).match(/^[A-Za-z][\w-]*/)[0];
      ok = el.tag === name;
      i += name.length;
      any = true;
    } else break;
  }
  return any && ok;
}

function queryAll(root, selector) {
  const parts = selector.trim().split(/\s+/);
  let scope = [root];
  for (const part of parts) {
    const next = [];
    for (const node of scope) {
      const desc = [];
      walk(node, desc);
      for (const item of desc) if (matches(item, part)) next.push(item);
    }
    scope = next;
  }
  return scope;
}

class Text {
  constructor(text) {
    this.nodeType = 3;
    this.text = text;
    this.children = [];
    this.parent = null;
  }
  get textContent() {
    return this.text;
  }
}

class El {
  constructor(tag) {
    this.nodeType = 1;
    this.tag = tag;
    this.attrs = {};
    this.children = [];
    this.parent = null;
    this.listeners = {};
    this.inert = false;
    this.ownerDocument = null;
  }
  append(...items) {
    for (const item of items) this.#place(item, false);
  }
  prepend(...items) {
    for (const item of [...items].reverse()) this.#place(item, true);
  }
  #place(item, front) {
    if (item == null || item === false) return;
    const node = typeof item === 'string' ? new Text(item) : item;
    node.parent = this;
    if (node.ownerDocument == null) node.ownerDocument = this.ownerDocument;
    if (front) this.children.unshift(node);
    else this.children.push(node);
  }
  replaceChildren() {
    this.children = [];
  }
  setAttribute(name, value) {
    this.attrs[name] = String(value);
  }
  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
  }
  hasAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attrs, name);
  }
  removeAttribute(name) {
    delete this.attrs[name];
  }
  get textContent() {
    return this.children.map((child) => child.textContent ?? '').join('');
  }
  set textContent(value) {
    this.children = [];
    if (value) this.append(String(value));
  }
  querySelector(selector) {
    return queryAll(this, selector)[0] ?? null;
  }
  querySelectorAll(selector) {
    return queryAll(this, selector);
  }
  matches(selector) {
    return matches(this, selector);
  }
  closest(selector) {
    let node = this;
    while (node) {
      if (node.matches?.(selector)) return node;
      node = node.parent;
    }
    return null;
  }
  contains(node) {
    if (node === this) return true;
    const all = [];
    walk(this, all);
    return all.includes(node);
  }
  addEventListener(type, fn) {
    (this.listeners[type] ??= []).push(fn);
  }
  remove() {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }
  focus() {
    if (this.ownerDocument) this.ownerDocument.activeElement = this;
  }
  click() {
    this.dispatchEvent({ type: 'click' });
  }
  dispatchEvent(init) {
    const event = {
      type: init.type,
      key: init.key,
      detail: init.detail ?? null,
      shiftKey: Boolean(init.shiftKey),
      target: this,
      bubbles: true,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    };
    let node = this;
    while (node) {
      for (const fn of node.listeners?.[event.type] ?? []) fn(event);
      node = node.parent;
    }
    return true;
  }
  get id() {
    return this.attrs.id ?? '';
  }
  get tagName() {
    return String(this.tag).toUpperCase();
  }
  get className() {
    return this.attrs.class ?? '';
  }
  set className(value) {
    if (value) this.setAttribute('class', value);
    else this.removeAttribute('class');
  }
}

/** Install the DOM on the global object. Call once before mounting. */
export function installDom() {
  const document = {
    activeElement: null,
    body: null,
    createElement(tag) {
      const el = new El(tag);
      el.ownerDocument = document;
      return el;
    },
    createElementNS(_ns, tag) {
      return this.createElement(tag);
    },
    createTextNode(text) {
      return new Text(text);
    },
    getElementById(id) {
      const all = [];
      walk(document.body, all);
      return all.find((el) => el.attrs?.id === id) ?? null;
    },
  };
  document.body = new El('body');
  document.body.ownerDocument = document;
  globalThis.Element = El;
  globalThis.HTMLElement = El;
  globalThis.document = document;
  return document;
}
