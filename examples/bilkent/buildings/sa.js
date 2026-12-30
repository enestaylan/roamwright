/**
 * SA, the Faculty of Science's house of physics: two wings that meet at an angle, a concave front between them, and behind it a hall through all four storeys
 * under a rounded skylight, with a gallery round it on every floor.
 *
 * The plan lies along the house's own walls, `[0, 0]` in the middle of the concave front, where the main door is; the hall runs from there to [-24, 24].
 * Its outline is from OpenStreetMap (© OpenStreetMap contributors, ODbL). Known: the outline, both doors, the hall, the names of the rooms Z01 to Z04 and Z18 to
 * Z20. The rest of the rooms and where the stairs are is a guess.
 *
 * @module
 */
import { FACULTY_WALL } from '../data/houses.js';
import { board, dressedAs, hose, seats } from '../dress.js';
import { forUse } from '../house-uses.js';
import { CHANGES, DAY, EVENING, LECTURES, OFFICE } from '../hours.js';
import { SCIENCE } from '../notices.js';
import { PANELS } from '../square.js';

const WHITE = 0xcbc8bf,
  RENDER = FACULTY_WALL.SA,
  FLOORS = 0x8f8880, // the brown-grey storeys of its rear
  GRANITE = 0x4a4c4f,
  TRAVERTINE = 0xbdb7aa,
  OAK = 0xa9753f,
  TURN = Math.PI / 4; // the hall lies across the corner of the house

// Lines along the hall, `off` metres to the south-east of its middle, and across it, `far` metres from the front; whoever cuts by one tells first what lies left.
const along = off => [[off * Math.SQRT1_2, off * Math.SQRT1_2], [off * Math.SQRT1_2 - 40, off * Math.SQRT1_2 + 40]]; // prettier-ignore
const across = far => [[-far * Math.SQRT1_2 - 20, far * Math.SQRT1_2 - 20], [-far * Math.SQRT1_2 + 20, far * Math.SQRT1_2 + 20]]; // prettier-ignore
const inHall = (far, off) => [(off - far) * Math.SQRT1_2, (off + far) * Math.SQRT1_2];

const HALL = { half: 6, begins: 6, ends: 26, gallery: 8.2 }, // metres
  BAYS = 5,
  BAY = (HALL.ends - HALL.begins) / BAYS,
  STOREYS = [4.2, 3.6, 3.6, 3.6];

const quiet = { floor: { surface: 'tile', colour: 0xbdb8ad, wear: 0.12 }, lamps: { every: 4.2, power: 0.7 } }, // round the hall
  bare = { floor: { surface: 'tile', colour: 0xc9c6bd, wear: 0.25 } },
  classroom = { use: 'classroom', towards: '-z', doors: [{ to: 'corridorNorth', along: 0.8 }] },
  room = (name, use, corridor, more) => ({ name, use, doors: [{ to: corridor, along: 0.3 }], ...more });

// What hangs and stands along the corridors of every storey, where no door is in any of them.
const DRESS = {
  south: [board(SCIENCE, [19, 18.29]), hose([10.4, 18.29]), seats([18.2, 20.12, Math.PI])],
  north: [board(SCIENCE, [-20.21, -12.3, Math.PI / 2]), hose([-20.21, 1.7, Math.PI / 2]), seats([-18.38, -14, -Math.PI / 2])],
};

// The gallery on both sides of the hall and at both its ends, and the hall itself, on one floor.
const middle = ({ hall, front, back = {}, sides = {} }) => ({
  line: along(HALL.half),
  parts: [
    { name: 'gallerySouth', ...quiet, sides: { [hall.name]: 'open', back: 'open', ...sides } },
    {
      line: along(-HALL.half),
      parts: [
        { line: across(HALL.begins), parts: [front, hall] },
        { name: 'galleryNorth', ...quiet, sides: { [hall.name]: 'open', back: 'open', ...sides } },
      ],
    },
  ],
  back: { name: 'back', ...quiet, sides: { [hall.name]: 'open' }, ...back },
});

// One floor: the wing to the south-east, what is round the hall, the wing to the north.
const storey = (height, { hall, south, north }) => {
  const { back, ...round } = middle(hall);
  return {
    height,
    rooms: {
      line: along(HALL.gallery),
      parts: [
        {
          ...{ cut: 'z', at: [18.2, 20.6] },
          parts: [
            { cut: 'x', at: [5, 8.9], parts: [south.inner, { name: 'stairSouth', sides: { corridorSouth: 'open' } }, south.outer] },
            { name: 'corridorSouth', ...bare, things: DRESS.south, doors: [{ to: 'gallerySouth', kind: 'open', wide: 2, high: 2.6 }] },
            { cut: 'x', at: south.cuts, parts: south.rooms },
          ],
        },
        {
          line: along(-HALL.gallery),
          parts: [
            { line: across(HALL.ends), parts: [round, back] },
            {
              ...{ cut: 'x', at: [-20.3, -17.9] },
              parts: [
                { cut: 'z', at: north.cuts, parts: north.rooms },
                { name: 'corridorNorth', ...bare, things: DRESS.north, doors: [{ to: 'galleryNorth', kind: 'open', wide: 2, high: 2.6 }] },
                { cut: 'z', at: [-9.6, -6.1], parts: [north.outer, { name: 'stairNorth', sides: { corridorNorth: 'open' } }, north.inner] },
              ],
            },
          ],
        },
      ],
    },
  };
};

const TURNED = 5.2, // radians the round stair goes round in one storey
  FREE = 2 * Math.PI - TURNED; // and what it leaves out, where one steps on and off: towards the hall
const ROUND = { round: inHall(3.3, 4.2), well: 0.6, wide: 1.2, turn: TURNED, from: -TURN + FREE / 2 };
const STAIRS = [
  ROUND,
  { area: [-16.5, -9.4, -10.4, -6.3], up: '+x', turns: 1, surface: 'granite', colour: GRANITE },
  { area: [5.3, 11.4, 8.6, 17], up: '-z', turns: 1, surface: 'granite', colour: GRANITE },
];

// The walls of white arches at both sides of the hall, through all its storeys: they stand on the piers the ground floor's columns are.
const ARCHES = {
  ...{ thing: 'piercedWall', bars: false, wide: HALL.ends - HALL.begins, high: 15, thick: 0.3, across: BAYS, ribs: 0.4, color: WHITE },
  tiers: STOREYS.map((height, i) => ({
    foot: STOREYS.slice(0, i).reduce((sum, each) => sum + each, 0),
    high: height - 0.75,
    wide: 2.8,
    rise: 1.2,
  })),
};
const middleOf = (HALL.begins + HALL.ends) / 2,
  // a pier is as broad as the wall between two arches, and thinner than that wall, in which it hides
  PIERS = [-1, 1].flatMap(side =>
    Array.from({ length: BAYS + 1 }, (_, i) => [-0.4, 0, 0.4].map(aside => HALL.begins + i * BAY + aside))
      .flat()
      .filter(far => far > HALL.begins && far < HALL.ends)
      .map(far => inHall(far, side * HALL.half)),
  );

// What grows in the hall: tall plants in pots before its piers, and ivy that hangs from its balconies.
const GREEN = [
  ...[
    [8, 1.5],
    [12, 1.7],
    [18, 1.5],
    [22, 1.8],
  ].flatMap(([far, high], i) =>
    [-1, 1].map(side => ({
      thing: 'pottedPlant',
      wide: 0.6,
      plant: { high, seed: i * 2 + side + 3 },
      places: [[...inHall(far, side * 5.35), i]],
    })),
  ),
  ...[
    [1, 2.8, 1.5],
    [3, 2.4, 1.1],
    [4, 2.8, 1.9],
  ].flatMap(
    ([bay, wide, long], i) =>
    [-1, 1].map(side => ({ thing: 'hangingIvy', stems: 46, leafLong: 0.1, wide, long, y: STOREYS[0] + STOREYS[1] * (1 + ((i + (side + 1) / 2) % 2)) + 0.02, seed: i * 2 + side + 3, places: [[...inHall(HALL.begins + (bay + 0.5) * BAY, side * (HALL.half - 0.15)), side < 0 ? TURN : TURN - Math.PI]] })), // prettier-ignore
  ),
];

// Small globes on its piers, one between two arches on every storey.
const LAMPS = [0, 1, 2, 3].flatMap(
  storey =>
  [1, 2, 3, 4].flatMap(bay => [-1, 1].map(side => ({ thing: 'wallGlobe', light: 0.9, y: STOREYS.slice(0, storey).reduce((sum, high) => sum + high, 0) + 2, places: [[...inHall(HALL.begins + bay * BAY, side * (HALL.half - 0.17)), side < 0 ? TURN : TURN - Math.PI]] }))), // prettier-ignore
);

const over = { name: 'hall', over: 'hall' };
const upper = (index, wings) => ({
  ...storey(STOREYS[index], {
    hall: {
      hall: index === 3 ? { ...over, ceiling: 'open' } : over,
      front: { name: 'front', ...quiet, sides: { hall: 'open', gallerySouth: 'open', galleryNorth: 'open' } },
    },
    ...wings,
  }),
  stairs: index < 3 ? STAIRS : undefined,
});

// its hollow front, from the south-east wing to the north one
const FRONT = [[24.3, 14.2], [24.3, 10.3], [19.5, 9.8], [13.7, 8.5], [8.3, 6.3], [4.6, 3.9], [1.1, 1.1], [-1.1, -1.1], [-3.6, -4], [-5.5, -6.8], [-7.9, -12], [-9.1, -17.4], [-9.8, -24.2], [-14.1, -24.4]]; // prettier-ignore

/** The house as `readBuilding` takes it (docs/walk-in-buildings.md). */
export default {
  name: 'Fen Fakültesi (SA)',
  at: [-60, 155.3],
  y: 4.9,
  turn: -0.056,
  outline: [
    ...[[-18.7, 29.9], [25.9, 29.9], [26.1, 14.1], ...FRONT, [-14.2, -26.4], [-28.9, -26.5]], // prettier-ignore
    ...[
      [-28.8, -2.8],
      [-28.9, 18.3],
      [-25.2, 18.3],
      [-27.6, 20.8],
      [-28.1, 24],
      [-26.6, 27.3],
      [-22.3, 28.5],
      [-19, 27.1],
    ], // the last five round its tower // prettier-ignore
  ],
  style: {
    ...dressedAs(SCIENCE, [
      'microscope',
      'globe',
      'roundFlask',
      'conicalFlask',
      'beaker',
      'reagentBottle',
      'tubeRack',
      'measuringGlass',
      'wonCup',
    ]),
    wall: { surface: 'paint', colour: WHITE, wear: 0.1, skirting: { colour: 0x8c8a84, surface: 'granite' } },
    floor: { surface: 'tile', colour: 0xc2beb4, wear: 0.2 },
    rail: { high: 1.02, colour: 0xc2bdb1, hand: OAK, filled: true }, // white, of which daylight from above leaves enough
    door: { color: 0x8d6a45 },
  },
  front: {
    wall: { surface: 'render', colour: RENDER, wear: 0.05 },
    windows: { every: 3.2, width: 1.9, sill: 0.95, head: 2.5, panes: [2, 1], frame: 0x3a3c3e },
    base: { high: 0.6, out: 0.04, surface: 'stone', colour: TRAVERTINE },
    crown: { kind: 'parapet', high: 0.9, surface: 'render', colour: RENDER, wear: 0.25 },
  },
  fronts: [
    // the tall bay over the main door
    {
      near: [0, 0],
      storeys: [1, 2, 3],
      margin: 0.15,
      windows: { at: [1.555], width: 2.75, sill: 0.05, head: 3.4, panes: [5, 5], bar: 0.05, frame: 0x1f2123 },
    },
    // its rear: brown-grey storeys with long rows of windows, each with a small hood, under a blind white wall
    ...[
      [4, 29.9],
      [-28.9, 8],
      [-28.9, -15],
    ].map(near => ({
      near,
      wall: { surface: 'render', colour: FLOORS, wear: 0.1 },
      windows: { band: true, every: 1.6, sill: 1, head: 2.3, hood: { out: 0.4, high: 0.08, colour: 0x6f6a64 } },
    })),
    ...[[4, 29.9], [-28.9, 8], [-28.9, -15]].map(near => ({ near, storeys: [3], wall: { surface: 'render', colour: RENDER, wear: 0.05 }, windows: null })), // prettier-ignore
    // its round tower: brown-grey, with one narrow window to a storey
    ...[[-26.4, 19.6], [-27.9, 22.4], [-27.4, 25.7], [-24.4, 27.9], [-20.6, 27.8]].map((near, i) => ({ near, wall: { surface: 'render', colour: FLOORS, wear: 0.1 }, windows: i % 2 ? { every: 9, width: 0.8, sill: 1, head: 2.4, panes: [1, 2], band: false, hood: undefined } : null })), // prettier-ignore
  ],
  lifts: [{ area: [2.75, 15.9, 5, 18.2], door: '+z', cabin: { wood: OAK, walls: 'wood' } }], // where the corridor begins
  storeys: [
    {
      ...storey(STOREYS[0], {
        hall: {
          sides: { cornerSouth: 'open', cornerNorth: 'open' },
          hall: {
            name: 'hall',
            floor: { surface: 'tile', colour: 0xb3aea3, wear: 0.12 },
            columns: { at: PIERS, wide: 0.2, surface: 'paint', colour: WHITE },
            things: [
              { ...ARCHES, places: [[...inHall(middleOf, -HALL.half), TURN], [...inHall(middleOf, HALL.half), TURN - Math.PI]] }, // prettier-ignore
              { thing: 'beamSeats', count: 4, places: [[...inHall(20, -3), TURN], [...inHall(20, 3), TURN - Math.PI]] }, // prettier-ignore
              ...GREEN,
              ...LAMPS,
            ],
          },
          front: {
            line: along(1.9),
            parts: [
              { name: 'cornerSouth', ...quiet, sides: { hall: 'open' } },
              {
                line: along(-1.9),
                parts: [
                  {
                    ...{ name: 'porch', floor: { surface: 'felt', colour: 0x2d2c2b }, wall: { surface: 'panel', colour: 0x2f2d2b } },
                    ...{ ceiling: { surface: 'panel', colour: 0x2f2d2b, high: 2.7 }, lamps: { every: 2.5, power: 0.7 } },
                    doors: [
                      {
                        at: [0, 0],
                        wide: 1.8,
                        high: 2.4,
                        leaves: 2,
                        name: 'main',
                        glazed: { wide: 2.7, high: 3.4, across: 3, up: [2.4, 1], color: 0x1f2123 },
                      },
                      { to: 'hall', wide: 1.8, high: 2.3, leaves: 2, look: { panes: true, color: 0x1f2123, of: 'iron' } },
                    ],
                  },
                  { name: 'cornerNorth', ...quiet, sides: { hall: 'open' } },
                ],
              },
            ],
          },
          back: { things: [seats([...inHall(35.5, 0), (TURN * 3)])] }, // prettier-ignore
        },
        south: {
          inner: { name: 'studentAffairs', use: 'office', doors: [{ to: 'corridorSouth', along: 0.4 }] },
          outer: room('labOptics', 'laboratory', 'corridorSouth'),
          cuts: [-4, 5.5, 15],
          rooms: [
            { name: 'storeSouth', ...forUse('store'), doors: ['corridorSouth'] },
            ...['Z18', 'Z19', 'Z20'].map(name => ({ ...room(name, 'classroom', 'corridorSouth'), towards: '-x', sign: name })),
          ],
        },
        north: {
          cuts: [-17.4, -8.9, -4.1, -1.7, 6.2],
          rooms: [
            { name: 'Z01', ...classroom },
            { name: 'Z02', ...classroom },
            room('Z03', 'seminarRoom', 'corridorNorth'),
            {
              name: 'sideWay',
              ...bare,
              doors: ['corridorNorth', { at: [-28.8, -2.9], wide: 1, high: 2.1, leaves: 1, swings: 'out', name: 'side' }],
            },
            { name: 'Z04', ...classroom },
            { name: 'washroom', ...forUse('washroom'), doors: ['corridorNorth'] },
          ],
          outer: room('labMechanics', 'laboratory', 'corridorNorth'),
          inner: room('porter', 'office', 'corridorNorth'),
        },
      }),
      stairs: STAIRS,
    },
    upper(1, {
      south: {
        inner: room('officeA', 'office', 'corridorSouth', { doors: [{ to: 'corridorSouth', along: 0.4 }] }),
        outer: room('labA', 'laboratory', 'corridorSouth'),
        cuts: [-4, 10],
        rooms: [
          room('officeB', 'office', 'corridorSouth'),
          room('labB', 'laboratory', 'corridorSouth'),
          room('labC', 'laboratory', 'corridorSouth'),
        ],
      },
      north: {
        cuts: [-14, -2, 6.2],
        rooms: [
          ...['labD', 'labE'].map(name => room(name, 'laboratory', 'corridorNorth')),
          room('officeC', 'office', 'corridorNorth'),
          { name: 'washroom', ...forUse('washroom'), doors: ['corridorNorth'] },
        ],
        outer: room('labF', 'laboratory', 'corridorNorth'),
        inner: room('officeD', 'office', 'corridorNorth'),
      },
    }),
    upper(2, {
      south: {
        inner: room('seminarA', 'seminarRoom', 'corridorSouth'),
        outer: room('labA', 'laboratory', 'corridorSouth'),
        cuts: [-4, 3, 10, 17],
        rooms: ['officeA', 'officeB', 'officeC', 'officeD', 'labB'].map(name =>
          room(name, name.replace(/[A-D]$/, '').replace('lab', 'laboratory'), 'corridorSouth'),
        ),
      },
      north: {
        cuts: [-20, -13.5, -7, -0.5, 6.2],
        rooms: [
          ...['officeE', 'officeF', 'officeG', 'officeH', 'officeI'].map(name => room(name, 'office', 'corridorNorth')),
          { name: 'washroom', ...forUse('washroom'), doors: ['corridorNorth'] },
        ],
        outer: room('labC', 'laboratory', 'corridorNorth'),
        inner: room('officeJ', 'office', 'corridorNorth'),
      },
    }),
    upper(3, {
      south: {
        inner: room('seminarA', 'seminarRoom', 'corridorSouth'),
        outer: room('computers', 'computerRoom', 'corridorSouth'),
        cuts: [-4, 10],
        rooms: [
          room('officeA', 'office', 'corridorSouth'),
          room('labA', 'laboratory', 'corridorSouth'),
          room('labB', 'laboratory', 'corridorSouth'),
        ],
      },
      north: {
        cuts: [-14, -2, 6.2],
        rooms: [
          ...['labC', 'labD'].map(name => room(name, 'laboratory', 'corridorNorth')),
          room('officeB', 'office', 'corridorNorth'),
          { name: 'washroom', ...forUse('washroom'), doors: ['corridorNorth'] },
        ],
        outer: room('labE', 'laboratory', 'corridorNorth'),
        inner: room('officeC', 'office', 'corridorNorth'),
      },
    }),
  ],
  roof: { kind: 'flat' },
};

/** What stands outside it, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = {
  services: { pipes: 14, boxes: 0.06, units: 0, hoods: 0, colour: RENDER, seed: 41 }, // its roof is a skylight's
  things: [
    // the rounded skylight over the open hall
    {
      thing: 'barrelSkylight',
      y: 15.05,
      wide: HALL.half * 2,
      long: HALL.ends - HALL.begins,
      rise: 2.2,
      every: BAY / 2,
      bars: 8,
      places: [[...inHall(middleOf, 0), TURN + Math.PI / 2]],
    },
    // the glass tower over the door: a tall window with a round head, its two sides and its rounded roof
    {
      thing: 'piercedWall',
      bars: [4, 6],
      across: 1,
      y: 11.4,
      wide: 3.4,
      high: 5.2,
      thick: 0.2,
      tiers: [{ foot: 0.2, high: 4.8, wide: 3, rise: 1.5 }],
      color: RENDER,
      places: [[0.75, -0.75, (Math.PI * 3) / 4]],
    },
    { thing: 'barrelSkylight', y: 14.75, wide: 3.36, long: 3.3, rise: 1.7, every: 1, kerb: 0.15, color: 0x3a3c3e, places: [[-0.45, 0.45, (Math.PI * 3) / 4]] }, // prettier-ignore
    { thing: 'wallName', letters: { text: 'SA', high: 0.55, out: 0.05, color: 0x4a4642 }, y: 7.05, places: [[5.6, 4.35, 2.5]] }, // left of the door for who comes
    // the arched gable at the rear, half a round window in it, and the rounded roof it closes
    {
      thing: 'piercedWall',
      bars: [6, 3],
      across: 1,
      y: 15,
      wide: 7.6,
      high: 3.9,
      thick: 0.35,
      tiers: [{ foot: 0.5, high: 2.7, wide: 5.4, rise: 2.7 }],
      color: RENDER,
      places: [[-28.74, 9, -Math.PI / 2]], // a little before the wall under it
    },
    { thing: 'barrelSkylight', y: 15, wide: 6.4, long: 6.12, rise: 3.2, every: 1.5, bars: 8, places: [[-25.6, 9, Math.PI / 2]] },
    // before the front: the long wall one sits on
    ...[
      [9.5, 1.8],
      [-1.8, -9.5],
    ].map(([x, z], i) => ({ thing: 'stoneBench', wide: 7, slab: { stone: 0x8c8a86 }, places: [[x + 1.8, z - 1.8, i ? 2.55 : 2.15]] })),
    // and behind each half of it a bed of petunias
    ...[
      [9.5, 1.8],
      [-1.8, -9.5],
    ].map(([x, z], i) => ({
      thing: 'trough',
      long: 6.8,
      deep: 0.95,
      high: 0.36,
      thick: 0.1,
      full: 0.92,
      color: 0x8c8a86,
      water: 0x3a2c20,
      places: [[x + 1.05, z - 1.05, i ? 2.55 : 2.15]],
    })),
    ...[[9.5, 1.8], [-1.8, -9.5]].map(([x, z], i) => ({ thing: 'grassTufts', wide: 6.6, deep: 0.8, count: 120, high: 0.26, grass: [0x4f6a34, 0x5c7a3c], flowers: 1, flower: [0xc23a5a, 0xd9698f, 0xe9e0e6, 0x7a3a8a], petal: 0.05, y: 0.31, seed: i + 5, places: [[x + 1.05, z - 1.05, i ? 2.55 : 2.15]] })), // prettier-ignore
  ],
  aprons: [
    // the paving of its forecourt, from wing to wing, and the landing under the upper crossing, north of the facing stairs
    { outline: [...FRONT, [-4, -31], [31, 4]], y: 0, ...PANELS },
    {
      outline: [
        [-28.9, -9.2],
        [-32.4, -9.2],
        [-32.4, -2.25],
        [-28.9, -2.25],
      ],
      y: 0,
      surface: 'flags',
      colour: 0xa8a49b,
      wear: 0.3,
    },
  ],
  // the portico of travertine before the whole hollow front; before the door its columns are round, fluted and slender
  colonnades: [
    {
      line: [
        [25.6, 7.5],
        [20.2, 7],
        [14.7, 5.7],
        [9.7, 3.7],
        [6.3, 1.5],
        [2.9, -1.1],
        [1.1, -2.9],
        [-1.4, -5.9],
        [-2.9, -8.2],
        [-5.1, -13],
        [-6.2, -17.9],
        [-6.9, -24.4],
      ],
      ...{ foot: 0, high: 4.6, every: 4.2, pair: 0.85, beam: { high: 0.9, deep: 0.9 }, roof: 'wall' }, // its roof goes back to the house
      column: { kind: 'square', broad: 0.55 },
      ...{ surface: 'stone', colour: TRAVERTINE },
      gap: { near: [2, -2], wide: 4.4, columns: { kind: 'fluted', broad: 0.42, many: 2 } },
    },
    // and on, free of the house, as a curved screen with three openings between the bowl of the fountain and the square; where it runs is a guess
    {
      line: [
        [25, -37.3],
        [24.7, -45.8],
        [22.5, -53.6],
        [18.6, -60.4],
      ],
      ...{ foot: -0.4, high: 4.6, every: 7.9, pair: 1, beam: { high: 0.9, deep: 0.9 } },
      column: { kind: 'square', broad: 0.6 },
      ...{ surface: 'stone', colour: TRAVERTINE },
    },
  ],
  bridges: [
    { from: [-26.5, -26.5], to: [-34.3, -31.4], y: 4.2, wide: 2.4, high: 3, glazed: true, name: 'to SB' }, // from storey to storey, upstairs
    { from: [-28.9, -4.6], to: [-36.2, -4.5], y: 4.2, wide: 2.2, high: 2.8, glazed: true, name: 'to SU' },
    { from: [15.5, 29.9], to: [15.7, 44.6], y: 4.2, wide: 2.4, high: 1.1, open: true, name: 'to SL' }, // a way in the open, with rails
  ],
};

/** Who is in it and when, for whoever lets people in: `use`, the things or the way of a room they use, `rooms` by name (all that have it, unless told), what they
 *  do, which `share` of the places is taken (or how `many` there are), and the hours of the clock. */
export const people = [
  { use: 'tabletChair', does: 'listen', share: 0.65, hours: LECTURES },
  { use: 'whiteboard', does: 'teach', many: 1, hours: LECTURES },
  { use: 'corridor', does: 'walk', many: 24, hours: CHANGES },
  { use: 'corridor', does: 'walk', many: 4, hours: DAY },
  { use: 'stair', does: 'walk', many: 12, hours: CHANGES },
  { rooms: ['hall', 'back'], use: 'beamSeats', does: 'sit', with: ['book', 'coffee', 'laptop'], share: 0.6, hours: DAY },
  { rooms: ['hall'], does: 'talk', many: 8, hours: CHANGES },
  { rooms: ['gallerySouth', 'galleryNorth'], use: 'rail', does: 'lean', many: 5, hours: DAY },
  { rooms: ['corridorSouth', 'corridorNorth'], use: 'beamSeats', does: 'sit', with: ['book', 'phone'], share: 0.35, hours: DAY },
  {
    use: 'highStool',
    does: 'work',
    share: 0.4,
    hours: [
      [9.5, 12.33],
      [13.5, 17.33],
    ],
  },
  { use: 'swivelChair', does: 'write', share: 0.55, hours: OFFICE },
  { use: 'computerPlace', does: 'type', share: 0.5, hours: DAY },
  { use: 'computerPlace', does: 'type', share: 0.25, hours: EVENING },
  { rooms: ['around'], use: 'sittingWall', does: 'sit', with: ['coffee', 'phone', 'book'], many: 8, hours: DAY },
];

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'front', eye: [37, 1, -27], look: [2, 6, 0] },
  { name: 'door', eye: [12, 1.7, -11.5], look: [0, 3.4, 0] },
  { name: 'rear', eye: [-46, 5.6, 42], look: [-26, 7, 18] },
  { name: 'hall', eye: [-3.9, 1.7, 6.7], look: [-18.4, 6, 18.4], fov: 68 },
  { name: 'stair', eye: [-9.5, 1.7, 8.5], look: [1, 4.5, 5.2], fov: 68 },
  { name: 'gallery', eye: [-19.2, 9.6, 19.9], look: [-4.2, 3.4, 4.2], fov: 68 },
  { name: 'corridor', eye: [8.4, 1.7, 19.5], look: [22, 1.4, 19.2] },
  { name: 'lift', eye: [6, 1.7, 19.9], look: [3.7, 1.35, 18.1], fov: 68 },
  { name: 'classroom', eye: [14.3, 1.7, 21.4], look: [6.5, 1.2, 26.5], fov: 68 },
  { name: 'laboratory', eye: [-3.1, 5.9, 21.9], look: [6, 5, 28], fov: 68 },
];
