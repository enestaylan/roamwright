/**
 * An outcrop with a continuous dressed face. The back and the ends recede into the hill, while each hollow or ridge belongs to the
 * same stone as its bedding.
 *
 * ```js
 * const { vnoise } = createNoise(3);
 * carvedOutcrop(into, {
 *   ...{ width: 12, depth: 4, height: 6, ground: groundAt, noise: (x, y) => vnoise(x, y, 1), colour: [0.3, 0.28, 0.25] },
 *   reliefs: [{ x: 0, y: 2, width: 2, height: 2, depth: 0.6, marks: [[0, 0, 1, 1, 1]] }],
 * });
 * ```
 *
 * @level part
 * @need a face, a niche or a relief cut into living rock
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { dim } from '../../math/numbers/color.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

/**
 * Raise a closed elliptical outcrop around the origin, front toward +z.
 * ground(x,z) returns local height. Width, depth and height are metres. The
 * reliefs are {x,y,width,height,depth,marks}; each mark [u,v,ru,rv,lift,slant]
 * is an elliptical ridge (positive) or gouge at normalized face coordinates.
 * Colour is linear RGB. Noise(x,y) is a smooth seeded value in [0,1].
 *
 * @param {import('../builder/builder.js').GB} builder The builder it goes into.
 * @param {object} o
 * @param {number[]} o.colour Linear colour.
 * @param {(x: number, y: number) => number} o.noise Smooth noise, 0 to 1.
 * @param {number} [o.columns=160] How finely it is cut round it.
 * @param {number} [o.rows=48] And up it.
 */
export function carvedOutcrop(builder, { ground, width, depth, height, reliefs = [], colour, noise, columns = 160, rows = 48 }) {
  const half = width / 2;
  const cut = (x, y, hollows = false) => {
    let result = 0;
    for (const face of reliefs) {
      const u = (x - face.x) / face.width,
        v = (y - face.y) / face.height;
      if (Math.abs(u) > 1.2 || Math.abs(v) > 1.2) continue;
      for (const [cx, cy, rx, ry, lift, slant = 0] of face.marks) {
        if (hollows && lift >= 0) continue;
        const dx = u - cx,
          dy = v - cy - slant * dx;
        const d = (dx / rx) ** 2 + (dy / ry) ** 2;
        if (d < 5) result += face.depth * lift * Math.exp(-d * 1.55);
      }
    }
    return result;
  };
  const crest = a => height * (0.88 + 0.07 * Math.sin(a * 3.0 + 0.8) + 0.05 * Math.cos(a * 7));
  const point = (u, v) => {
    const a = u * TAU,
      taper = 1 - 0.13 * v,
      x = half * Math.sin(a) * taper,
      c = Math.cos(a),
      bed = v * crest(a),
      y = ground(x, depth * c * 0.5) + bed - (1 - v) * 1.1,
      rough = (noise(x * 0.21, bed * 0.36) - 0.5) * 0.7 + (noise(x * 0.9, bed * 1.2) - 0.5) * 0.18,
      ledge = 0.22 * Math.sin(bed * 2.3 + x * 0.27) + rough,
      face = c > 0 ? cut(x, y) * Math.min(1, c * 4) : 0;
    return [x, y, depth * 0.5 * c * taper + c * ledge + face];
  };
  const tint = (u, v) => {
    const a = u * TAU,
      x = half * Math.sin(a),
      vein = v * crest(a) * 2.3 + x * 0.27;
    const bed = v * crest(a),
      surfaceX = x * (1 - 0.13 * v),
      y = ground(surfaceX, depth * Math.cos(a) * 0.5) + bed - (1 - v) * 1.1,
      shade = Math.cos(a) > 0 ? Math.max(0.52, 1 + cut(surfaceX, y, true) * 0.68) : 1;
    return dim(colour, (0.83 + 0.28 * noise(x * 0.4, v * height * 0.58) + 0.09 * Math.sin(vein)) * shade);
  };
  sampleSurface(builder, columns, rows, point, tint, { flip: true, blend: true });
  sampleSurface(
    builder,
    columns,
    5,
    (u, v) => {
      const [x, y, z] = point(u, 1);
      return [x * (1 - v), y * (1 - v) + v * (height + 0.8), z * (1 - v)];
    },
    (u, v) => dim(tint(u, 1), 1 - v * 0.09),
    { flip: true, blend: true },
  );
}
