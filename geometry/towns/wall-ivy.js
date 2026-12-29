/**
 * A creeper on a wall of a town of today, as the town's own faces: leaves that lie over one another on their stems, thick where it has long hold and thin at its rim, with
 * the wall bare between. Told by the wall's own shape, so that it goes round a tower as well as up a fence. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces().place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
 * buildIvy(faces, { at: (along, up) => ({ point: [along, up, 0], looks: [0, 0, 1] }), long: 8, high: 3 });
 * // a vine in autumn, on the lower half of a round tower
 * const round = (along, up) => ({ point: [5 * Math.sin(along / 5), up, 5 * Math.cos(along / 5)], looks: [Math.sin(along / 5), 0, Math.cos(along / 5)] });
 * buildIvy(faces, { at: round, long: 14, high: 6, share: 0.4, leaf: 0.13, greens: [0x8a2f1c, 0xa4481f, 0x6f5a24] });
 * buildIvy(faces, { at: (along, up) => ({ point: [along, up, 0], looks: [0, 0, 1] }), long: 3, high: 2, share: 0.95, hangs: true }); // over a coping, hanging down
 * ```
 *
 * @level part
 * @need ivy, a vine or a creeper on a wall, a fence or a tower in a town of today
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { createNoise } from '../../math/numbers/noise.js';
import { dim } from '../../math/numbers/color.js';
import { SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const IVY = [0x2f4a22, 0x3a5a28, 0x28401f, 0x4c6b30, 0x35502a], // sRGB
  PATCH = 1.15, // metres across the patches it grows in
  RISES = 0.45; // how much thinner it is at its far end than at its root

/**
 * Lays it.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What its leaves are added to, in its frame.
 * @param {object} o
 * @param {(along: number, up: number) => { point: number[], looks: number[] } | null} o.at The wall: a point of it in the frame, `[u, v, out]`, and the way it looks there; `null` where there is none.
 * @param {number} o.long How far along the wall it may grow, metres from 0. @param {number} o.high And how far up it.
 * @param {number} [o.share=0.6] How much of that it covers. @param {number} [o.leaf=0.09] The breadth of a leaf, metres.
 * @param {readonly number[]} [o.greens] The colours of its leaves, sRGB. @param {boolean} [o.hangs=false] Whether its root is at the top.
 * @param {number} [o.seed=0]
 */
export function buildIvy(faces, { at, long, high, share = 0.6, leaf = 0.09, greens = IVY, hangs = false, seed = 0 }) {
  const chance = createHash(seed + 733),
    { vnoise } = createNoise(seed + 41),
    [columns, rows] = [long, high].map(metres => Math.max(1, Math.round(metres / (leaf * 0.86)))),
    colours = greens.map(green => C(green));
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      const own = n => chance(i, j, n),
        [along, up] = [((i + 0.5 + (own(1) - 0.5) * 0.9) * long) / columns, ((j + 0.5 + (own(2) - 0.5) * 0.9) * high) / rows],
        rise = hangs ? 1 - up / high : up / high,
        thick =
          share * 1.25 -
          RISES * rise * (1.3 - share) +
          (vnoise(along / PATCH, up / PATCH) - 0.5) * 1.1 +
          (vnoise(along * 2.3, up * 2.3) - 0.5) * 0.35;
      if (thick < 0.5) continue;
      const wall = at(along, up);
      if (!wall) continue;
      layLeaf(faces, wall, {
        size: leaf * (0.7 + 0.6 * own(3)),
        out: 0.015 + Math.min(0.11, (thick - 0.5) * 0.3) * (0.4 + 0.6 * own(4)),
        own,
        colours,
        thick,
      });
    }
}

// One leaf: its tip hangs, its sides fold a little, and it leans out from the wall towards the light.
function layLeaf(faces, { point: [along, up, off], looks: [facesAlong, facesUp, facesOut] }, { size, out, own, colours, thick }) {
  const across = [facesOut, 0, -facesAlong].map(n => n / (Math.hypot(facesOut, facesAlong) || 1)),
    turn = (own(5) - 0.5) * 1.5,
    [sin, cos] = [Math.sin(turn), Math.cos(turn)],
    lean = 0.25 + 0.6 * own(6),
    point = (side, tip, stands) => {
      const [a, b] = [side * cos - tip * sin, side * sin + tip * cos];
      return [
        along + across[0] * a * size + facesAlong * (out + stands * size),
        up + b * size + facesUp * out,
        off + across[2] * a * size + facesOut * (out + stands * size),
      ];
    },
    looks = side => [facesAlong + across[0] * side * 0.4, facesUp + 0.35 + 0.3 * own(7), facesOut + across[2] * side * 0.4];
  // young leaves at the rim are lighter
  faces.use(SURFACE.cloth, dim(colours[Math.floor(own(8) * colours.length)], (thick < 0.62 ? 1.25 : 0.95) * (0.75 + 0.5 * own(9))), 0.1);
  faces.face([point(-0.5, 0.1, lean * 0.3), point(0, -0.62, lean), point(0, 0.42, 0), point(0.5, 0.1, lean * 0.3)], null, [
    looks(-1),
    looks(0),
    looks(0),
    looks(1),
  ]);
}
