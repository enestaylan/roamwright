/**
 * The outline of a rise that weather has eaten into: an oval, drawn out along a bearing and lobed by noise, with the heads and the bays of an old
 * reef or a tel. For what asks for a radius by its bearing: `knollRings`, `buildMesaCliff`, `flatHillRows`.
 *
 * ```js
 * import { createNoise } from 'roamwright';
 * import { lobedOutline } from 'roamwright/geometry/land/lobed-outline.js';
 *
 * const radius = lobedOutline({ x: 0, z: 0, wide: 30, stretch: 1.4, bearing: 0.3, noise: createNoise(7).vnoise });
 * console.log(radius(0), radius(Math.PI / 2));
 * ```
 *
 * @level part
 * @need the ragged outline of a reef, a tel or a butte, by its bearing
 * @module
 */
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { KNOLL } from './knoll.js';

/**
 * @param {object} form
 * @param {number} form.x Its middle, which its lobes are drawn from too; `z` likewise.
 * @param {number} form.z
 * @param {number} form.wide Its radius, metres, across its bearing.
 * @param {number} [form.stretch=1] Its radius along it, times that.
 * @param {number} [form.bearing=0] Radians from +x towards +z.
 * @param {number} [form.lobes=1] How deep its lobes go.
 * @param {number} [form.least=0.78] What share of the oval it keeps where it is eaten in the most.
 * @param {(x: number, z: number, seed: number) => number} form.noise Smooth noise in 0..1.
 * @returns {(angle: number) => number} Its radius at an angle, radians from +x towards +z.
 */
export function lobedOutline({ x, z, wide, stretch = 1, bearing = 0, lobes = 1, least = 0.78, noise }) {
  return angle => {
    const own = angle - bearing,
      oval = wide / Math.sqrt((Math.cos(own) / stretch) ** 2 + Math.sin(own) ** 2),
      c = Math.cos(angle),
      s = Math.sin(angle),
      wave = (fine, seed) => noise(x * 0.01 + c * fine, z * 0.01 + s * fine, seed);
    // a broad wander round it, the lobes of its heads, and the bays its flanks have fallen into
    return oval * (least + 0.22 * wave(1.6, 951) + 0.14 * lobes * wave(3.4, 953) + 0.06 * lobes * wave(8, 955));
  };
}

/**
 * How high the rough top of a knoll is at a place on it, near enough to bed a stone in, as `knollRings` lays it.
 *
 * @param {{ x: number, z: number, radius: (angle: number) => number, level: number, noise: Function }} knoll As `knollRings` was told.
 * @param {number} x
 * @param {number} z
 * @returns {number | null} None past its brow.
 */
export function knollTopAt({ x: mx, z: mz, radius, level, noise }, x, z) {
  const [dx, dz] = [x - mx, z - mz],
    share = Math.hypot(dx, dz) / radius(Math.atan2(dz, dx));
  if (share > 0.9) return null;
  const rough = lerp(KNOLL.roughMiddle, KNOLL.roughRim, clamp((share - KNOLL.smoothWithin) / (0.93 - KNOLL.smoothWithin), 0, 1));
  return level + (noise(x * 0.09, z * 0.09, 411) - 0.42) * 2 * rough;
}

/**
 * The level of a rise that stands so high over uneven ground: its height over the middle of what lies under its brow, and never under the highest.
 *
 * @param {{ x: number, z: number, radius: (angle: number) => number, height: number, ground: Function, over?: number, round?: number }} rise
 *   `over`, how far it stands over the highest ground at the least, metres; `round`, at how many places under its brow the ground is read.
 * @returns {number}
 */
export function levelOver({ x, z, radius, height, ground, over = 2, round = 16 }) {
  let [low, high] = [Infinity, -Infinity];
  for (let k = 0; k < round; k++) {
    const a = (k / round) * TAU,
      r = radius(a),
      land = ground(x + Math.cos(a) * r, z + Math.sin(a) * r);
    low = Math.min(low, land);
    high = Math.max(high, land);
  }
  return Math.max((low + high) / 2 + height, high + over);
}
