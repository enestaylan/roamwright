/**
 * The beasts of a world told by rows: herds that graze about a place, and dogs and cats that go about among its people. What it gives is the `bring` of the
 * world's people, for a crowd draws only who is in it when it is raised.
 *
 * ```js
 * import { bringHerds } from 'roamwright/rendering/world/world-herds.js';
 *
 * const people = {
 *   count: 20,
 *   bring: bringHerds({ herds: [{ kind: 'goat', x: -34, z: -92, radius: 16, count: 11 }], strays: [{ about: [0, 20], reach: 90, dog: 6, cat: 7 }], seed: 4 }),
 * };
 * ```
 *
 * @level world
 * @need goats on a slope, a pack mule by a market, street dogs and cats, all in a world told by its data
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { grazeHerd } from '../../motion/herds/herd-graze.js';

const SEEN = 260, // metres
  UNDYED = Object.freeze([0xffffff]), // as the beast's own coat is
  GRAZING = { spread: 0.14, roam: 2.5, body: [0.55, 0.25], room: [1, 2.8], young: 0.2 }; // for `grazeHerd`, where a row says nothing else

/**
 * @param {object} options
 * @param {{ kind: string, x: number, z: number, count: number, radius?: number, size?: number, tones?: number[], range?: number }[]} [options.herds=[]] Each a
 *   breed's or a creature's name, about which point, how many within how many metres, in what colours, and from how far off it is seen (260 m); and
 *   any word of `grazeHerd` besides.
 * @param {{ about: [number, number], reach: number, dog?: number, cat?: number }[]} [options.strays=[]] How many of which street beasts go about which point, and how far.
 * @param {number} [options.seed=1]
 * @returns {(world: { people: object[], crowds: object }) => void} For `people.bring` of `createWorld`.
 */
export function bringHerds({ herds = [], strays = [], seed = 1 }) {
  return ({ people, crowds }) => {
    const random = mulberry32(seed);
    for (const { kind, x, z, tones = UNDYED, range = SEEN, ...herd } of herds)
      crowds.addCrowd(grazeHerd(random, { ...GRAZING, ...herd, x, z }), {
        ...{ tones, x, z, range, kind: 'herd' },
        beasts: crowds.herdSkins.herdLook(kind),
      });
    for (const {
      about: [x, z],
      reach,
      ...beasts
    } of strays)
      crowds.streetBeasts(people, random, beasts, x, z, reach, 'world');
  };
}
