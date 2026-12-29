/**
 * A narrow court dug down along a house, before the doors or the windows of a storey that lies under the street: walls that hold the land back, with a rail on them,
 * open where steps lead down. Its floor is laid with the ground (`groundAround`). Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layAreaway } from 'roamwright/geometry/premises/areaway.js';
 *
 * const house = [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   dug = layAreaway({ house, outline: [[2, 8], [2, 9.6], [10, 9.6], [10, 8]], y: -2.4, top: 0, open: [[2, 8.8]], rail: { colour: 0x222222 } });
 * dug.build(new CityFaces());
 * dug.solids.length; // the walls and the rails on them
 * ```
 *
 * @level part
 * @need a basement's front court, a light well or the way down to a door under the street
 * @module
 */
import { cleanOutline } from '../../math/plane/polygon-cut.js';
import { layDeck } from './level-decks.js';
import { nearestSide } from './level-faces.js';

const AT_HOUSE = 0.12, // metres from a wall of the house at which a side is that wall
  UNDER = 0.3; // metres its walls go down under its floor

/**
 * @param {object} areaway
 * @param {number[][]} areaway.house The outline of the house: a side that lies on it needs no wall.
 * @param {number[][]} areaway.outline `[[x, z], ...]`, metres, between the walls.
 * @param {number} [areaway.y=-2.5] Its floor. @param {number} [areaway.top=0] The land's height at its walls. @param {number} [areaway.rise=0.12] How far they stand over that.
 * @param {number} [areaway.thick=0.24] Metres. @param {number[][]} [areaway.open=[]] Points: the side nearest to each has no wall, for steps or a slope that lead down there.
 * @param {{ high?: number, colour?: number, hand?: number } | null} [areaway.rail] On its walls; null for none.
 * @param {string} [areaway.surface='concrete'] Of its walls, a name of `SURFACE`. @param {number} [areaway.colour] sRGB. @param {number} [areaway.wear=0.45]
 * @returns {ReturnType<typeof layDeck>}
 */
export function layAreaway({
  house,
  y = -2.5,
  top = 0,
  rise = 0.12,
  thick = 0.24,
  open = [],
  rail = {},
  surface = 'concrete',
  colour = 0xa39d92,
  wear = 0.45,
  ...told
}) {
  const outline = cleanOutline(told.outline),
    free = new Set(open.map(point => nearestSide(outline, point).side)),
    middle = ([ax, az], [bx, bz]) => [(ax + bx) / 2, (az + bz) / 2],
    hasWall = outline.map((from, i) => !free.has(i) && nearestSide(house, middle(from, outline[(i + 1) % outline.length])).off > AT_HOUSE),
    walls = outline.flatMap((from, i) => {
      if (!hasWall[i]) return [];
      const count = outline.length,
        to = outline[(i + 1) % count],
        long = Math.hypot(to[0] - from[0], to[1] - from[1]),
        [ux, uz] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long],
        begins = hasWall[(i + count - 1) % count] ? -thick : 0, // round a corner the one wall goes on past the other
        at = (u, out) => [from[0] + ux * u - uz * out, from[1] + uz * u + ux * out],
        strip = [at(begins, 0), at(long, 0), at(long, thick), at(begins, thick)];
      return layDeck({
        ...{ outline: strip, y: top + rise, thick: top + rise - y + UNDER, surface, colour, wear, rail },
        open: [middle(strip[1], strip[2]), middle(strip[2], strip[3]), middle(strip[3], strip[0])], // the rail stands over the drop alone
      });
    });
  return {
    solids: walls.flatMap(({ solids }) => solids),
    build(faces) {
      for (const wall of walls) wall.build(faces);
    },
  };
}
