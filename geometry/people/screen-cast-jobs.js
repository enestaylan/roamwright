/**
 * The bodies of who is filmed for screens (`rendering/light/screen-actors.js`), built on workers: a person in the clothes of today takes some tenths of a second
 * near by, a horse as long, which no page that is drawn has to spare.
 *
 * ```js
 * import { screenCastJobs } from 'roamwright/geometry/people/screen-cast-jobs.js';
 *
 * // a world's worker: attachWorker({ port: self, jobs: { ...worldJobs(), ...screenCastJobs() } })
 * const [far, near] = screenCastJobs()['screen person']({ look: { person: {}, wears: [] }, seed: 3 });
 * ```
 *
 * @level whole
 * @module
 */
import { horseBuild } from '../animals/horse-breeds.js';
import { horseParts } from '../animals/animal-horse-body.js';
import { todaysBodies } from './crowd-today.js';

/** How finely a filmed horse is shaped, near and far, as `rigHorse` takes it. */
export const HORSE_DETAIL = Object.freeze([2, 0]);

/**
 * @returns {Record<string, Function>} The jobs by name, for `attachWorker`: `'screen person'` gives the far body and the near one of `{ look, seed }`, `'screen horse'` the
 *   two skins of `{ hex }`.
 */
export function screenCastJobs() {
  const buildBody = todaysBodies();
  return {
    'screen person': ({ look, seed }) => [1, 0].map(lod => buildBody(look, seed, lod)),
    'screen horse': ({ hex }) =>
      HORSE_DETAIL.map(detail => horseParts(hex, { tack: false, marked: true, build: horseBuild('horse'), detail })),
  };
}
