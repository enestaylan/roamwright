/**
 * The animation loop of a world: one step and one drawing per screen refresh, at most sixty a second, paused while the page is hidden, with the world's
 * step held to a longest one, the script's work watched, and the frame rate read out now and then.
 *
 * ```js
 * const loop = createFrameLoop({
 *   isPaused: () => document.hidden,
 *   step: dt => dt > 0, // the world moves by `dt` seconds, never more than a tenth
 *   render: () => renderer.render(scene, camera),
 *   requestFrame: () => {},
 * });
 * loop.frame(0); // one frame by hand; `loop.start()` lets them follow the screen
 * ```
 *
 * @level world
 * @need a clock for each frame that never jumps and rests while the page is hidden
 * @module
 */

import { MOST_FRAMES, createFrameCap } from './frame-cap.js';

/**
 * The loop stands until its `start` is called.
 * @param {object} options
 * @param {(dt: number, now: number, drawn: boolean) => boolean} options.step One step of the world by `dt` seconds; `drawn` if
 *   the frame is to be drawn. Answers whether it is drawn after all (a held picture need not be).
 * @param {(dt: number) => void} options.render Draws the frame.
 * @param {() => boolean} [options.isPaused] True while the page is hidden, or something else drives the world.
 * @param {number} [options.most=MOST_FRAMES] The most frames a second, whatever the screen shows: 60; Infinity for one at every refresh.
 * @param {(now: number) => boolean} [options.takeFrame] False for a refresh to be passed over (`runtime/frames/steady-frames.js`).
 * @param {() => boolean} [options.isDrawn] False for a frame that is stepped and not drawn (a world mostly covered by a panel).
 * @param {() => void} [options.onStart] At the start of each frame taken, before anything of it.
 * @param {() => void} [options.onResume] The first frame after a pause, which only marks the time.
 * @param {(dt: number) => void} [options.onDrawn] After the frame's step and drawing.
 * @param {(ms: number, scriptMs: number) => void} [options.onFrame] How long the frame lasted, and the script's share of it.
 * @param {{ due: (now: number) => boolean, done: (now: number) => void }} [options.fit] Times a drawn frame now and then
 *   (`runtime/device/quality-fit.js`).
 * @param {() => ((() => void) | null | undefined)} [options.timeCard] Asked at the first frame of each read-out: begins timing
 *   the card's work, and answers what ends it.
 * @param {(reading: object) => void} [options.onReadout] Every `readoutEvery` seconds, with the readings.
 * @param {number} [options.maxStep=0.1] The longest step the world takes in one frame, in seconds: a hitch is not made up all
 *   at once.
 * @param {number} [options.readoutEvery=0.5] Seconds between readings.
 * @param {(run: (now: number) => void) => any} [options.requestFrame]
 * @param {() => number} [options.clock] Milliseconds, for the script's work.
 * @returns {{ start: () => void, frame: (now: number) => void, readings: object, rest: () => void, readOutSoon: () => void,
 *   uncap: (isFree?: boolean) => void }} `start` has the first frame drawn at the screen's next refresh, and
 *   the others after it. `readings`: `fps`,
 *   `ms` (a frame), `scriptMs` (the script's part of a frame), and the `seconds` and `frames` they were read over. `rest()`
 *   forgets when the last frame was, so the next only marks the time; `readOutSoon()` reads out at the next frame; `uncap()` draws at every
 *   refresh, for a tool that times frames, until `uncap(false)`.
 */
export function createFrameLoop({
  step,
  render,
  isPaused = () => false,
  most = MOST_FRAMES,
  takeFrame = () => true,
  isDrawn = () => true,
  onStart = () => {},
  onResume = () => {},
  onDrawn = () => {},
  onFrame = () => {},
  fit = null,
  timeCard = () => null,
  onReadout = () => {},
  maxStep = 0.1,
  readoutEvery = 0.5,
  requestFrame = run => requestAnimationFrame(run),
  clock = () => performance.now(),
}) {
  const readings = { fps: 60, ms: 16.7, scriptMs: 0, seconds: readoutEvery, frames: Math.round(readoutEvery * 60) };
  let last = 0, // the time of the last frame, in milliseconds; 0 when there is none to count from
    since = 0, // seconds since the last read-out,
    count = 0, // the frames in them,
    script = 0, // and the milliseconds the script worked on them
    soon = false;
  const capped = createFrameCap(most);
  let isDue = capped;

  function readOut() {
    readings.fps = count / since;
    readings.seconds = since;
    readings.frames = count;
    readings.ms = (since / count) * 1000;
    readings.scriptMs = script / count;
    script = since = count = 0;
    soon = false;
    onReadout(readings);
  }

  function frame(now) {
    requestFrame(frame);
    if (isPaused()) {
      last = 0;
      return;
    }
    if (!isDue(now) || !takeFrame(now)) return;
    onStart();
    if (!last) {
      onResume();
      last = now;
      return;
    }
    const lasted = (now - last) / 1000;
    last = now;
    const dt = Math.min(lasted, maxStep),
      drawn = isDrawn(),
      timed = drawn && !!fit?.due(now),
      began = clock(),
      cardDone = count === 0 ? timeCard() : null;
    if (step(dt, now, drawn)) render(dt);
    onDrawn(dt);
    cardDone?.();
    const scriptMs = clock() - began;
    script += scriptMs;
    onFrame(lasted * 1000, scriptMs);
    if (timed) fit.done(now);
    since += lasted;
    count++;
    if (soon || since >= readoutEvery) readOut();
  }

  return {
    start: () => void requestFrame(frame),
    frame,
    readings,
    rest() {
      last = 0;
    },
    readOutSoon() {
      soon = true;
    },
    uncap(isFree = true) {
      isDue = isFree ? () => true : capped;
    },
  };
}

/**
 * Runs a part of the page by a loop of its own while no world's loop does: a map laid over the title, an editor in a page of text.
 *
 * @param {() => boolean} isWanted Asked before each frame; the loop ends with the first no.
 * @param {(dt: number) => void} step One frame of it, with the seconds since the last.
 * @param {{ longest?: number, host?: object }} [options] `longest`: the most seconds a step is told of, after a pause (0.1).
 */
export function runFramesWhile(isWanted, step, { longest = 0.1, host = globalThis } = {}) {
  let last = host.performance.now();
  host.requestAnimationFrame(function frame(now) {
    if (!isWanted()) return;
    step(Math.min((now - last) / 1000, longest));
    last = now;
    host.requestAnimationFrame(frame);
  });
}
