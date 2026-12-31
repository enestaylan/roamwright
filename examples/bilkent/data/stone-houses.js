/**
 * The four houses of stone by the 1598 loop, 43. to 46. Lojman: one drawing, turned and mirrored. Its walls from the street and from the yard (lojmans/56, 58, 63, 64), its roofs from the satellite of 2026
 * (lojmans/07): two low roofs of tiles beside each other, each with its ridge along the street and a gable to either side, a lower one that leans on the outer of them, and pale flat roofs over the
 * stairs and the corners between. The walls that no picture shows are plain.
 * @module
 */
const BROWN = 0x4a3122,
  STONE = { surface: 'travertinePanels', colour: 0xd9ccba, wear: 0.3 },
  PLASTER = { surface: 'render', colour: 0xe3e0d5, wear: 0.2 },
  WINDOW = {
    ...{ width: 1.05, sill: 0.95, head: 2.2, sunk: 0.2, panes: [1, 1], bar: 0.07, frame: BROWN, room: 'home', stain: 0.35 },
    ledge: { out: 0.05, high: 0.05, colour: 0xcfc4b2 },
  },
  // the last storey has broader windows, each over a panel of brown wood and under a field of plaster
  LAST = { ...WINDOW, width: 1.3, sill: 1, head: 2.3, panes: [2, 1], ledge: { out: 0.09, high: 0.36, colour: 0x5b3a28 } },
  SMALL = { ...WINDOW, width: 0.62, sill: 1.45, head: 2.07 },
  KEPT = { plants: 0.4, cooler: 0.12 },
  DOOR = { wide: 1.5, off: -0.35 };

/** What its walls are, as the `looks` of `houseBody`; what stands on one is told in metres from the corner the drawing begins it at. */
export const STONE_LOOKS = {
  made: { windows: null, wall: PLASTER },
  stone: { windows: null, wall: STONE },
  front: { windows: { ...WINDOW, at: [1.45, 3.5, 5.55] }, wall: STONE, upper: { from: 3, windows: { ...LAST, at: [1.45, 3.5, 5.55] } } },
  // the stair behind white boxes, and high strips of glass on its other side
  recess: { windows: null, wall: PLASTER, balconies: { at: [1.6], wide: 2.5, depth: 1.2, from: 1, wear: 0.2, colour: 0xe9e6dc, things: KEPT, door: DOOR } }, // prettier-ignore
  stair: { windows: { ...WINDOW, at: [1.6], width: 1.9, sill: 1.75, head: 2.15, panes: [3, 1] }, wall: PLASTER },
  boxes: { windows: null, wall: PLASTER, loggias: { at: [1.92], wide: 3.1, from: 0, deep: 1.5, head: 2.5, parapet: 1.05, colour: 0xe9e6dc, things: KEPT, door: DOOR, least: 3.5 } }, // prettier-ignore
  end: { windows: { ...SMALL, at: [2.6, 7.2] }, wall: PLASTER },
};

/**
 * The drawing, metres: `u` along the street from the end where it stands against its neighbour, `v` away from the street. Its walls one after the other, each from its corner on: `u,v look`. Beside the stairs
 * and at the lean-to the stone goes on before the front as far as the eaves.
 */
export const STONE_HOUSE = {
  walls: [
    ...[
      '0,0 front',
      '7,0 stone',
      '7,-0.8 stone',
      '7.45,-0.8 stone',
      '7.45,2.25 recess',
      '10.25,2.25 stone',
      '10.25,-0.8 stone',
      '10.7,-0.8 stone',
      '10.7,0 front',
    ], // to the street
    ...['17.6,0 stone', '17.6,2.1 boxes', '23.4,2.1 end', '23.4,12.9 made', '21.6,12.9 made', '21.6,15.2 boxes', '17.6,15.2 stone'], // the lower part
    ...[
      '17.6,17.95 stone',
      '17.15,17.95 stone',
      '17.15,17.15 front',
      '10.7,17.15 stone',
      '10.7,17.95 stone',
      '10.25,17.95 stone',
      '10.25,17 stair',
      '7.45,17 stone',
      '7.45,17.95 stone',
      '7,17.95 stone',
      '7,17.15 front',
    ], // to the yard
    ...['0,17.15 made', '-1.1,17.15 made', '-1.1,9 made', '-3.85,9 made', '-3.85,3.4 boxes', '0,3.4 stone'],
  ],
  roof: {
    parts: ['0,0 7,0 7,17.15 0,17.15', '10.7,0 17.6,0 17.6,17.15 10.7,17.15', '17.6,2.1 23.4,2.1 23.4,15.2 17.6,15.2'],
    // it does not slope to the neighbour, to the stairs and where the lower part leans on
    ...{ gables: '0,8 7,8 10.7,8 17.6,8 20.5,2.1', chimneys: '15.9,11.6' },
    ...{ kind: 'pitched', slope: 0.24, eave: 0.95, surface: 'pantiles', colour: 0xb08468, wear: 0.5, gable: PLASTER },
    ...{ flat: { surface: 'concrete', colour: 0xd8c9b4, wear: 0.25 }, soffit: { surface: 'wood', colour: 0x5a3b28, wear: 0.4 }, gutter: { surface: 'metal', colour: 0x2c302c, wear: 0.3 } }, // prettier-ignore
    stack: { wide: 1.6, deep: 0.9, high: 0.8, colour: 0xd9d4c8, cap: 0xb9b4a8, pots: null },
  },
  struts: { every: 2.3, out: 0.8, colour: 0x4d3222 },
};

/** Where each stands, by its way on the map: its corner `0,0`, and the way its street goes. Away from the street is to the south or the east. */
export const STONE_PLACES = {
  423422511: { at: '173.6,-556.3', street: 'west' },
  423422512: { at: '178.5,-550.7', street: 'east' },
  423422514: { at: '214.65,-535.8', street: 'north' },
  423422513: { at: '209.15,-530.9', street: 'south' },
};
