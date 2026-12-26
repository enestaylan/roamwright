/**
 * A doll of twigs bound with twine: crossed ribs, jointed limbs, every joint knotted, and a head with two dark loops for eyes.
 *
 * ```js
 * import * as THREE from 'three';
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { buildTwigDoll } from 'roamwright/geometry/props/twig-doll.js';
 *
 * const doll = new GeometryBuilder();
 * buildTwigDoll(doll, { twig: 0x8a6a44 });
 * scene.add(new THREE.Mesh(doll.build(true), material));
 * ```
 *
 * @level whole
 * @need a stick doll, a charm of twigs, a scarecrow no longer than a hand
 * @module
 */
import { TorusGeometry } from 'three';
import { C, TRS, stick } from '../builder/primitives.js';

/** The usual doll: how high it stands in metres, and its colours, sRGB. */
export const TWIG_DOLL = Object.freeze({ high: 0.24, twig: 0x72583a, twine: 0x403522, dark: 0x211d17 });

const MADE_HIGH = 0.24, // metres, the measure the doll below is told in
  // [from, to, how thick]: its ribs crossed about a spine, and its neck
  TRUNK = [
    [[0, 0.045, 0], [0.008, 0.17, 0], 0.009],
    [[-0.022, 0.05, 0.005], [0.018, 0.165, -0.004], 0.005],
    [[0.018, 0.045, -0.006], [-0.016, 0.17, 0.006], 0.005],
    [[0, 0.16, 0], [0.005, 0.215, 0.003], 0.008],
  ],
  // the same of the limbs on its left: the upper arm, the lower, the thigh, the shin, the foot
  LIMBS = [
    [[0.005, 0.135, 0], [0.06, 0.12, 0.004], 0.005],
    [[0.06, 0.12, 0.004], [0.09, 0.075, 0.012], 0.004],
    [[0.005, 0.06, 0], [0.035, 0.025, 0.005], 0.006],
    [[0.035, 0.025, 0.005], [0.045, 0.003, 0.018], 0.004],
    [[0.035, 0.003, 0.014], [0.06, 0.003, 0.026], 0.003],
  ],
  // where twine is wound about it: [height, how wide] of its hips, belly, chest and head
  WOUND = [
    [0.065, 0.026],
    [0.085, 0.024],
    [0.135, 0.021],
    [0.197, 0.017],
  ],
  QUARTER = Math.PI / 2;

let loop = null; // the ring of twine every binding is cut from, made with the first doll

/**
 * Builds one standing at the origin, its face to +z.
 *
 * @param {object} builder A geometry builder.
 * @param {Partial<typeof TWIG_DOLL>} [options] What differs from `TWIG_DOLL`.
 */
export function buildTwigDoll(builder, options = {}) {
  const { high, ...colours } = { ...TWIG_DOLL, ...options },
    size = high / MADE_HIGH,
    [twig, twine, dark] = [colours.twig, colours.twine, colours.dark].map(colour => C(colour)),
    to = (point, side) => [point[0] * side * size, point[1] * size, point[2] * size],
    lay = ([from, end, thick], side = 1) => stick(builder, to(from, side), to(end, side), thick * size, twig),
    bind = (colour, [x, y, z], [wide, thick, deep], turn = QUARTER) =>
      builder.add(loop, colour, TRS(x * size, y * size, z * size, wide * size, thick * size, deep * size, turn));
  loop ??= new TorusGeometry(0.5, 0.09, 4, 10);
  for (const twigs of TRUNK) lay(twigs);
  for (const side of [-1, 1]) {
    for (const twigs of LIMBS) lay(twigs, side);
    bind(twine, [side * 0.09, 0.078, 0.012], [0.012, 0.012, 0.012]);
    bind(twine, [side * 0.034, 0.027, 0.005], [0.012, 0.012, 0.012]);
    bind(dark, [side * 0.005, 0.207, 0.012], [0.003, 0.003, 0.003], 0);
  }
  for (const [y, wide] of WOUND) bind(twine, [0, y, 0], [wide, wide * 0.65, wide]);
}
