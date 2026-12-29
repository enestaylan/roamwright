/**
 * Where a crawling leg's joints are at a moment of its stride, as the crowd's shader works it out (rendering/bodies/crowd-motion.js
 * `legsMotion`): the foot goes back under the body exactly as fast as the body goes forward, so it stays where it was set down, then is
 * carried on ahead. For animals on a skeleton of their own, and for measuring how well feet hold the ground.
 *
 * ```js
 * const { hip, knee, ankle, toe } = legAt(CRAB_LEGS[0], CRAB_GAIT, 2.3); // after so many strides
 * ```
 *
 * @level part
 * @need the legs of a crab or a beetle at a moment of its walk
 * @module
 */

import { cross, distance, dot, moved, unit } from '../../math/numbers/vectors.js';

const aboutUp = ([x, y, z], a) => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [x * c + z * s, y, z * c - x * s];
};

/**
 * @param {{ hip: number[], knee: number[], ankle: number[], toe: number[], phase: number }} leg
 * @param {{ stride: number, duty: number, lift: number }} gait
 * @param {number} strides How far the body has gone, in strides.
 * @param {{ turn?: number, lift?: number, borne?: number[] }} [how] Radians turned in a stride, how high feet are lifted (0 to 1), and how
 *   far the body rides from its rest.
 * @returns {{ hip: number[], knee: number[], ankle: number[], toe: number[], standing: boolean, short: number }} `short`: how far the leg
 *   falls short of its foot, 0 when it reaches.
 */
export function legAt(leg, gait, strides, { turn = 0, lift = 1, borne = [0, 0, 0] } = {}) {
  const cycle = strides + leg.phase - Math.floor(strides + leg.phase),
    { duty } = gait,
    swing = Math.max(0, (cycle - duty) / (1 - duty)),
    on = 0.5 * duty - cycle + swing * swing * (3 - 2 * swing),
    hip = moved(leg.hip, borne),
    toe = moved(aboutUp(leg.toe, turn * on), [0, gait.lift * lift * Math.sin(Math.PI * swing), gait.stride * on]),
    ankle = moved(toe, aboutUp(moved(leg.ankle, leg.toe, -1), turn * on)),
    thigh = distance(leg.hip, leg.knee),
    shin = distance(leg.knee, leg.ankle),
    far = distance(hip, ankle),
    way = moved(ankle, hip, -1).map(v => v / Math.max(far, 1e-6)),
    reach = Math.min(Math.max(far, Math.abs(thigh - shin) + 1e-5), thigh + shin - 1e-5),
    bent = aboutUp(moved(leg.knee, leg.hip, -1), turn * on),
    pole = unit(moved(bent, way, -dot(bent, way))),
    along = (thigh * thigh - shin * shin + reach * reach) / (2 * reach),
    knee = moved(moved(hip, way, along), pole, Math.sqrt(Math.max(0, thigh * thigh - along * along)));
  if (far > reach) for (let k = 0; k < 3; k++) ankle[k] = hip[k] + way[k] * reach; // a foot just out of reach draws its heel after the leg
  return { hip, knee, ankle, toe, standing: swing === 0, short: Math.max(0, far - reach) };
}

// The least turn that brings the unit way a to b, as a quaternion.
function turnTo(a, b) {
  const k = cross(a, b),
    w = 1 + dot(a, b),
    l = Math.hypot(k[0], k[1], k[2], w) || 1;
  return [k[0] / l, k[1] / l, k[2] / l, w / l];
}
/** The turn `q` seen from inside the turn `p`: p's inverse, then q. */
function within([px, py, pz, pw], [x, y, z, w]) {
  return [
    pw * x - px * w - py * z + pz * y,
    pw * y + px * z - py * w - pz * x,
    pw * z - px * y + py * x - pz * w,
    pw * w + px * x + py * y + pz * z,
  ];
}

/** Sets a leg's three bones (hip, knee, ankle, each the child of the one before, all unturned at rest) to where `legAt` says. */
export function poseLeg(leg, bones, at) {
  const links = [
    [leg.hip, leg.knee, at.hip, at.knee],
    [leg.knee, leg.ankle, at.knee, at.ankle],
    [leg.ankle, leg.toe, at.ankle, at.toe],
  ];
  let above = [0, 0, 0, 1];
  for (let i = 0; i < 3; i++) {
    const [a, b, c, d] = links[i],
      q = turnTo(unit(moved(b, a, -1)), unit(moved(d, c, -1)));
    bones[i].quaternion.set(...within(above, q));
    above = q;
  }
}
