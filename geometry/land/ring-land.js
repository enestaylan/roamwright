/**
 * The net of a wide land seen from its middle: rings round a hole, close together at the hole and wider and wider apart, so that every square of it is about as large in the picture. The
 * hole is an oblong, along whose very edge the first ring runs, and the last ring is a circle. Worker-safe.
 *
 * ```js
 * const region = { hole: { x0: -400, z0: -400, x1: 400, z1: 400 }, reach: 9000, heightAt: (x, z) => Math.sin(x / 900) * 40 };
 * const { positions, normals, index } = ringLand(region);
 * const ground = farGroundOf(sightRelief(region));
 * ground(800, 0);
 * ```
 *
 * @level part
 * @need the land round a finer one, one mesh to the horizon without a seam between coarse and fine
 * @module
 */
import { midwardSheet } from '../../math/land/drawn-in-picture.js';
import { gridBilinear } from './grid-sample.js';

/**
 * @param {object} o
 * @param {{ x0: number, z0: number, x1: number, z1: number }} o.hole Where the finer land lies, metres.
 * @param {number} o.reach How far the last ring lies from the hole's middle, metres.
 * @param {(x: number, z: number) => number} o.heightAt
 * @param {number} [o.spokes=416] Points on a ring.
 * @param {number} [o.hem=4] How far the first ring hangs down under the edge of the finer land, metres, so that no light comes through where the two do not quite meet.
 * @param {number} [o.tuck=6] How far under it that hem reaches, metres.
 * @returns {{ positions: Float32Array, normals: Float32Array, index: Uint32Array, rings: number, spokes: number }}
 */
export function ringLand({ hole, reach, heightAt, spokes = 416, hem = 4, tuck = 6 }) {
  const [cx, cz] = [(hole.x0 + hole.x1) / 2, (hole.z0 + hole.z1) / 2],
    [wide, deep] = [hole.x1 - hole.x0, hole.z1 - hole.z0],
    round = 2 * (wide + deep),
    // the points of the first ring, evenly round the hole and one on each corner
    sides = [wide, deep, wide].map(side => Math.max(1, Math.round((side / round) * spokes))),
    counts = [...sides, Math.max(1, spokes - sides[0] - sides[1] - sides[2])],
    corners = [
      [hole.x0, hole.z0],
      [hole.x1, hole.z0],
      [hole.x1, hole.z1],
      [hole.x0, hole.z1],
    ],
    first = counts.flatMap((count, i) => {
      const [ax, az] = corners[i],
        [bx, bz] = corners[(i + 1) % 4];
      return Array.from({ length: count }, (_, k) => [ax + ((bx - ax) * k) / count - cx, az + ((bz - az) * k) / count - cz]);
    }),
    many = first.length,
    nearest = Math.min(wide, deep) / 2,
    rings = Math.ceil(Math.log(reach / nearest) / ((2 * Math.PI) / many)) + 2,
    positions = new Float32Array(rings * many * 3),
    normals = new Float32Array(rings * many * 3),
    index = new Uint32Array((rings - 1) * many * 6);
  for (let k = 0; k < many; k++) {
    const [px, pz] = first[k],
      from = Math.hypot(px, pz);
    for (let ring = 0; ring < rings; ring++) {
      // ring 0 is the hem, ring 1 the edge itself
      const far = ring ? from * (reach / from) ** ((ring - 1) / (rings - 2)) : from - tuck,
        x = cx + (px / from) * far,
        z = cz + (pz / from) * far,
        span = Math.max(6, (far * Math.PI) / many),
        at = (ring * many + k) * 3,
        gx = (heightAt(x + span, z) - heightAt(x - span, z)) / (2 * span),
        gz = (heightAt(x, z + span) - heightAt(x, z - span)) / (2 * span),
        long = Math.hypot(gx, 1, gz);
      positions[at] = x;
      positions[at + 1] = heightAt(x, z) - (ring ? 0 : hem);
      positions[at + 2] = z;
      normals[at] = -gx / long;
      normals[at + 1] = 1 / long;
      normals[at + 2] = -gz / long;
    }
  }
  let i = 0;
  for (let ring = 0; ring + 1 < rings; ring++)
    for (let k = 0; k < many; k++) {
      const a = ring * many + k,
        b = ring * many + ((k + 1) % many),
        c = a + many,
        e = b + many;
      // the squares are cut the other way about in turn, or their slant would show as a grain in the hills
      if ((ring + k) % 2) index.set([a, b, c, b, e, c], i);
      else index.set([a, b, e, a, e, c], i);
      i += 6;
    }
  return { positions, normals, index, rings, spokes: many };
}

/**
 * Enough of the relief for the page to check distant sight lines after it lets go of the mesh.
 * @param {object} o
 * @param {{ x0: number, z0: number, x1: number, z1: number }} o.hole The local land.
 * @param {number} o.reach Metres from the middle to the far edge.
 * @param {(x: number, z: number) => number} o.heightAt Ground height in metres.
 * @param {number} [o.size=128] Samples across the relief.
 * @param {number} [o.near=900] How far from the centre samples stay close together, as for `midwardSheet`.
 * @returns {{ hole: object, sheet: { size: number, reach: number, middle: number[], near: number }, values: Float32Array }} Transferable to `farGroundOf`.
 */
export function sightRelief({ hole, reach, heightAt, size = 128, near = 900 }) {
  if (!Number.isInteger(size) || size < 2) throw new RangeError('sightRelief: at least two samples to a side');
  const middle = [(hole.x0 + hole.x1) / 2, (hole.z0 + hole.z1) / 2],
    sheet = { size, reach, middle, near },
    { metresAt } = midwardSheet(sheet),
    values = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    const z = metresAt(row, 1);
    for (let col = 0; col < size; col++) values[row * size + col] = heightAt(metresAt(col, 0), z);
  }
  return { hole, sheet, values };
}

/**
 * Reads the relief sent by the land worker, with the same change of scale as the picture.
 * @param {ReturnType<typeof sightRelief>} relief The `land` job's `relief`.
 * @returns {(x: number, z: number) => number | null} Metres above the datum, null inside the hole where the local ground takes over.
 */
export function farGroundOf({ hole, sheet, values }) {
  const { dotAt } = midwardSheet(sheet),
    grid = { x0: 0, z0: 0, stride: sheet.size, spacing: 1 };
  return (x, z) =>
    x >= hole.x0 && x <= hole.x1 && z >= hole.z0 && z <= hole.z1 ? null : gridBilinear(grid, values, dotAt(x, 0), dotAt(z, 1));
}
