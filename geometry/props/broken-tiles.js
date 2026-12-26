/**
 * A tiled floor that has cracked and lost some of its tiles, following the ground it lies on, its tiles of two colours in turn and some of them with a
 * figure on them.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { brokenTiles } from 'roamwright/geometry/props/broken-tiles.js';
 *
 * const leaf = [[[-0.2, 0], [0.1, 0.12], [0.1, -0.12]]]; // corners in metres about the middle of its tile
 * brokenTiles(new GeometryBuilder(), { across: 9, along: 11, figure: leaf, groundAt: (x, z) => 0.1 * z });
 * ```
 *
 * @level part
 * @need the tiled floor of a ruin, or tiles laid bare in the side of a pit
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { within } from './craft.js';

/** The floor, its middle on the joint, its breadth along x. */
export const brokenTiles = definePart(
  'brokenTiles',
  {
    across: [9, 1, 200],
    along: [11, 1, 200],
    side: [0.48, 0.03, 5, 'm'], // from one tile to the next
    joint: [0.018, 0, 0.5, 'm'],
    thick: [0.16, 0.005, 2, 'm'],
    gone: [0.09, 0, 1],
    crack: [true], // one runs through it along its length, where the tiles are gone
    heaved: [0.018, 0, 0.5, 'm'],
    tones: [[0x446466, 0x577278]],
    edge: [0x725741],
    vary: [0.18, 0, 1],
    figure: [null], // its triangles, each three `[x, z]`, metres about the middle of a tile
    figured: [3, 1, 100], // every which tile has it
    gold: [0xfad052], // its colour
    groundAt: [null], // the ground's height, `(x, z) => y`, about the joint; level if not said
  },
  (into, own) => {
    const { across, along, side, joint, thick, gone, crack, heaved, tones, edge, vary, figure, figured, gold, seed } = own,
      ground = own.groundAt ?? (() => 0),
      chance = mulberry32(seed),
      half = (side - joint) / 2;
    within(into, 'stone', own, builder => {
      for (let i = 0; i < across; i++)
        for (let j = 0; j < along; j++) {
          const [u, v] = [i - (across - 1) / 2, j - (along - 1) / 2];
          if ((crack && Math.round(u) === Math.round(across * 0.15 * Math.sin(v * 0.6))) || chance() < gone) continue;
          const [x, z] = [u * side, v * side],
            slopes = [(ground(x + half, z) - ground(x - half, z)) / (2 * half), (ground(x, z + half) - ground(x, z - half)) / (2 * half)],
            up = 1 / Math.hypot(slopes[0], 1, slopes[1]),
            normal = [-slopes[0] * up, up, -slopes[1] * up],
            y = ground(x, z) + thick * 0.3 + heaved * chance(),
            point = ([a, b], lift = 0) => [x + a, y + a * slopes[0] + b * slopes[1] + lift, z + b],
            face = (corners, tone, lift) => {
              for (const corner of corners) builder.raw(...point(corner, lift), ...normal, ...tone);
            },
            corners = [[-half, -half], [-half, half], [half, half], [half, -half]], // prettier-ignore
            rim = C(edge, vary, chance);
          face([0, 1, 2, 0, 2, 3].map(k => corners[k]), C(tones[(i + j) % tones.length], vary, chance)); // prettier-ignore
          for (const [k, p] of corners.entries()) {
            const q = corners[(k + 1) % 4],
              out = [(p[0] + q[0]) / (2 * half), 0, (p[1] + q[1]) / (2 * half)];
            for (const [corner, lift] of [[p, 0], [p, -thick], [q, 0], [q, 0], [p, -thick], [q, -thick]]) builder.raw(...point(corner, lift), ...out, ...rim); // prettier-ignore
          }
          if (figure && (i + 2 * j) % figured === 0) {
            const tone = C(gold, vary / 2, chance);
            for (const [a, b, c] of figure)
              face((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0 ? [a, b, c] : [a, c, b], tone, 0.007);
          }
        }
    });
    return {};
  },
);
