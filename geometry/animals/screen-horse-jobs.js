/**
 * The skins of a horse that is filmed for screens (`rendering/animals/screen-horse.js`), built on workers: near by it takes some tenths of a second, which
 * no page that is drawn has to spare.
 *
 * ```js
 * import { screenHorseJobs } from 'roamwright/geometry/animals/screen-horse-jobs.js';
 *
 * // a world's worker: attachWorker({ port: self, jobs: { ...worldJobs(), ...screenHorseJobs() } })
 * const [near, far] = screenHorseJobs()['screen horse']({ hex: 0x5a3420 });
 * ```
 *
 * @level whole
 * @need the body of a horse on a screen is built on a worker
 * @module
 */
import { horseParts } from './animal-horse-body.js';
import { horseBuild } from './horse-breeds.js';

/** How finely a filmed horse is shaped, near and far, as `rigHorse` takes it. */
export const HORSE_DETAIL = Object.freeze([2, 0]);

/** @returns {Record<string, Function>} The job by name, for `attachWorker`: `'screen horse'` gives the two skins of `{ hex }`. */
export const screenHorseJobs = () => ({
  'screen horse': ({ hex }) =>
    HORSE_DETAIL.map(detail => horseParts(hex, { tack: false, marked: true, build: horseBuild('horse'), detail })),
});
