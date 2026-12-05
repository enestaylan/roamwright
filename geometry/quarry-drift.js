/** A shaped tunnel roof and stone lining for the cuts in a quarry pit. Worker-safe. @module */
import { sstep } from '../math/scalar.js';
import { C } from './primitives.js';
import { defaultQuarryNoise } from './quarry-face.js';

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
export function createQuarryDriftRoof({ half, height, round, ragged, seed, noise = defaultQuarryNoise() }) {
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
  const m = across.length;
  for (let r = 0; r < rings; r++) {
    const u = lip - Math.min(lip + depth, r * DRIFT_RING),
      dim = DRIFT_BLACK + (DRIFT_LIT - DRIFT_BLACK) * (1 - sstep(0, DRIFT_DIM, -u)) ** 1.5,
      y0 = cut.floor + sill[0] + (sill[1] - sill[0]) * sstep(0, 2, -u);
    let wide = 0;
    while (roof(wide + 0.05, u) > 0) wide += 0.05; // its half width at this ring, where the roof comes down to the floor
    for (let k = 0; k < m; k++) {
      const [c, up] = across[k],
        w = c * wide,
        v = up > 0 ? Math.max(roof(w * 0.999, u), 0.15 * up) : 0,
        shade = dim * (v > 0 ? 1 - 0.3 * (v / Math.max(1, roof(0, u))) : 1); // the roof darker than the floor, where the light comes in low
      ring.push(cut.x + fx * u + fz * w, y0 + v, cut.z + fz * u - fx * w, rock[0] * shade, rock[1] * shade, rock[2] * shade);
    }
  }
  const at = (r, k) => (r * m + (k % m)) * 6,
    mid = [];
  for (let r = 0; r < rings; r++) {
    const u = lip - Math.min(lip + depth, r * DRIFT_RING);
    mid.push(cut.x + fx * u, cut.floor + roof(0, u) * 0.4, cut.z + fz * u);
  }
  // normals: across the ring by along the drift, turned to face its middle line
  const { ox, oy, oz } = face,
    normal = new Float32Array(rings * m * 3);
  for (let r = 0; r < rings; r++)
    for (let k = 0; k < m; k++) {
      const p = at(r, k),
        a = at(r, k + 1),
        b = at(r, k + m - 1),
        c = at(Math.min(r + 1, rings - 1), k),
        d = at(Math.max(r - 1, 0), k),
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
        sign = Math.sign(nx * (mid[r * 3] - ring[p]) + ny * (mid[r * 3 + 1] - ring[p + 1]) + nz * (mid[r * 3 + 2] - ring[p + 2])) || 1;
      const q = (r * m + k) * 3;
      normal[q] = (nx / l) * sign;
      normal[q + 1] = (ny / l) * sign;
      normal[q + 2] = (nz / l) * sign;
      face.raw(
        ring[p] + ox,
        ring[p + 1] + oy,
        ring[p + 2] + oz,
        normal[q],
        normal[q + 1],
        normal[q + 2],
        ring[p + 3],
        ring[p + 4],
        ring[p + 5],
      );
    }
  // its end: the last ring drawn in to a point, black
  const end = rings * m,
    e = (rings - 1) * 3;
  face.raw(mid[e] + ox, mid[e + 1] + oy, mid[e + 2] + oz, fx, 0, fz, rock[0] * DRIFT_BLACK, rock[1] * DRIFT_BLACK, rock[2] * DRIFT_BLACK);
  // two triangles a cell, wound so their faces look into the drift (the side its normals give)
  const wind = (a, b, c) => {
    const pa = a * 6,
      pb = b * 6,
      pc = c * 6,
      ex = ring[pb] - ring[pa],
      ey = ring[pb + 1] - ring[pa + 1],
      ez = ring[pb + 2] - ring[pa + 2],
      gx = ring[pc] - ring[pa],
      gy = ring[pc + 1] - ring[pa + 1],
      gz = ring[pc + 2] - ring[pa + 2],
      r = Math.floor(a / m),
      inx = mid[r * 3] - ring[pa],
      iny = mid[r * 3 + 1] - ring[pa + 1],
      inz = mid[r * 3 + 2] - ring[pa + 2];
    if ((ey * gz - ez * gy) * inx + (ez * gx - ex * gz) * iny + (ex * gy - ey * gx) * inz > 0) corners.push(a, b, c);
    else corners.push(a, c, b);
  };
  for (let r = 0; r + 1 < rings; r++)
    for (let k = 0; k < m; k++) {
      const a = r * m + k,
        b = r * m + ((k + 1) % m),
        c = b + m,
        d = a + m;
      wind(a, b, c);
      wind(a, c, d);
    }
  for (let k = 0; k < m; k++) {
    // the end faces back toward the mouth (out, along fx, fz)
    const a = (rings - 1) * m + k,
      b = (rings - 1) * m + ((k + 1) % m),
      ex = ring[b * 6] - ring[a * 6],
      ey = ring[b * 6 + 1] - ring[a * 6 + 1],
      ez = ring[b * 6 + 2] - ring[a * 6 + 2],
      gx = mid[e] - ring[a * 6],
      gy = mid[e + 1] - ring[a * 6 + 1],
      gz = mid[e + 2] - ring[a * 6 + 2],
      out = (ey * gz - ez * gy) * fx + (ex * gy - ey * gx) * fz;
    if (out > 0) corners.push(a, b, end);
    else corners.push(a, end, b);
  }
  face.triangles(first, corners);
  driftShell(face, ring, normal, m, rings, rock);
}
// The drift seen from outside, wherever it stands proud of the brow (the quarry face pushes the brow's foot back into the rock here and
// there) or shows past its cut's walls: its walls and roof again, turned to face out (their normals `normal`, the drift's own,
// reversed), in the rock's colour as the day lights it. Without it those gaps showed the dark inside as black slivers.
function driftShell(face, ring, normal, m, shell, rock) {
  const { ox, oy, oz } = face,
    first = face.count / 3,
    corners = [];
  for (let r = 0; r < shell; r++)
    for (let k = 0; k < m; k++) {
      const p = (r * m + k) * 6,
        n = (r * m + k) * 3;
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
    for (let k = DRIFT_FLOOR + 1; k < m - 1; k++) {
      const a = r * m + k,
        b = a + 1,
        c = b + m,
        d = a + m,
        ex = ring[b * 6] - ring[a * 6],
        ey = ring[b * 6 + 1] - ring[a * 6 + 1],
        ez = ring[b * 6 + 2] - ring[a * 6 + 2],
        gx = ring[c * 6] - ring[a * 6],
        gy = ring[c * 6 + 1] - ring[a * 6 + 1],
        gz = ring[c * 6 + 2] - ring[a * 6 + 2],
        out = -((ey * gz - ez * gy) * normal[a * 3] + (ez * gx - ex * gz) * normal[a * 3 + 1] + (ex * gy - ey * gx) * normal[a * 3 + 2]);
      if (out > 0) corners.push(a, b, c, a, c, d);
      else corners.push(a, c, b, a, d, c);
    }
  face.triangles(first, corners);
}
