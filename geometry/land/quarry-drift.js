/**
 * A shaped tunnel roof and stone lining for the cuts in a quarry pit. Worker-safe.
 *
 * ```js
 * const roof = createQuarryDriftRoof({ half: 2, height: 3, round: 2.4, ragged: 0.4, seed: 7 });
 * buildQuarryDrift(into, { x: 0, z: 0, dx: 1, dz: 0, floor: 0, roof }, { ground: x => (x > 2 ? 9 : 0), spacing: 1, lip: 0.4, depth: 14, tone: 0x9e897a });
 * ```
 *
 * @level part
 * @need a tunnel driven into the wall of a quarry
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { defaultFractalNoise } from '../builder/defaults.js';
import { C } from '../builder/primitives.js';

const DRIFT_RING = 1.1, // metres between the rings of a drift's lining, and points over its roof and walls, and across its floor
  DRIFT_ROOF = 16,
  DRIFT_FLOOR = 4,
  DRIFT_LIT = 0.5, // a drift's rock at its lip, as a share of its tone, gone to DRIFT_BLACK DRIFT_DIM metres in: the day reaches no further
  DRIFT_DIM = 7,
  DRIFT_BLACK = 0.012,
  DRIFT_HILL = 0.3, // metres over its cut's floor the ground stands where a drift's cut ends (driftDepth), and the least it runs in
  DRIFT_LEAST = 5,
  SHELL_LIT = 0.92, // how lit the rock of a drift's outer shell is (driftShell)
  DRIFT_SILL = [0.04, 0.22]; // metres a drift's floor lies over its cut's at the lip, and from 2 m in (over the ground's coarser cells)

/**
 * Return a superelliptical drift roof sampler `(across, outward) => height`, in metres.
 * A natural roof is near roundness 2. Higher values square off a cut worked by miners.
 *
 * @param {object} options
 * @param {number} options.half Half width in metres.
 * @param {number} options.height Height at the centre in metres.
 * @param {number} options.round Superellipse exponent.
 * @param {number} options.ragged Variation in the section in metres.
 * @param {number} options.seed Noise salt.
 * @param {Function} [options.noise] Seeded fBm sampler.
 * @returns {(across: number, outward: number) => number}
 */
export function createQuarryDriftRoof({ half, height, round, ragged, seed, noise = defaultFractalNoise() }) {
  return (w, u) => {
    const a = Math.abs(w) / (half + ragged * (noise(u * 0.4, 1.3, 2, seed) - 0.5));
    if (a >= 1) return 0;
    return Math.max(0, height * (1 - a ** round) ** (1 / round) + ragged * (noise(u * 0.5, w * 0.6, 2, seed + 1) - 0.5) * 2);
  };
}
// How far in a drift at a cut may run, `most` at most: a ground cell short of where the hill rises over the cut's floor, for the
// drawn ground slopes up across that cell from the last point carved, and stood up through the drift's floor.
function driftDepth(ground, spacing, cut, most) {
  let u = 0;
  while (u < most + spacing && ground(cut.x + cut.dx * u, cut.z + cut.dz * u) < cut.floor + DRIFT_HILL) u += 0.5;
  return Math.min(most, Math.max(DRIFT_LEAST, u - spacing - 0.5));
}
/**
 * Build the inside and outer shell of a drift, darkening from the entrance to a closed end.
 * The ground sampler limits the depth to where the ground starts rising through its floor.
 *
 * @param {object} face Geometry builder for the lining.
 * @param {{x: number, z: number, dx: number, dz: number, floor: number, roof: Function}} cut
 *   The mouth and inward unit vector in the builder's frame, floor elevation and roof sampler.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground Drawn ground height in metres.
 * @param {number} options.spacing Ground cell spacing in metres.
 * @param {number} options.tone Rock colour in sRGB hex.
 * @param {number} options.lip Metres the lining extends out from the mouth.
 * @param {number} options.depth Requested maximum depth in metres.
 * @param {[number, number]} [options.sill] Floor offsets over the cut, in metres at the lip and two metres inside.
 * @param {Function} [options.color=C] sRGB hex to linear RGB.
 * @returns {void}
 */
export function buildQuarryDrift(face, cut, { ground, spacing, tone, lip, depth: most, sill = DRIFT_SILL, color = C }) {
  const { roof } = cut;
  const fx = -cut.dx,
    fz = -cut.dz,
    depth = driftDepth(ground, spacing, cut, most),
    rock = color(tone),
    ring = [],
    first = face.count / 3,
    corners = [],
    rings = Math.ceil((lip + depth) / DRIFT_RING) + 1;
  // the section's points: across the floor from one wall to the other, then up the wall, over the roof and down the far wall
  const across = [];
  for (let k = 0; k <= DRIFT_FLOOR; k++) across.push([1 - (2 * k) / DRIFT_FLOOR, 0]);
  for (let k = 1; k < DRIFT_ROOF; k++) across.push([-Math.cos((Math.PI * k) / DRIFT_ROOF), Math.sin((Math.PI * k) / DRIFT_ROOF)]);
  const pointsAcross = across.length;
  for (let r = 0; r < rings; r++) {
    const u = lip - Math.min(lip + depth, r * DRIFT_RING),
      dim = DRIFT_BLACK + (DRIFT_LIT - DRIFT_BLACK) * (1 - sstep(0, DRIFT_DIM, -u)) ** 1.5,
      y0 = cut.floor + sill[0] + (sill[1] - sill[0]) * sstep(0, 2, -u);
    let wide = 0;
    while (roof(wide + 0.05, u) > 0) wide += 0.05; // its half width at this ring, where the roof comes down to the floor
    for (let k = 0; k < pointsAcross; k++) {
      const [c, up] = across[k],
        w = c * wide,
        v = up > 0 ? Math.max(roof(w * 0.999, u), 0.15 * up) : 0,
        shade = dim * (v > 0 ? 1 - 0.3 * (v / Math.max(1, roof(0, u))) : 1); // the roof darker than the floor, where the light comes in low
      ring.push(cut.x + fx * u + fz * w, y0 + v, cut.z + fz * u - fx * w, rock[0] * shade, rock[1] * shade, rock[2] * shade);
    }
  }
  const at = (r, k) => (r * pointsAcross + (k % pointsAcross)) * 6,
    mid = [];
  for (let r = 0; r < rings; r++) {
    const u = lip - Math.min(lip + depth, r * DRIFT_RING);
    mid.push(cut.x + fx * u, cut.floor + roof(0, u) * 0.4, cut.z + fz * u);
  }
  // normals: across the ring by along the drift, turned to face its middle line
  const { ox, oy, oz } = face,
    normal = new Float32Array(rings * pointsAcross * 3);
  for (let row = 0; row < rings; row++)
    for (let k = 0; k < pointsAcross; k++) {
      const here = at(row, k),
        a = at(row, k + 1),
        b = at(row, k + pointsAcross - 1),
        c = at(Math.min(row + 1, rings - 1), k),
        d = at(Math.max(row - 1, 0), k),
        ax = ring[a] - ring[b],
        ay = ring[a + 1] - ring[b + 1],
        az = ring[a + 2] - ring[b + 2],
        bx = ring[c] - ring[d],
        by = ring[c + 1] - ring[d + 1],
        bz = ring[c + 2] - ring[d + 2],
        nx = ay * bz - az * by,
        ny = az * bx - ax * bz,
        nz = ax * by - ay * bx,
        l = Math.hypot(nx, ny, nz) || 1,
        sign =
          Math.sign(
            nx * (mid[row * 3] - ring[here]) + ny * (mid[row * 3 + 1] - ring[here + 1]) + nz * (mid[row * 3 + 2] - ring[here + 2]),
          ) || 1;
      const start = (row * pointsAcross + k) * 3;
      normal[start] = (nx / l) * sign;
      normal[start + 1] = (ny / l) * sign;
      normal[start + 2] = (nz / l) * sign;
      face.raw(
        ring[here] + ox,
        ring[here + 1] + oy,
        ring[here + 2] + oz,
        normal[start],
        normal[start + 1],
        normal[start + 2],
        ring[here + 3],
        ring[here + 4],
        ring[here + 5],
      );
    }
  // its end: the last ring drawn in to a point, black
  const end = rings * pointsAcross,
    lastMiddle = (rings - 1) * 3;
  face.raw(
    mid[lastMiddle] + ox,
    mid[lastMiddle + 1] + oy,
    mid[lastMiddle + 2] + oz,
    fx,
    0,
    fz,
    rock[0] * DRIFT_BLACK,
    rock[1] * DRIFT_BLACK,
    rock[2] * DRIFT_BLACK,
  );
  // two triangles a cell, wound so their faces look into the drift (the side its normals give)
  const wind = (a, second, third) => {
    const placeA = a * 6,
      placeB = second * 6,
      placeC = third * 6,
      ex = ring[placeB] - ring[placeA],
      ey = ring[placeB + 1] - ring[placeA + 1],
      ez = ring[placeB + 2] - ring[placeA + 2],
      gx = ring[placeC] - ring[placeA],
      gy = ring[placeC + 1] - ring[placeA + 1],
      gz = ring[placeC + 2] - ring[placeA + 2],
      r = Math.floor(a / pointsAcross),
      inx = mid[r * 3] - ring[placeA],
      iny = mid[r * 3 + 1] - ring[placeA + 1],
      inz = mid[r * 3 + 2] - ring[placeA + 2];
    if ((ey * gz - ez * gy) * inx + (ez * gx - ex * gz) * iny + (ex * gy - ey * gx) * inz > 0) corners.push(a, second, third);
    else corners.push(a, third, second);
  };
  for (let r = 0; r + 1 < rings; r++)
    for (let k = 0; k < pointsAcross; k++) {
      const a = r * pointsAcross + k,
        b = r * pointsAcross + ((k + 1) % pointsAcross),
        c = b + pointsAcross,
        d = a + pointsAcross;
      wind(a, b, c);
      wind(a, c, d);
    }
  for (let k = 0; k < pointsAcross; k++) {
    // the end faces back toward the mouth (out, along fx, fz)
    const a = (rings - 1) * pointsAcross + k,
      b = (rings - 1) * pointsAcross + ((k + 1) % pointsAcross),
      ex = ring[b * 6] - ring[a * 6],
      ey = ring[b * 6 + 1] - ring[a * 6 + 1],
      ez = ring[b * 6 + 2] - ring[a * 6 + 2],
      gx = mid[lastMiddle] - ring[a * 6],
      gy = mid[lastMiddle + 1] - ring[a * 6 + 1],
      gz = mid[lastMiddle + 2] - ring[a * 6 + 2],
      out = (ey * gz - ez * gy) * fx + (ex * gy - ey * gx) * fz;
    if (out > 0) corners.push(a, b, end);
    else corners.push(a, end, b);
  }
  face.triangles(first, corners);
  driftShell(face, ring, normal, pointsAcross, rings, rock);
}
// The drift seen from outside, wherever it stands proud of the brow (the quarry face pushes the brow's foot back into the rock here and
// there) or shows past its cut's walls: its walls and roof again, turned to face out (their normals `normal`, the drift's own,
// reversed), in the rock's colour as the day lights it. Without it those gaps showed the dark inside as black slivers.
function driftShell(face, ring, normal, pointsAcross, shell, rock) {
  const { ox, oy, oz } = face,
    first = face.count / 3,
    corners = [];
  for (let r = 0; r < shell; r++)
    for (let k = 0; k < pointsAcross; k++) {
      const p = (r * pointsAcross + k) * 6,
        n = (r * pointsAcross + k) * 3;
      face.raw(
        ring[p] + ox,
        ring[p + 1] + oy,
        ring[p + 2] + oz,
        -normal[n],
        -normal[n + 1],
        -normal[n + 2],
        rock[0] * SHELL_LIT,
        rock[1] * SHELL_LIT,
        rock[2] * SHELL_LIT,
      );
    }
  // the floor's points come first in each ring and are left out; each cell wound to face the way its normal does
  for (let r = 0; r + 1 < shell; r++)
    for (let k = DRIFT_FLOOR + 1; k < pointsAcross - 1; k++) {
      const a = r * pointsAcross + k,
        beside = a + 1,
        beyond = beside + pointsAcross,
        d = a + pointsAcross,
        ex = ring[beside * 6] - ring[a * 6],
        ey = ring[beside * 6 + 1] - ring[a * 6 + 1],
        ez = ring[beside * 6 + 2] - ring[a * 6 + 2],
        gx = ring[beyond * 6] - ring[a * 6],
        gy = ring[beyond * 6 + 1] - ring[a * 6 + 1],
        gz = ring[beyond * 6 + 2] - ring[a * 6 + 2],
        out = -((ey * gz - ez * gy) * normal[a * 3] + (ez * gx - ex * gz) * normal[a * 3 + 1] + (ex * gy - ey * gx) * normal[a * 3 + 2]);
      if (out > 0) corners.push(a, beside, beyond, a, beyond, d);
      else corners.push(a, beyond, beside, a, d, beyond);
    }
  face.triangles(first, corners);
}
