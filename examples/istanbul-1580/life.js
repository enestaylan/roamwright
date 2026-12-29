/** What lives there besides its people: goats among the graves, dogs and cats of nobody's, gulls over the water, pigeons about the tower. */
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createBirdFlock } from 'roamwright/rendering/animals/bird-flock.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createHerdSkins } from 'roamwright/rendering/animals/crowd-herd.js';
import { bringHerds } from 'roamwright/rendering/world/world-herds.js';
import { flyerIn } from 'roamwright/rendering/world/world-flyer.js';
import { FLOCKS, HERDS, seed, STRAYS } from './place.js';

/**
 * What the world's crowds draw its beasts with (`people.crowds`).
 *
 * @param {(job: string, input: object) => Promise<object>} run Has the world's workers cast them.
 * @returns {{ herdMaterial: Function, herdSkins: object }}
 */
export const beastsBy = run => ({ herdMaterial: () => creatureMaterial(), herdSkins: createHerdSkins({ run }) });

/** The herds and the strays, for the world's people to bring in. */
export const bringBeasts = bringHerds({ herds: HERDS, strays: STRAYS, seed: seed + 3 });

/**
 * Has the birds fly.
 *
 * @param {object} world What `createWorld` gives `build`.
 * @returns {(seconds: number) => void} What moves the birds, once a frame, told how long the world has stood.
 */
export function bringLife(world) {
  const random = mulberry32(seed + 3),
    birds = FLOCKS.map(({ kind, count, at, reach, deep, pace }) => {
      const flock = createBirdFlock({ kind, count, lens: world.camera, random, showNear: 900, feared: () => flyerIn(world) });
      world.worldGroup.add(flock.mesh);
      return seconds => flock.update(at[0], at[1], at[2], reach, deep, seconds, pace);
    });
  return seconds => {
    for (const fly of birds) fly(seconds);
  };
}
