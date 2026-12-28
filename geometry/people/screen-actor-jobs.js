/**
 * The bodies of people who are filmed for screens (`rendering/people/screen-actors.js`), built on workers: one in the clothes of today takes some tenths of
 * a second near by, which no page that is drawn has to spare.
 *
 * ```js
 * import { screenActorJobs } from 'roamwright/geometry/people/screen-actor-jobs.js';
 *
 * // a world's worker: attachWorker({ port: self, jobs: { ...worldJobs(), ...screenActorJobs() } })
 * const [far, near] = screenActorJobs()['screen person']({ look: { person: {}, wears: [] }, seed: 3 });
 * ```
 *
 * @level whole
 * @need the bodies of who is on a screen are built on a worker
 * @module
 */
import { todaysBodies } from './crowd-today.js';

/** @returns {Record<string, Function>} The job by name, for `attachWorker`: `'screen person'` gives the far body and the near one of `{ look, seed }`. */
export function screenActorJobs() {
  const buildBody = todaysBodies();
  return { 'screen person': ({ look, seed }) => [1, 0].map(lod => buildBody(look, seed, lod)) };
}
