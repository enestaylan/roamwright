/**
 * Barnacles: small craters of pale plates grown on whatever lives or lies in the sea, singly or in clusters.
 *
 * ```js
 * import { barnacle } from 'roamwright/geometry/animals/barnacles.js';
 * import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
 *
 * const builder = new HideBuilder();
 * barnacle(builder, { at: [0, 1, 0], out: [0, 1, 0], size: 0.05, colour: 0x9c9886 });
 * ```
 *
 * @level part
 * @need barnacles on a beast, a hull or a rock
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { createHash } from '../../math/numbers/random.js';
import { C } from '../builder/primitives.js';
import { shade } from './hide-colours.js';
import { HIDE } from './hide-tags.js';

const chance = createHash(0),
  // rings of one from its foot over the rim and down inside: how far out along its axis and how wide, of its size
  RINGS = [
    [-0.12, 0.62],
    [0.3, 0.46],
    [0.62, 0.3],
    [0.6, 0.2],
    [0.25, 0.13],
  ];

/**
 * One barnacle.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin.
 * @param {object} o
 * @param {number[]} o.at Where its foot stands.
 * @param {number[]} o.out The way out of the face it stands on, a unit vector.
 * @param {number} o.size How wide it is, metres.
 * @param {number | number[]} o.colour 0xrrggbb or linear.
 * @param {number} [o.bone=0] The bone it goes with.
 * @param {number} [o.old] How bleached it is, 0 to 1; by its place if not said.
 * @param {number[]} [o.hide] The skin's chart (hide-tags.js).
 */
export function barnacle(
  builder,
  { at, out, size, colour, bone = 0, old = chance(at[0] * 7, at[2] * 7, 963), hide = [30, 0.5, HIDE.chitin, 0.25] },
) {
  const tone = C(colour),
    pale = 0.7 + 0.5 * old;
  builder.loft(
    RINGS.map(([up, r]) => [...at.map((v, c) => v + out[c] * up * size), r * size, r * size, r * size]),
    {
      sides: 6,
      steps: 1,
      caps: false,
      up: unit(cross(out, Math.abs(out[0]) > 0.7 ? [0, 0, 1] : [1, 0, 0])),
      // dark within, and streaked by the seams of its plates
      color: (u, a) => shade(tone, pale * (u > 0.8 ? 0.18 : lerp(0.6, 1.1, u)) * (0.85 + 0.3 * Math.abs(Math.sin(a * 19)))),
      hide: () => hide,
      bones: () => [bone, 0, 1],
    },
  );
}
