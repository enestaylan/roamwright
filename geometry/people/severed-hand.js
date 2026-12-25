/**
 * A hand cut off, for a scene that shows one lying about or thrown: a part, its grip at the origin.
 *
 * ```js
 * const into = new GeometryBuilder();
 * severedHand(into, { skin: 0x8a5a3c });
 * ```
 *
 * @level part
 * @need a hand cut off, lying about or thrown
 * @module
 */
import { handOf, slackPose } from '../../motion/people/figure-fingers.js';
import { definePart, inFrame } from '../builder/assemble.js';
import { TRS, plainUnitShapes } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { posedHand } from './hand-form.js';
import { handColour } from './limb-colour.js';

// a hand lying about: how far down the arm its middle is, how far under the grip, and where it was cut off
const LYING = { middle: -0.7, under: 0.022, cut: -0.63 };

/** Somebody's hand, cut off at the wrist: the hand everybody has (hand-form.js), lying slack with its back up and its fingers to +z. */
export const severedHand = definePart('severedHand', { skin: [0xa57a5b], flesh: [0x71362e] }, (into, own) => {
  const { at, normal, index, rest, flush, facing } = posedHand(handOf(), slackPose(handOf(), 0.3), 'near'),
    skin = paint(into, own.skin),
    colour = [0, 0, 0];
  inFrame(into, own, () => {
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
      if (Math.max(rest[a + 1], rest[b + 1], rest[c + 1]) >= LYING.cut) continue;
      for (const i of [a, c, b]) {
        handColour(skin, flush[i / 3], facing[i], rest[i + 1], colour);
        into.raw(-at[i + 2], -at[i] - LYING.under, LYING.middle - at[i + 1], -normal[i + 2], -normal[i], -normal[i + 1], ...colour);
      }
    }
    into.add(plainUnitShapes().sph, paint(into, own.flesh), TRS(0, -LYING.under, LYING.middle - LYING.cut + 0.002, 0.052, 0.034, 0.012));
  });
  return {};
});
