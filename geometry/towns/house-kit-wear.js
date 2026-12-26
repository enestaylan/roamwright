/**
 * Where a house's render has gone and the masonry under it shows: ragged patches on a wall, and corners knocked off by carts, barrows
 * and a few hundred winters. Shapes only: the kit's stone (or brick) draws what shows. Worker-safe.
 *
 * @level part
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';

const RIM = 11, // points round a patch
  OUT = 0.012; // metres a patch stands off the wall it lies on
const CORNER = Object.freeze({ share: 0.42, steps: 5, half: [0.14, 0.62], reach: [0.05, 0.26], salt: 220 });
// a hash of two whole numbers in 0..1, for a patch's rim: shape alone, never a choice of the house's stream
const jag = (a, b) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * A ragged patch lying on a wall, its rim broken as render breaks.
 * @param {object} builder - The builder it goes in (a kit's `stone`).
 * @param {Function} put - The wall's face placer (`facePut`).
 * @param {number[]} color - What shows, linear.
 * @param {object} options
 * @param {number} options.u - Metres along the face to its middle.
 * @param {number} options.y - Height of its foot, metres.
 * @param {number} options.width - Metres across.
 * @param {number} options.height - Metres high.
 */
export function raggedPatch(builder, put, color, { u, y, width, height }) {
  const seed = Math.round((u * 7.3 + y * 3.1 + width * 11.7 + put.face) * 64),
    n = put.normal,
    centre = put.point(u, y + height / 2, OUT),
    rim = Array.from({ length: RIM }, (_, i) => {
      const a = ((i + 0.6 * (jag(seed, i) - 0.5)) / RIM) * TAU,
        r = 0.62 + 0.38 * jag(seed + 17, i),
        // nearer a box's outline than a circle's, so a patch fills what it is given
        k = r / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)), 0.78);
      return put.point(u + (Math.cos(a) * k * width) / 2, y + height / 2 + (Math.sin(a) * k * height) / 2, OUT);
    });
  for (let i = 0; i < RIM; i++)
    for (const p of [centre, rim[i], rim[(i + 1) % RIM]]) builder.raw(p[0], p[1], p[2], n[0], n[1], n[2], color[0], color[1], color[2]);
}

/**
 * The upright corners of a box of rendered walls, broken here and there to the masonry, deepest within a cart's reach.
 * @param {object} builder - The builder the masonry goes in.
 * @param {{ fraction: Function }} dress - The house's rolls (`windowDress`).
 * @param {object} o
 * @param {number} [o.x=0] - The box's middle, metres.
 * @param {number} [o.z=0] - The box's middle, metres.
 * @param {number} o.w - Its width (x), metres.
 * @param {number} o.d - Its depth (z), metres.
 * @param {number} o.y0 - Where the render begins over the plinth, metres.
 * @param {number} o.y1 - The top of the wall, metres.
 * @param {number[]} o.color - The masonry's colour, linear.
 * @param {number[]} [o.party] - How high neighbours cover the back, +x and -x faces.
 */
export function cornerWear(builder, dress, { x = 0, z = 0, w: width, d: depth, y0, y1, color, party = [0, 0, 0] }) {
  for (let corner = 0; corner < 4; corner++) {
    const sx = corner & 1 ? 1 : -1,
      sz = corner & 2 ? 1 : -1,
      roll = i => dress.fraction(corner, 0, i, CORNER.salt),
      hidden = Math.max(sz < 0 ? party[0] : 0, sx > 0 ? party[1] : party[2]),
      cx = x + (sx * width) / 2,
      cz = z + (sz * depth) / 2;
    for (let k = 0; k < 2; k++) {
      if (roll(k) > CORNER.share) continue;
      const half = CORNER.half[0] + (CORNER.half[1] - CORNER.half[0]) * roll(4 + k),
        low = y0 + half * 0.8,
        y = k ? low + (y1 - half - low) * roll(8 + k) : low + 0.9 * roll(8 + k);
      if (y + half > y1 || y - half < hidden) continue;
      const reach = i => CORNER.reach[0] + (CORNER.reach[1] - CORNER.reach[0]) * roll(12 + k * 2 + i);
      strip(cx, cz, y, half, reach(0), 0, sx, sz, corner * 8 + k);
      strip(cx, cz, y, half, reach(1), 1, sx, sz, corner * 8 + k + 4);
    }
  }
  // the break's half on one face: along x (axis 0) or along z (axis 1), a column of uneven steps in from the corner's edge
  function strip(cx, cz, y, half, reach, axis, sx, sz, seed) {
    const n = axis ? [sx, 0, 0] : [0, 0, sz],
      at = i => {
        const t = (i / CORNER.steps) * 2 - 1,
          into = reach * Math.sqrt(1 - t * t) * (0.55 + 0.9 * jag(seed * 13 + 5, i)),
          h = y + half * t;
        return axis
          ? [
              [cx + sx * OUT, h, cz + sz * OUT],
              [cx + sx * OUT, h, cz - sz * into],
            ]
          : [
              [cx + sx * OUT, h, cz + sz * OUT],
              [cx - sx * into, h, cz + sz * OUT],
            ];
      };
    const turned = axis ? sx * sz < 0 : sx * sz > 0; // which way round the two faces of this corner are wound
    for (let i = 0; i < CORNER.steps; i++) {
      const [a, b] = at(i),
        [d, e] = at(i + 1),
        ring = turned ? [a, d, e, a, e, b] : [a, e, d, a, b, e];
      for (const p of ring) builder.raw(p[0], p[1], p[2], n[0], n[1], n[2], color[0], color[1], color[2]);
    }
  }
}
