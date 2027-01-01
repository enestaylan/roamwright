/**
 * The rooms behind the Odeon's stage, one in each tower: south a green room, where who plays waits, dresses and tunes, north a store with the desk for the light. Each opens on the stage by the
 * door beside its column, and by a stair and a door on the foyer's way out. [0, 0] is the middle of the theatre's round, as in `odeon/figures.js`.
 *
 * No photograph shows any of it: that there are doors beside the stage is seen (06, 07), all behind them is a guess.
 *
 * @module
 */
import { AT, BACKSTAGE, LEVELS, STONE } from '../odeon/figures.js';

const { room, well, high, door, foyer } = BACKSTAGE,
  RISE = LEVELS.stage - LEVELS.foyer,
  WALL = 0.35,
  IN = WALL + 0.01, // leave a centimetre behind standing furniture
  EAST = Math.PI / 2, // the ways a thing looks
  WEST = -Math.PI / 2,
  [NEAR, FAR] = [room[1] + IN, room[3] - IN], // the room's long walls, by how far they are from the axis
  [FORE, BACK] = [room[0] + IN, room[2] - IN], // and its short ones
  STAIR = [10.55, 15.7], // where the stair begins and ends
  // Keep the turn between the head of the stair and the furniture open on both sides.
  DESK_AT = 10.72,
  CONSOLE = [[BACK - 0.46, DESK_AT, WEST]],
  DESK_HEIGHT = 0.74,
  OAK = 0x6b5239;

// The lines of both plans for one side of the axis: `side` 1 is south.
const boxOf = ([x0, z0, x1, z1], side) => [[x0, z0 * side], [x0, z1 * side], [x1, z1 * side], [x1, z0 * side]]; // prettier-ignore

function backstage({ side, name, called, things, floor }) {
  // a thing by its place for the south; it looks to the same wall in the north
  const mirrored = ([x, z, yaw = 0]) => [x, z * side, side > 0 ? yaw : Math.PI - yaw],
    set = list => list.map(({ places, ...thing }) => ({ ...thing, places: places.map(mirrored) }));
  return {
    name,
    at: [AT.x, AT.z],
    y: AT.y + LEVELS.foyer,
    outline: boxOf(well, side), // the lower floor's: the upper one reaches out over the foyer's way
    peopleAtDoors: 0,
    style: {
      floor,
      wall: { surface: 'paint', colour: 0xe6e0d2, wear: 0.25 },
      ceiling: { surface: 'render', colour: 0xe9e7e0, wear: 0.15 },
      door: { color: OAK },
      lamps: { every: 2.6, colour: 0xf4e3c4, bounce: 2.8 },
      dressing: null,
    },
    front: { wall: STONE, thick: WALL, windows: null, crown: { kind: 'none' } },
    roof: { surface: 'felt', colour: 0x8a8375 },
    storeys: [
      {
        height: RISE,
        rooms: {
          name: 'stair',
          doors: [{ at: [well[0], foyer.at * side], wide: foyer.wide, high: foyer.high, name: 'foyer' }],
          things: set([{ thing: 'exitSign', y: 2.3, places: [[well[0] + IN + 0.02, foyer.at, EAST]] }]),
        },
        stairs: [
          { area: [STAIR[0], (well[1] + IN) * side, STAIR[1], (well[3] - IN) * side], up: '+x', surface: 'terrazzo', colour: 0xb9b2a4 },
        ],
      },
      {
        height: high,
        outline: boxOf(room, side),
        rooms: {
          name: called,
          doors: [{ at: [room[0], door.at * side], wide: door.wide, high: door.high, look: { color: OAK }, name: 'stage' }],
          things: set([
            { thing: 'exitSign', y: 2.35, places: [[FORE + 0.02, door.at, EAST]] },
            { thing: 'extinguisher', places: [[FORE + 0.06, door.at + 1.1, EAST]] },
            { thing: 'wallClock', y: 2.2, places: [[(FORE + STAIR[0]) / 2, NEAR + 0.02, 0]] },
            ...things,
          ]),
        },
      },
    ],
  };
}

const along = (from, step, count, z, yaw) => Array.from({ length: count }, (_, i) => [from + step * i, z, yaw]),
  MIRRORS = along(6.6, 1.5, 4, FAR, Math.PI); // the four places where one makes up, along the far wall

/** Both, the south's first. */
export default [
  backstage({
    ...{ side: 1, name: 'Odeon sanatçı odası', called: 'green room' },
    floor: { surface: 'wood', colour: 0xb08a5e, wear: 0.35 },
    things: [
      { thing: 'table', wide: 1.4, deep: 0.45, places: MIRRORS.map(([x, z, yaw]) => [x, z - 0.26, yaw]) },
      { thing: 'wallMirror', y: 0.95, wide: 0.9, high: 0.8, places: MIRRORS.map(([x, z, yaw]) => [x, z - 0.02, yaw]) },
      { thing: 'glowBar', wide: 0.8, y: 1.86, places: MIRRORS.map(([x, z, yaw]) => [x, z - 0.05, yaw]) },
      { thing: 'chair', places: MIRRORS.map(([x, z], i) => [x + 0.05 * (i % 2), z - 0.85, 0.2 * ((i % 3) - 1)]) },
      { thing: 'waterBottle', y: 0.75, places: [[7, FAR - 0.24, 0], [9.9, FAR - 0.3, 0]] }, // prettier-ignore
      { thing: 'clothesRail', colors: [0x17181b, 0x1d1e22, 0x22252b, 0xe8e6e0], places: [[13.3, FAR - 0.45, 0], [15.1, FAR - 0.45, 0.06]] }, // prettier-ignore
      { thing: 'sofa', cloth: 0x4d5a50, places: [[BACK - 0.5, 10.95, WEST]] },
      { thing: 'celloCase', places: [[FORE + 0.45, 11.5, EAST + 0.3]] },
      { thing: 'violinCase', places: [[8.4, NEAR + 0.5, 0.4]] },
      { thing: 'noteStand', places: [[9.4, NEAR + 1, 0.5]] },
      { thing: 'coatRail', y: 1.1, places: [[7, NEAR + 0.02, 0]] },
      {
        thing: 'noticeBoard',
        wide: 1.2,
        y: 1.1,
        texts: ['Prova saatleri\n10.00 - 13.00', 'Sahneye çıkış\n20.20'],
        places: [[BACK - 0.02, 8, WEST]],
      },
    ],
  }),
  backstage({
    ...{ side: -1, name: 'Odeon sahne deposu', called: 'store' },
    floor: { surface: 'concrete', colour: 0xa7a49c, wear: 0.4 },
    things: [
      { thing: 'steelShelves', places: [[6.6, FAR - 0.25, Math.PI], [7.9, FAR - 0.25, Math.PI]] }, // prettier-ignore
      { thing: 'table', wide: 1.2, deep: 0.76, high: DESK_HEIGHT, places: CONSOLE },
      { thing: 'mixingDesk', y: DESK_HEIGHT, places: CONSOLE },
      { thing: 'swivelChair', places: [[BACK - 1.4, DESK_AT, EAST]] },
      { thing: 'foldingChair', places: along(9.6, 0.62, 5, FAR - 0.4, Math.PI) },
      { thing: 'noteStand', sheet: false, places: [[13.1, FAR - 0.5, 0.4], [13.6, FAR - 0.8, 1.2], [13.9, FAR - 0.4, 2]] }, // prettier-ignore
      { thing: 'crate', places: [[8.6, NEAR + 0.45, 0.05], [9.3, NEAR + 0.5, -0.08]] }, // prettier-ignore
      { thing: 'celloCase', places: [[FORE + 0.45, 11.5, EAST + 0.3], [FORE + 0.45, 10.8, EAST - 0.1]] }, // prettier-ignore
      { thing: 'roundSpeaker', y: 2.1, places: [[room[2] - WALL, DESK_AT, WEST]] },
      { thing: 'ladder', places: [[BACK - 0.59, 11.68, WEST]] },
    ],
  }),
];

/** Nothing: what stands round it is the theatre's own (`odeon/`). */
export const around = [];

/** What no source shows and is made up here: all of it. */
export const guessed = [
  'the green room in the south tower and the store in the north one, their stairs to the foyer, and all that stands in them',
];
