/**
 * The people of a town of today as one crowd: their looks (geometry/people/crowd-today.js), made on workers, the materials they are drawn with
 * under the town's lamps, and for the few nearest the eye a head of their own (crowd-heads.js).
 *
 * ```js
 * // `pool` are workers that do `todayJobs()`; `paintStreetPeople(pool)` had them paint skin and cloth
 * const { addCrowd, build } = createStreetPeople({
 *   ...{ uniforms: cityUniforms(), pool, city: 'american', scene, camera, renderer, groundAt, spaceKit: spaces },
 *   ...{ getTime: () => seconds, getFrame: () => frame, getLightDir: () => direction },
 * });
 * // `addCrowd(people, { x, z, range })` for each crowd, then `build()`
 * ```
 *
 * @level place
 * @need a crowd of today's people, in the clothes of their city
 * @module
 */

import { TODAY_JOBS, kitOfPeople, looksBesideHeads, readyForPeople, runWithKit } from '../../geometry/people/crowd-today-jobs.js';
import { todaysCrowd } from '../../geometry/people/crowd-today.js';
import { createBodyOrders } from '../../runtime/workers/figure-orders.js';
import { looksAsked } from '../people/crowd-batches.js';
import { createCrowdSystem } from '../people/crowd-system.js';
import { createHerdSkins } from '../animals/crowd-herd.js';
import { paintPersonTexturesBy, personTexturesPainted } from '../materials/person-textures.js';
import { creaseTile } from '../materials/sewn-clothes.js';
import { createStreetBeastMaterial, createStreetPeopleMaterial, streetHeadMaterials } from './street-people-material.js';

const STAND_IN = { skin: 0xc09070, hair: 0x2a1c14 };

/**
 * Has workers paint what these people's skin and clothes are drawn with, over a third of a second's work: before the first of them is made,
 * those who sit in vehicles too (vehicle-riders.js).
 *
 * @param {ReturnType<typeof import('../../runtime/workers/pool.js').createPool>} pool Workers that do `todayJobs()` (geometry/people/crowd-today-jobs.js).
 * @returns {Promise<void>} Kept when their clothes may be drawn; their skins are waited for with their heads. What no worker could paint the
 *   page does.
 */
export async function paintStreetPeople(pool) {
  if (!pool.pooled()) return;
  paintPersonTexturesBy(what => pool.run(TODAY_JOBS.skin, what));
  creaseTile(await pool.run(TODAY_JOBS.creases).catch(() => undefined));
}

/**
 * Sends for the bodies of a town's people before there is a crowd of them, while the page still builds what they walk on: they are the slowest of all
 * that a first view waits for.
 *
 * @param {ReturnType<typeof import('../../runtime/workers/pool.js').createPool>} pool Workers that do `todayJobs()`.
 * @param {object} [who] Who they are, word for word as {@link createStreetPeople} will be told: `looks`, `characters`, `city`, `persons`, `kinds`.
 */
export function sendForStreetPeople(pool, { looks, characters, city, persons, kinds } = {}) {
  if (!pool.pooled()) return;
  const needs = readyForPeople(pool),
    { orderAllAhead } = createBodyOrders(pool, { lookJob: TODAY_JOBS.look, needs, after: kitOfPeople(pool) });
  // the first body on a worker costs it seconds, and what the town itself is made of must not wait behind bodies: half of them at most
  orderAllAhead(
    looksAsked(todaysCrowd({ looks, characters, city, persons, kinds }).looks, kinds),
    Math.max(1, Math.floor((pool.mostWorkers?.() ?? 2) / 2)),
  );
}

/**
 * Makes the crowd system of a town's people.
 *
 * @param {object} o What `createCrowdSystem` takes, and besides
 * @param {ReturnType<typeof import('./city-material.js').cityUniforms>} o.uniforms What the town's surfaces share: the hour and the lamps.
 * @param {ReturnType<typeof import('../../runtime/workers/pool.js').createPool>} o.pool Workers that do `todayJobs()` (geometry/people/crowd-today-jobs.js), and
 *   `herd poses` (`herdWork`, rendering/animals/animal-herd-cast.js) where dogs go with them.
 * @param {readonly object[]} [o.looks] Who they are: `wardrobeOf` (geometry/people/peoples-today.js) chooses them, and does when they are left out.
 * @param {readonly object[]} [o.characters] Looks besides, for roles only some play (`todaysCrowd`).
 * @param {string} [o.city] Whose skins and hair they have (`peoplesOf`, peoples-today.js).
 * @param {number} [o.persons=4] How many people, each with a face, an age and a cut of hair of their own, wear one look (persons-today.js), 1 to 4.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [o.kinds] The world's own list of kinds, where a page has more than one world: whom `addCrowd` names is
 *   read there. They wear these looks and are of their own people in all that its row says.
 * @param {{ count?: number, within?: number } | null} [o.nearHeads] How many of the nearest get a head of their own, and within how many
 *   metres; null for none.
 * @returns {ReturnType<typeof createCrowdSystem>} Its crowds may be added and `build()` called at once; on a page that is drawn, after
 *   `batches.orderWalker()` and once `batches.walkerOrdered()` is kept: the first of its bodies is else made there and then.
 *   `paintStreetPeople` comes before it.
 */
export function createStreetPeople({ uniforms, pool, looks, characters, city, persons, kinds, nearHeads = {}, ...rest }) {
  const { fars, ...options } = todaysCrowd({ looks, characters, city, persons, kinds }),
    needs = pool.pooled() ? readyForPeople(pool) : null,
    after = pool.pooled() ? kitOfPeople(pool) : null,
    { orderCrowdLook } = createBodyOrders(pool, { lookJob: TODAY_JOBS.look, needs, after }),
    crowd = createCrowdSystem({
      ...options,
      kinds,
      orderCrowdLook,
      looksAtOnce: () => looksBesideHeads(pool),
      createColourMaterial: () => createStreetPeopleMaterial(uniforms),
      herdMaterial: () => createStreetBeastMaterial(uniforms),
      herdSkins: createHerdSkins({ run: (job, input) => pool.run(job, input) }),
      createFarMaterial: () => createStreetPeopleMaterial(uniforms, { far: true }),
      nearHeads: nearHeads && {
        createMaterials: streetHeadMaterials(uniforms),
        order: (look, seed) => runWithKit(pool, TODAY_JOBS.head, { look, seed }),
        ...nearHeads,
        prepare: async root => {
          await personTexturesPainted();
          await nearHeads.prepare?.(root);
        },
      },
      ...rest,
    }),
    { build } = crowd;
  crowd.heads?.warm({ ...options.looks[0][1], ...STAND_IN }, 1);
  return Object.assign(crowd, { build: () => build(fars()) });
}
