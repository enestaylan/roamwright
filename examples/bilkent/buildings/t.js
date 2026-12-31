/**
 * T, the cube with the C-Blok lecture hall, the health centre at its west foot and a café beside it. It stands wall to wall with A and is told in the same
 * frame, so that the door from its foyer into A lies in the same place of both.
 *
 * Its outline is from OpenStreetMap (© OpenStreetMap contributors, ODbL). Known: the outline, the health centre's door, the café's under its lean-to of green
 * steel, the west main door in the south wall, the lecture hall, the numbers T162 to T173, 268 and 272. The inside of the health centre, where the hall lies,
 * its size, the stair and which room has which number are a guess.
 *
 * @module
 */
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { atDoor, seatedRound, studyTables, terrace } from 'roamwright/geometry/rooms/furniture-groups.js';
import { courtFront } from '../court-front.js';
import { FACULTY_WALL } from '../data/houses.js';
import { board, dressedAs, hose, picture, pots, seats, standing } from '../dress.js';
import { forUse } from '../house-uses.js';
import { CHANGES, DAY, EVENING, LECTURES, OFFICE } from '../hours.js';
import { HEALTH, SCIENCE } from '../notices.js';

const CONCRETE = FACULTY_WALL.T,
  GREEN = 0x5f918e,
  DARK = 0x2a2c2e,
  MARBLE = 0xa29b8d,
  MAROON = 0x6e1f2c,
  ORANGE = 0xd9692a,
  SEAT_BLUE = 0x2c5f9e,
  WOOD = 0xa9753f,
  QUARTER = Math.PI / 2;

const room = (name, use, corridor, more) => ({ name, use, doors: [{ to: corridor, along: 0.3 }], ...more }),
  // it stands clear of the ways through its room, by the window in the east wall
  STAIR = { area: [1.9, -58.8, 5.2, -52.2], up: '-z', turns: 1, surface: 'granite', colour: 0x8f8a80 };

// The hall is panelled to its ceiling, which is dark, so that one looks at the stage; its lamps are warm.
const PANELLED = {
  wall: { surface: 'wood', colour: WOOD, wear: 0.1 },
  ceiling: { surface: 'paint', colour: 0x77716a },
  lamps: { every: 3.4, power: 0.85, colour: 0xffe9c8 },
};

// Concrete as it came out of its boards runs round the ways of this house, as high as a shoulder.
const GREY = { surface: 'paint', colour: 0xeceae3, wear: 0.2, dado: { high: 1.3, surface: 'concrete', colour: 0xaaa79f } },
  // the health centre is all pale green and white
  CLEAN = {
    wall: { surface: 'paint', colour: 0xf1f3ef, wear: 0.04, dado: { high: 1.4, surface: 'tile', colour: 0xb9d6cb } },
    floor: { surface: 'tile', colour: 0xdadfda, wear: 0.1 },
    ceiling: { high: 2.7 },
  };

// The café below: a wooden bar, red stools, orange lamps. The one above: a maroon band, counters of glass, blue seats on a white floor.
const BAR = [
    { thing: 'coffeeCounter', against: 'back', along: 0.46, off: 1.1, told: { wide: 2.4, color: WOOD } },
    { thing: 'cakeCounter', next: 0.02, told: { wide: 1.8, color: WOOD } },
    { thing: 'shopCounter', next: 0.02, told: { color: WOOD } },
    { thing: 'menuBoard', against: 'back', along: 0.54, off: 0, up: 1.75 },
    { thing: 'drinksCabinet', against: 'back', along: 0.36 },
    { thing: 'highTable', against: 'left', along: 0.45, off: 0.75, told: { wide: 0.7, high: 1.02, top: { color: WOOD } }, seats: ['highStool', { color: 0xa8231f }], sides: 2, many: 1 }, // prettier-ignore
    { thing: 'highTable', next: 1.1, told: { wide: 0.7, high: 1.02, top: { color: WOOD } }, seats: ['highStool', { color: 0xa8231f }], sides: 2, many: 1 }, // prettier-ignore
    { thing: 'highTable', next: 1.1, told: { wide: 0.7, high: 1.02, top: { color: WOOD } }, seats: ['highStool', { color: 0xa8231f }], sides: 2, many: 1 }, // prettier-ignore
    { thing: 'tubeTable', told: { wide: 0.8, deep: 0.8, top: { color: WOOD } }, along: [0.56, 0.68], rows: [4, 4], beside: 1.35, aisle: 1.5, seats: ['shellChair', { shell: ORANGE }], sides: 2, many: 1, bears: [['cup', -0.3, 0.3], ['cup', 0.35, -0.4]] }, // prettier-ignore
    { thing: 'sortingBins', against: 'front', along: 0.92 },
  ],
  GLASS_COUNTERS = [
    { thing: 'cakeCounter', against: 'back', along: 0.3, off: 1.1, told: { wide: 2.2, color: MAROON } },
    { thing: 'coffeeCounter', next: 0.02, told: { wide: 2, color: MAROON } },
    { thing: 'shopCounter', next: 0.02, told: { color: MAROON } },
    { thing: 'menuBoard', against: 'back', along: 0.45, off: 0, up: 1.9, told: { panels: 4 } },
    { thing: 'drinksCabinet', against: 'back', along: 0.08 },
    { thing: 'tubeTable', told: { wide: 0.75, deep: 0.75, top: { color: 0xf0efeb } }, along: [0.5, 0.72], rows: [4, 3], beside: 1.2, aisle: 1.4, seats: ['shellChair', { shell: SEAT_BLUE }], sides: 2, many: 1, bears: [['cup', -0.3, 0.3]] }, // prettier-ignore
    { thing: 'sortingBins', against: 'right', along: 0.92 },
  ],
  RECEPTION = [
    { thing: 'receptionDesk', against: 'back', along: 0.6, off: 1.2, told: { color: 0xe9ebe6 } },
    { thing: 'filingCabinet', against: 'back', along: 0.66 },
    { thing: 'filingCabinet', next: 0.02 },
    { thing: 'beamSeats', along: [0.5, 0.78], rows: [2, 2], beside: 0.7, aisle: 1.5, told: { count: 4, shell: 0x4d8a78 } },
    { thing: 'wallScreen', against: 'left', along: 0.8, off: 0, up: 1.7 },
    { thing: 'tubeTable', against: 'right', along: 0.1, told: { wide: 0.7, deep: 0.6 }, bears: [['papers', 0, 0]] },
  ],
  MEDICINES = [
    ...[0.14, 0.42, 0.7].map(along => ({ thing: 'glassCabinet', against: 'back', along })),
    ...[0.2, 0.5].map(along => ({ thing: 'medicineCabinet', against: 'left', along })),
    { thing: 'shopCounter', along: [0.5, 0.66], told: { wide: 2, color: 0xe9ebe6 }, yaw: 0 },
    { thing: 'refrigerator', against: 'right', along: 0.7 },
  ],
  BLOOD = [
    ...[0.3, 0.7].flatMap(along => [
      { thing: 'tubeTable', against: 'left', along, off: 0.7, told: { wide: 1, deep: 0.6, top: { color: 0xe9ebe6 } }, bears: [['tubeRack', 0.2, 0.2], ['papers', -0.3, 0]] }, // prettier-ignore
      { thing: 'swivelChair', against: 'left', along, off: 0.05 },
    ]),
    { thing: 'examCouch', against: 'right', along: 0.75, off: 0.1 },
    { thing: 'medicineCabinet', against: 'back', along: 0.35 },
    { thing: 'refrigerator', against: 'back', along: 0.6 },
    { thing: 'labSink', against: 'back', along: 0.92 },
  ];

// Either floor of the lecture hall: a corridor and the classrooms west of it, the hall, the strip at the east with a classroom at its north end and the stair, which
// opens on the way along the foyer, and what lies along the south wall.
const FLOOR = {
  ...{ cut: 'z', at: [-51] },
  parts: [
    {
      ...{ cut: 'x', at: [-21.9, -19.5, -2.5] },
      parts: [
        { cut: 'z', at: [-66.9, -57.5], parts: [{ slot: 'west', to: 'corridor', towards: '-z' }] },
        {
          ...{ name: 'corridor', wall: GREY },
          doors: [{ to: '{way}', kind: 'open', wide: 1.8, high: 2.5 }],
          things: [
            board([...HEALTH.slice(3), ...SCIENCE], [-19.61, -67.6, -QUARTER]),
            hose([-19.61, -61.4, -QUARTER]),
            seats([-19.84, -64.3, -QUARTER], [-19.84, -54.6, -QUARTER]),
            pots([-19.95, -72.5]),
          ],
        },
        { slot: 'amfi' },
        {
          ...{ cut: 'z', at: [-60] },
          parts: [
            { slot: 'corner', to: 'stair', towards: '-x' },
            {
              ...{ name: 'stair', wall: GREY },
              doors: [{ to: '{way}', at: [-0.8, -51], kind: 'open', wide: 1.8, high: 2.5 }],
              things: [picture([-2.47, -53.4, QUARTER], [-2.47, -55.4, QUARTER])],
            },
          ],
        },
      ],
    },
    { slot: 'south' },
  ],
};
const TEACHING = { classroom: { use: 'classroom', sign: '{name}' } }; // one comes in beside the board, and has the windows at the left
const upper = (way, told) => storeyRooms(FLOOR, told, { uses: TEACHING, use: 'classroom', words: { way } });

const beds = [-59, -56.7, -54.4],
  health = {
    height: 3,
    front: { windows: { every: 3.4, width: 1.5, sill: 1, head: 2.3 } },
    stairs: [STAIR],
    rooms: {
      ...{ cut: 'x', at: [-2.5] },
      parts: [
        {
          ...{ cut: 'z', at: [-53] },
          parts: [
            {
              ...{ cut: 'x', at: [-18.6] },
              parts: [
                {
                  ...{ cut: 'z', at: [-60.4] },
                  parts: [
                    {
                      ...{ name: 'reception', use: RECEPTION, towards: '+z', ...CLEAN },
                      doors: [
                        {
                          at: [-27.9, -64.2],
                          wide: 1.6,
                          high: 2.05,
                          leaves: 2,
                          name: 'health centre',
                          // dark glass from side to side of the porch, a dark board over it for the name (south-middle/133)
                          glazed: {
                            wide: 3.4,
                            high: 2.45,
                            across: [0.9, 1.6, 0.9],
                            up: [2.05, 0.4],
                            blind: [1],
                            board: 0x1e1c1b,
                            frame: 0x2a2522,
                          },
                          look: { panes: true, color: 0x2a2522 },
                        },
                        { to: 'corridorHealth', kind: 'open', wide: 1.8, high: 2.4 },
                      ],
                      things: [
                        { thing: 'doormat', wide: 1.6, deep: 1.1, places: [[-26.9, -64.2, QUARTER]] },
                        board(HEALTH, [-18.71, -68.4, -QUARTER]),
                        pots([-27.2, -72.4], [-19.2, -72.4]),
                        { thing: 'bodyScales', places: [[-19.1, -61, -QUARTER]] },
                      ],
                    },
                    {
                      ...{ name: 'ward', sign: 'GÖZLEM', ...CLEAN },
                      doors: [{ to: 'reception', at: [-22.6, -60.4], wide: 1.3, leaves: 2 }],
                      things: [
                        { thing: 'hospitalBed', places: beds.flatMap(z => [[-26.45, z, QUARTER], [-19.8, z, -QUARTER]]) }, // prettier-ignore
                        { thing: 'bedCurtain', ceiling: 2.7, runs: [[-1.1, 0], [-1.1, 2.3], [1.1, 2.3]], places: beds.slice(1).flatMap(z => [[-27.5, z, QUARTER], [-18.75, z, -QUARTER]]) }, // prettier-ignore
                        {
                          thing: 'dripStand',
                          places: [
                            [-27, -57.85],
                            [-19.2, -55.55],
                          ],
                        },
                        { thing: 'trolley', places: [[-23.2, -53.6, Math.PI]] },
                      ],
                    },
                  ],
                },
                {
                  ...{ cut: 'z', at: [-65.2, -62.8, -56.2] },
                  parts: [
                    {
                      ...{ cut: 'x', at: [-13.2, -7.8] },
                      parts: [
                        room('doctorA', 'examinationRoom', 'corridorHealth', { ...CLEAN, sign: 'MUAYENE 1' }),
                        room('doctorB', 'examinationRoom', 'corridorHealth', { ...CLEAN, sign: 'MUAYENE 2' }),
                        room('pharmacy', MEDICINES, 'corridorHealth', { ...CLEAN, sign: 'ECZANE' }),
                      ],
                    },
                    {
                      ...{ name: 'corridorHealth', ...CLEAN },
                      doors: [{ to: 'stair', wide: 1.4, high: 2.2, leaves: 2, look: { panes: true } }],
                      things: [seats([-9.6, -64.86], [-11.9, -63.14, Math.PI]), board(HEALTH, [-17, -62.91, Math.PI]), hose([-4, -65.09])],
                    },
                    {
                      ...{ cut: 'x', at: [-13.2, -7.8] },
                      parts: [
                        room('firstAid', 'examinationRoom', 'corridorHealth', { ...CLEAN, sign: 'ACİL' }),
                        room('bloodTests', BLOOD, 'corridorHealth', { ...CLEAN, sign: 'KAN ALMA' }),
                        room('officeHealth', 'office', 'corridorHealth'),
                      ],
                    },
                    { name: 'plant', ...forUse('plant'), doors: ['stair'], floor: { surface: 'concrete', colour: 0x9a9893 } },
                  ],
                },
              ],
            },
            {
              ...{ cut: 'x', at: [-10.5] },
              parts: [
                {
                  ...{ name: 'cafe', use: BAR, towards: '+x', ceiling: { high: 2.7 }, lamps: { every: 5, power: 0.5 } },
                  ...{
                    floor: { surface: 'granite', colour: 0x8f867a },
                    wall: { surface: 'paint', colour: 0xe8dcc6, dado: { high: 1.1, surface: 'wood', colour: WOOD } },
                  },
                  doors: [
                    { at: [-27.8, -48.4], wide: 1.6, high: 2.2, leaves: 2, name: 'coffee', glazed: { wide: 7.6, high: 2.6, across: 7, up: [2.2, 0.4], frame: GREEN } }, // prettier-ignore
                    { to: 'passage', at: [-10.5, -50.8], wide: 1.6, high: 2.2, leaves: 2, look: { panes: true, color: WOOD } },
                  ],
                  things: [
                    { thing: 'shadeLamp', color: ORANGE, lining: 0xffd9a8, wide: 0.46, drop: 0.55, y: 2.7, places: [-25, -21.5, -18, -14.5].flatMap(x => [-50.4, -46.6, -42.8].map(z => [x, z])) }, // prettier-ignore
                    { thing: 'doormat', wide: 1.6, deep: 1, places: [[-26.9, -48.4, QUARTER]] },
                    pots([-27.1, -44.8], [-24.8, -38.9]),
                  ],
                },
                {
                  ...{ cut: 'z', at: [-48.6] },
                  parts: [
                    {
                      name: 'passage',
                      wall: GREY,
                      sides: { stair: 'open' },
                      things: [board(HEALTH, [-6.4, -52.89]), seats([-6.6, -48.94, Math.PI])],
                    },
                    { name: 'kitchen', use: 'kitchen', doors: [{ to: 'cafe', at: [-10.5, -40], swings: 'both' }], floor: { surface: 'tile', colour: 0xb9b4a8 } }, // prettier-ignore
                  ],
                },
              ],
            },
          ],
        },
        {
          ...{ cut: 'z', at: [-65.2, -48.6] },
          parts: [
            { name: 'archive', ...forUse('store'), doors: [{ to: 'stair', at: [-0.8, -65.2] }] },
            { name: 'stair', wall: GREY, things: [pots([4.9, -64.4], [4.9, -49.4])] },
            {
              name: 'washroom',
              use: 'washroom',
              sign: 'WC',
              doors: [{ to: 'stair', at: [-1, -48.6] }],
              floor: { surface: 'tile', colour: 0xc9cdca },
            },
          ],
        },
      ],
    },
  },
  ground = {
    height: 4.4,
    stairs: [STAIR],
    rooms: upper('gallery', {
      west: [['T162', 'classroom', [-21.9, -71.8]], ['T163', 'classroom', [-21.9, -65.6]], ['T164', 'classroom', [-21.9, -56.2]]], // prettier-ignore
      corner: [['T165', 'classroom', [1.1, -60]]],
      amfi: {
        ...{ name: 'amfi', ...PANELLED, floor: { surface: 'granite', colour: 0x5a5c5f } },
        hall: { foot: [-11, -52.9], yaw: 0, rows: 14, rise: 0.24, wide: 16, stage: { wide: 10.6, deep: 3.6 } }, // the stage ends at the wall, between the doors
        serves: 'lectureRoom',
        sign: 'C BLOK AMFİ',
        // the stage: a lectern, a long table with chairs behind it for a jury, what the last speaker left
        things: [
          { thing: 'lectern', y: 0.2, places: [[-14.6, -52.5, Math.PI]] },
          {
            thing: 'tubeTable',
            y: 0.2,
            wide: 1.6,
            deep: 0.7,
            places: [
              [-8.4, -52.6],
              [-6.75, -52.6],
            ],
          },
          {
            thing: 'shellChair',
            y: 0.2,
            places: [
              [-8.8, -51.9, 3.3],
              [-7.7, -51.85, 2.9],
              [-6.6, -51.95, 3.2],
            ],
          },
          { thing: 'laptop', y: 0.94, places: [[-8.6, -52.55, 3.05]] },
          { thing: 'microphone', y: 0.94, places: [[-7.6, -52.7, 3.3]] },
          { thing: 'bottle', y: 0.94, places: [[-7.1, -52.6]] },
          { thing: 'papers', y: 0.94, places: [[-6.5, -52.55, 0.2]] },
          {
            thing: 'bladePlant',
            places: [
              [-16.7, -51.7],
              [-5.4, -51.6],
            ],
          },
        ],
        doors: [-18.3, -3.7].map(x => ({ at: [x, -51], to: 'gallery', wide: 1.6, leaves: 2, high: 2.3, look: { color: WOOD } })),
      },
      south: {
        ...{ cut: 'z', at: [-47.6] },
        parts: [
          {
            name: 'gallery',
            wall: GREY,
            sides: { foyer: 'open' },
            things: [
              board(SCIENCE, [-14.4, -50.89], [-7.6, -50.89]),
              { thing: 'wallScreen', y: 1.6, places: [[-11, -50.95]] },
              hose([-5.6, -50.89]),
              seats([-24.6, -50.66], [3.4, -48.94, Math.PI]),
            ],
          },
          {
            ...{ cut: 'x', at: [-18.6] },
            parts: [
              {
                ...{ name: 'snack', use: GLASS_COUNTERS, towards: '-z', sides: { foyer: 'glass' }, lamps: { every: 3, power: 1.1 } },
                ...{ floor: { surface: 'tile', colour: 0xefeeea, wear: 0.05 }, wall: { surface: 'paint', colour: 0xf3f1ec, wear: 0.04, dado: { high: 1, surface: 'paint', colour: MAROON } } }, // prettier-ignore
                doors: [{ to: 'foyer', at: [-18.6, -41], wide: 1.6, high: 2.3, leaves: 2, look: { panes: true, color: MAROON } }],
              },
              {
                name: 'foyer',
                wall: GREY,
                columns: { at: [[-13.6, -47.3], [-8.4, -47.3], [-3.4, -47.3]], wide: 0.45, round: true, surface: 'concrete', colour: 0xb5b2aa }, // prettier-ignore
                doors: [
                  { at: [-13.6, -38.2], wide: 1.5, high: 2.4, leaves: 2, name: 'west main', glazed: { wide: 8, high: 3.4, across: [0.875, 1.5, 0.875, 1.5, 0.875, 1.5, 0.875], up: [2.4, 1], doors: [0.203125, 0.5, 0.796875] } }, // prettier-ignore
                  { at: [0.5, -43], wide: 3.2, high: 2.8, kind: 'open', name: 'into A' },
                ],
                things: [
                  { thing: 'doormat', wide: 7.4, deep: 1.3, places: [[-13.6, -39.4]] },
                  ...studyTables(SEAT_BLUE, [-5.6, -40.6], [-2.6, -40.6]),
                  { thing: 'roundTable', wide: 0.9, high: 0.45, places: [[-16.4, -45.4], [-6, -44.8]] }, // prettier-ignore
                  ...[[-16.4, -45.4], [-6, -44.8]].map(middle => seatedRound('tubChair', middle, 3, 1.05, { cloth: 0x8b8f92 })), // prettier-ignore
                  standing(SCIENCE, [-10.8, -44.6, 0]),
                  pots([-17.9, -38.9], [-7.4, -38.9], [-0.1, -38.9]),
                ],
              },
            ],
          },
        ],
      },
    }),
  },
  top = {
    height: 4.2,
    rooms: upper('foyer', {
      west: [['T266', 'classroom', [-21.9, -71.8]], ['T267', 'classroom', [-21.9, -65.6]], ['T268', 'classroom', [-21.9, -56.2]]], // prettier-ignore
      corner: [['T269', 'classroom', [1.1, -60]]],
      amfi: { name: 'amfi', over: 'amfi', ...PANELLED },
      south: {
        ...{ cut: 'z', at: [-48.6] },
        parts: [
          {
            name: 'foyer',
            wall: GREY,
            things: [
              board(SCIENCE, [-15.6, -50.89], [-5.4, -50.89]),
              picture([-12, -50.97], [-10.4, -50.97], [-8.8, -50.97]),
              hose([-3.4, -50.89]),
              seats([-24.6, -50.66], [3.4, -48.94, Math.PI]),
              pots([-27.2, -50.4]),
            ],
          },
          {
            ...{ cut: 'x', at: [-17, -8] },
            parts: [-24.2, -15.9, -6.9].map((x, i) => ({ name: `T27${i}`, use: 'classroom', sign: `T27${i}`, towards: '-x', doors: [{ to: 'foyer', at: [x, -48.6] }] })), // prettier-ignore
          },
        ],
      },
    }),
  };

// The middles of the groups of four panes along the west wall.
const WARD_BAYS = [-64.65, -59.95, -55.15];

/** The house as `readBuilding` takes it: the health centre and the café in the storey that opens to the west, the lecture hall over them. */
export default {
  name: 'C Blok (T)',
  ...{ at: [20, 150], y: 5.1, turn: -0.05 },
  cellars: 1,
  outline: [[0.5, -38.2], [-25.4, -38.2], [-25.5, -43.9], [-27.8, -44.1], [-27.9, -73.1], [5.6, -73], [5.7, -48.6], [0.5, -48.6]], // prettier-ignore
  style: {
    ...dressedAs(HEALTH, ['microscope', 'reagentBottle', 'measuringGlass', 'book', 'wonCup']),
    wall: { surface: 'paint', colour: 0xeceae3, wear: 0.08, skirting: { colour: 0x8f8d87, surface: 'granite' } },
    floor: { surface: 'granite', colour: MARBLE, wear: 0.24 },
    door: { color: 0x9a6b3c },
    things: { beamSeats: { shell: 0x3d6b62 }, tabletChair: { shell: 0x7a2f2a } },
  },
  front: {
    wall: { surface: 'concrete', colour: CONCRETE, wear: 0.4 }, // exposed aggregate
    windows: { every: 6.4, width: 1, group: 4, gap: 0.22, sill: 1, head: 2.6, panes: [1, 1], frame: DARK },
  },
  fronts: [
    { near: [0.5, -43], windows: null }, // against A
    { near: [3, -48.6], windows: null },
    // on the square: groups of four dark panes over the porch and the café, narrow piers between them, the last cut short by the wall of the corridor behind it, blind concrete with slits north of the porch (south-middle/18)
    {
      near: [-27.9, -60],
      storeys: [1, 2],
      windows: {
        ...{
          at: [
            ...WARD_BAYS.map(z => z + 73.1),
            { at: 23.35, width: 1.92, panes: [2, 2] },
            { at: 3.1, width: 0.32, group: 2, gap: 1.6, panes: [1, 2] },
          ],
        },
        ...{ width: 3.9, group: 1, sill: 0.95, head: 3.25, panes: [4, 2], bar: 0.07, frame: DARK },
      },
    },
    { near: [-27.9, -60], storeys: [0], windows: null }, // under them the porch, and the back of the lean-to
    ...courtFront([5.65, -60], { long: 24.4, bays: 7, top: 2, cellars: 1 }), // on the court with A and H
    // the storey below lies in the ground at the south and the east
    ...[[-12, -38.2], [5.65, -60]].map(near => ({ near, storeys: [0], windows: null })), // prettier-ignore
    { near: [-25.4, -41], windows: null },
    // the lecture hall's blind wall, and a classroom's windows beyond it
    {
      near: [-11, -73],
      storeys: [1, 2],
      windows: { at: [4.05], width: 1, group: 4, gap: 0.22, sill: 1, head: 2.6, panes: [1, 1], frame: DARK },
    },
  ],
  roof: { kind: 'pitched', slope: 0.26, eave: 0.7, surface: 'pantiles', colour: 0xb0573a, parts: [[[-27.9, -73.1], [-27.9, -38.2], [5.6, -38.2], [5.6, -73.1]]] }, // prettier-ignore
  lifts: [{ area: [-2.5, -60, -0.3, -57.8], door: '+x' }],
  storeys: [health, ground, top],
};

const LEAN_TO = { deep: 1.6, high: 2.25, rise: 0.62, color: GREEN };

// The café's tables on the square, which lies higher than its floor.
const TERRACE_Y = -2.43;
const TABLES = terrace([[-35, -50.6], [-38.6, -52.6], [-38.4, -48.9], [-38.6, -45.4], [-39, -42]], { y: TERRACE_Y, color: 0x3d4a44, cloth: [ORANGE] }); // prettier-ignore

/** What stands outside it, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = {
  services: { pipes: 11, boxes: 0.12, colour: 0x8f8d87, bare: [[0.5, -43], [3, -48.6]], seed: 7 }, // prettier-ignore
  parasols: [TABLES.parasols],
  things: [
    ...TABLES.things,
    ...atDoor([-27.9, -64.2, -QUARTER], { y: -3, lamps: false }),
    ...atDoor([-13.6, -38.2, 0], { wide: 7, lamps: false }),
    // the porch of the health centre: a white slab on a white pillar at either side, brown planks under it, its name in grey on the dark board over the door
    {
      thing: 'doorCanopy',
      ...{ wide: 5.4, deep: 2.1, high: 2.5, thick: 0.55, posts: 2, post: 'square', broad: 0.4, inset: 0.2, lamps: 1 },
      ...{ color: 0xeeeeea, under: 0x8a5a3e, soffit: 'slats' },
      y: -3,
      places: [[-27.9, -64.2, -QUARTER]],
    },
    {
      thing: 'wallName',
      letters: { text: 'SAĞLIK MERKEZİ\nHEALTH CENTER', high: 0.105, out: 0.01, color: 0xc9c8c4 },
      y: -0.9,
      places: [[-28.0, -64.2, -QUARTER]],
    },
    // the café's lean-to on the foot of the wall: glass on green steel over a low white wall, its round orange signs on every pair of narrow panes, and before its
    // door the roof alone, on posts
    {
      thing: 'glazedLeanTo',
      ...{ ...LEAN_TO, wide: 10.3, sill: 0.75, across: [1, 1, 1.9, 1, 1, 1.9, 1, 1], signs: [0, 1, 3, 4, 6, 7], sign: { color: 0xd0794e } },
      ...{ board: 0xe6e5e0, coat: 0x262221, back: 0x1c1312, seams: 20 },
      y: -3,
      places: [[-27.9, -56.25, -QUARTER]],
    },
    {
      thing: 'doorCanopy',
      ...{ wide: 6.9, deep: LEAN_TO.deep, high: LEAN_TO.high, shape: 'sloped', rise: LEAN_TO.rise, thick: 0.07 },
      ...{ posts: 3, post: 'square', broad: 0.08, inset: 0.05, of: 'iron', panels: 14, lamps: 4, light: 0xf08a3c, color: GREEN },
      y: -3,
      places: [[-27.95, -47.6, -QUARTER]],
    },
    // the deep dark roof over the door in the corner of T and A
    {
      thing: 'doorCanopy',
      wide: 8.4,
      deep: 2,
      high: 3.6,
      thick: 0.55,
      posts: 2,
      post: 'square',
      broad: 0.45,
      lamps: 6,
      color: 0x4b4640,
      places: [[-13.6, -38.2, 0]],
    },
  ],
  // paved before the café, under its lean-to, and before the health centre
  aprons: [
    {
      outline: [
        [-17.8, -38.2],
        [-9.4, -38.2],
        [-9.4, -36.2],
        [-17.8, -36.2],
      ],
      y: 0,
      surface: 'granite',
      colour: 0xc0c2c4,
    },
    {
      outline: [
        [-27.9, -52.8],
        [-31.8, -52.8],
        [-31.8, -44],
        [-27.9, -44],
      ],
      y: -3,
    },
    {
      outline: [
        [-27.9, -66.9],
        [-32.4, -66.9],
        [-32.4, -61.5],
        [-27.9, -61.5],
      ],
      y: -3,
      surface: 'granite',
      colour: 0xb7b3aa,
    },
  ],
  flights: [
    { from: [-33.2, -48.4], to: [-31.8, -48.4], y0: TERRACE_Y, y1: -3, width: 8, steps: 4, colour: 0x9b978f }, // the square lies higher than the café
    {
      from: [-13.6, -31.4],
      to: [-13.6, -36.2],
      y0: -2.24,
      y1: 0,
      width: 6,
      steps: 16,
      surface: 'granite',
      colour: 0xc0c2c4,
      rail: { colour: 0x262624 },
      cheeks: { width: 0.14, rise: 0.08, surface: 'concrete', colour: 0xb1b1b0 },
    },
  ],
};

const TAUGHT = ['T162', 'T163', 'T164', 'T165', 'T266', 'T267', 'T268', 'T269', 'T270', 'T271', 'T272'],
  NIGHT = [
    [18.5, 24],
    [0, 8.5],
  ];

/** Who is in it and when, for whoever lets people in: `use`, the things or the way of a room they use, `rooms` by name (all that have it, unless told), what they
 *  do, which `share` of the places is taken (or how `many` there are), and the hours of the clock. */
export const people = [
  { rooms: ['amfi'], use: 'seat', does: 'listen', with: ['book', 'laptop'], share: 0.6, hours: LECTURES.slice(1, 8) },
  { rooms: ['amfi'], use: 'speaker', does: 'teach', many: 1, hours: LECTURES.slice(1, 8) },
  { use: 'tabletChair', rooms: TAUGHT, does: 'listen', with: ['book', 'laptop'], share: 0.55, hours: LECTURES },
  { use: 'whiteboard', rooms: TAUGHT, does: 'teach', many: 1, hours: LECTURES },
  { rooms: ['corridor', 'gallery', 'foyer'], use: 'corridor', does: 'walk', many: 30, hours: CHANGES },
  { rooms: ['corridor', 'gallery', 'foyer'], use: 'corridor', does: 'walk', many: 5, hours: DAY },
  { use: 'stair', does: 'walk', many: 8, hours: CHANGES },
  { rooms: ['foyer'], use: 'shellChair', does: 'read', with: ['laptop', 'book'], share: 0.5, hours: [...DAY, ...EVENING] },
  { rooms: ['foyer'], use: 'tubChair', does: 'talk', with: ['coffee', 'phone'], share: 0.5, hours: DAY },
  { rooms: ['snack', 'cafe'], use: 'shellChair', does: 'sit', with: ['coffee', 'phone', 'laptop'], share: 0.45, hours: DAY },
  { rooms: ['snack', 'cafe'], use: 'coffeeCounter', does: 'serve', many: 2, hours: DAY },
  { rooms: ['cafe'], use: 'highStool', does: 'sit', with: ['coffee'], share: 0.5, hours: [...DAY, ...EVENING] },
  { rooms: ['reception'], use: 'beamSeats', does: 'wait', share: 0.35, hours: OFFICE },
  { rooms: ['reception'], use: 'receptionDesk', does: 'write', many: 2, hours: OFFICE },
  { rooms: ['doctorA', 'doctorB', 'bloodTests'], use: 'swivelChair', does: 'write', share: 1, hours: OFFICE },
  // somebody is there for emergencies all night
  { rooms: ['reception', 'firstAid'], use: 'swivelChair', does: 'write', many: 1, hours: NIGHT },
  { rooms: ['ward'], use: 'hospitalBed', does: 'lie', many: 1, hours: [...DAY, ...NIGHT] },
];

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'front', eye: [-24, 1.3, -12], look: [-10, 4.5, -44] },
  { name: 'health', eye: [-50, -2.2, -84], look: [-28, 2, -60] },
  { name: 'terrace', eye: [-40, -0.3, -42], look: [-27.8, -1.2, -50] },
  { name: 'foyer', eye: [-1.2, 1.7, -41.6], look: [-18, 1.4, -49], fov: 68 },
  { name: 'snack', eye: [-19.6, 1.7, -39.1], look: [-25, 1.1, -47], fov: 68 },
  { name: 'amfi', eye: [-18, 1.7, -52.4], look: [-8, 2.6, -68], fov: 68 },
  { name: 'corridor', eye: [-20.7, 1.7, -51.8], look: [-20.7, 1.5, -72] },
  { name: 'reception', eye: [-26.7, -1.3, -71.1], look: [-20, -2.1, -61], fov: 68 },
  { name: 'ward', eye: [-22.8, -1.3, -60], look: [-23.8, -2.2, -53], fov: 72 },
  { name: 'cafe', eye: [-23.9, -1.3, -39.6], look: [-13, -2, -49], fov: 68 },
];
