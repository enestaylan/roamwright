/**
 * The soles under a pair of boots: a welt a little wider than the foot, cut to its outline, and a heel.
 *
 * @level part
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { SHIN_L, SHIN_R } from '../bodies/figure-bones.js';
import { hullOf } from '../../math/plane/taut-line.js';

const THICK = 0.015, // metres,
  WELT = 0.0035, //   and how far they stand out all round
  LOW = 0.04, // what of a boot lies this near the ground is the foot's outline
  ARCH = [0.002, 0.014, 0.05, 0.075], // before the heel and behind the ball of the foot the sole is off the ground: from, to
  RAISED = 0.009;

/**
 * @param {object} body - The figure's builder (builder.js).
 * @param {{ at: Float64Array }} boots - The pair, as sewn (garment-sew.js).
 * @param {object} build - body-build.js's.
 * @param {{ colour: number[], tag: number, thick?: number }} o `thick`: metres.
 */
function addSoles(body, { at }, build, { colour, tag, thick = THICK }) {
  body.tv = tag;
  for (const side of [-1, 1]) {
    const foot = [];
    for (let i = 0; i < at.length; i += 3) if (at[i] * side > 0 && at[i + 1] < LOW) foot.push([at[i], at[i + 2]]);
    if (foot.length < 3) continue;
    const line = hullOf(foot),
      middle = [0, 1].map(k => line.reduce((sum, p) => sum + p[k], 0) / line.length),
      bone = side < 0 ? SHIN_L : SHIN_R,
      first = body.count / 3,
      n = line.length,
      corners = [];
    const put = (x, y, z, nx, ny, nz, shade) => {
      const [hx, hy, hz] = build.hung([x, y, z], [[bone, 1]]);
      body.raw(hx, hy, hz, nx, ny, nz, colour[0] * shade, colour[1] * shade, colour[2] * shade, bone, bone, 1);
    };
    for (const [x, z] of line) {
      const [dx, dz] = [x - middle[0], z - middle[1]],
        l = Math.hypot(dx, dz) || 1,
        [nx, nz] = [dx / l, dz / l],
        off = RAISED * sstep(ARCH[0], ARCH[1], z) * sstep(ARCH[3], ARCH[2], z);
      put(x, thick, z, 0.3 * nx, 0.95, 0.3 * nz, 0.8);
      put(x + nx * WELT, thick - 0.002, z + nz * WELT, 0.8 * nx, 0.6, 0.8 * nz, 1.1);
      put(x + nx * WELT, off, z + nz * WELT, nx, 0, nz, 0.7);
      put(x + nx * WELT * 0.5, off, z + nz * WELT * 0.5, 0, -1, 0, 0.6);
    }
    put(middle[0], RAISED * 0.5, middle[1], 0, -1, 0, 0.6);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      for (let r = 0; r < 3; r++) corners.push(i * 4 + r, i * 4 + r + 1, j * 4 + r, j * 4 + r, i * 4 + r + 1, j * 4 + r + 1);
      corners.push(i * 4 + 3, n * 4, j * 4 + 3);
    }
    body.triangles(first, corners);
  }
  body.tv = 0;
}

export { addSoles };
