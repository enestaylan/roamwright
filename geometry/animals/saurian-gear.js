/**
 * Iron that has grown to a great reptile: a sword whose tang goes up inside its forearm. Told to `saurianWork` in `dress`, and drawn into the beast's own skin.
 *
 * ```js
 * import { saurianAtOnce } from 'roamwright/geometry/animals/saurian-body.js';
 * import { THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
 * import { meldBlade } from 'roamwright/geometry/animals/saurian-gear.js';
 *
 * const skin = saurianAtOnce(THEROPOD, { level: 1, dress: (builder, body) => ['L', 'R'].forEach(side => meldBlade(builder, body, side)) });
 * ```
 *
 * @level part
 * @need a beast with swords for hands
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { blend, mottle, shade } from './hide-colours.js';
import { HIDE } from './hide-tags.js';
import { SAURIAN } from './saurian-landmarks.js';

const HANGS = [0, -0.93, 0.36], // the blade hangs a little steeper than the arm, its edge forward
  EDGE = [0.3, 0.29, 0.27],
  dulled = (u, a, at) => shade([0.15, 0.145, 0.135], 0.75 + 0.5 * mottle(at[0] * 23, at[1] * 23, at[2] * 23));

/**
 * Melds a sword to a forearm: hide and tendon have dried over its tang from the elbow down, and the blade carries the arm's line on past the wrist.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin being made.
 * @param {{ landmarks: object, build: object, level: number }} body The beast just made, as `dress` is handed it.
 * @param {'L' | 'R'} side Which arm.
 * @param {object} [options]
 * @param {number} [options.long=0.505] How far the blade reaches past the wrist, in hip heights.
 * @param {number} [options.wide=0.05] Half its breadth where it is broadest.
 * @param {(u: number, a: number, at: number[]) => number[]} [options.color] The metal's colour, linear, by how far along it a point is, how far round, and where.
 * @param {number[]} [options.edge] The colour of its edges, linear.
 */
export function meldBlade(
  builder,
  { landmarks, build: { hip }, level },
  side,
  { long = 0.505, wide = 0.05, color = dulled, edge = EDGE } = {},
) {
  const elbow = landmarks['fore' + side],
    way = landmarks['hand' + side].map((v, i) => v - elbow[i]),
    arm = Math.hypot(...way),
    along = way.map(v => v / arm),
    [far, broad] = [long / 0.505, wide / 0.05],
    pointAt = d => {
      const past = Math.max(0, d - arm);
      return [0, 1, 2].map(i => elbow[i] + along[i] * Math.min(d, arm) + HANGS[i] * past);
    },
    bone = SAURIAN['fore' + side],
    stations = [
      [0.02, 0.012, 0.008],
      [0.6 * arm, 0.022, 0.012],
      [arm - 0.01, 0.044, 0.014],
      [arm + 0.03, 0.05 * broad, 0.011],
      [arm + 0.2 * far, 0.046 * broad, 0.009],
      [arm + 0.36 * far, 0.05 * broad, 0.0075],
      [arm + 0.45 * far, 0.034 * broad, 0.005],
      [arm + 0.505 * far, 0.003, 0.001],
    ],
    keen = a => Math.abs(Math.sin(a * TAU)) ** 6;
  builder.loft(
    (level > 0 ? stations : stations.filter((_, i) => i % 3 === 0 || i === 7)).map(([d, w, t]) => [
      ...pointAt(d).map(v => v * hip),
      t * hip,
      w * hip,
    ]),
    {
      sides: level > 2 ? 12 : level > 0 ? 6 : 3,
      steps: level > 2 ? 4 : 1,
      square: level > 2 ? 1.25 : 2,
      up: [0, along[2], -along[1]],
      color: (u, a, at) => blend(color(u, a, at), edge, 0.6 * keen(a)),
      hide: (u, a) => [240, 0.62 * (1 - keen(a)), HIDE.metal, 0.75],
      bones: () => [bone, 0, 1],
    },
  );
}
