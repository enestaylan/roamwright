/**
 * The start of a world whose lands are raised one to a page: the steps of the chosen land done behind the bar, each timed and the slow ones
 * written down, a failure told, and what the visitor came for done once they are in.
 *
 * ```js
 * const start = createWorldStart({ stepsOf: land => [['Laying the land', () => layGround(land)]], progress: bar.show, drawn: nextFrame });
 * if (await start.raise('north')) arriveBy({ city: ({ id }) => goTo(id) }, arrival, 'north', openingView);
 * start.times; // [['Laying the land', 412], …], and `ready`, the whole wait
 * ```
 *
 * @level page
 * @need a land raised behind the bar, with its times kept and a failure told
 * @module
 */
import { runLoadingSteps } from './loading-steps.js';

/** Milliseconds from which a step, and the whole wait, are written down as slow. */
export const SLOW_START = Object.freeze({ step: 3000, whole: 10000 });

/**
 * @param {object} options
 * @param {(land: string) => Array<[string, () => any]> | Promise<Array<[string, () => any]>>} options.stepsOf The steps that raise a land, ordered
 *   as they are asked for.
 * @param {(step: number, steps: number, text: string) => void} options.progress Shows a step on the bar.
 * @param {() => Promise<any>} options.drawn Kept once the bar has been drawn.
 * @param {(index: number, isLast: boolean) => void} [options.onStep] After each step's work.
 * @param {() => void} [options.onStop] Called where a step failed, to end what goes on beside the steps.
 * @param {(error: Error, isBegun: boolean) => void} [options.onFail] `isBegun`: a step has run, so that some of the land may stand.
 * @param {() => void} [options.onReady] Called as the last step ends, before anything is written.
 * @param {(kind: 'perf' | 'note', text: string) => void} [options.log] The page's log.
 * @param {(land: string) => string} [options.about] More for the line that says how long the start took.
 * @param {{ step?: number, whole?: number }} [options.slow] Milliseconds.
 * @param {() => number} [options.now] Clock in milliseconds.
 * @returns {{ raise: (land: string, since?: number) => Promise<boolean>, times: Array<[string, number]> & { ready?: number } }} `raise` resolves
 *   false where the land could not be raised; the wait is told from `since` on.
 */
export function createWorldStart({
  stepsOf,
  progress,
  drawn,
  onStep = () => {},
  onStop = () => {},
  onFail = () => {},
  onReady = () => {},
  log = () => {},
  about = () => '',
  slow,
  now = () => performance.now(),
}) {
  const limits = { ...SLOW_START, ...slow },
    times = [];
  async function raise(land, since = now()) {
    let steps,
      isBegun = false;
    try {
      steps = await stepsOf(land);
    } catch (error) {
      onFail(error, false);
      return false;
    }
    try {
      await runLoadingSteps(steps, {
        ...{ progress, drawn, now },
        onBegin: () => (isBegun = true),
        onEnd(i, text, took) {
          times.push([text, took]);
          if (took > limits.step) log('perf', `slow loading step: ${text} took ${took} ms`);
          onStep(i, i === steps.length - 1);
        },
      });
    } catch (error) {
      onStop();
      onFail(error, isBegun);
      return false;
    }
    onReady();
    times.ready = Math.round(now() - since);
    log(times.ready > limits.whole ? 'perf' : 'note', `ready in ${times.ready} ms on ${land}${about(land)}`);
    return true;
  }
  return { raise, times };
}

/**
 * Where an arrival leads, as far as it can be known before its land stands: the spot, for what is built first, and the address it names.
 *
 * @param {{ kind: string, id?: string, path?: string, at?: object }} arrival `travel` holds its spot, `back` where the visitor stood, `path` an
 *   address, `city` a place's id, and `opening` is the address the page was opened at.
 * @param {(path: string) => object | null} viewOf The spot of an address, once its place is known.
 * @param {string | null} [path=null] The page's own address.
 * @returns {{ path: string | null, spot: () => object | null }} `spot` is asked again as the land's places come to be known.
 */
export function arrivalTarget(arrival, viewOf, path = null) {
  const { kind } = arrival,
    leads = kind === 'path' ? arrival.path : kind === 'city' ? `location/${arrival.id}` : kind === 'opening' ? path : null;
  if (kind === 'travel' || kind === 'back') return { path: null, spot: () => (kind === 'back' ? arrival.at : arrival) };
  return { path: leads, spot: () => (leads ? viewOf(leads) : null) };
}

/**
 * Does what an arrival came for.
 *
 * @param {Record<string, (arrival: object, land: string) => any>} kinds What each kind of arrival does.
 * @param {{ kind: string }} arrival
 * @param {string} land The land the visitor is on.
 * @param {(land: string, arrival: object) => any} otherwise For a kind that names nothing of its own: where the land sets visitors down.
 * @returns {any} What was done, or a promise of it.
 */
export const arriveBy = (kinds, arrival, land, otherwise) =>
  Object.hasOwn(kinds, arrival.kind) ? kinds[arrival.kind](arrival, land) : otherwise(land, arrival);
