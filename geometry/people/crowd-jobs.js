/**
 * The bodies of a world's people and beasts made on a worker: some tenths of a second to a look, which no frame has.
 *
 * ```js
 * import { riderHorseWork } from 'roamwright/geometry/animals/animal-horse-body.js';
 * import { canineWork } from 'roamwright/geometry/animals/canine-body.js';
 * import { crowdJobs } from 'roamwright/geometry/people/crowd-jobs.js';
 *
 * // people alone need no options; here with beasts of the world's own, and a horse under whoever rides one
 * const jobs = crowdJobs({
 *   beasts: { hound: look => canineWork(look) },
 *   beside: { horse: look => look.horse && riderHorseWork(look) },
 * });
 * // in the worker: attachWorker({ port: self, jobs }); (runtime/workers/worker.js)
 * ```
 *
 * On the page `createBodyOrders` (runtime/workers/figure-orders.js) asks for them.
 * @level place
 * @need the bodies of my people and beasts made on a worker, not in a frame
 * @module
 */

import { measuredLook } from '../../motion/crowds/habits-clear.js';
import { isWork } from '../../runtime/frames/in-steps.js';
import { looksOf } from './crowd-either.js';
import { showsHead, wornHead } from './crowd-head.js';
import { LOOK_DETAILS, createCrowdLookBuilder } from './crowd-look.js';
import { createFigureBuilder } from './figure-body.js';
import { putParts } from './person-parts.js';

const FAR = 1; // the level of detail whose body everybody has, near or far

// What is work in steps is done, a step at a time; anything else is there already.
function* made(answer) {
  return isWork(answer) ? yield* answer : answer;
}

/**
 * The jobs `createBodyOrders` and a crowd's near heads ask for: `'figure bodies'`, `'crowd look'` and `'crowd head'`.
 *
 * @param {object} [options]
 * @param {(look: object, seed: number, lod: number) => object} [options.buildBody] Builds one body of a person; the engine's own if not given.
 * @param {(look: object, seed: number) => object} [options.buildLook] Builds a crowd's look (`createCrowdLookBuilder`), of those bodies if not given.
 * @param {Record<string, (look: object) => object | Generator>} [options.beasts] By a look's `kind`, what makes all the bodies of one who is no person, or is work in
 *   steps that does. They come back together, as the first and only thing in the list of bodies.
 * @param {Record<string, (look: object) => object | Generator | null | undefined | false>} [options.beside] What else comes with a person's far body, under each name: the skins
 *   of the horse they ride (`horse`). Nothing for a look that has none.
 * @param {Array<(look: object, seed: number, lods: number[]) => Promise<unknown> | null | undefined | false>} [options.fetches] What is waited for before a look is built
 *   in those levels of detail: a world's own gear, clothes hung ahead (`createClothesFetch`). Nothing where all is there.
 * @returns {Record<string, Function>} The jobs by name, for `attachWorker`: each gives its arrays, a promise of them, or work in steps.
 */
export function crowdJobs({
  buildBody = createFigureBuilder({ putParts }).buildBody,
  buildLook = createCrowdLookBuilder({ buildBody }),
  beasts = {},
  beside = {},
  fetches = [],
} = {}) {
  // `make`, once whatever these looks need has come: at once where nothing is to be fetched
  const once = (looks, { seed, lods = LOOK_DETAILS }, make) => {
    const coming = looks.flatMap(look => fetches.map(fetch => fetch(look, seed, lods))).filter(Boolean);
    return coming.length ? Promise.all(coming).then(make) : make();
  };
  function* bodies({ look, seed, lods }) {
    const beast = beasts[look.kind];
    if (beast) return [yield* made(beast(look))]; // they come together, as the one thing in the list
    const built = [];
    for (const lod of lods) {
      yield;
      const body = buildBody(look, seed, lod);
      if (lod === FAR)
        for (const [name, make] of Object.entries(beside)) {
          const more = make(look);
          if (more) body[name] = yield* made(more);
        }
      built.push(body);
    }
    return built;
  }
  return {
    'figure bodies': asked => once([asked.look], asked, () => bodies(asked)),
    'crowd look': asked =>
      once(
        looksOf(asked.look).map(one => one.look),
        asked,
        () => measuredLook(buildLook(asked.look, asked.seed), asked.look),
      ),
    'crowd head': asked => once(showsHead(asked.look) ? [asked.look] : [], asked, () => wornHead(buildBody, asked.look, asked.seed)),
  };
}
