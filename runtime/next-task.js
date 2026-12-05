/**
 * A queue that runs each function given to it as the next task, in the order given.
 *
 * A nested `setTimeout` waits four milliseconds before it runs, however small a wait it asks for. A message through a
 * `MessageChannel` does not, so a page that asks the card something again and again (`runtime/gpu-timing.js`: has a fence
 * been passed) or hands it work a little at a time (`rendering/warm-pipelines.js`) runs between the page's own tasks
 * without holding them up.
 *
 * @returns {(run: () => void) => void} Queues `run` as the next task.
 */
export function createNextTask() {
  let channel = null; // made at the first task: a port with a listener keeps a Node process alive, and a world's offline
  // tests load this module without ever queueing one
  const waiting = [];
  return run => {
    waiting.push(run);
    if (!channel) {
      channel = new MessageChannel();
      channel.port1.onmessage = () => waiting.shift()();
    }
    channel.port2.postMessage(0);
  };
}
