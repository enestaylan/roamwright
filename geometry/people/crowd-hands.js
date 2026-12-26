/**
 * The near hands of one of a crowd: the hand a known person has, with fingers that bend, for the few nearest the eye (rendering/people/crowd-heads.js
 * draws them with the head). Plain arrays, so that a worker can make them.
 *
 * @level part
 * @module
 */
import { BONES, SHOULDERS } from '../bodies/figure-bones.js';
import { handOf, jointsOf } from '../../motion/people/figure-fingers.js';
import { chainCount, chainOf } from './hand-bones.js';
import { FLESH, FleshMesh } from './flesh-mesh.js';
import { chartCode, placedHand } from './hand-skin.js';
import { handColour } from './limb-colour.js';
import { OPEN } from './neck-join.js';

const ROOM = 8192; // points

// The first bone of a hand among those the skin follows, by its side.
const firstBone = (side, count) => BONES + (side < 0 ? 0 : count);

/**
 * @typedef {object} CrowdHands
 * @property {object} skin - Their arrays, as flesh-mesh.js lays them out, in the figure as it is modelled, bound half closed.
 * @property {number[]} joints - The lengths of a finger's bones.
 * @property {number} fingers - How many fingers it has beside its thumb.
 * @property {number} sx - How far out the arms hang.
 * @property {Array<{ s: number, first: number, at: Float32Array }>} arms - Each hand's side, the first of its bones, and where each of its joints is.
 */

/**
 * Makes the near hands of a body.
 * @param {?object} hands - What figure-body.js's body says of them, `hands`: how they are set on the arms.
 * @returns {?CrowdHands} None for one who wears gloves.
 */
function crowdHands(hands) {
  if (!hands?.arms.length) return null;
  const { joints, fingers, ground, lined, own, arms } = hands,
    hand = handOf(joints, fingers),
    flesh = new FleshMesh(ROOM),
    colour = [0, 0, 0],
    made = arms.map(({ s: side, palm, ...arm }) => {
      const first = firstBone(side, hand.count),
        placed = placedHand(hand, { s: side, palm, first, pose: hand.bind }, { ...arm, fineness: 'few' }),
        ids = placed.bones.map((bones, i) => {
          const [across, down] = chartCode(placed.chart, i);
          handColour(ground, placed.flush[i], placed.facing[i * 3], placed.rest[i * 3 + 1], colour);
          return flesh.add(
            placed.at.subarray(i * 3, i * 3 + 3),
            placed.normal.subarray(i * 3, i * 3 + 3),
            colour,
            across,
            down,
            OPEN + own,
            0,
            FLESH.skin + lined,
            bones,
          );
        });
      for (let t = 0; t < placed.index.length; t += 3)
        flesh.triangle(ids[placed.index[t]], ids[placed.index[t + 1]], ids[placed.index[t + 2]]);
      return { s: side, first, at: jointPlaces(hand, side, arm.sx) };
    });
  return { skin: flesh.parts(), joints, fingers, sx: arms[0].sx, arms: made };
}

// Where the joint each finger bone turns about is, bone by bone, in the bound figure.
function jointPlaces(hand, s, sx) {
  const at = new Float32Array(hand.count * 3);
  for (let c = 0; c < chainCount(hand); c++)
    jointsOf(hand, c)
      .slice(0, -1)
      .forEach(([u, v, z], i) => at.set([s * (sx - u), v + SHOULDERS, z], (chainOf(hand, c).first + i) * 3));
  return at;
}

export { crowdHands };
