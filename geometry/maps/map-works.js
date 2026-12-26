/**
 * What stands and lies along the lines of a map besides its houses: the water of its rivers, and its stone quays.
 * A lake's water is `waterShape` (rendering/water/water-shape.js) of its outline.
 *
 * ```js
 * const quays = [{ line: [[-40, 0], [40, 0]], height: 1.8 }]; // the land lies on the left along the line
 * const bollards = buildMapQuays(into, quays, { sea: 0 }); // into a geometry builder
 * bollards[0]; // where the first stands, and the turn that looks out over the water
 * ```
 *
 * @level place
 * @need the stone quays of a place from its map, and the water of its rivers
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';

/** A quay's stonework, in metres. */
export const MAP_QUAY_SHAPE = {
  /** The paved edge's width, over the ground's own cut edge; */
  paved: 4.4,
  /** the wall's thickness and how far down under the sea it goes; */
  wall: 1.2,
  foot: 5,
  /** the coping's width, height, and how far it stands out over the wall's face; */
  coping: [0.9, 0.28, 0.12],
  /** and from bollard to bollard. */
  bollards: 9,
};

/**
 * Build a map's quays: a wall down into the water, a coping of long stones, a paved strip behind it and bollards.
 * @param {{ box: Function }} stone - What the stones are added to (`GeometryBuilder`).
 * @param {import('./map-features.js').MapQuay[]} quays - The quays, mended: the land lies on the left along each line.
 * @param {object} [options]
 * @param {number} [options.sea=0] - The sea's level.
 * @param {number[]} [options.colour=[0.3, 0.28, 0.24]] - The stone's colour, linear.
 * @param {number} [options.seed=0] - The shades of the stones.
 * @param {Partial<typeof MAP_QUAY_SHAPE>} [options.shape] - Changes to {@link MAP_QUAY_SHAPE}.
 * @returns {{ x: number, z: number, rot: number }[]} Where each bollard stands, and the turn that looks out over the water: for lamps, boats and cranes.
 */
export function buildMapQuays(stone, quays, { sea = 0, colour = [0.3, 0.28, 0.24], seed = 0, shape = {} } = {}) {
  const rule = { ...MAP_QUAY_SHAPE, ...shape },
    [copingWide, copingHigh, copingOut] = rule.coping,
    random = mulberry32(seed + 71),
    shade = light => {
      const own = light * (0.88 + 0.24 * random()); // each stone its own, and all of one rock
      return colour.map(channel => channel * own);
    },
    posts = [];
  for (const { line, height = 1.8 } of quays)
    for (let i = 1; i < line.length; i++) {
      const [fromX, fromZ] = line[i - 1],
        length = Math.hypot(line[i][0] - fromX, line[i][1] - fromZ),
        alongX = (line[i][0] - fromX) / length,
        alongZ = (line[i][1] - fromZ) / length,
        turn = Math.atan2(-alongZ, alongX),
        // a place `along` the wall and `back` from its face, on the land's side
        at = (along, back) => [fromX + alongX * along + alongZ * back, fromZ + alongZ * along - alongX * back];
      const pieces = Math.max(1, Math.round(length / 2.2)),
        piece = length / pieces;
      for (let k = 0; k < pieces; k++) {
        const middle = (k + 0.5) * piece,
          [wallX, wallZ] = at(middle, rule.wall / 2),
          [copingX, copingZ] = at(middle, copingWide / 2 - copingOut),
          [pavedX, pavedZ] = at(middle, copingWide - copingOut + (rule.paved - copingWide) / 2);
        // three courses, each a little farther out towards its foot, wet and dark at the water
        for (const [bottom, top, out, light] of [
          [sea - rule.foot, sea - 0.2, 0.16, 0.45],
          [sea - 0.2, sea + (height - sea) * 0.5, 0.08, 0.68],
          [sea + (height - sea) * 0.5, height - copingHigh, 0, 0.92],
        ])
          stone.box(wallX - alongZ * out, bottom, wallZ + alongX * out, piece - 0.02, top - bottom, rule.wall, shade(light), turn);
        stone.box(copingX, height - copingHigh, copingZ, piece - 0.03, copingHigh + 0.06, copingWide, shade(1.12), turn);
        stone.box(pavedX, height - 0.6, pavedZ, piece - 0.01, 0.62, rule.paved - copingWide, shade(0.95), turn);
      }
      const count = Math.max(1, Math.round(length / rule.bollards));
      for (let k = 0; k < count; k++) {
        const [x, z] = at(((k + 0.5) * length) / count, 0.75);
        stone.box(x, height, z, 0.34, 0.62, 0.34, shade(0.7), turn);
        stone.box(x, height + 0.62, z, 0.44, 0.14, 0.44, shade(0.75), turn);
        posts.push({ x, z, rot: Math.atan2(-alongZ, alongX) });
      }
    }
  return posts;
}

const UNDER_BANK = 1.2, // metres a river's surface runs in under its banks on either side
  SHALLOWS = 3, // metres from the bank over which the water comes to its full tone
  AT_SEA = [-34, 40]; // metres inland where a river's own water is gone, and where it is still whole: between them it goes over into the sea's

/**
 * The surface of a river as the ground was cut for it: a strip along its line, thin at both banks, so that the wet bed shows
 * through and no corner of the ground's triangles is seen in the water's edge, and fading out over the sea it runs into, so that
 * no line shows where the one water ends and the other begins.
 * @param {object} river - One of the ground's `channels` (`createMapGround`).
 * @param {(x: number, z: number) => number} shoreAt - Metres inland of the shore (the ground's).
 * @param {{ x0: number, z0: number, wide: number, high: number }} area - The mapped area (the ground's): the strip ends 60 m past it.
 * @returns {{ position: Float32Array, color: Float32Array, index: number[] }} World positions, four to a row across the river; white with the
 *   share of the water that is shown there, four numbers to a position, for a transparent material that reads vertex colours; and the
 *   triangles' indices.
 */
export function riverSurface(river, shoreAt, { x0, z0, wide, high }) {
  const position = [],
    color = [],
    index = [],
    half = river.width / 2,
    inReach = (x, z) => shoreAt(x, z) > AT_SEA[0] - 6 && x > x0 - 60 && x < x0 + wide + 60 && z > z0 - 60 && z < z0 + high + 60;
  let before = -2;
  river.line.forEach(([x, z], i) => {
    if (!inReach(x, z)) return;
    const [nextX, nextZ] = river.line[Math.min(i + 1, river.n - 1)],
      [lastX, lastZ] = river.line[Math.max(i - 1, 0)],
      length = Math.hypot(nextX - lastX, nextZ - lastZ) || 1,
      acrossX = -(nextZ - lastZ) / length,
      acrossZ = (nextX - lastX) / length,
      level = river.level(Math.min(1, i / Math.max(1, river.mouthT * (river.n - 1)))) + 0.04,
      own = river.into || river.dies ? 1 : sstep(...AT_SEA, shoreAt(x, z)),
      full = Math.max(0.1, half - SHALLOWS) * (0.1 + 0.9 * own), // out at sea it has no sides left, only a middle
      row = position.length / 3;
    for (const [out, shown] of [
      [-half - UNDER_BANK, 0],
      [-full, own],
      [full, own],
      [half + UNDER_BANK, 0],
    ]) {
      position.push(x + acrossX * out, level, z + acrossZ * out);
      color.push(1, 1, 1, shown);
    }
    if (before === i - 1) for (let k = row; k < row + 3; k++) index.push(k - 4, k - 3, k, k - 3, k + 1, k); // wound to face up
    before = i;
  });
  return { position: Float32Array.from(position), color: Float32Array.from(color), index };
}
