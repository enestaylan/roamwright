/**
 * A great splinter of stone, crystal or ice with what has broken from it about it: one of the pieces of a thing that burst. It is built about its
 * middle, so that it can hang in the air or the dark and be turned any way.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { splinteredMass } from 'roamwright/geometry/props/splintered-mass.js';
 *
 * const into = new GeometryBuilder();
 * for (let i = 0; i < 8; i++) splinteredMass(into, { at: standing(9 * Math.sin(i), i, 9 * Math.cos(i), i, 0.4), broad: 3, stone: 0x9fc4cf, seed: i + 1 });
 * ```
 *
 * @level part
 * @need the fragments of a broken giant, moon, crystal or berg that float in the air
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { TRS } from '../builder/primitives.js';
import { stone as stonePart } from './rock-parts.js';

/** The splinter and its pieces. No joints. */
export const splinteredMass = definePart(
  'splinteredMass',
  {
    broad: [3, 0.05, 400, 'm'], // about how thick the great one is
    tall: [1.76, 0.2, 8], // how long, beside that
    pieces: [8, 0, 60],
    smaller: [[0.16, 0.68]], // how large they are beside it
    strays: [0.68, 0, 4], // how far they are from its middle, in its breadths
    stone: [0x8a8f92],
    veins: [null], // a list of further colours the pieces take by turns
    mottled: [0.2, 0, 0.5],
  },
  (into, own) => {
    const { at, bone, broad, tall, pieces, smaller, strays, stone, veins, mottled, detail, seed } = own,
      chance = mulberry32(seed),
      tones = [stone, ...(veins ?? [])];
    for (let i = 0; i <= (detail > 1 ? pieces >> 1 : pieces); i++) {
      const wide = broad * (i ? lerp(...smaller, chance()) : 1),
        off = i ? broad * chance() * strays : 0,
        around = i * 2.4,
        frame = new Matrix4().copy(at ?? new Matrix4());
      frame.multiply(TRS(off * Math.sin(around), off * Math.cos(around), off * 0.23, 1, 1, 1, 0.4 * chance(), 0, 0.3 * (chance() - 0.5)));
      frame.multiply(TRS(0, (-wide * tall) / 2, 0));
      stonePart(into, {
        ...{ at: frame, bone, made: 'broken', wide: wide * 0.72, high: wide * tall, deep: wide * 0.54, sunk: 0, soil: 0 },
        ...{ stone: tones[i % tones.length], mottled, seed: seed + i, detail: Math.min(2, detail + (i ? 2 : 1)) },
      });
    }
    return {};
  },
);
