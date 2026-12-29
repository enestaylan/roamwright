/**
 * A piece of a shattered slab: dressed stone that kept its two faces and lost its edges. The outline is what the break left, the
 * faces are flat but worn, and the sides are the raw break, stepped where the stone parted. Pure geometry, worker-safe.
 *
 * ```js
 * buildBrokenSlab(into, mulberry32(5), { at: [0, 0.2, 0], long: 1.4, wide: 0.9, thick: 0.2, turn: [0.3, 0.2, 0], color: [0.2, 0.19, 0.17] });
 * ```
 *
 * @level matter
 * @need pieces of a shattered floor, a tombstone or a great slab
 * @module
 */
import * as THREE from 'three';
import { createNoise } from '../../math/numbers/noise.js';
import { TAU } from '../../math/numbers/scalar.js';
import { TRS } from '../builder/primitives.js';

const point = new THREE.Vector3(),
  edgeA = new THREE.Vector3(),
  edgeB = new THREE.Vector3(),
  RINGS = [0.42, 0.78, 0.95]; // how far out each ring of a face lies

/**
 * Builds one piece, its flat faces up and down before it is turned.
 * @param {object} builder - A geometry builder with `raw(x, y, z, nx, ny, nz, r, g, b)`.
 * @param {() => number} random - Deterministic random numbers in [0, 1).
 * @param {object} piece
 * @param {[number, number, number]} piece.at - Its middle, metres.
 * @param {number} piece.long - Metres across, the long way.
 * @param {number} piece.wide - Metres across, the other way.
 * @param {number} piece.thick - Metres between its faces.
 * @param {[number, number, number]} [piece.turn=[0, 0, 0]] - Turned about y, x and z, radians.
 * @param {number[]} piece.color - The dressed faces, linear.
 * @param {number[]} [piece.broken] - The raw break; the faces' colour, a little lighter, when left out.
 * @param {number} [piece.corners=9] - Points round the outline.
 */
export function buildBrokenSlab(
  builder,
  random,
  { at, long, wide, thick, turn = [0, 0, 0], color, broken = color.map(c => c * 1.35), corners = 9 },
) {
  const { fbm } = createNoise(Math.floor(random() * 9973)),
    frame = TRS(...at, 1, 1, 1, ...turn),
    outline = Array.from({ length: corners }, (_, i) => {
      const a = ((i + 0.7 * (random() - 0.5)) / corners) * TAU,
        // a slab breaks into something nearer a square than a round
        square = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))),
        reach = 0.5 * (0.62 + 0.38 * random()) * (0.55 + 0.45 * square);
      return [Math.cos(a) * reach * long, Math.sin(a) * reach * wide];
    }),
    place = (x, y, z) => {
      point.set(x, y, z).applyMatrix4(frame);
      return [point.x, point.y, point.z];
    },
    worn = (x, z, side) => side * (thick / 2) - side * 0.16 * thick * fbm(x * 5 + side * 7, z * 5, 3, 0),
    ringAt = (k, i, side) => {
      const [x, z] = outline[i % corners];
      return place(x * RINGS[k], worn(x * RINGS[k], z * RINGS[k], side), z * RINGS[k]);
    },
    // where the break stands proud between the two faces
    proud = outline.map(() => [0.96 + 0.16 * random(), (random() - 0.5) * 0.5 * thick]),
    rim = i =>
      place(outline[i % corners][0] * proud[i % corners][0], proud[i % corners][1], outline[i % corners][1] * proud[i % corners][0]),
    face = (a, b, c, tone) => {
      edgeA.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      edgeB.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
      edgeA.cross(edgeB).normalize();
      for (const p of [a, b, c]) builder.raw(...p, edgeA.x, edgeA.y, edgeA.z, ...tone);
    };
  for (const side of [1, -1]) {
    const put = side > 0 ? (a, b, c, tone) => face(a, c, b, tone) : face,
      middle = place(0, worn(0, 0, side), 0);
    for (let i = 0; i < corners; i++) {
      const tone = color.map(c => c * (0.9 + 0.2 * fbm(i * 1.7, side * 3, 2, 0)));
      put(middle, ringAt(0, i, side), ringAt(0, i + 1, side), tone);
      for (let k = 0; k + 1 < RINGS.length; k++) {
        put(ringAt(k, i, side), ringAt(k + 1, i, side), ringAt(k + 1, i + 1, side), tone);
        put(ringAt(k, i, side), ringAt(k + 1, i + 1, side), ringAt(k, i + 1, side), tone);
      }
      const last = RINGS.length - 1;
      put(ringAt(last, i, side), rim(i), rim(i + 1), broken);
      put(ringAt(last, i, side), rim(i + 1), ringAt(last, i + 1, side), broken);
    }
  }
}
