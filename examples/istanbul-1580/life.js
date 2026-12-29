/** What lives there besides its people: goats among the graves, dogs and cats of nobody's, gulls over the water, pigeons about the tower. */
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { grazeHerd } from 'roamwright/motion/herds/herd-graze.js';
import { createBirdFlock } from 'roamwright/rendering/animals/bird-flock.js';
import { creatureHerd } from 'roamwright/rendering/animals/creature-herd-cast.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createHerdSkins } from 'roamwright/rendering/animals/crowd-herd.js';
import { flyerIn } from 'roamwright/rendering/world/world-flyer.js';
import { FLOCKS, GOATS, seed } from './place.js';

/** What the world's crowds draw its beasts with (`people.crowds`). */
export const BEASTS = { herdMaterial: () => creatureMaterial(), herdSkins: createHerdSkins({ creatures: creatureHerd }) };

/**
 * Brings them all in once the people stand.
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
  world.bringBeasts = ({ people, crowds }) => {
    const { x, z, count, radius } = GOATS,
      goats = grazeHerd(random, {
        count,
        x,
        z,
        radius,
        size: 0.8,
        spread: 0.14,
        roam: 2.5,
        body: [0.55, 0.25],
        room: [1, 2.8],
        young: 0.2,
      });
    crowds.addCrowd(goats, { tones: [0x4a3a2e, 0xb5a68c, 0x2b2623, 0x8a6a4a], x, z, range: 260, kind: 'herd', beasts: crowds.herdSkins.herdLook('goat') }); // prettier-ignore
    crowds.streetBeasts(people, random, { dog: 5, cat: 6 }, 0, 20, 200, 'world');
  };
  return seconds => {
    for (const fly of birds) fly(seconds);
  };
}
