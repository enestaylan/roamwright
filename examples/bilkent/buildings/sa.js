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
import { BOWL, BOWL_WALL, PANELS } from '../square.js';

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

// By the way into the south wing on the ground floor: what is on which floor, as its board says.
const DIRECTORY = {
  thing: 'floorsSign',
  y: 1.25,
  board: {
    title: 'FEN FAKÜLTESİ / FACULTY OF SCIENCE',
    floors: [
      { name: 'İkinci Kat / Second Floor', rooms: ["DEKANLIK OFİSİ / DEAN'S OFFICE", 'FİZİK BÖLÜMÜ / DEPARTMENT OF PHYSICS'] },
      {
        name: 'Birinci Kat / First Floor',
        rooms: [
          'MATEMATİK BÖLÜMÜ / DEPARTMENT OF MATHEMATICS',
          'FAKÜLTE AKADEMİK İNGİLİZCE GELİŞTİRME PROGRAMI / FACULTY ACADEMIC ENGLISH',
        ],
      },
      { name: 'Zemin Kat / Ground Floor', tag: 'A Blok / A Block', rooms: ['LABORATUVARLAR / LABORATORIES', 'DERSLİKLER / CLASSROOMS'] },
    ],
  },
  places: [[...inHall(17.35, HALL.gallery - 0.075), (-3 * Math.PI) / 4]],
};

// The gallery on both sides of the hall and at both its ends, and the hall itself, on one floor.
const middle = ({ hall, front, back = {}, sides = {}, south = {} }) => ({
  line: along(HALL.half),
  parts: [
    { name: 'gallerySouth', ...quiet, sides: { [hall.name]: 'open', back: 'open', ...sides }, ...south },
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

// Its hollow front is a part of a circle whose middle lies before the door; `turn` in degrees from there, to the south-east wing first.
const ARC = { x: 24.83, z: -24.83, radius: 35.2 };
const onArc = (turn, radius = ARC.radius) => {
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180) * Math.SQRT1_2, Math.sin((turn * Math.PI) / 180) * Math.SQRT1_2];
  return [ARC.x + radius * (sin - cos), ARC.z + radius * (sin + cos)].map(part => +part.toFixed(3));
};
const arcOf = (from, to, radius, pieces) => Array.from({ length: pieces + 1 }, (_, i) => onArc(from + ((to - from) * i) / pieces, radius));

// Seven bays to each side of the door, a window and a pier each, all in degrees of that circle.
const DOOR_BAY = 4.07, // half of the straight piece the door is in
  FRONT_BAYS = Array.from({ length: 7 }, (_, i) => ({ window: 4.803 + i * 5.45, pier: 8.873 + i * 5.45, next: i < 6 ? 10.253 + i * 5.45 : 44 })), // where each begins, and the next bay
  WING = FRONT_BAYS.flatMap(({ window, pier }) => [window, pier]),
  FRONT = [[24.3, 14.2], ...[44, ...WING.toReversed(), DOOR_BAY, -DOOR_BAY, ...WING.map(turn => -turn), -44].map(turn => onArc(turn)), [-14.1, -24.4]]; // prettier-ignore
const RIBBON = { sill: 1.6, head: 3.1, panes: [2, 1], frame: 0x26282a }, // the long row of windows over the portico, dark from end to end
  PORTICO_WHITE = { surface: 'render', colour: 0xcfccc3, wear: 0.15 },
  LIGHT_PANEL = { surface: 'panel', colour: 0xb5b2aa },
  PILASTER = { width: 0.55, out: 0.25, to: 2, ends: false, surface: 'paint', colour: 0xd6d3ca }; // up to the portico's roof
const frontRows = FRONT_BAYS.flatMap(({ window, pier, next }, i) =>
  [1, -1].flatMap(side => {
    const near = onArc((side * (window + pier)) / 2),
      nearPier = onArc((side * (pier + next)) / 2),
      one = { every: 9, width: 2.3, sill: 0.9 }; // in the middle of its bay
    return [
      { near, base: null, margin: 0.05, windows: null },
      { near, storeys: [0], windows: { ...one, head: 2.3, under: LIGHT_PANEL } },
      { near, storeys: [1], windows: { ...one, head: 2.2, under: i < 2 ? LIGHT_PANEL : undefined } },
      ...(i < 6 ? [{ near, storeys: [2], windows: { ...one, ...RIBBON, width: 2.4 } }] : []),
      { near, storeys: [3], windows: { ...one, width: 0.5, sill: 1.6, head: 1.78, panes: [1, 1] } },
      {
        near: nearPier,
        base: null,
        margin: 0.03,
        windows: null,
        piers: { ...PILASTER, every: ((next - pier) * Math.PI * ARC.radius) / 360 },
      },
      ...(i < 5 ? [{ near: nearPier, storeys: [2], windows: { ...one, ...RIBBON, width: 0.76, panes: [1, 1] } }] : []),
    ];
  }),
);

// The bowl of the fountain as it lies in this plan: the forecourt ends at the wall round it, and goes in to its steps where that wall is open.
const AT = { x: -60, z: 155.3, turn: -0.056 };
const roundBowl = (half, radius) => {
  const [x, z] = [BOWL.x + Math.cos(half * Math.PI) * radius - AT.x, BOWL.z + Math.sin(half * Math.PI) * radius - AT.z],
    [cos, sin] = [Math.cos(AT.turn), Math.sin(AT.turn)];
  return [x * cos - z * sin, x * sin + z * cos].map(part => +part.toFixed(3));
};
const BY_BOWL = [
  ...[1.13, 1.105, BOWL_WALL.way[1]].map(half => roundBowl(half, BOWL_WALL.inner + BOWL_WALL.deep - 0.02)),
  ...[1, 0.5, 0].map(share => roundBowl(BOWL_WALL.way[0] + (BOWL_WALL.way[1] - BOWL_WALL.way[0]) * share, BOWL_WALL.inner)),
  ...Array.from({ length: 41 }, (_, i) =>
    roundBowl(BOWL_WALL.way[0] - ((BOWL_WALL.way[0] - 0.3) * i) / 40, BOWL_WALL.inner + BOWL_WALL.deep - 0.02),
  ),
];

// The curved screen of travertine that goes on from the portico's north end round the bowl, its openings wider than its piers.
const SCREEN = (() => {
  const [from, to, bend] = [[-6.2, -24.3], [16.6, -44.7], 2.17], // metres it bows away from the bowl
    [dx, dz] = [to[0] - from[0], to[1] - from[1]],
    long = Math.hypot(dx, dz);
  return Array.from({ length: 25 }, (_, i) => {
    const share = i / 24,
      off = bend * 4 * share * (1 - share);
    return [from[0] + dx * share + (dz / long) * off, from[1] + dz * share - (dx / long) * off].map(part => +part.toFixed(3));
  });
})();

/** The house as `readBuilding` takes it (docs/walk-in-buildings.md). */
export default {
  name: 'Fen Fakültesi (SA)',
  at: [AT.x, AT.z],
  y: 4.9,
  turn: AT.turn,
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
    // its hollow front behind the portico, and the two short blind ends of it
    ...frontRows,
    ...[[24.25, 12.3], [-12.2, -24.3]].map(near => ({ near, base: null, windows: null })), // prettier-ignore
    // over the main door: the window of the first floor, then what the tower's tall one shows
    {
      near: [0, 0],
      base: null,
      margin: 0.15,
      windows: { every: 9, width: 2.4, sill: 0.05, head: 3.4, panes: [4, 4], bar: 0.05, frame: 0x1f2123 },
    },
    { near: [0, 0], storeys: [2, 3], windows: { every: 9, width: 2.4, sill: 0.05, head: 3.5, panes: [1, 1], bar: 0.05, frame: 0x1f2123 } },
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
          south: { things: [DIRECTORY] },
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
                    ...{ ceiling: { surface: 'panel', colour: 0x2f2d2b, high: 3.95 }, lamps: { every: 2.5, power: 0.7 } },
                    doors: [
                      {
                        at: [0, 0],
                        wide: 1.8,
                        high: 2.4,
                        leaves: 2,
                        name: 'main',
                        glazed: { wide: 2.7, high: 3.9, across: 3, up: [2.4, 1.5], color: 0x1f2123 },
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
    // the tower over the door: a wall with a round top, one tall window in it, and the vault it closes
    {
      thing: 'piercedWall',
      top: 'round',
      bars: [4, 12],
      across: 1,
      y: 6.9,
      wide: 5,
      high: 10.6,
      thick: 0.3,
      tiers: [{ foot: 0.1, high: 9, wide: 2.1, rise: 1.05 }],
      ...{ color: RENDER, frame: 0x26282a },
      places: [[-0.02, 0.02, TURN * 3]],
    },
    {
      thing: 'piercedWall',
      top: 'round',
      y: 14.95,
      wide: 4.9,
      high: 2.5,
      thick: 4,
      tiers: [],
      color: RENDER,
      places: [[...inHall(2.15, 0), TURN * 3]],
    },
    { thing: 'wallName', letters: { text: 'SA', high: 0.3, out: 0.03, color: 0x6b6862 }, y: 1.9, places: [[1.35, 1.34, TURN * 3]] }, // left of the door for who comes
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
    // the shrubs along the wall, on both sides of the door
    ...[1, -1].flatMap(side =>
      Array.from({ length: 26 }, (_, i) => ({
        ...{
          thing: 'clippedBush',
          wide: 0.8 + ((i * 7) % 5) * 0.06,
          high: 0.62 + ((i * 5) % 4) * 0.09,
          shaggy: 0.14,
          seed: i * 2 + (side + 1) / 2,
        },
        places: [[...onArc(side * (8 + i * 1.3), ARC.radius - 0.95 + ((i * 3) % 4) * 0.07), i]],
      })),
    ),
  ],
  aprons: [
    // the paving of its forecourt, from wing to wing, and the landing under the upper crossing, north of the facing stairs
    { outline: [...FRONT, [-7.4, -24.4], ...SCREEN.slice(0, 7), ...BY_BOWL, [31, 4]], y: 0, ...PANELS },
    // and in it the two beds along the wall
    ...[1, -1].map(side => ({
      outline: [...arcOf(side * 7, side * 41.5, ARC.radius - 0.35, 24), ...arcOf(side * 41.5, side * 7, ARC.radius - 1.5, 24)],
      ...{ y: 0.03, surface: 'soil', colour: 0x4a3b2c, wear: 0.5 },
    })),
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
  // the portico before the whole hollow front: pairs of travertine columns with a fluted shaft between, short white piers on them, and over those a deep white eave;
  // before the door its columns are fluted and slender
  colonnades: [
    {
      line: arcOf(42.6, -42.6, 32.4, 48),
      ...{ foot: 0, high: 6.3, every: 5.75, pair: 1.2, column: { kind: 'square', broad: 0.7 } },
      ...{ plinth: { high: 0.18, out: 0.15 }, head: { high: 2, out: 0.1 }, between: { kind: 'fluted', broad: 0.55, out: 0.2 } },
      post: { high: 1.1, broad: 0.8, ...PORTICO_WHITE },
      beam: { high: 1.45, deep: 0.6, ...PORTICO_WHITE },
      ...{ eave: { out: 1.1, clear: 1 }, joists: { every: 0.7, high: 0.3 }, roof: 'wall' }, // its roof goes back to the house
      ...{ surface: 'stone', colour: TRAVERTINE },
      gap: { near: [1.92, -1.92], wide: 3, columns: { kind: 'fluted', broad: 0.42, many: 2 } },
    },
    // and on from its north end, free of the house, as a curved screen round the bowl of the fountain
    {
      line: SCREEN,
      ...{ foot: -1, high: 4.5, every: 3.9, pair: 0.8, beam: { high: 1.4, deep: 0.95 } },
      ...{ column: { kind: 'square', broad: 0.62 }, head: { high: 0.9, out: 0.06 } },
      ...{ surface: 'stone', colour: 0xcdbfa4 },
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
