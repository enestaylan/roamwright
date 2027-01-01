/**
 * Someone who plays the fiddle: where the fiddle and its bow are from moment to moment, and where the two hands have to be. The body sits on the collarbone
 * under the chin, the left hand closes at the head of the neck, and the bow goes over the strings in long strokes, a little uneven, as a player's are.
 *
 * ```js
 * import { createFiddlePlaying } from 'roamwright/motion/people/fiddle-playing.js';
 *
 * const playing = createFiddlePlaying({ stroke: 2.5 });
 * playing.set(seconds, { left: 1, high: 1.43 }); // his left is +x here, and his shoulders are so high
 * // by the chest's own matrix: `playing.fiddle` lays a `fiddle` whose foot is at its origin, `playing.bow` a `fiddleBow`; the right hand goes to
 * // `playing.bowHand` and the left to `playing.neckHand`
 * ```
 *
 * All of it is told in the frame the arms hang in: y up, +z the way the player faces, metres.
 *
 * @level part
 * @need a musician who plays a fiddle, a viol or a rebec under the chin
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { TAU } from '../../math/numbers/scalar.js';

const STRINGS = 0.056, // over the middle of the body, as high as the bow lies on them
  BRIDGE = 0.2; // from the foot to where the bow crosses

/**
 * Makes one.
 *
 * @param {object} [player]
 * @param {number} [player.stroke=2.5] Seconds to a pair of strokes, down and up.
 * @param {number[]} [player.drawn=[0.1, 0.52]] The least and the most of the bow, metres from the hand, that crosses the strings.
 * @param {number} [player.uneven=0.35] How far a stroke may be before or behind its time, 0 for a machine's.
 * @param {number} [player.sway=0.03] How far the head of the fiddle goes to and fro with the tune, metres to each metre of it.
 * @param {number} [player.reach=0.46] From the foot of the fiddle to where the left hand closes on its neck, metres.
 * @returns {{ fiddle: Matrix4, bow: Matrix4, bowHand: Vector3, neckHand: Vector3, set: (seconds: number, body: { left: number, high: number, share?: number }) => void }}
 *   Where both are and where the palms go, all kept and filled anew by `set`, which is told the moment, on which side the left is (1 for +x, -1 for -x) and
 *   how high the shoulders are. Give `share` (0 to 1 along the stroke) for a bow moving to another beat.
 */
export function createFiddlePlaying({ stroke = 2.5, drawn: [least, most] = [0.1, 0.52], uneven = 0.35, sway = 0.03, reach = 0.46 } = {}) {
  const fiddle = new Matrix4(),
    bow = new Matrix4(),
    bowHand = new Vector3(),
    neckHand = new Vector3(),
    chin = new Vector3(),
    along = new Vector3(),
    lift = new Vector3(),
    draw = new Vector3(),
    across = new Vector3(),
    up = new Vector3(),
    upOfNeck = new Vector3();
  // the frame at a place whose z runs along `way`, its y as near to `lift` as that allows
  const lay = (matrix, place, way) => {
    across.crossVectors(lift, way).normalize();
    up.crossVectors(way, across).normalize();
    matrix.makeBasis(across, up, way).setPosition(place);
  };
  return {
    fiddle,
    bow,
    bowHand,
    neckHand,
    set(seconds, { left, high, share = 0.5 + 0.5 * Math.sin((seconds * TAU) / stroke + uneven * Math.sin(seconds * 0.9)) }) {
      const sways = sway * Math.sin(seconds * 0.8);
      chin.set(left * 0.085, high + 0.055, 0.1);
      along.set(left * (0.6 + sways), sways - 0.1, 0.78).normalize();
      lift.set(-left * 0.25, 1, 0.05).normalize();
      lay(fiddle, chin, along);
      upOfNeck.copy(up);
      // the bow points from the hand to the strings and past them
      draw.set(-left * 0.84, -0.3, 0.46).normalize();
      bowHand.copy(chin).addScaledVector(along, BRIDGE).addScaledVector(upOfNeck, STRINGS).addScaledVector(draw, least + (most - least) * share); // prettier-ignore
      lay(bow, bowHand, draw.negate());
      neckHand.copy(chin).addScaledVector(along, reach).addScaledVector(upOfNeck, -0.004);
    },
  };
}
