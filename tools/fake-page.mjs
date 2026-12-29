/**
 * The least of a browser's page, for tests in Node of what stands on one: a panel, a search, a card, a whole title. Its elements keep what
 * they are told, hear events that rise to their parents, and are found by tag, id, class and attribute. Nothing is laid out and nothing is
 * drawn: a canvas counts what is asked of it, and a frame comes as soon as it is asked for.
 *
 * ```js
 * import assert from 'node:assert/strict';
 * import test from 'node:test';
 * import { createSearchDoor } from 'roamwright/runtime/search/search-door.js';
 * import { fakePage } from 'roamwright/tools/fake-page.mjs';
 *
 * test('the button opens the search', async () => {
 *   const host = fakePage(),
 *     button = host.document.createElement('button');
 *   let isOpen = false;
 *   const door = createSearchDoor({ host, button, fetch: async () => ({ open: () => (isOpen = true), isOpen: () => isOpen }) });
 *   button.click();
 *   await door.get();
 *   await new Promise(setImmediate);
 *   assert.ok(isOpen);
 * });
 * ```
 *
 * @module
 */
const VOID = new Set(['input', 'path', 'br', 'img']);

const context2d = () =>
  new Proxy(
    { calls: {} },
    {
      get(kept, name) {
        if (name in kept) return kept[name];
        if (name === 'measureText') return text => ({ width: text.length * 6 });
        if (name === 'getImageData' || name === 'createImageData')
          return (...size) => ({ data: new Uint8ClampedArray(4 * (size.at(-2) || 1) * (size.at(-1) || 1)) });
        return () => {
          kept.calls[name] = (kept.calls[name] ?? 0) + 1;
          return { addColorStop() {} };
        };
      },
      // what is set of it, a colour or a font, stands, as a canvas keeps it
      set(kept, name, value) {
        kept[name] = value;
        return true;
      },
    },
  );

// `tag#id.class[name=value]:not([hidden])`, the parts any of which may be left out, and with a space before it what it stands in
function isMatch(element, selector) {
  return selector.split(',').some(whole => {
    const steps = whole.trim().split(/\s+/),
      text = steps.pop(),
      hidden = text.includes(':not([hidden])'),
      plain = text.replace(':not([hidden])', ''),
      tag = plain.match(/^[\w-]+/)?.[0];
    if (hidden && element.hidden) return false;
    if (tag && element.tagName !== tag.toUpperCase()) return false;
    for (const [, id] of plain.matchAll(/#([\w-]+)/g)) if (element.id !== id) return false;
    for (const [, name] of plain.matchAll(/\.([\w-]+)/g)) if (!element.classList.contains(name)) return false;
    for (const [, name, value] of plain.matchAll(/\[([\w-]+)(?:="?([^\]"]*)"?)?\]/g)) {
      const has = element.getAttribute(name);
      if (has === null || (value !== undefined && has !== value)) return false;
    }
    return !steps.length || !!element.parentNode?.closest?.(steps.join(' '));
  });
}

class FakeElement {
  /**
   * @param {string} tag Its tag, in small letters.
   * @param {FakeElement | null} doc The document it belongs to.
   */
  constructor(tag, doc) {
    Object.assign(this, { tagName: tag.toUpperCase(), ownerDocument: doc, parentNode: null, children: [], heard: {}, attributes: {} });
    Object.assign(this, {
      style: { setProperty: (name, value) => (this.style[name] = value) },
      dataset: {},
      className: '',
      id: '',
      hidden: false,
      value: '',
      scrollTop: 0,
      width: 0,
      height: 0,
    });
    Object.assign(this, { clientWidth: 800, clientHeight: 600, own: '' });
  }
  get classList() {
    const names = () => this.className.split(/\s+/).filter(Boolean),
      toggle = (name, on = !names().includes(name)) =>
        (this.className = [...names().filter(each => each !== name), ...(on ? [name] : [])].join(' '));
    return { contains: name => names().includes(name), toggle, add: name => toggle(name, true), remove: name => toggle(name, false) };
  }
  get textContent() {
    return this.own + this.children.map(child => child.textContent).join('');
  }
  set textContent(text) {
    this.replaceChildren();
    this.own = String(text);
  }
  set innerHTML(markup) {
    this.textContent = '';
    const open = [this];
    for (const [, tag, given, , text] of markup.matchAll(/<(\/?[\w-]+)([^>]*?)(\/?)>|([^<]+)/g)) {
      if (text !== undefined) open.at(-1).own += text;
      else if (tag[0] === '/') open.pop();
      else {
        const child = new FakeElement(tag, this.ownerDocument);
        for (const [, name, value = ''] of given.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) child.setAttribute(name, value);
        open.at(-1).append(child);
        if (!VOID.has(tag)) open.push(child);
      }
    }
  }
  insertAdjacentHTML(where, markup) {
    const made = new FakeElement('template', this.ownerDocument);
    made.innerHTML = markup;
    this.place(where === 'afterbegin' ? 0 : this.children.length, made.children);
  }
  contains(element) {
    for (let at = element; at; at = at.parentNode) if (at === this) return true;
    return false;
  }
  get childElementCount() {
    return this.children.length;
  }
  get firstChild() {
    return this.children[0] ?? null;
  }
  append(...more) {
    this.place(this.children.length, more);
  }
  prepend(...more) {
    this.place(0, more);
  }
  get nextSibling() {
    return this.parentNode?.children[this.parentNode.children.indexOf(this) + 1] ?? null;
  }
  insertBefore(child, next) {
    child.remove();
    this.place(next ? this.children.indexOf(next) : this.children.length, [child]);
    return child;
  }
  appendChild(child) {
    this.append(child);
    return child;
  }
  place(at, more) {
    for (const child of more) {
      if (typeof child === 'string') this.own += child;
      else {
        child.remove();
        child.parentNode = this;
        this.children.splice(at++, 0, child);
      }
    }
  }
  remove() {
    if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(child => child !== this);
    this.parentNode = null;
  }
  replaceChildren(...more) {
    for (const child of this.children) child.parentNode = null;
    this.children = [];
    this.own = '';
    this.append(...more);
  }
  setAttribute(name, value) {
    if (name === 'class') this.className = value;
    else if (name === 'id' || name === 'hidden') this[name] = name === 'id' ? value : true;
    else if (name.startsWith('data-')) this.dataset[name.slice(5).replace(/-(\w)/g, (_, letter) => letter.toUpperCase())] = value;
    else this.attributes[name] = String(value);
  }
  removeAttribute(name) {
    delete this.attributes[name];
  }
  getAttribute(name) {
    if (name === 'hidden') return this.hidden ? '' : null;
    if (name.startsWith('data-'))
      return this.dataset[name.slice(5).replace(/-(\w)/g, (_, letter) => letter.toUpperCase())]?.toString() ?? null;
    return this.attributes[name] ?? (typeof this[name] === 'string' ? this[name] : null);
  }
  querySelectorAll(selector) {
    return this.children.flatMap(child => [...(isMatch(child, selector) ? [child] : []), ...child.querySelectorAll(selector)]);
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  closest(selector) {
    return isMatch(this, selector) ? this : (this.parentNode?.closest?.(selector) ?? null);
  }
  addEventListener(type, hear) {
    (this.heard[type] ??= new Set()).add(hear);
  }
  removeEventListener(type, hear) {
    this.heard[type]?.delete(hear);
  }
  // An event told here rises to the parents, the document and its window, until someone stops it.
  tell(type, given = {}) {
    const event = {
      type,
      target: this,
      preventDefault: () => (event.isKept = true),
      stopPropagation: () => (event.isStopped = true),
      ...given,
    };
    for (let at = this; at && !event.isStopped; at = at.parentNode ?? at.above) at.heard[type]?.forEach(hear => hear(event));
    return event;
  }
  dispatchEvent({ type }) {
    this.tell(type);
    return true;
  }
  click() {
    this.tell('click');
  }
  focus() {
    this.ownerDocument.activeElement = this;
  }
  blur() {
    this.ownerDocument.activeElement = this.ownerDocument.body;
  }
  getContext(kind) {
    return kind === '2d' ? (this.context ??= context2d()) : null;
  }
  toBlob() {}
  getBoundingClientRect() {
    return { left: 0, top: 0, x: 0, y: 0, width: this.clientWidth, height: this.clientHeight };
  }
}

/**
 * Makes an empty page.
 *
 * An element's `tell(type, given)` sends it an event with what is given and gives the event back, with `isKept` where someone prevented the
 * default; `heard` holds who listens, by the event's type.
 * @returns {object} Its window, which is what a component's `host` takes: `document` with a head and a body, a size of 1200 by 800, a clock
 *   that goes on a tenth of a second with each frame, and an address and a history (`steps`, the whole of it) that go on with `pushState`
 *   and back with `back()`, which tells of a `popstate`; what is to be done again and again (`setInterval`) is done by `tick()`.
 */
export function fakePage() {
  const document = new FakeElement('document', null),
    window = new FakeElement('window', document),
    make = tag => new FakeElement(tag, document);
  const location = { pathname: '/', search: '', hash: '', protocol: 'https:', href: 'https://page.test/' },
    steps = [{ state: null, to: '/' }],
    again = new Set();
  let step = 0;
  function show(to) {
    const { pathname, search, hash, href } = new URL(to, location.href);
    Object.assign(location, { pathname, search, hash, href });
    return pathname + search + hash;
  }
  const history = {
    steps,
    get state() {
      return steps[step].state;
    },
    pushState(state, _title, to) {
      steps.splice(++step, Infinity, { state, to: show(to ?? steps[step - 1].to) });
    },
    replaceState(state, _title, to) {
      steps[step] = { state, to: show(to ?? steps[step].to) };
    },
    go(by) {
      if (!steps[step + by]) return;
      show(steps[(step += by)].to);
      window.tell('popstate', { state: steps[step].state });
    },
    back: () => history.go(-1),
    forward: () => history.go(1),
  };
  let now = 0; // a frame is drawn as soon as it is asked for, a tenth of a second after the last
  document.above = window;
  document.ownerDocument = document;
  Object.assign(document, { head: make('head'), body: make('body'), createElement: make, activeElement: null, defaultView: window });
  document.append(document.head, document.body);
  document.getElementById = id => document.querySelector(`#${id}`);
  for (const type of ['addEventListener', 'removeEventListener', 'tell']) window[type] = window[type].bind(window);
  return Object.assign(window, {
    document,
    devicePixelRatio: 1,
    innerWidth: 1200,
    innerHeight: 800,
    requestAnimationFrame: work => (work((now += 100)), 0),
    performance: { now: () => now },
    getComputedStyle: () => ({ flexDirection: 'row', getPropertyValue: () => '' }),
    setTimeout,
    clearTimeout,
    Path2D: class {
      moveTo() {}
      lineTo() {}
      closePath() {}
    },
    location,
    history,
    setInterval: work => (again.add(work), work),
    clearInterval: work => void again.delete(work),
    tick: () => again.forEach(work => work()),
    ImageData: class {
      constructor(data, width, height) {
        Object.assign(this, { data, width, height });
      }
    },
  });
}
