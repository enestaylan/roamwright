/**
 * A marching troop's beasts (a column of riders, its baggage oxen) as the moments they are drawn from, cast as arrays on a pool's
 * workers or, where there are none, on the page: its saddled horse standing, fallen and at the moments of each pace, or its ox
 * standing and at the moments of its walk, from the skin of detail q (0 the far one, 1 the
 * middle one, 2 the near one, whose poses are packed into one texture).
 *
 * ```js
 * const cast = atOnce(troopWork({ beast: 'horse', q: 0, paces: [[1.6, 2]] }));
 * ```
 *
 * @level place
 * @need saddled horses for a column of riders baked into the moments of their paces
 * @module
 */

import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { cattleWork } from './animal-cattle-figure.js';
import { packPose, skinArrays, weldedPose, weldOf } from './animal-herd-cast.js';
import { castBeast, strideFrames } from '../../motion/animals/animal-bearing.js';
import { packPoseTable } from '../../motion/bodies/pose-table.js';
import { horseWork } from '../../geometry/animals/animal-horse-body.js';
import { horseBuild } from '../../geometry/animals/horse-breeds.js';
import { rigHorse } from './animal-horse-figure.js';
import { letGo } from '../../math/numbers/array-room.js';
import { atOnce } from '../../runtime/frames/in-steps.js';

const SADDLE_CLOTH = 0x5a3a2e, // a brown cloth, unless the world gives its troops their own (`troop` of animal-options.js)
  PALE_COAT = 0xa9a39a, // a pale coat, which each horse's tint colours
  POSE_SEED = 7.3; // pinned across every detail so LOD transitions never jump resting leg, ear, head or tail pose

/**
 * A troop's saddled horse or ox cast as arrays: the skin's colours and tags, the beast standing (and, a horse, fallen) with how
 * high its back stands, and each pace's moments with how far one stride carries it and, at each moment, its back's rise and
 * pitch in every pose (`rises`, metres, and `pitches`, radians, for a rider to sit). All the poses are in one `table` (motion/bodies/pose-table.js): first the beast standing, then the fallen
 * one (`fallen`, -1 where there is none), then each pace's row.
 * @param {{ beast: string, q: number, paces: number[][], pull?: number }} input beast: 'horse' or a cattle build ('ox'); q: the
 *   skin's detail (0 far, 1 middle, 2 full near); paces: [[speed in metres a second, moments], ...]; pull: 0 to 1, how hard it leans into its yoke as it goes.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options] The troop's saddle cloth and coat, and the world's
 *   builds.
 * @returns {Generator<void, object>} In steps (runtime/frames/in-steps.js).
 */
function* troopWork({ beast, q: quality, paces, pull = 0 }, options = NO_ANIMAL_OPTIONS) {
  const cloth = options.troop?.saddleCloth ?? SADDLE_CLOTH,
    coat = options.troop?.coat ?? PALE_COAT,
    skin =
      beast === 'horse' &&
      (yield* horseWork(coat, { cloth, tack: true, build: horseBuild('horse', options), detail: quality, marked: false, kit: options })),
    horse = skin
      ? rigHorse(null, {
          hex: coat,
          cloth,
          tack: true,
          build: 'horse',
          marked: false,
          detail: [quality, quality],
          parts: [skin, skin],
          options,
        })
      : yield* cattleWork(beast, [quality, quality], options);
  horse.graze = 0;
  horse.rig.seed = POSE_SEED;
  const weld = weldOf(horse.far), // the skin's repeated points drawn once (animal-herd-cast.js), and each pose welded as it is cast
    cast = beastNow => {
      const pose = castBeast(beastNow),
        { position, normal } = pose.attributes;
      if (!weld) return pose;
      const lighter = weldedPose(pose, weld);
      letGo(position.array, normal.array);
      return lighter;
    },
    stood = yield* strideFrames(horse, 0, 1, { cast }),
    stand = packPose(stood.frames[0]),
    poses = [stand],
    rises = [stood.rises[0]],
    pitches = [0],
    rows = [];
  if (beast === 'horse') {
    poses.push(packPose((yield* strideFrames(horse, 0, 1, { down: true, cast })).frames[0]));
    rises.push(0);
    pitches.push(0);
  }
  horse.pull = pull;
  for (const [speed, moments] of paces) {
    horse.rig.seed = POSE_SEED;
    const { frames, stride, ...backs } = yield* strideFrames(horse, speed, moments, { cast, round: true });
    rows.push({ first: poses.length, count: moments, stride });
    rises.push(...backs.rises);
    pitches.push(...backs.pitches);
    for (const frame of frames) poses.push(packPose(frame));
  }
  return {
    ...skinArrays(horse, horse.far, weld),
    stand,
    fallen: beast === 'horse' ? 1 : -1,
    paces: rows,
    rises,
    pitches,
    table: packPoseTable(poses),
  };
}

/**
 * `troopWork` done at once.
 *
 * @param {object} input The troop's horses and riders, as `troopWork` takes them.
 * @param {object} [options] How the horses are built.
 */
const troopArrays = (input, options) => atOnce(troopWork(input, options));

export { troopArrays, troopWork };
