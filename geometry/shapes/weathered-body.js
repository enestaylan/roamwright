/**
 * A great stone long in the weather: a block whose corners have gone round and whose faces are eaten in hollows, large, middling and small. The cut
 * bodies of stone-body.js have flat breaks, right for a stone one can lift; on one as high as a house those would be planes metres wide. Pure
 * arithmetic but for the shape it writes, worker-safe.
 *
 * ```js
 * const { position, normal } = weatheredBody(mulberry32(4), { long: 3, high: 2.2, deep: 1.6 });
 * ```
 *
 * @level matter
 * @need a great old stone, rounded and eaten by the weather
 * @module
 */
import * as THREE from 'three';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { defaultValueNoise } from '../builder/defaults.js';
import { lump } from '../builder/primitives.js';

const FOOT_SHADE = 0.74, // at the foot, where damp stains it, as a cut stone's
  FOOT_SOIL = [1, 0.94, 0.85], // and the soil washed up against it
  HOLLOW = 0.45, // how much darker the deepest hollow is than the face round it
  // the hollows by their size: how many there are in the stone's least breadth, and their share of the depth
  SIZES = [
    [1.1, 0.5],
    [2.9, 0.32],
    [6.7, 0.18],
  ];

/**
 * One such stone about its middle.
 *
 * @param {() => number} random - Deterministic random numbers in [0, 1): one is drawn.
 * @param {object} form
 * @param {number} form.long - Along x, metres or shares of one, as `high` and `deep`: it stays within them.
 * @param {number} form.high
 * @param {number} form.deep
 * @param {number} [form.square=4] - From 2, an ellipsoid, to 8, a block.
 * @param {number} [form.relief=0.08] - How deep the weather has gone into its faces, a share of its least breadth.
 * @param {number} [form.fineness=11] - How finely it is drawn: 20 triangles times one more than that, squared.
 * @param {number} [form.soil=0] - How far the ground has browned its foot, 0 to 1.
 * @param {(x: number, z: number, seed: number) => number} [form.noise] - Value noise in [0, 1].
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array }} Three corners to a triangle.
 */
export function weatheredBody(
  random,
  { long, high, deep, square = 4, relief = 0.08, fineness = 11, soil = 0, noise = defaultValueNoise() },
) {
  const half = [long / 2, high / 2, deep / 2],
    least = Math.min(long, high, deep),
    seed = Math.floor(random() * 9973),
    outward = new THREE.Vector3(),
    // smooth in all three directions: read on three walls that stand square to one another
    solid = (x, y, z, salt) => (noise(x + 31, y - 7, salt) + noise(y + 13, z + 5, salt + 1) + noise(z - 19, x + 3, salt + 2)) / 3,
    // how far the weather has gone in at a place, 0 to 1
    eaten = (x, y, z) =>
      SIZES.reduce((sum, [many, share], i) => {
        const scale = many / least,
          read = solid(x * scale, y * scale, z * scale, seed + 7 * i);
        return sum + share * sstep(0.32, 0.72, read);
      }, 0),
    shape = lump(fineness, ({ x, y, z }, out) => {
      const reach = (Math.abs(x) ** square + Math.abs(y) ** square + Math.abs(z) ** square) ** (-1 / square),
        side = (value, k) => (Math.sign(value) * Math.abs(value * reach) ** (square - 1)) / half[k];
      outward.set(side(x, 0), side(y, 1), side(z, 2)).normalize();
      out.set(x * reach * half[0], y * reach * half[1], z * reach * half[2]);
      return out.addScaledVector(outward, -relief * least * eaten(out.x, out.y, out.z));
    }),
    position = shape.attributes.position.array,
    normal = shape.attributes.normal.array,
    color = new Float32Array(position.length);
  for (let i = 0; i < position.length; i += 3) {
    const above = sstep(0, 0.45, position[i + 1] / high + 0.5),
      deepIn = eaten(position[i], position[i + 1], position[i + 2]),
      lit = (1 + HOLLOW * (0.5 - deepIn)) * lerp(FOOT_SHADE, 1, above) * 1.06;
    for (let k = 0; k < 3; k++) color[i + k] = lit * lerp(FOOT_SOIL[k], 1, 1 - soil * (1 - above));
  }
  shape.dispose();
  return { position, normal, color };
}
