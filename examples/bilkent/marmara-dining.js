/**
 * The dining room below the long tables of Marmara. The lower side of the slab and the runs to the serving line are exposed.
 *
 * @module
 */
import { PREMISES_USES } from 'roamwright/geometry/rooms/premises-uses.js';

const EAST = Math.PI / 2,
  WEST = -EAST,
  CHAIRS = { grip: true, shell: [0xe8e7df, 0x19191b, 0xdcdedb, 0x92542e], tall: 0.4, corners: 0.13 };

// Inside/30 and inside-north/55, 56. Keep the standard table settings and aisles but reserve the tray return by the south glazing.
const rows = PREMISES_USES.refectory
  .filter(row => row.thing !== 'trayTrolley')
  .map(row =>
    row.thing === 'table'
      ? {
          ...row,
          thing: 'tubeTable',
          seats: ['shellChair', CHAIRS],
          rows: [16, 4],
          beside: 1.3,
          aisle: 1.65,
          many: 3,
          along: [0.49, 0.53],
          askew: 0.35,
        }
      : row,
  );

/** The lower tables, end wall and strip lights visible from the south stair. */
export const dining = {
  use: rows,
  style: { tubeTable: { wide: 2.6, deep: 0.9, top: { color: 0x744938, of: 'wood' } } },
  wall: { surface: 'travertinePanels', colour: 0x9f9487, wear: 0.2, dado: null },
  ceiling: { surface: 'paint', colour: 0x323134 },
  lamps: { every: [3.2, 3.2], size: [0.105, 2.15], colour: 0xfff0d8 },
};

/** Supply and return between the light strips, and the open metal racks in inside-north/85 and 86. */
export const diningFittings = [
  { thing: 'airDuct', y: 3.7, places: [[11.3, -22.6, EAST], [14.1, -22.6, EAST]], long: 66, wide: 0.64, high: 0.38, every: 2, color: 0x676768 }, // prettier-ignore
  { thing: 'airDuct', y: 3.7, places: [[17.04, -22.6, EAST]], long: 66, wide: 0.34, round: true, every: 2, mouths: 0, color: 0x777778 },
  // Two people can clear tables at once without meeting at the same trolley.
  { thing: 'trayTrolley', places: [[20.82, 4.15, WEST], [20.82, 6.01, WEST]], closed: false, ledges: 12 }, // prettier-ignore
  { thing: 'trayTrolley', places: [[20.82, 4.77, WEST], [20.82, 5.39, WEST]], closed: false, ledges: 12, unmanned: true }, // prettier-ignore
];

/** Estimated clean-tray staging at the head of the kitchen stair. Leave the turn by the doors unobstructed. */
export const serviceLanding = {
  things: [
    { thing: 'trayTrolley', places: [[5.65,-37.2,0], [6.34,-37.2,0]] }, // prettier-ignore
    { thing: 'apronHooks', y: 1.65, places: [[7.86, -36.5, WEST]] },
    { thing: 'extinguisher', y: 0.85, places: [[7.86, -33.16, WEST]] },
  ],
};
