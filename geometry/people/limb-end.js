/**
 * The form of a limb where a hand or a foot takes over from it: how far out its skin lies, by which way round it is.
 * @level part
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';

/** How many places round a limb its form is told at: the first half a place past the first axis, and on toward the second. */
const ROUND = 24;
const STEP = 0.15; // how far apart round it two places are whose skin tells which way it faces, radians

/**
 * The form of a limb that is an ellipse there.
 * @param {number} first - Half its breadth along the first axis (a wrist's thickness, an ankle's breadth).
 * @param {number} second - Half of it along the second.
 * @returns {Float64Array} How far out it is at each place round it.
 */
const ovalEnd = (first, second) =>
  Float64Array.from({ length: ROUND }, (_, k) => {
    const round = ((k + 0.5) / ROUND) * 2 * Math.PI;
    return 1 / Math.hypot(Math.cos(round) / first, Math.sin(round) / second);
  });

/**
 * How far out a limb's skin lies on the way toward a place.
 * @param {ArrayLike<number>} end - Its form.
 * @param {number} u - The place along the first axis, from the limb's middle.
 * @param {number} z - And along the second.
 * @returns {number} How far it is from the limb's middle.
 */
const farOut = (end, u, z) => {
  const round = ((Math.atan2(z, u) / (2 * Math.PI) + 1) % 1) * ROUND - 0.5,
    k = Math.floor(round);
  return lerp(end[(k + ROUND) % ROUND], end[(k + 1) % ROUND], round - k);
};

/**
 * Which way a limb's skin faces there, on the way toward a place.
 * @param {ArrayLike<number>} end - Its form.
 * @param {number} u - The place along the first axis, from the limb's middle.
 * @param {number} z - And along the second.
 * @returns {number[]} Along both, of unit length together.
 */
function outAt(end, u, z) {
  const round = Math.atan2(z, u),
    far = turn => farOut(end, Math.cos(round + turn), Math.sin(round + turn)),
    [out, along] = [far(0), (far(STEP) - far(-STEP)) / (2 * STEP)],
    [c, s] = [Math.cos(round), Math.sin(round)],
    across = [out * c + along * s, out * s - along * c],
    long = Math.hypot(...across);
  return across.map(v => v / long);
}

/**
 * The form of an upright limb where a level cuts through its skin.
 * @param {{ at: ArrayLike<number>, index: ArrayLike<number> }} skin
 * @param {number} height - The level.
 * @param {number} side - The limb's side, -1 or 1: one of the pair at x less than 0 or more.
 * @returns {?{ x: number, z: number, wide: number, deep: number, round: Float64Array }} Its middle, how broad and how deep it is, and its form from
 *   the body's middle plane round toward +z; null where the skin does not go all the way round there.
 */
function endAt({ at, index }, height, side) {
  const cut = [];
  for (let t = 0; t < index.length; t++) {
    const a = index[t] * 3,
      b = index[t % 3 === 2 ? t - 2 : t + 1] * 3;
    if (at[a] * side <= 0 || at[a + 1] < height === at[b + 1] < height) continue;
    const share = (height - at[a + 1]) / (at[b + 1] - at[a + 1]);
    cut.push([lerp(at[a], at[b], share), lerp(at[a + 2], at[b + 2], share)]);
  }
  if (cut.length < 6) return null;
  const [lowX, highX, lowZ, highZ] = [0, 1].flatMap(k => [Math.min(...cut.map(p => p[k])), Math.max(...cut.map(p => p[k]))]),
    [x, z] = [(lowX + highX) / 2, (lowZ + highZ) / 2],
    // by which way round they are, the first again after the last and the last before the first
    places = cut
      .map(([px, pz]) => [(Math.atan2(pz - z, -side * (px - x)) / (2 * Math.PI) + 1) % 1, Math.hypot(px - x, pz - z)])
      .sort((a, b) => a[0] - b[0]);
  places.push([places[0][0] + 1, places[0][1]]);
  places.unshift([places[places.length - 2][0] - 1, places[places.length - 2][1]]);
  if (places.some(([turn], i) => i && turn - places[i - 1][0] > 0.25)) return null;
  const round = Float64Array.from({ length: ROUND }, (_, k) => {
    const turn = (k + 0.5) / ROUND,
      next = places.findIndex(place => place[0] >= turn),
      [before, after] = [places[next - 1], places[next]];
    return lerp(before[1], after[1], (turn - before[0]) / (after[0] - before[0] || 1));
  });
  return { x, z, wide: highX - lowX, deep: highZ - lowZ, round };
}

export { ROUND, endAt, farOut, outAt, ovalEnd };
