/**
 * Runs small pieces of work one after another as soon as the page has a turn, without the four milliseconds a nested timer waits.
 *
 * ```js
 * const next = createNextTask();
 * next(() => {}); // runs as the next task
 * ```
 *
 * @level matter
 * @need long work cut into small pieces that run at once and still let the page breathe
 * @module
 */

/**
 * A queue that runs each function given to it as the next task, in the order given.
 *
 * A nested `setTimeout` waits four milliseconds before it runs, however small a wait it asks for. A message through a
 * `MessageChannel` does not, so a page that asks the card something again and again (`runtime/frames/gpu-timing.js`: has a fence
 * been passed) or hands it work a little at a time (`rendering/loading/warm-pipelines.js`) runs between the page's own tasks
 * without holding them up.
 *
 * @returns {(run: () => void) => void} Queues `run` as the next task.
 */
export function createNextTask() {
  let channel = null; // made at the first task: most who load this module never queue one
  const waiting = [];
  return run => {
    waiting.push(run);
    if (!channel) {
      channel = new MessageChannel();
      channel.port1.onmessage = () => {
        const next = waiting.shift();
        if (!waiting.length) channel.port1.unref?.(); // in Node a listening port keeps the process alive: only while a task waits
        next();
      };
    }
    channel.port1.ref?.();
    channel.port2.postMessage(0);
  };
}
