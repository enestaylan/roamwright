/**
 * One block of glacier ice, as it lies some time after it broke: parted along its layers and cracks, its edges lost and melted round,
 * snow on what faces up; and what gathers at the foot of a large one, crumbs that fell from it and snow blown into its lee. Pure
 * arithmetic, worker-safe.
 *
 * ```js
 * const { position } = iceBody(2, 0.3); // two metres large, one metre as it is told
 * ```
 *
 * @level part
 * @need blocks of ice fallen from a glacier, with snow blown up behind them
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';
import { stoneBody } from './stone-body.js';

const FAMILY = 7; // blocks of each size: laid turned, tilted and drawn out, no two look alike
// How a block of each size is made: crumbs to a man's knee, blocks to twice his height, and those as large as a house.
const SIZES = Object.freeze([
  Object.freeze({ under: 0.9, form: Object.freeze({ skin: 0, breaks: 3, chips: 0, stepped: 0 }) }),
  Object.freeze({ under: 3.4, form: Object.freeze({ skin: 2, breaks: 3, chips: 2, stepped: 0 }) }),
  Object.freeze({ under: Infinity, form: Object.freeze({ skin: 8, breaks: 3, chips: 4, stepped: 0.6 }) }),
]);
const ICE = Object.freeze({ square: 4.2, long: 1, high: 1, deep: 1, foot: -0.5, depth: 0.26, uneven: 0.07, wear: 0.72 });
const SNOW_LIES = [0.5, 0.86]; // how level a face is, as its normal's rise, where snow begins to lie on it and where it covers it
const DRIFT = Object.freeze({ round: 9, up: 3 }); // corners of a drift about it and up it

const bodies = SIZES.map(() => []);
/**
 * The triangles of one block a metre each way, standing on nought, about its middle.
 *
 * @param {number} size - How large it will be, metres: a crumb has fewer faces than a block.
 * @param {number} lot - Which of its family, 0 to 1.
 * @returns {{ position: Float32Array, normal: Float32Array }}
 */
export function iceBody(size, lot) {
  const k = SIZES.findIndex(({ under }) => size < under),
    i = Math.min(FAMILY - 1, Math.floor(lot * FAMILY));
  if (!bodies[k][i]) {
    const { position, normal } = stoneBody(mulberry32(7001 + 131 * i + 17 * k), { ...ICE, ...SIZES[k].form });
    for (let c = 1; c < position.length; c += 3) position[c] += 0.5;
    bodies[k][i] = { position, normal };
  }
  return bodies[k][i];
}

/**
 * Lays one of them.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ position: Float32Array, normal: Float32Array }} body - The block ({@link iceBody}).
 * @param {{ elements: ArrayLike<number> }} frame - Where it lies and how large it is, a matrix of turns and sizes.
 * @param {[number, number, number]} tone - Ice skin `[white, dirt, stain]`; what faces up is white with snow.
 */
export function layIceBody(builder, { position, normal }, { elements: at }, [white, dirt, stain]) {
  // a normal is turned with the block, and by the inverse of its sizes
  const squares = [0, 4, 8].map(k => at[k] ** 2 + at[k + 1] ** 2 + at[k + 2] ** 2 || 1);
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = [position[i], position[i + 1], position[i + 2]],
      a = normal[i] / squares[0],
      b = normal[i + 1] / squares[1],
      c = normal[i + 2] / squares[2],
      nx = at[0] * a + at[4] * b + at[8] * c,
      ny = at[1] * a + at[5] * b + at[9] * c,
      nz = at[2] * a + at[6] * b + at[10] * c,
      size = Math.hypot(nx, ny, nz) || 1,
      snow = sstep(...SNOW_LIES, ny / size);
    builder.raw(
      at[0] * x + at[4] * y + at[8] * z + at[12],
      at[1] * x + at[5] * y + at[9] * z + at[13],
      at[2] * x + at[6] * y + at[10] * z + at[14],
      nx / size,
      ny / size,
      nz / size,
      lerp(white, 1, snow),
      dirt * (1 - 0.8 * snow),
      stain * (1 - 0.8 * snow),
    );
  }
}

/**
 * Snow blown up against the lee of a block: a low smooth drift that follows the ground, steeper toward the block and drawn out down the wind.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - Where the local frame lies in the builder's.
 * @param {(x: number, z: number) => number} ground - The ground's height at a local point, metres.
 * @param {object} at - Local metres.
 * @param {number} at.x - The drift's head, where it is highest.
 * @param {number} at.z - The same, south.
 * @param {number} at.wide - Half its width.
 * @param {number} at.long - How far it runs out.
 * @param {number} at.high - How high it stands.
 * @param {number} at.lee - The way the wind blows, radians from east toward south.
 */
export function buildSnowDrift(builder, origin, ground, { x, z, wide, long, high, lee }) {
  const [ex, ez] = [Math.cos(lee), Math.sin(lee)],
    { round, up } = DRIFT,
    corner = (i, j) => {
      const a = (i / round) * TAU,
        r = j / up,
        out = Math.cos(a) * r,
        side = Math.sin(a) * r * wide,
        along = out > 0 ? out * long : out * wide * 0.6,
        px = x + ex * along - ez * side,
        pz = z + ez * along + ex * side;
      return [origin.x + px, ground(px, pz) + high * ((1 - r * r) ** 2 * 1.12 - 0.12), origin.z + pz];
    },
    rows = Array.from({ length: up + 1 }, (_, j) => Array.from({ length: round }, (_, i) => corner(i, j))),
    at = (i, j) => rows[j][(i + round) % round],
    normalAt = (i, j) => {
      if (!j) return [0, 1, 0];
      const [a, b] = [at(i - 1, j), at(i + 1, j)],
        [c, d] = [at(i, j - 1), at(i, Math.min(up, j + 1))],
        u = b.map((v, k) => v - a[k]),
        v = d.map((w, k) => w - c[k]),
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        size = Math.hypot(...n) * (n[1] < 0 ? -1 : 1) || 1;
      return n.map(w => w / size);
    },
    put = (i, j) => builder.raw(...at(i, j), ...normalAt(i, j), 1, 0, 0);
  for (let j = 0; j < up; j++)
    for (let i = 0; i < round; i++) {
      put(i, j + 1);
      put(i, j);
      put(i + 1, j + 1);
      if (!j) continue;
      put(i, j);
      put(i + 1, j);
      put(i + 1, j + 1);
    }
}
