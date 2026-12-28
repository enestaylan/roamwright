/**
 * SB, the Faculty of Science's house of mathematics: a wing along the walk with its porch at the east end, another going south from its west end, and between
 * them a front that steps back in a wide curve.
 *
 * The plan lies along the house's own walls, `[0, 0]` in the middle of its east end, where the door is. Its outline is from OpenStreetMap (© OpenStreetMap
 * contributors, ODbL). Known: the outline, the door with its nine steps, the stair behind the tall window beside it, the names of the rooms Z03, Z04, Z10 and
 * Z11. The rest of the rooms, and where the named ones lie, is a guess.
 *
 * @module
 */
import { CHANGES, DAY, EVENING, LECTURES, OFFICE } from '../hours.js';
import { COMMON, SCIENCE } from '../notices.js';

const RENDER = 0xe3e3df,
  TRAVERTINE = 0xcdbfa4,
  DARK = 0x232527,
  GRANITE = 0x4a4c4f,
  BLUE = 0x3b5a78,
  LINEN = 0x9aa39a;

const room = (name, use, corridor, more) => ({ name, use, doors: [{ to: corridor, along: 0.3 }], ...more }),
  // one comes into a classroom beside its board
  classroom = (name, corridor) => ({ name, use: 'classroom', towards: '-x', sign: name, doors: [{ to: corridor, along: 0.88 }] }),
  row = (names, use, corridor) => names.map(name => room(name, use, corridor)),
  board = place => ({ thing: 'noticeBoard', wide: 2.4, y: 0.95, texts: [...SCIENCE, ...COMMON], places: [place] }),
  hose = place => ({ thing: 'hoseCabinet', y: 0.7, places: [place] }),
  seats = place => ({ thing: 'beamSeats', count: 3, places: [place] }),
  pots = (...places) => ({ thing: 'pottedPlant', places }),
  // `round` as many chairs, `far` from the middle of a table, each facing it
  seated = (thing, [x, z], round, far, more) => ({
    ...{ thing, ...more },
    places: Array.from({ length: round }, (_, i) => {
      const turn = ((i + 0.5) * 2 * Math.PI) / round;
      return [x + Math.sin(turn) * far, z + Math.cos(turn) * far, turn + Math.PI];
    }),
  }),
  // where one works between two lectures: a round table and four chairs
  studied = (...middles) => [
    { thing: 'roundTable', wide: 1.1, places: middles },
    ...middles.map(middle => seated('shellChair', middle, 4, 0.86, { color: BLUE })),
  ],
  picture = (...places) => ({ thing: 'framedPicture', wide: 0.9, high: 1.2, y: 1.7, places }),
  way = { floor: { surface: 'tile', colour: 0xbdb9af, wear: 0.25 } },
  hallFloor = { floor: { surface: 'granite', colour: 0xb7b2a8, wear: 0.2 } };

// The hall's walls are clad with pale stone as high as a hand reaches.
const HALL_WALL = { surface: 'paint', colour: 0xf0ede4, wear: 0.05, dado: { high: 1.15, surface: 'stone', colour: TRAVERTINE } };

// What hangs and stands along the corridors of every storey, where no door is.
const DRESS = {
  east: [board([-13.4, 2.29, Math.PI]), hose([-21, 2.29, Math.PI]), seats([-28.5, 2.06, Math.PI])],
  middle: [board([-20.6, 11.51]), hose([-29, 11.51])],
  west: [board([-34.11, 7, -Math.PI / 2]), hose([-34.11, 20, -Math.PI / 2]), seats([-34.34, 17, -Math.PI / 2])],
};

// One floor: the hall at the east end, the wing along the walk, the wing to the south, and what lies between them behind the curved front.
const storey = (height, { hall, beside, north, west, first, second, last }, more) => ({
  ...{ height, ...more },
  rooms: {
    ...{ cut: 'x', at: [-9] },
    parts: [
      {
        ...{ cut: 'z', at: [0, 2.4] },
        parts: [
          { cut: 'x', at: [-33, -25, -17], parts: north },
          {
            name: 'corridorEast',
            ...way,
            things: DRESS.east,
            sides: { corridorWest: 'open' },
            doors: [{ to: 'hall', wide: 1.8, leaves: 2, high: 2.3, look: { panes: true } }],
          },
          {
            ...{ cut: 'x', at: [-36.4, -34] },
            parts: [
              {
                cut: 'z',
                at: [10, 18.6, 27, 30.6, 39],
                parts: [...west.slice(0, 3), { name: 'stairWest', sides: { corridorWest: 'open' } }, ...west.slice(3)],
              },
              { name: 'corridorWest', ...way, things: DRESS.west },
              {
                ...{ cut: 'z', at: [11.4, 13.6, 24] },
                parts: [
                  { cut: 'x', at: [-25.6, -17.2], parts: first },
                  { name: 'corridorMiddle', ...way, things: DRESS.middle, sides: { corridorWest: 'open' } },
                  { cut: 'x', at: [-24.6], parts: second },
                  { cut: 'z', at: [35], parts: last },
                ],
              },
            ],
          },
        ],
      },
      { cut: 'z', at: [8.5], parts: [{ name: 'hall', ...hallFloor, ...hall }, beside] },
    ],
  },
});

const STAIRS = [
  { area: [-8.6, -9.4, -5.4, -3.6], up: '-z', turns: 1, surface: 'granite', colour: GRANITE },
  { area: [-43, 27.2, -37.4, 30.4], up: '-x', turns: 1, surface: 'granite', colour: GRANITE },
];

const upper = (index, letter) =>
  storey(
    3.6,
    {
      hall: {
        wall: HALL_WALL,
        things: [
          ...[seats([-5, 8.16, Math.PI]), pots([-0.8, 7.7], [-8.3, 7.7], [-0.7, -9.2])],
          ...studied([-2.2, -6.6], [-2.2, -3.2]),
          ...[picture([-8.97, 4.4, Math.PI / 2]), board([-8.89, -1.9, Math.PI / 2])],
        ],
      },
      beside: { ...room(`office${letter}Hall`, 'office'), doors: [{ to: 'hall', along: 0.72 }] },
      north: row([1, 2, 3, 4].map(number => `office${letter}${number}`), 'office', 'corridorEast'), // prettier-ignore
      west: row([5, 6, 7, 8, 9].map(number => `office${letter}${number}`), 'office', 'corridorWest'), // prettier-ignore
      first: ['A', 'B', 'C'].map(each => classroom(`class${letter}${each}`, 'corridorMiddle')), // prettier-ignore
      second: ['D', 'E'].map(each => classroom(`class${letter}${each}`, 'corridorMiddle')), // prettier-ignore
      last: [room(`seminar${letter}`, 'seminarRoom', 'corridorWest'), room(`computers${letter}`, 'computerRoom', 'corridorWest')],
    },
    index < 3 && { stairs: STAIRS },
  );

/** The house as `readBuilding` takes it: four storeys, whole inside. */
export default {
  name: 'Fen Fakültesi (SB)',
  ...{ at: [-54.7, 76], y: 4.4, turn: -0.056 },
  outline: [
    ...[[-41.1, -9.9], [-0.1, -9.9], [0.1, 8.3], [-4.2, 8.6], [-4.6, 14.9], [-12.6, 20.8], [-18.8, 27.4], [-22.2, 33.1], [-24.6, 40.5]], // prettier-ignore
    ...[[-24.6, 47.6], [-42.8, 48.6], [-42.5, 38.7], [-46.4, 39], [-47, 0], [-40.6, 0]], // prettier-ignore
  ],
  style: {
    wall: { surface: 'paint', colour: 0xe8e5dc, wear: 0.12 },
    floor: { surface: 'tile', colour: 0xc2beb4, wear: 0.2 },
    rail: { high: 1, colour: 0x3a3c3e, hand: 0x8d6a45 },
    door: { color: 0x8d6a45 },
  },
  front: {
    wall: { surface: 'render', colour: RENDER, wear: 0.06 },
    // small windows, each of nine square holes
    windows: { every: 2.6, width: 1.25, sill: 1, head: 2.25, panes: [3, 3], bar: 0.14, frame: RENDER, sunk: 0.24 },
    base: { high: 0.6, out: 0.04, surface: 'stone', colour: TRAVERTINE },
    crown: { kind: 'parapet', high: 0.9, surface: 'render', colour: RENDER, wear: 0.25 },
  },
  fronts: [
    // the end with the porch: a tall slot of dark glass before the stair, else blind but for small holes
    {
      near: [0, 0],
      windows: { at: [2.8, 14.8], width: 1.4, sill: 0.3, head: 3.5, panes: [2, 4], bar: 0.05, frame: DARK, sunk: 0.3 },
    },
    { near: [0, 0], storeys: [0], windows: null },
    ...[[-8, 18], [-16, 24], [-20, 30], [-23, 37]].map(near => ({ near, windows: { band: true, every: 1.5, sill: 0.95, head: 2.4, panes: [1, 1], bar: 0.06, frame: DARK } })), // prettier-ignore
  ],
  storeys: [
    storey(
      4.2,
      {
        hall: {
          doors: [
            { at: [0, 1.2], wide: 1.8, high: 2.4, leaves: 2, name: 'main', look: { panes: true, color: DARK, of: 'iron' } },
            { at: [0, 4.2], wide: 1.8, high: 2.4, leaves: 2, name: 'beside', look: { panes: true, color: DARK, of: 'iron' } },
          ],
          wall: HALL_WALL,
          things: [
            ...[board([-3.2, 8.39, Math.PI]), seats([-4.4, 8.16, Math.PI]), pots([-0.8, 7.7], [-0.8, -1], [-0.8, -9.1], [-8.4, 7.8])],
            { thing: 'radiator', places: [[-3, -9.4, 0]] },
            { thing: 'doormat', wide: 1.8, deep: 1.1, places: [[-0.95, 1.2, Math.PI / 2], [-0.95, 4.2, Math.PI / 2]] }, // prettier-ignore
            // low chairs round two low tables on a carpet, beside the windows
            { thing: 'rug', wide: 3.4, deep: 5.6, places: [[-2.4, -5.4]] },
            { thing: 'roundTable', wide: 0.8, high: 0.42, places: [[-2.4, -6.9], [-2.4, -3.9]] }, // prettier-ignore
            ...[[-2.4, -6.9], [-2.4, -3.9]].map(middle => seated('tubChair', middle, 4, 1.05, { cloth: LINEN })), // prettier-ignore
            // what the house shows of its science: models behind glass, and pictures over them
            { thing: 'showcase', wide: 1.1, places: [[-8.72, 4, Math.PI / 2], [-8.72, 5.6, Math.PI / 2]] }, // prettier-ignore
            picture([-8.97, -1.2, Math.PI / 2], [-8.97, -2.5, Math.PI / 2]),
          ],
        },
        beside: { ...room('porter', 'office'), doors: [{ to: 'hall', along: 0.72 }] },
        north: ['Z01', 'Z02', 'Z03', 'Z04'].map(name => classroom(name, 'corridorEast')),
        west: row(['officeA', 'officeB', 'officeC', 'officeD', 'officeE'], 'office', 'corridorWest'),
        first: ['Z10', 'Z11', 'Z12'].map(name => classroom(name, 'corridorMiddle')),
        second: [classroom('Z05', 'corridorMiddle'), room('waiting', 'waitingRoom', 'corridorMiddle')],
        last: [room('computers', 'computerRoom', 'corridorWest'), room('seminar', 'seminarRoom', 'corridorWest')],
      },
      { stairs: STAIRS },
    ),
    ...['A', 'B', 'C'].map((letter, i) => upper(i + 1, letter)),
  ],
  roof: { kind: 'flat' },
};

/** What stands outside it, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = {
  // nine broad steps in the deep porch, up to the two doors
  flights: [{ from: [4.6, 2.7], to: [1.6, 2.7], y0: -1.44, y1: 0, width: 6.4, steps: 9, surface: 'stone', colour: TRAVERTINE, cheeks: { width: 0.5, rise: 0.3, surface: 'stone', colour: TRAVERTINE } }], // prettier-ignore
  // the canopy that flies in a curve towards the square, as a bridge would, on double square columns
  colonnades: [
    {
      line: [
        [0, -2.5],
        [4.6, -2.7],
        [9.2, -4.2],
        [13, -7.4],
      ],
      ...{ foot: -1.44, high: 7.4, every: 4.6, pair: 0.9, beam: { high: 0.8, deep: 3.4 } },
      column: { kind: 'square', broad: 0.6 },
      ...{ surface: 'stone', colour: TRAVERTINE },
    },
  ],
  things: [
    { thing: 'wallName', letters: { text: 'SB', high: 0.55, out: 0.05, color: 0x4a4642 }, y: 3.1, places: [[0.02, -6.5, Math.PI / 2]] },
    {
      thing: 'doorCanopy',
      wide: 7,
      deep: 1.5,
      high: 3,
      thick: 0.3,
      posts: 0,
      lamps: 3,
      of: 'stone',
      color: RENDER,
      places: [[0, 2.7, Math.PI / 2]],
    },
  ],
};

/** Who is in it and when, for whoever lets people in: `use`, the things or the way of a room they use, `rooms` by name (all that have it, unless told), what they
 *  do, which `share` of the places is taken (or how `many` there are), and the hours of the clock. */
export const people = [
  { use: 'tabletChair', does: 'listen', share: 0.65, hours: LECTURES },
  { use: 'whiteboard', does: 'teach', many: 1, hours: LECTURES },
  { use: 'corridor', does: 'walk', many: 24, hours: CHANGES },
  { use: 'corridor', does: 'walk', many: 4, hours: DAY },
  { use: 'stair', does: 'walk', many: 10, hours: CHANGES },
  { use: 'beamSeats', does: 'sit', with: ['book', 'phone', 'laptop'], share: 0.4, hours: DAY },
  { use: 'swivelChair', does: 'write', share: 0.55, hours: OFFICE },
  { use: 'computerPlace', does: 'type', share: 0.5, hours: DAY },
  { use: 'computerPlace', does: 'type', share: 0.25, hours: EVENING },
  { use: 'tubChair', does: 'sit', with: ['coffee', 'phone', 'book'], share: 0.5, hours: DAY },
  { use: 'shellChair', does: 'write', share: 0.5, hours: DAY },
  { use: 'shellChair', does: 'write', share: 0.25, hours: EVENING },
  { rooms: ['hall'], does: 'talk', many: 6, hours: CHANGES },
  { rooms: ['around'], use: 'steps', does: 'sit', with: ['coffee', 'phone'], many: 5, hours: DAY },
];

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'front', eye: [27, 0.3, -20], look: [-6, 5.5, 0] },
  { name: 'door', eye: [14, 0.2, 8], look: [0, 2.5, 1.5] },
  { name: 'curve', eye: [8, 1.7, 46], look: [-20, 6, 18] },
  { name: 'hall', eye: [-0.9, 1.7, 6.8], look: [-6.4, 1.3, -6], fov: 68 },
  { name: 'corridor', eye: [-10.4, 1.7, 0.9], look: [-34, 1.3, 1.4] },
  { name: 'classroom', eye: [-25.8, 1.7, -0.9], look: [-32, 1.2, -8.5], fov: 68 },
];
