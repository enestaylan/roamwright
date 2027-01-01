/**
 * Handle named jobs on the worker side of the Roamwright pool protocol.
 *
 * ```js
 * attachWorker({ port: self, jobs: { double: ({ value }) => value * 2 } });
 * ```
 *
 * @level matter
 * @need a worker that does named jobs for the page
 * @module
 */
import { isWork } from '../frames/in-steps.js';

const HEARS = 12; // milliseconds after which long work hears whether somebody is in a hurry

// Until the messages that have come are handed out. (A timer waits 4 ms once they follow one another.)
function turn() {
  return new Promise(resolve => {
    if (globalThis.setImmediate) return void globalThis.setImmediate(resolve);
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });
}

// Transfer backing stores once, including when several views share a buffer.
function transferList(result) {
  const buffers = new Set();
  const visited = new Set();
  function visit(value) {
    if (value === null || typeof value !== 'object') return;
    if (ArrayBuffer.isView(value)) {
      if (value.buffer instanceof ArrayBuffer) buffers.add(value.buffer);
    } else if (value instanceof ArrayBuffer) {
      buffers.add(value);
    } else if (!visited.has(value)) {
      visited.add(value);
      for (const child of Object.values(value)) visit(child);
    }
  }
  visit(result);
  return [...buffers];
}

/**
 * Bind a pool worker to a message port. Jobs receive the input carried in the
 * request, and may answer with a generator (runtime/frames/in-steps.js), which is run to its end. A loader returns a module exposing a jobs
 * object, which may supply several handlers at once. Requests, including asynchronous work, finish FIFO, but for one in a hurry (`isUrgent`), which goes before all that wait,
 * and has a generator put aside until it is done. ArrayBuffers in a
 * successful result transfer to the caller. A handler that needs its own copy must keep a separate buffer before returning the
 * result. Once it can take jobs it says so (`{ isUp: true }`), for a page that is busy sends a worker nothing until it is up.
 *
 * @param {object} options
 * @param {MessagePort} options.port What the messages come through (a worker's `self`).
 * @param {Record<string, Function>} [options.jobs={}] The jobs by name.
 * @param {Record<string, () => Promise<{ jobs: object }>>} [options.loaders={}] For jobs whose module is loaded when first asked for:
 *   its loader by the job's name.
 */
export function attachWorker({ port, jobs = {}, loaders = {} }) {
  const handlers = new Map(Object.entries(jobs));
  const modules = new Map(Object.entries(loaders));
  async function load(name) {
    if (handlers.has(name)) return;
    const fetchModule = modules.get(name);
    if (!fetchModule) throw new Error('Unknown job: ' + name);
    const module = await fetchModule();
    for (const [job, handler] of Object.entries(module.jobs)) handlers.set(job, handler);
    if (!handlers.has(name)) throw new Error('Module did not provide job: ' + name);
  }
  handlers.set('load', async name => {
    await load(name);
    return null;
  });
  // Runs work to its end; whoever is in a hurry comes in between two of its steps, but not into what was itself asked for so.
  async function finish(work, isUrgent) {
    for (let heard = performance.now(); ; ) {
      const step = work.next();
      if (step.done) return step.value;
      if (isUrgent || performance.now() - heard < HEARS) continue;
      await turn();
      for (let next = takeHurried(); next; next = takeHurried()) await answer(next);
      heard = performance.now();
    }
  }
  async function answer({ job, input, number, isUrgent = false }) {
    try {
      await load(job);
      const answer = await handlers.get(job)(input),
        yields = isWork(answer),
        result = yields ? await finish(answer, isUrgent) : answer;
      port.postMessage({ result, number, yields, doneAt: performance.timeOrigin + performance.now() }, transferList(result)); // (a busy page hears of it later)
    } catch (error) {
      port.postMessage({ error: String(error?.message ?? error) || 'Job failed', number });
    }
  }
  const waiting = [],
    takeHurried = () => {
      const at = waiting.findIndex(({ isUrgent }) => isUrgent);
      return at < 0 ? null : waiting.splice(at, 1)[0];
    };
  let isWorking = false;
  async function workOff() {
    isWorking = true;
    await turn(); // what was sent while the script came lies behind the first, and somebody may be in a hurry for it
    while (waiting.length) {
      await answer(takeHurried() ?? waiting.shift());
      if (waiting.length) await turn(); // so that what was sent meanwhile is among those to choose from
    }
    isWorking = false;
  }
  port.onmessage = ({ data }) => {
    waiting.push(data);
    if (!isWorking) void workOff();
  };
  port.postMessage?.({ isUp: true });
}
