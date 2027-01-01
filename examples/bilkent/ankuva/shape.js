/**
 * Ankuva AVM, from OpenStreetMap way 267154216 (© OpenStreetMap contributors, ODbL).
 * Metres east and south in the building's frame. The long south wall has two intermediate
 * survey points. Taken for doors, the eastern one puts the arch beside the Italian restaurant.
 * Heights, the widths of the doorways and the two terrace doors are estimates.
 * @module
 */

/** The wall behind the terraces, and the two ways through to the hall. */
export const SOUTH = 60.7,
  WEST = 34.2,
  EAST = 100.6;

/** The shop floors above the bowling alley, in metres. */
export const LOWER = 4.8,
  UPPER = 5.2;

const CREAM = 0xddd3c4,
  STEEL = 0x292b30,
  WINE = 0x772f2e; // around/28, including the sliding stiles
const entrance = (x, wide, across) => ({
  at: [x, SOUTH],
  wide: 2.4,
  high: 2.55,
  kind: 'sliding',
  leaves: 2,
  glazed: { wide, across, high: 3.65, up: [2.55, 1.1], frame: WINE, bar: 0.082 },
  look: { color: WINE, handle: 'none', stile: 0.085, foot: 0.14 },
});

/** Each goes in the room it serves, so that the outside and the visitor see the same way in. */
export const entrances = {
  west: entrance(WEST, 8.8, 8),
  east: entrance(EAST, 8.8, 8),
  coffee: entrance(15, 6.6, 6),
  restaurant: entrance(118, 6.6, 6),
};

/** The shell shared by the ground and the two storeys above the cellar. */
export const shape = {
  name: 'Ankuva AVM',
  at: [527, -1652.2],
  turn: 0.0159,
  y: -106,
  grounded: true,
  cellars: 1,
  outline: [
    ...[[-0.6,35.8],[-0.6,SOUTH],[130.7,SOUTH],[130.7,30.3],[123.1,30.3],[123.1,9.5]], // prettier-ignore
    ...[[104.2,9.5],[104.2,1.7],[80.4,1.7],[80.4,9.5],[4.8,9.5],[4.8,35.8]], // prettier-ignore
  ],
  front: {
    wall: { surface: 'render', colour: CREAM, wear: 0.34 },
    base: { high: 0.35, out: 0.04, surface: 'granite', colour: 0x918d86 },
    windows: { every: 4.8, width: 2.8, sill: 1.3, head: 3.55, panes: [3, 2], frame: STEEL },
    crown: { high: 0.32, out: 0.09, surface: 'metal', colour: 0xb0b3b2 },
  },
  fronts: [
    { near: [WEST, SOUTH], storeys: [1], windows: { every: 3.6, width: 3.24, sill: 0.4, head: 3.6, panes: [2, 1], frame: STEEL } },
    { near: [WEST, SOUTH], storeys: [2], windows: { every: 4.4, width: 3.8, sill: 1.42, head: 2.48, panes: [3, 1], frame: STEEL } },
  ],
  roof: { kind: 'flat', surface: 'seamed', seed: 60, colour: 0xa5b0b8 }, // around/58: pale trays along the house
  style: { dressing: null, door: { frame: STEEL }, rail: { glass: true, paired: true, tube: true, colour: 0x929799, hand: 0x737777 } },
};
