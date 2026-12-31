/**
 * Library A under the entrance: the art gallery, its lobby, the special collections and the archive of the plastic arts.
 * From the university's tour, stands 10 to 18, and the seminars held in the gallery.
 * @module
 */
import { DRUM_CENTRE } from './library.js';
import { GALLERY, onLanding, round } from './library-curves.js';
import { CHAIR, MAPLE, STEEL } from './reference-hall.js';

const AXIS = DRUM_CENTRE[1],
  MIDDLE = 4.1, // the gallery's own axis
  EAST = Math.PI / 2,
  PINE = 0xa66325,
  DARK = 0x24262a,
  IVORY = 0xf2ece0,
  CREAM = { surface: 'marble', slab: [1.2, 0.6], colour: 0xe2d6bc, wear: 0.02 },
  VINYL = { surface: 'paint', colour: 0xd8cdc4, wear: 0.12 },
  WHITE = { surface: 'paint', colour: 0xeae6df, wear: 0.1, dado: null },
  SPOTS = { every: 2.4, size: 0.2, bounce: 1.7, power: 1.7, colour: 0xfff0d4, rim: { out: 0.02, deep: 0.015, colour: 0xe8e4da } };

const rows = [0, 1, 2, 3, 4, 5].map(i => -10.7 + i * 0.9),
  seats = [-1, 1].flatMap(side => [0, 1, 2, 3, 4].map(i => MIDDLE + side * (0.95 + i * 0.56)));
/** Two blocks of thirty chairs before the screen, on cream stone with bands of brown and black. */
export const gallery = {
  name: 'gallery',
  doors: [{ to: 'landing', at: [-14, MIDDLE], wide: 1.6, leaves: 2, look: { of: 'wood', color: 0x96592f } }],
  serves: 'lectureHall',
  floor: {
    ...CREAM,
    inlays: [
      { wide: 0.62, colour: 0x2b2522 },
      { wide: 0.42, colour: 0x704030 },
    ]
      .map(stone => ({
        ...stone,
        line: [
          [-13.6, MIDDLE - 0.62],
          [-5.4, MIDDLE - 0.62],
          [-5.4, -1.8],
        ],
      })) // prettier-ignore
      .flatMap(({ line, ...stone }) => [line, line.map(([x, z]) => [x, 2 * MIDDLE - z])].map(each => ({ ...stone, line: each }))),
  },
  wall: {
    surface: 'paint',
    colour: 0xece4d4,
    wear: 0.06,
    dado: { surface: 'paint', high: 2.36, colour: 0xece4d4, line: { colour: 0x4d2a1b, high: 0.07 } },
  },
  lamps: { ...SPOTS, every: 1.9 },
  columns: { at: [-1, 1].flatMap(side => [[-11.9, 4.9], [-8.2, 5.95]].map(([x, d]) => [x, MIDDLE + side * d])), round: true, wide: 0.42, surface: 'paint', colour: 0xefe6d2 }, // prettier-ignore
  things: [
    { ...CHAIR, shell: { ...CHAIR.shell, shell: 0x4a382e, pad: 0xb3222e }, places: rows.flatMap(x => seats.map(z => [x, z, EAST])) },
    { thing: 'rollScreen', wide: 2.2, high: 2.2, from: 0.62, places: [[-2.5, MIDDLE, -EAST]] },
    { thing: 'lectern', wood: 0xb9814a, places: [[-3.7, MIDDLE - 2.1, -EAST]] },
    { thing: 'table', wide: 1.7, deep: 0.75, places: [[-4.6, MIDDLE + 2.2, -EAST]] },
    // a skirt on all four sides is two cloths laid crosswise
    ...[[1.78, 0.81, 0.755, 0], [0.83, 1.76, 0.745, EAST]].map(([wide, deep, y, turn]) => ({ thing: 'tableCloth', wide, deep, y, drop: 0.7, folds: 14, cloth: 0x1c2748, hem: 0x8c1d28, places: [[-4.6, MIDDLE + 2.2, turn - EAST]] })), // prettier-ignore
    { thing: 'hungProjector', y: 3.2, places: [[-8.8, MIDDLE, EAST]] },
    { thing: 'spotRail', y: 3.2, places: [[-7.4, MIDDLE - 2.4, EAST], [-7.4, MIDDLE + 2.4, EAST]] }, // prettier-ignore
  ],
};

// the outer face of the gallery's wall, one chord south of its door
const besideDoor = (([x, z], [u, v]) => {
  const yaw = Math.atan2(z - v, u - x);
  return [(x + u) / 2 + Math.sin(yaw) * 0.09, (z + v) / 2 + Math.cos(yaw) * 0.09, yaw];
})(...GALLERY.slice(6, 8));
/** The marble lobby before the gallery, the lift and the collections. */
export const lobby = {
  floor: { surface: 'marble', slab: [0.9, 0.6], colour: 0xd4c2a0, wear: 0.04 },
  wall: { ...WHITE, colour: 0xe9e1d2 },
  lamps: SPOTS,
  things: [
    { thing: 'radiator', wide: 1.2, high: 0.62, places: [[-5.4, -9.4 + 2.5, 0]] },
    { thing: 'hoseCabinet', places: [onLanding(12)] },
    { thing: 'framedPicture', wide: 0.62, high: 0.62, y: 1.4, places: [onLanding(11)] },
    {
      thing: 'roomSign',
      plate: { wide: 0.52, high: 0.2, from: 1.75, color: 0x4b2a1c, second: 0x4b2a1c },
      name: { text: 'Sanat Galerisi', high: 0.05, color: IVORY },
      under: { text: 'Art Gallery', high: 0.042, color: IVORY },
      places: [besideDoor],
    },
  ],
};

/** Timber frames with boards to the elbow and glass over them. */
export const PARTITION = { glass: { of: 'wood', colour: PINE, wear: 0.18, every: 0.8, post: 0.075, rails: [2.1], panel: { high: 0.95 } } };

// read off 15 and 17: leather, buckram and paper that has gone brown
const OLD_CLOTHS = [0x5a2a22, 0x8c6a42, 0x2f3a32, 0xb39d72, 0x2a2f45, 0xcbb78c, 0x7a3a2a, 0xa88a5a, 0xd8c8a2, 0x3a2c22, 0xc0a878, 0x6e7a6a];
const OLD = {
  thing: 'bookStack',
  wood: DARK,
  metal: DARK,
  full: 0.95,
  labels: 0.55,
  colors: OLD_CLOTHS,
};
const books = { wall: WHITE, floor: VINYL, lamps: SPOTS, serves: 'readingRoom' };
/** The historian's library behind its glazed front, with open shelves of old books and one table. */
export const inalcik = {
  ...books,
  name: 'inalcik',
  sides: { landing: PARTITION },
  doors: [{ to: 'landing', wide: 0.95, look: { of: 'wood', color: PINE, panes: [1, 2] } }],
  things: [
    { ...OLD, places: round(24.6, { from: 0.42, to: 0.94, many: 6, turn: EAST, sides: [1] }) },
    { ...OLD, wide: 2.7, places: round(18.6, { from: 0.5, to: 0.92, many: 4, turn: EAST, sides: [1] }) },
    {
      thing: 'tubeTable',
      wide: 1.6,
      deep: 0.9,
      top: MAPLE,
      frame: { color: 0x2c2d2f },
      places: round(29.4, { from: 0.5, to: 0.8, many: 3, sides: [1] }),
    },
    {
      ...CHAIR,
      shell: { shell: 0xd8cbb4, pad: 0xd8cbb4 },
      frame: { color: 0x2c2d2f },
      places: round(28.6, { from: 0.485, to: 0.815, many: 6, sides: [1] }),
    },
  ],
};
const DESK = [-31.6, -1.4];
/** His study, seen through the glass: the desk, the lamp, cases lined with dark red. */
export const inalcikStudy = {
  ...books,
  name: 'inalcikStudy',
  serves: 'office',
  sides: { inalcik: PARTITION },
  doors: [{ to: 'inalcik', wide: 0.9, look: { of: 'wood', color: PINE, panes: [1, 2] } }],
  things: [
    { thing: 'officeDesk', wide: 1.6, deep: 0.8, color: 0xa87a42, places: [[...DESK, EAST]] },
    { thing: 'swivelChair', places: [[DESK[0] - 0.85, DESK[1], EAST]] },
    { thing: 'deskPhone', y: 0.74, places: [[DESK[0], DESK[1] - 0.55, -EAST]] },
    { thing: 'glassCabinet', wide: 1.5, high: 2, color: 0x6a4326, places: [[-27.5, 1.62, Math.PI], [-25.8, 1.62, Math.PI]] }, // prettier-ignore
    { thing: 'framedPicture', wide: 0.6, high: 0.45, y: 1.5, places: [[-24, 1.8, Math.PI]] },
  ],
};

// a row along the wall that divides his room from the next
const framed = Array.from({ length: 7 }, (_, i) => {
  const reach = 16.5 + i * 0.95,
    angle = Math.PI - 0.22;
  return [DRUM_CENTRE[0] + reach * Math.cos(angle), AXIS + reach * Math.sin(angle) + 0.09, 0.22];
});
/** A minister's books in white shelves, his bust, his letters and pictures in black frames. */
export const yucel = {
  ...books,
  name: 'yucel',
  floor: { surface: 'honedTravertine', slab: [0.9, 0.3], colour: 0xdac59f, wear: 0.06 },
  lamps: { bounce: 1.7, size: [0.18, 1.25], every: 2.8, colour: 0xfff3e0, power: 2.1 },
  doors: [{ to: 'landing', wide: 1.65, leaves: 2, look: { of: 'wood', color: PINE, panes: [1, 2] } }],
  columns: { at: [[-26.3, 10.6], [-23.2, 16.2]], wide: 0.5, surface: 'paint', colour: 0xeae6df }, // prettier-ignore
  things: [
    {
      ...OLD,
      wood: 0xeceae4,
      metal: 0xe6e4de,
      places: [
        ...round(18.4, { from: 0.5, to: 0.92, many: 5, turn: EAST, sides: [-1] }),
        ...round(24.4, { from: 0.6, to: 0.94, many: 5, turn: EAST, sides: [-1] }),
      ],
    },
    { thing: 'castOnPlinth', places: [[-21.6, 9, -EAST]] },
    { thing: 'tubeTable', wide: 1.5, deep: 0.9, top: MAPLE, frame: STEEL, places: [[-31, 10.2, 0.4]] },
    { ...CHAIR, places: [[-31.2, 9.3, 0.4], [-30.8, 11.1, 0.4 + Math.PI]] }, // prettier-ignore
    { thing: 'framedPicture', wide: 0.34, high: 0.44, y: 1.4, frame: DARK, places: framed },
  ],
};

const TABLES = [-29.7, -26.7, -23.7].map(z => [-15.1, z, 0]);
/** Letters and papers in blue files, on dark shelves along one side of a long room; tables on the other. */
export const special = {
  ...books,
  things: [
    {
      thing: 'fileShelves',
      wide: 2.7,
      high: 2,
      color: DARK,
      files: { colors: [0x23407e, 0x1d3568, 0x2b4a8c], full: 0.95 },
      places: [
        [-18.6, -31.6],
        [-18.6, -30.2],
        [-18.6, -28.8],
        [-15.6, -20.6],
      ],
    },
    { thing: 'tubeTable', wide: 1.5, deep: 0.9, top: MAPLE, frame: STEEL, places: TABLES },
    { ...CHAIR, shell: { shell: 0xd8cbb4, pad: 0xd8cbb4 }, frame: { color: DARK }, places: TABLES.flatMap(([x, z]) => [-0.4, 0.4].flatMap(d => [[x + d, z - 0.72], [x + d, z + 0.72, Math.PI]])) }, // prettier-ignore
  ],
};

/** Slides and prints of Turkish painting and sculpture in steel drawers. */
export const plasticArts = {
  wall: { ...WHITE, colour: 0xe4e6e4 },
  floor: { surface: 'tile', seed: 33, colour: 0xd9d4c6, wear: 0.08 },
  lamps: { bounce: 1.7, size: [1.25, 0.2], every: 2.7, colour: 0xf6f8ff, power: 1.2 },
  serves: 'office',
  things: [
    { thing: 'filingCabinet', color: 0x9a957e, places: [0, 1, 2, 3, 4].flatMap(i => [[-17.6 + i * 0.49, 27.2], [-17.6 + i * 0.49, 26.56, Math.PI]]) }, // prettier-ignore
    { thing: 'planChest', metal: 0xa39f86, places: [29.6, 31.4, 33.2].flatMap(z => [[-18.6, z], [-15.9, z]]) }, // prettier-ignore
    { thing: 'officeDesk', wide: 1.5, places: [[-14.6, 23.7, -EAST]] },
    { thing: 'monitor', y: 0.74, places: [[-14.75, 23.8, EAST]] },
    { thing: 'swivelChair', places: [[-13.85, 23.7, -EAST]] },
  ],
};
