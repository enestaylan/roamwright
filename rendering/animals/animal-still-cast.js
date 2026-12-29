/**
 * Casts a small stock of horses that do not move, for places where many stand or lie: one skin that says what part of a coat each corner is
 * (geometry/animals/coat-shares.js), in a few poses, as arrays a worker can hand over. Each horse drawn from it wears a coat of its own
 * (rendering/animals/still-herd.js). One horse alone is cast into its place's builder instead (animal-horse-still.js).
 *
 * ```js
 * const { poses } = atOnce(stillWork({ lod: 0, stances: ['standing', 'grazing', 'fallen'] }));
 * ```
 *
 * @level place
 * @need a few still poses of a horse to draw a whole picket line or battlefield from
 * @module
 */
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { horseWork } from '../../geometry/animals/animal-horse-body.js';
import { horseBuild } from '../../geometry/animals/horse-breeds.js';
import { indexParts } from '../../geometry/meshes/index-parts.js';
import { rigHorse } from './animal-horse-figure.js';
import { castBeast, horsePose } from '../../motion/animals/animal-bearing.js';
import { packPose, skinArrays } from './animal-herd-cast.js';

const SETTLE = 40, // moments a horse is given to come to rest in a pose
  STEP = 0.1, // seconds between two of them
  SHARED_COAT = [0.5, 0.5, 0.5]; // the coat the shared skin is sculpted from: its mane falls to that coat's side

/**
 * The poses of a stock, each `[seed, clock]`: the seed of the horse's own habits (which hind leg it rests, how its tail and ears go) and the second it is
 * caught at. `standing` with its head up, `grazing` with it down at its fodder, `fallen` dead on its side, on its left and its right by turns.
 */
const STILL_POSES = Object.freeze({
  standing: [
    [31, 40],
    [8, 26],
    [63, 21],
    [83, 55],
    [47, 13],
    [19, 38],
  ],
  grazing: [
    [12, 7],
    [71, 33],
    [54, 48],
    [37, 19],
  ],
  fallen: [
    [23, 5],
    [68, 29],
    [5, 44],
    [90, 17],
  ],
});
/**
 * The side the `k`th fallen pose does not lie on.
 * @param {number} k
 * @returns {1 | -1}
 */
const sideUp = k => (k % 2 ? 1 : -1);

/**
 * A stock's poses in one skin.
 * @param {object} input
 * @param {string} [input.build='horse'] The horse's build (`HORSE_BUILDS`, or a world's own, told with `defineKind('creature', …)`).
 * @param {number} [input.lod=1] Its level of detail (0 far, 1 middle, 2 full near). A pose is the same in each.
 * @param {string[]} [input.stances=['standing', 'grazing']] Which of `STILL_POSES`, in this order.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options]
 * @returns {Generator<void, object>} In steps (runtime/frames/in-steps.js): what the poses share (`color`, `aTag`, `aRest`, `index`) and `poses`, each its
 *   `position`, `normal` and `sphere`.
 */
function* stillWork({ build = 'horse', lod = 1, stances = ['standing', 'grazing'] }, options = NO_ANIMAL_OPTIONS) {
  const skin = indexParts(
      yield* horseWork('shared', { cloth: 0, tack: false, build: horseBuild(build, options), detail: lod, marked: false, kit: options }),
    ),
    horse = rigHorse(null, {
      hex: SHARED_COAT,
      cloth: 0,
      tack: false,
      build,
      marked: false,
      detail: [lod, lod],
      parts: [skin, skin],
      options,
    }),
    poses = [];
  horse.mesh.updateMatrixWorld(true);
  for (const stance of stances)
    for (const [k, [seed, clock]] of STILL_POSES[stance].entries()) {
      yield;
      horse.graze = stance === 'grazing' ? 1 : 0;
      horse.down = stance === 'fallen' ? 1 : 0;
      horse.above = horse.down * sideUp(k);
      horse.rig.seed = seed;
      horse.rig.px = null; // it was never anywhere else: no step is taken to come here
      for (let i = 1; i <= SETTLE; i++) horsePose(horse, STEP, clock + i * STEP, 0);
      poses.push(packPose(castBeast(horse, horse.near)));
    }
  return { ...skinArrays(null, horse.near), poses };
}

export { STILL_POSES, sideUp, stillWork };
