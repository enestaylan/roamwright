/**
 * Events between the parts of a page that do not know one another: one part says that something happened, others listen for it by
 * name.
 *
 * ```js
 * const { emit, on } = createEvents();
 * on('land:raised', land => console.log(land + ' stands'));
 * emit('land:raised', 'haven');
 * ```
 *
 * @level world
 * @need one part of the page telling the others that something happened
 * @module
 */

/**
 * Listens on the page for a part that is taken off it again.
 *
 * @param {(() => void)[]} cleanups What the part undoes when it goes; each listener's end is put at the end.
 * @returns {(target: EventTarget | null | undefined, type: string, handler: Function, options?: object | boolean) => void} Listens on a
 *   target; one that is not there, or that takes no listeners, is passed over.
 */
export function listensUntil(cleanups) {
  return (target, type, handler, options) => {
    if (!target?.addEventListener) return;
    target.addEventListener(type, handler, options);
    cleanups.push(() => target.removeEventListener(type, handler, options));
  };
}

/**
 * Independent synchronous event channels. Listeners run in registration order.
 *
 * `on` returns a function that withdraws that one listener. `onFor` registers a listener on behalf of an owner (a place
 * built for a while, say), and `releaseListeners` withdraws all of an owner's listeners together when that owner is let go,
 * so a listener never keeps a released owner's objects alive.
 *
 * @returns {{
 *   on: (name: string, listener: Function) => () => void,
 *   onFor: (owner: unknown, name: string, listener: Function) => () => void,
 *   releaseListeners: (owner: unknown) => number,
 *   emit: (name: string, ...args: unknown[]) => void,
 * }}
 */
export function createEvents() {
  const listeners = new Map(),
    owned = new Map();
  function on(name, listener) {
    const list = listeners.get(name);
    if (list) list.push(listener);
    else listeners.set(name, [listener]);
    return () => {
      const current = listeners.get(name);
      const at = current ? current.indexOf(listener) : -1;
      // A fresh list rather than a splice, so an emit already running over the old one still reaches every listener.
      if (at >= 0) listeners.set(name, current.slice(0, at).concat(current.slice(at + 1)));
    };
  }
  function onFor(owner, name, listener) {
    const off = on(name, listener);
    const list = owned.get(owner);
    if (list) list.push(off);
    else owned.set(owner, [off]);
    return off;
  }
  function releaseListeners(owner) {
    const list = owned.get(owner);
    if (!list) return 0;
    owned.delete(owner);
    for (const off of list) off();
    return list.length;
  }
  function emit(name, ...args) {
    const list = listeners.get(name);
    if (list) for (const listener of list) listener(...args);
  }
  return { on, onFor, releaseListeners, emit };
}
