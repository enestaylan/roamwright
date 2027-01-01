/**
 * Mozart Cafe in Law’s round end. The two long runs of windows and the arch belong to the room, the red seats and dark tables to the newer fit.
 * The position of the service line is inferred from the bay and the stair.
 *
 * @module
 */
import { tableWithChairs } from 'roamwright/geometry/rooms/cafe-tables.js';
import { placesOnArc } from 'roamwright/geometry/rooms/furniture-groups.js';

const CREAM = { surface: 'granite', colour: 0xeee7a0, wear: 0.16 },
  PLASTER = { surface: 'paint', colour: 0xeee9db, dado: null },
  BLACK = 0x242329,
  WALNUT = { of: 'wood', color: 0xcd9c49, topOf: 'polished', top: 0x453d33, high: 0.88 },
  CASE = { ...WALNUT, thing: 'cakeCounter', wide: 2.04, glass: 0x91bbeb, metal: 0x677b96 },
  MENU = [
    ['MOZART CAFE', ['ESPRESSO'], ['MACCHIATO'], ['AMERICANO'], ['CAPPUCCINO']],
    [['CAFFE LATTE'], ['CAFFE MOCHA'], ['CARAMEL LATTE'], ['CHAI TEA LATTE']],
  ];

// By the windows the two chairs face one another along the curve, leaving the stair rail free.
const WINDOWS = placesOnArc({ at: [-9.7, -13.3], radius: 17.87, from: -0.389, to: -0.248, many: 2 }, Math.PI / 2),
  PLACES = [[-0.05, -23.54, Math.PI - 0.06], [2.35, -23.48, 0.12], ...WINDOWS, [0.02, -18.28, Math.PI + 0.05], [3.15, -18.72, -0.04]],
  TABLES = PLACES.flatMap(([x, z, turn], i) =>
    tableWithChairs([x, z], {
      turn,
      wide: 0.8,
      deep: 0.8,
      apart: 0.32,
      table: { thing: 'footTable', of: 'stone', round: false, top: 0x584831, metal: 0x4e4a44 },
      chair: { thing: 'shellChair', shell: 0x8a100b, color: BLACK },
      chairs: i === 0 || i === 4 ? 3 : 2,
      bears: i % 3 === 0 ? [] : [{ thing: 'cup', y: 0.74 }],
    }),
  );

/**
 * The arch runs from the gallery wall to the corner between two window bays, just beyond the stair landing.
 * @param {number[][]} outline The end bay in plan metres, starting at the north end of the gallery wall.
 * @returns {object[]} The seating room and the counter bay sharing the arch.
 */
export function mozartCafe([north, south, east, first, corner, ...curve]) {
  const spring = [south[0], corner[1]];
  return [
    {
      name: 'cafe',
      outline: [north, spring, corner, ...curve],
      serves: 'café',
      sign: 'MOZART CAFE',
      floor: CREAM,
      wall: PLASTER,
      dressing: null,
      lamps: { every: [3.2, 2.65], size: [2.65, 0.14], power: 0.8 },
      doors: [
        {
          to: 'galleryEast',
          at: [-1.5, -20.625],
          wide: 1.7,
          leaves: 2,
          high: 2.3,
          look: { panes: true, of: 'wood', color: 0xa8602c, handle: 'pull' },
        },
      ],
      sides: { coffeeBar: { arches: { across: 1, color: 0x80381e, thick: 0.24, tiers: [{ foot: 0, wide: 9.35, high: 3, rise: 0.78 }] } } },
      things: [
        ...TABLES,
        { thing: 'sortingBins', places: [[4.53, -24.54]] },
        { thing: 'menuBoard', panels: 2, each: 0.7, high: 0.78, says: MENU, y: 1.28, places: [[-1.39, -18.52, Math.PI / 2]] },
      ],
    },
    {
      name: 'coffeeBar',
      outline: [spring, south, east, first, corner],
      floor: CREAM,
      wall: PLASTER,
      dressing: null,
      lamps: { every: 2.8, size: 0.18, power: 0.72 },
      columns: { at: [[4.35, -15.04]], wide: 0.73, round: false, surface: 'paint', colour: 0x911e09 },
      things: [
        {
          ...CASE,
          places: [
            [1.15, -14.23, Math.PI],
            [5.43, -14.23, Math.PI],
          ],
        },
        { ...WALNUT, thing: 'coffeeCounter', wide: 2.12, places: [[3.29, -14.23, Math.PI]] },
        {
          thing: 'drinksCabinet',
          glow: 0x9abfff,
          glass: 0xa8c4dd,
          color: BLACK,
          places: [
            [-0.68, -13.08, Math.PI],
            [7.69, -13.08, Math.PI],
          ],
        },
        { thing: 'menuBoard', panels: 2, each: 0.95, high: 0.7, says: MENU, y: 1.78, places: [[3.29, -12.61, Math.PI]] },
        {
          thing: 'shadeLamp',
          color: BLACK,
          diffuser: true,
          wide: 0.45,
          high: 0.19,
          drop: 0.95,
          y: 3.3,
          places: [
            [0.55, -14.64],
            [2.15, -14.64],
            [4.98, -14.64],
            [6.23, -14.64],
          ],
        },
      ],
    },
  ];
}
