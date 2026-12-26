/**
 * What only the world knows of a page that measures itself (`rendering/measure/perf-probe.js`): the films it can wind on and hold, its light,
 * and changes of its own to try.
 *
 * ```js
 * const director = { ev: { id: 'arrival' }, t: 0, ready: true, ending: false, paused: false };
 * const film = createProbeFilm({ director, page: { mode: 'scene' }, step: seconds => (director.t += seconds) });
 * await film.seekScene(12); // twelve seconds in, without a picture between
 * film.holdScene(true);
 * ```
 *
 * @level world
 * @need a page that measures itself, wound on to a second of a film and held there
 * @module
 */
import { stepUntil, tryByTurns } from './perf-probe.js';

const LIGHT_HELD = ['vertices', 'density']; // trials of several minutes, in which a day that turns would pass for a gain

/**
 * The film of a world as `runSelfProbe` asks for it: which plays and how far it is, a way to a later second, and a hold.
 *
 * @param {object} options
 * @param {{ ev: { id: string } | null, t: number, ready: boolean, ending: boolean, paused: boolean }} options.director What plays the films.
 * @param {{ mode: string, measuring?: boolean }} options.page The page's own state; its loop rests while the film is wound on.
 * @param {(seconds: number) => void} options.step One step of the world that nobody sees.
 * @param {() => void} [options.land] Called once the second is reached: what only the last of the unseen steps needs.
 * @returns {{ getScene: () => ({ id: string, seconds: number, active: boolean } | null), seekScene: (seconds: number) => Promise<void>,
 *   holdScene: (isHeld: boolean) => void }}
 */
export function createProbeFilm({ director, page, step, land = () => {} }) {
  return {
    getScene() {
      const { ev, t } = director;
      return ev ? { id: ev.id, seconds: t, active: page.mode === 'scene' && director.ready && !director.ending } : null;
    },
    async seekScene(until) {
      const { measuring } = page,
        isPlaying = () => !!director.ev && !director.ending;
      page.measuring = true;
      try {
        if (await stepUntil({ at: () => director.t, until, isPlaying, step })) land();
      } finally {
        page.measuring = measuring;
      }
    },
    holdScene(isHeld) {
      director.paused = isHeld; // the camera, the cues and the captions wait; the figures keep their own motion
    },
  };
}

/**
 * Tries one change of a world's own by turns with the world as it is, and notes what came of it.
 *
 * @param {{ words: string, change: () => void, back: () => void, end?: () => void }} trial `words` say what the change is, in the log;
 *   `end` leaves the world as it should stay, where that is not what `back` does.
 * @param {object} options What `runSelfProbe` was given.
 * @param {{ mode: string, quality: string }} options.state The page's own state.
 * @param {() => number} options.getFrame How many frames have been drawn.
 * @param {(isHeld: boolean) => void} options.holdQuality Keeps the page from fitting its quality meanwhile.
 * @param {(isHeld: boolean) => void} options.holdPace Keeps it at one pace.
 * @param {(kind: string, text: string) => void} options.noteLog Where the outcome is written.
 * @param {(milliseconds: number) => Promise<void>} options.wait
 * @returns {Promise<void>}
 */
export async function runOwnTrial({ words, change, back, end = back }, { state, getFrame, holdQuality, holdPace, noteLog, wait }) {
  const result = await tryByTurns({
    isReady: () => state.mode === 'play',
    hold(isHeld) {
      holdQuality(isHeld);
      holdPace(isHeld);
    },
    ...{ getFrame, change, back, wait },
  }).finally(end);
  noteLog('note', `probe at ${state.quality}: ${words} ${result}`);
}

/**
 * Keeps the hour from running on while a long trial is measured.
 *
 * @param {{ flow: boolean } | null} air The sky's figures.
 * @param {string | null} mode Which trial it is.
 * @param {() => Promise<any>} measure
 * @returns {Promise<any>} What `measure` gave.
 */
export async function inHeldLight(air, mode, measure) {
  if (!air || !LIGHT_HELD.includes(mode)) return measure();
  const { flow } = air;
  air.flow = false;
  try {
    return await measure();
  } finally {
    air.flow = flow;
  }
}
