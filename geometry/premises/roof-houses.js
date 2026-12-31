/**
 * What stands up through the roof of a large house: the heads of its stairs and lifts, tank rooms, vents built of the wall's own stuff, with a few small panes. Told in a plan as
 * `roof: { houses: [{ at: [12, 4], wide: 4, deep: 3, high: 3.2, panes: [2, 2] }] }` (docs/walk-in-buildings.md). Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layRoofHouses } from 'roamwright/geometry/premises/roof-houses.js';
 *
 * const faces = new CityFaces();
 * layRoofHouses(faces, [{ at: [12, 4], wide: 4, deep: 3, high: 3.2, panes: [2, 2], colour: 0xf0eee8 }], { top: 18, wall: { surface: 'render', colour: 0xd8d0c0 } });
 * ```
 *
 * @level part
 * @need the head of a stair or a lift, a tank room or a shaft on a roof
 * @module
 */
import { OPEN_SKY, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { stuffSeed } from '../builder/stuff-seeds.js';
import { C } from '../builder/primitives.js';

const FELT = 0x8c8a84,
  COPING = { high: 0.08, out: 0.05 }, // metres
  PANE = { wide: 0.42, gap: 0.16, sunk: 0.09, under: 0.55, colour: 0x252b30 }; // `under`: from the coping down to the uppermost

/**
 * @typedef {object} RoofHouse
 * @property {number[]} at Its middle, `[x, z]` of the plan. @property {number} wide Metres along x. @property {number} deep And along z.
 * @property {number} high Metres over the walls under the roof. @property {number} [turn=0] Radians it is turned beside the house.
 * @property {string} [surface] What its walls are made of; the house's own unless told, and so `colour` and `wear`. @property {number} [colour] @property {number} [wear]
 * @property {number[]} [panes] Small windows in each of its two broader sides, across and up; none unless told.
 */

/**
 * The four corners of one, counter-clockwise from above.
 *
 * @param {RoofHouse} house
 * @returns {number[][]}
 */
export function roofHouseOutline({ at: [x, z], wide, deep, turn = 0 }) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, w]) => [x + (u * wide * cos + w * deep * sin) / 2, z + (w * deep * cos - u * wide * sin) / 2]); // prettier-ignore
}

/**
 * Lays them.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {RoofHouse[]} houses
 * @param {object} o
 * @param {number} o.top The height of the walls under the roof, metres. @param {object} o.wall The house's own wall: `surface`, `colour`, `wear`.
 * @param {number} [o.foot=1] Metres they go down under that, through the roof.
 */
export function layRoofHouses(faces, houses, { top, wall, foot = 1 }) {
  for (const [i, house] of houses.entries()) {
    const { high, panes = null, wide, deep, surface = wall.surface ?? 'render', colour = wall.colour ?? 0xcfc8ba, wear = wall.wear ?? 0.3, slab = surface === wall.surface ? wall.slab : undefined } = house, // prettier-ignore
      corners = roofHouseOutline(house),
      seed = stuffSeed({ surface, slab }, (i * 37 + 11) & 255),
      stuff = () => faces.use(SURFACE[surface], C(colour), wear, seed);
    corners.forEach((from, k) => {
      const { frame, length } = wallFrame(from, corners[(k + 1) % 4], 0),
        isBroad = k % 2 === (wide >= deep ? 1 : 0);
      faces.place(frame, OPEN_SKY);
      stuff();
      faces.panel(0, top - foot, length, top + high);
      faces.slab([-COPING.out, length + COPING.out], [top + high, top + high + COPING.high], [-0.2, COPING.out], SIDE.all);
      if (!panes || !isBroad) return;
      const [across, up] = panes,
        whole = across * PANE.wide + (across - 1) * PANE.gap;
      faces.use(SURFACE.paint, C(PANE.colour), 0.1, seed);
      for (let a = 0; a < across; a++)
        for (let b = 0; b < up; b++) {
          const u = (length - whole) / 2 + a * (PANE.wide + PANE.gap),
            v = top + high - PANE.under - PANE.wide - b * (PANE.wide + PANE.gap);
          faces.panel(u, v, u + PANE.wide, v + PANE.wide, 0.012);
        }
    });
    faces.use(SURFACE.felt, C(FELT), 0.5, seed);
    faces.place(wallFrame(corners[1], corners[2], 0).frame, OPEN_SKY);
    faces.face([[0, top + high, 0], [wide, top + high, 0], [0, top + high, -deep], [wide, top + high, -deep]]); // prettier-ignore
  }
}
