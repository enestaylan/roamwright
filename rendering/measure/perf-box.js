/**
 * A small box in the corner of the page with the frame rate and what it costs.
 *
 * ```js
 * const box = createPerfBox({
 *   canvas: () => document.createElement('canvas'),
 *   textElement: () => document.body.appendChild(document.createElement('pre')),
 *   workerUrl: () => null, // without a worker it writes the lines itself
 *   measureMemory: () => null,
 * });
 * console.log(typeof box);
 * ```
 *
 * @level page
 * @need the frame rate and what it costs, in a corner of the page
 * @module
 */

import { whenIdle } from '../../runtime/frames/when-idle.js';
import { createPerfBoxState, formatPerfBoxLines } from '../../runtime/frames/perf-box-text.js';

/**
 * Page-side controller for the on-screen performance box. On first display it transfers the canvas to a
 * dedicated Web Worker (`OffscreenCanvas`) so formatting and 2D text rendering cost the main render loop
 * nothing; where `transferControlToOffscreen` is unavailable or fails, it writes the exact same formatted
 * lines into `textElement`. Memory estimation runs asynchronously in idle time every `memoryEveryMs`.
 *
 * @param {object} options
 * @param {() => HTMLCanvasElement | null} options.canvas Returns the `<canvas>` element for worker rendering.
 * @param {() => HTMLElement | null} options.textElement Returns the fallback `<pre>` element for text rendering.
 * @param {() => string | URL | null} [options.workerUrl] Module URL of the metrics worker entry script.
 * @param {() => { script: number, meshes: number, textures: number, targets: number } | null} options.measureMemory Computes current memory breakdown in bytes.
 * @param {() => number} [options.workerCount] Number of active background pool workers.
 * @param {number} [options.maxDensity=3] Maximum backing pixel density sent to the metrics worker.
 * @param {number} [options.memoryEveryMs=3000] Milliseconds between idle memory reckonings.
 * @param {number} [options.idleTimeoutMs=1000] Timeout passed to `requestIdleCallback` in milliseconds.
 * @param {object} [options.page=globalThis] Host exposing `window`, `performance`, `navigator`, `devicePixelRatio`, `Worker`, and `setTimeout`.
 * @returns {{ show: (sample: object) => void, dispose: () => void }}
 */
export function createPerfBox({
  canvas: getCanvas,
  textElement: getTextElement,
  workerUrl = () => null,
  measureMemory,
  workerCount = () => 0,
  maxDensity = 3,
  memoryEveryMs = 3000,
  idleTimeoutMs = 1000,
  page = globalThis,
}) {
  const kept = createPerfBoxState();
  let worker = null,
    asked = false,
    memory = null,
    nextMemory = 0;

  function begin() {
    asked = true;
    const canvas = getCanvas?.();
    const url = workerUrl?.();
    if (!canvas?.transferControlToOffscreen || !url) return;
    try {
      const WorkerCtor = page.Worker;
      worker = new WorkerCtor(url, { type: 'module' });
      const drawn = canvas.transferControlToOffscreen();
      const density = Math.min(page.devicePixelRatio || 1, maxDensity);
      worker.postMessage({ canvas: drawn, density }, [drawn]);
      worker.onmessage = ({ data }) => {
        canvas.style.width = data.wide + 'px';
        canvas.style.height = data.high + 'px';
      };
      canvas.hidden = false;
    } catch {
      worker = null; // fall back to plain text rendering on the page
    }
  }

  function reckonMemory(now) {
    if (now < nextMemory) return;
    nextMemory = now + memoryEveryMs;
    const reckon = () => {
      memory = measureMemory();
    };
    whenIdle(reckon, { timeout: idleTimeoutMs, page: page.window ?? page });
  }

  function show(sample) {
    if (!asked) begin();
    reckonMemory(page.performance.now());
    sample.memory = memory;
    memory = null;
    const nav = page.navigator;
    // Active threads: main thread + builder pool + metrics worker + active service worker.
    sample.threads = 1 + workerCount() + (worker ? 1 : 0) + (nav?.serviceWorker?.controller ? 1 : 0);
    if (worker) worker.postMessage(sample);
    else {
      const textEl = getTextElement?.();
      if (textEl) textEl.textContent = formatPerfBoxLines(kept, sample).join('\n');
    }
  }

  function dispose() {
    worker?.terminate?.();
    worker = null;
    asked = false;
    memory = null;
    nextMemory = 0;
  }

  return { show, dispose };
}
