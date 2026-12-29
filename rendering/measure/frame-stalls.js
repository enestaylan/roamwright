/**
 * What the time between two shown frames is made of on a page that shows them. An opt-in recorder for the self-measuring probe
 * (`perf-probe.js`): nothing here runs on an ordinary visit.
 *
 * ```js
 * const stalls = createFrameStalls();
 * ```
 *
 * @level page
 * @need whether a stutter comes from my code, the card or the page around it
 * @module
 */

import { createFrameBurst } from './frame-burst.js';
import { formatFrameAverage, frameAverage, totalsSince } from './frame-totals.js';
import { formatFrameStalls, summarizeFrameStalls } from '../../runtime/frames/perf-probe.js';
import { visibleParts } from './perf-probe-meshes.js';

/**
 * Hides everything the page shows round its canvas: at the canvas and at each of its ancestors up to the body, every other child.
 * What the canvas is laid out by is left, so that the canvas keeps its size.
 *
 * @param {HTMLCanvasElement} canvas The page's canvas.
 * @param {object} [page=globalThis] The page's globals (`document`).
 * @returns {() => void} Shows the page again as it was.
 */
export function hidePageRound(canvas, page = globalThis) {
  const shown = [];
  for (let element = canvas; element !== page.document.body; element = element.parentElement) {
    for (const child of element.parentElement.children)
      if (child !== element) {
        shown.push([child, child.style.display]);
        child.style.display = 'none';
      }
  }
  return () => {
    for (const [child, display] of shown) child.style.display = display;
  };
}

const CAPACITY_FRAMES = 1200; // frames kept: twenty seconds at sixty a second, with room for a faster screen

/**
 * Records, for each frame shown while it runs, how long the frame stood, how long the page's script took in it (every animation
 * frame callback of the frame: a page's own loop and what else it asked for), and how long the page's thread was held around
 * that script by work that is not the script.
 *
 * While it runs, `requestAnimationFrame` is wrapped, so that each callback of a frame is timed from its start to its end (the
 * callbacks of one frame share one timestamp: a new one begins a new frame). After the last of them the thread asks to be called
 * back as soon as it is free, over and over: how long each ask takes to come back is how long the thread was held after the
 * script, by the browser's rendering steps for the frame (style, layout, paint, commit), by another task, or by a collection.
 * The last of these waits ends where the next frame's callbacks begin, and is kept apart as the hold before them. A thread left
 * waiting for the compositor is called back at once.
 *
 * A frame's figures are medians over the frames recorded since `start` or `clear` (`runtime/frames/perf-probe.js`, `summarizeFrameStalls`).
 *
 * @param {object} [options]
 * @param {object} [options.page=globalThis] The page's globals (`setTimeout`, `requestAnimationFrame`).
 * @param {() => number} [options.clock=() => performance.now()] Milliseconds, the clock the samples are compared on.
 * @returns {{ start: () => void, clear: () => void, report: () => object, stop: () => void }} `report` is the summary of the frames recorded.
 */
export function createFrameStalls({ page = globalThis, clock = () => performance.now() } = {}) {
  const samples = {
    count: 0,
    intervals: new Float64Array(CAPACITY_FRAMES),
    befores: new Float64Array(CAPACITY_FRAMES),
    scripts: new Float64Array(CAPACITY_FRAMES),
    holds: new Float64Array(CAPACITY_FRAMES), // the timers' longest wait
    messageHolds: new Float64Array(CAPACITY_FRAMES), // the messages' longest wait
  };
  // The two asks, each with what it has seen since the frame's callbacks ended: when it last came back, and its longest wait
  const timer = { lastFree: 0, hold: 0, since: false, handle: 0 },
    message = { lastFree: 0, hold: 0, since: false, port: null },
    loops = [timer, message];
  let running = false,
    pageRequest = null, // the page's own requestAnimationFrame while this recorder's stands in its place
    ownRequest = null, // the wrapper, to take down only while it is the outermost
    channel = null,
    frameAt = NaN, // the time of the frame whose callbacks are running, on the frame clock: none yet
    firstStart = 0, // when the frame's first callback began, on the clock
    lastEnd = 0; // when its last callback ended
  // The frame whose callbacks just ended: its figures are kept, and the next frame starts clean.
  function keep(next, began) {
    if (samples.count < CAPACITY_FRAMES) {
      const i = samples.count++;
      samples.intervals[i] = next - frameAt;
      samples.befores[i] = began - Math.max(timer.lastFree, message.lastFree);
      samples.scripts[i] = lastEnd - firstStart;
      samples.holds[i] = timer.hold;
      samples.messageHolds[i] = message.hold;
    }
    for (const loop of loops) loop.hold = 0;
  }
  // A callback of the page's, timed; the first of a frame opens it, and closes the one before.
  function timed(callback) {
    return at => {
      const began = clock();
      if (at !== frameAt) {
        if (Number.isNaN(frameAt))
          for (const loop of loops) loop.hold = 0; // the first frame: what went before it is not a frame's
        else keep(at, began);
        frameAt = at;
        firstStart = began;
      }
      try {
        callback(at);
      } finally {
        lastEnd = clock();
        for (const loop of loops) loop.since = true;
      }
    };
  }
  // An ask came back: the thread is free. Its wait is a hold; the first after the callbacks began where they ended.
  function answered(loop) {
    const at = clock();
    if (!running) return;
    loop.hold = Math.max(loop.hold, at - (loop.since ? lastEnd : loop.lastFree));
    loop.lastFree = at;
    loop.since = false;
    ask(loop);
  }
  const askTimer = () => (timer.handle = page.setTimeout(() => answered(timer), 0));
  function ask(loop) {
    if (loop === timer) askTimer();
    else message.port.postMessage(0);
  }
  return {
    /** Records from the next frame shown. One recorder runs on a page at a time. */
    start() {
      if (running) return;
      running = true;
      frameAt = NaN;
      for (const loop of loops) {
        loop.lastFree = clock();
        loop.hold = 0;
        loop.since = false;
      }
      channel = new page.MessageChannel();
      message.port = channel.port2;
      channel.port1.onmessage = () => answered(message);
      pageRequest = page.requestAnimationFrame;
      ownRequest = callback => pageRequest.call(page, timed(callback));
      page.requestAnimationFrame = ownRequest;
      askTimer();
      ask(message);
    },
    /** Forgets the frames recorded so far; goes on recording. */
    clear() {
      samples.count = 0;
    },
    report: () => summarizeFrameStalls(samples),
    stop() {
      if (!running) return;
      running = false;
      page.clearTimeout(timer.handle);
      channel.port1.close();
      channel.port2.close();
      // a wrapper put over this one meanwhile is left standing: it still hands this one its callbacks, which time nothing now
      if (page.requestAnimationFrame === ownRequest) page.requestAnimationFrame = pageRequest;
    },
  };
}

/**
 * For each phase, what its frames are made of (`frame-stalls.js`) and what each of them hands the card (`frame-burst.js`). A
 * phase is `[what, change, undo]`: the change is made, the frames are kept for `stallMs` once the page has had `settleMs` to
 * take it, the figures are told, and the change is undone. Nothing is logged for a long frame meanwhile.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer
 * @param {Array<[string, () => void | undefined, (() => void) | undefined]>} options.phases
 * @param {(kind: string, text: string) => void} options.noteLog
 * @param {(ms: number) => Promise<void>} options.wait
 * @param {number} [options.stallMs=8000] Frames kept for each phase.
 * @param {number} [options.settleMs=1000] Before a phase's frames are kept.
 * @param {object} [options.page=globalThis]
 * @param {() => number} [options.clock=() => performance.now()]
 * @returns {Promise<string[]>} One line for each phase.
 */
export async function measureFrameStalls({
  renderer,
  phases,
  noteLog,
  wait,
  stallMs = 8000,
  settleMs = 1000,
  page = globalThis,
  clock = () => performance.now(),
}) {
  const stalls = createFrameStalls({ page, clock }),
    burst = createFrameBurst({ renderer, noteLog, page, now: clock, longFrameMs: Infinity }),
    told = [];
  stalls.start();
  for (const [what, change, undo] of phases) {
    change?.();
    await wait(settleMs);
    stalls.clear();
    const since = burst.totals();
    await wait(stallMs);
    told.push(`${what}: ${formatFrameStalls(stalls.report())}; ${formatFrameAverage(frameAverage(totalsSince(burst.totals(), since)))}`);
    undo?.();
  }
  stalls.stop();
  burst.stop();
  return told;
}

/**
 * Measures a visible page in phases: as it is, without the page round the canvas, with its loop idle, with the canvas hidden or
 * smaller, and without its uninstanced meshes or the whole scene. This is the `stalls` self-probe's scene setup; the timing and
 * attribution stay in `measureFrameStalls`.
 *
 * @param {object} options
 * @param {THREE.Scene} options.scene Active world scene.
 * @param {THREE.WebGLRenderer} options.renderer Active renderer.
 * @param {{ quality: string, measuring?: boolean }} options.state Live engine state.
 * @param {() => number} options.viewportWidth Current viewport width in CSS pixels.
 * @param {() => number} options.viewportHeight Current viewport height in CSS pixels.
 * @param {(w: number, h?: number, pr?: number) => void} options.holdSize Locks or releases viewport size.
 * @param {(kind: string, text: string) => void} options.noteLog Diagnostic log writer.
 * @param {(ms: number) => Promise<void>} options.wait Async sleep helper.
 * @param {number} options.stallMs Frames kept for each phase, in milliseconds.
 * @param {() => number} options.clock Monotonic clock in milliseconds.
 * @returns {Promise<string[]>} One line for each phase.
 */
export async function measureVisibleStalls({
  scene,
  renderer,
  state,
  viewportWidth,
  viewportHeight,
  holdSize,
  noteLog,
  wait,
  stallMs,
  clock,
}) {
  const { drawn, meshes } = visibleParts(scene),
    showKind = (kind, on) => {
      for (const mesh of meshes[kind]) mesh.visible = on;
    },
    show = on => {
      for (const child of drawn) child.visible = on;
    },
    canvas = renderer.domElement,
    density = canvas.width / viewportWidth(),
    // the page's loop asked nothing of: it returns before updating or drawing (the page's `measuring` flag)
    idle = on => (state.measuring = on),
    // the canvas drawn at a share of its pixels (as the full probe halves the picture): its density times the share
    drawnAt = share => holdSize(viewportWidth(), viewportHeight(), density * share),
    ownSize = () => holdSize(0);
  let showPage = () => {};
  return measureFrameStalls({
    renderer,
    phases: [
      ['as it is'],
      ['without the page round the canvas', () => (showPage = hidePageRound(canvas)), () => showPage()],
      ["the page's loop idle", () => idle(true), () => idle(false)],
      [
        "the canvas hidden and the page's loop idle",
        () => {
          idle(true);
          canvas.style.visibility = 'hidden';
        },
        () => {
          canvas.style.visibility = '';
          idle(false);
        },
      ],
      ['the canvas at half its pixels', () => drawnAt(0.5), ownSize],
      [
        "the canvas at half its pixels and the page's loop idle",
        () => {
          drawnAt(0.5);
          idle(true);
        },
        () => {
          ownSize();
          idle(false);
        },
      ],
      ['the canvas at a quarter of its pixels', () => drawnAt(0.25), ownSize],
      [
        "the canvas at a quarter of its pixels and the page's loop idle",
        () => {
          drawnAt(0.25);
          idle(true);
        },
        () => {
          ownSize();
          idle(false);
        },
      ],
      ['without the uninstanced meshes', () => showKind('single', false), () => showKind('single', true)],
      ['without anything in the scene', () => show(false), () => show(true)],
    ],
    noteLog,
    wait,
    stallMs,
    clock,
  });
}
