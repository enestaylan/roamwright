/**
 * Long work written as a generator that yields every fraction of a millisecond, so that the same code runs at once where nothing waits for it
 * (a worker) and a few milliseconds a frame where a page is drawing (a browser with no workers to give).
 *
 * ```js
 * function* paintHouses(houses) {
 *   for (const house of houses) {
 *     house.isPainted = true;
 *     yield; // here a frame may be drawn
 *   }
 * }
 * const houses = [{}, {}, {}];
 * await overFrames(paintHouses(houses));
 * atOnce(paintHouses(houses)); // the same work, for a test or a build
 * ```
 *
 * @level matter
 * @need one long piece of work spread over frames, or done at once where nobody waits
 * @module
 */
import { pageShare } from './frame-share.js';
import { nextFrame } from './frame-yield.js';

const WORK_MS = 6; // of a frame's sixteen

/** Whether a job's answer is work still to be done rather than its result. */
const isWork = answer => typeof answer?.next === 'function' && typeof answer[Symbol.iterator] === 'function';

/**
 * Runs work to its end, here and now.
 * @template T
 * @param {Generator<unknown, T>} work
 * @returns {T} What it returns.
 */
function atOnce(work) {
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
}

/**
 * A frame given back to the page; a script with no page of its own to draw waits a turn of its clock.
 *
 * @returns {Promise<void>} Kept when the frame, or the turn, has come.
 */
const frame = () => (typeof requestAnimationFrame === 'function' ? nextFrame() : new Promise(resolve => setTimeout(resolve, 0)));

const isPromise = value => typeof value?.then === 'function';

async function spread(work, { workMs = WORK_MS, now = () => performance.now(), wait = pageShare.turn }) {
  let answer; // to a promise it handed over
  for (;;) {
    const began = now(),
      until = began + pageShare.left(workMs);
    let step;
    do {
      step = work.next(answer);
      answer = undefined;
    } while (!step.done && !isPromise(step.value) && now() < until);
    pageShare.took(now() - began);
    if (step.done) return step.value;
    if (isPromise(step.value)) answer = await step.value;
    await wait();
  }
}

let last = Promise.resolve(); // the work asked for before, so that the page is held for one piece of it at a time

/**
 * Runs work a few milliseconds at a time, a frame between each two, after all that was asked for before it. Work that yields a promise, as of what a worker
 * makes for it, is given what that brings; `atOnce` cannot wait for one.
 * @template T
 * @param {Generator<unknown, T>} work
 * @param {object} [options]
 * @param {number} [options.workMs] How long it may hold the page at a time.
 * @param {() => number} [options.now] The clock, in milliseconds.
 * @param {() => Promise<unknown>} [options.wait] What it waits for between two turns.
 * @returns {Promise<T>} Kept with what it returns.
 */
function overFrames(work, options = {}) {
  const done = last.then(() => spread(work, options));
  const isOver = () => {};
  last = done.then(isOver, isOver); // (not what it brought: the page would hold that until other work comes)
  return done;
}

/**
 * Runs work a step at a time, asking `breathe` between each two whether the page should have a frame: for a builder that already spreads
 * itself over frames by a breather of its own (`createBreather`, runtime/loading/lazy-sets.js), so that its steps and the work's share one slice.
 * It waits for a promise as `overFrames` does.
 * @template T
 * @param {Generator<unknown, T>} work
 * @param {() => Promise<unknown>} breathe
 * @returns {Promise<T>} Kept with what it returns.
 */
async function inBreaths(work, breathe) {
  let step = work.next();
  while (!step.done) step = work.next(isPromise(step.value) ? await step.value : await breathe());
  return step.value;
}

export { atOnce, frame, inBreaths, isWork, overFrames };
