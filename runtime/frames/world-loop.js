/**
 * The frame of a whole world: who moves, what follows them, what is drawn, each a row in the order it is done, and each resting when nobody
 * would see it: behind the dark of an arrival, in the steps of a film that is wound on, while a film is held still, under a panel, or
 * while the page is hidden.
 *
 * ```js
 * const page = { mode: 'play', elapsed: 0, frame: 0, arrivalFrame: -1, panel: null },
 *   told = [];
 * const loop = createWorldLoop({
 *   page,
 *   modes: { play: seconds => told.push('the visitor') },
 *   steps: [
 *     seconds => told.push('the wind'),
 *     { from: 'people', steps: [seconds => told.push('the crowd')] },
 *     { isSeenOnly: true, steps: [seconds => told.push('the names over the houses')] },
 *   ],
 *   render: seconds => told.push('the picture'),
 *   requestFrame: () => {},
 * });
 * loop.frame(0); // one frame by hand; `loop.start()` lets them follow the screen
 * loop.update(1 / 60); // one step by hand, for a check
 * ```
 *
 * Worker-safe: imports nothing of Three.js; the page is only listened to where there is one.
 * @level world
 * @need the order of all that a world does in a frame, and what of it rests unseen
 * @module
 */
import { ARRIVAL_AWAY, fitsQuarters, movesPeople } from './arrival-frames.js';
import { createFrameLoop } from './frame-loop.js';

const FILM_MODE = 'scene';
// What a row's `from` waits for in the hidden frames of an arrival.
const ARRIVED = { people: movesPeople, towns: fitsQuarters };

/** The rows of a list with its groups opened, each with all that the groups round it say. */
function openRows(rows, from = null, isSeenOnly = false, opened = []) {
  for (const row of rows) {
    if (typeof row === 'function') opened.push({ run: row, isDue: ARRIVED[from] ?? null, isSeenOnly });
    else {
      if (row.from && !ARRIVED[row.from])
        throw new TypeError(`createWorldLoop: a row waits for ${Object.keys(ARRIVED).join(' or ')}, not "${row.from}"`);
      openRows(row.steps, row.from ?? from, row.isSeenOnly ?? isSeenOnly, opened);
    }
  }
  return opened;
}

/**
 * @typedef {(seconds: number, frame: { isUnseen: boolean, isPassing: boolean }) => void} FrameStep One thing done in a frame. `isUnseen`: it is
 *   a step of a film wound on, and nothing is drawn after it; `isPassing`: more such steps follow at once, so a pose only for show may wait.
 */
/**
 * @param {object} options What is said here, and any option of `createFrameLoop` (`runtime/frames/frame-loop.js`) but `step`.
 * @param {{ mode: string, elapsed: number, frame: number, arrivalFrame?: number, panel?: string | null, hidden?: boolean,
 *   measuring?: boolean }} options.page The page's own state. The loop counts `elapsed` (seconds) and `frame`, and sets `hidden`; it draws
 *   nothing while `measuring`, when a check draws frames of its own.
 * @param {Array<FrameStep | { steps: Array, from?: 'people' | 'towns', isSeenOnly?: boolean }>} options.steps What is done in each frame, in
 *   order. A group rests together: `from` in the first hidden frames of an arrival, until people move or the towns' near detail is fitted
 *   (`runtime/frames/arrival-frames.js`); `isSeenOnly` in a step nobody sees, for what only follows the camera or the page.
 * @param {(seconds: number) => void} options.render Draws the frame.
 * @param {Record<string, (seconds: number) => void>} [options.modes={}] What is done first, by the page's mode: the visitor's step in one, the
 *   film's in another.
 * @param {{ begin: (now: number) => void } | null} [options.budget=null] What optional work may take of a frame (`createFrameBudget`).
 * @param {{ isHeld: () => boolean, isSeeking: () => boolean, tick: () => void, steps: Array } | null} [options.film=null] A film that can be
 *   held still, in the mode `scene`: `steps` are done in place of the others while it is (nothing moves, and only what follows the camera
 *   catches up), `tick` before them, and nothing is drawn while it is being wound on.
 * @param {{ every?: number, except?: string[] } | null} [options.underPanel=null] For a small screen that a panel all but covers: the world
 *   behind it is stepped in every frame and drawn in one of `every` (4), but under the panels named in `except`, which change the picture.
 * @param {(isHidden: boolean) => void} [options.onVisibility] The page went out of sight, or came back.
 * @param {() => boolean} [options.isPaused] More that pauses it.
 * @param {Document | null} [options.doc] The page, to know when it is hidden.
 * @returns {{ frame: (now: number) => void, readings: object, update: (seconds: number, now?: number, isUnseen?: boolean, isPassing?: boolean) => void,
 *   rest: () => void, readOutSoon: () => void, uncap: (isFree?: boolean) => void, dispose: () => void }} `frame`, `readings`, `rest`, `readOutSoon` and `uncap` as `createFrameLoop` gives
 *   them; `update` is one step of the world without its picture; `dispose()` stops listening to the page.
 */
export function createWorldLoop({
  page,
  steps,
  modes = {},
  budget = null,
  film = null,
  underPanel = null,
  onVisibility = () => {},
  isPaused = () => false,
  doc = globalThis.document ?? null,
  ...more
}) {
  const rows = openRows(steps),
    held = openRows(film?.steps ?? []),
    { every, except } = { every: 4, except: [], ...underPanel },
    told = { isUnseen: false, isPassing: false }; // one for every frame

  function run(list, seconds) {
    for (let i = 0; i < list.length; i++) {
      const row = list[i];
      if (row.isSeenOnly && told.isUnseen) continue;
      if (row.isDue && !row.isDue(page.arrivalFrame ?? -1)) continue;
      row.run(seconds, told);
    }
  }
  function update(seconds, now = performance.now(), isUnseen = false, isPassing = false) {
    budget?.begin(now);
    if (page.arrivalFrame === ARRIVAL_AWAY) return; // behind the dark, while the place gone to is built: the one left behind is not stepped
    page.elapsed += seconds;
    page.frame++;
    told.isUnseen = isUnseen;
    told.isPassing = isPassing;
    modes[page.mode]?.(seconds);
    run(rows, seconds);
  }
  // Nothing moves (several motions divide by their step), so the world is not stepped. Answers whether the frame is drawn.
  function hold(seconds, now) {
    budget?.begin(now);
    page.frame++;
    film.tick();
    if (!film.isHeld()) return true; // let go in this very frame: drawn as any
    if (film.isSeeking()) return false; // the picture under the curtain stays as it was
    told.isUnseen = told.isPassing = false;
    run(held, seconds);
    return true;
  }

  const loop = createFrameLoop({
    ...more,
    isPaused: () => page.hidden || page.measuring || isPaused(),
    ...(underPanel && { isDrawn: () => !page.panel || except.includes(page.panel) || page.frame % every === 0 }),
    step(seconds, now, drawn) {
      if (film && page.mode === FILM_MODE && film.isHeld()) return drawn && hold(seconds, now);
      update(seconds, now);
      return drawn;
    },
  });
  function look() {
    page.hidden = doc.hidden;
    onVisibility(page.hidden);
    loop.rest();
  }
  page.hidden = !!doc?.hidden;
  doc?.addEventListener?.('visibilitychange', look);
  return { ...loop, update, dispose: () => doc?.removeEventListener?.('visibilitychange', look) };
}
