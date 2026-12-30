/**
 * 81. and 82. Yurt, of 2019: a slab of eleven storeys and one of seven, faced with upright travertine in which deep windows and dark slits stand off from floor to floor; the high one ends in a stone frame
 * about a front of glass behind black blades, and between the two goes a joint all of glass, with the door.
 * @module
 */
import { createHash } from 'roamwright/math/numbers/random.js';
import { terrace } from 'roamwright/geometry/rooms/furniture-groups.js';
import { TABLES } from './tables.js';
import { leavesAt, letters, shellPlan, wallsOf } from './shell.js';

const FIRST = 4.2, // metres
  EACH = 3.15,
  CELLAR = 3.2,
  ANTHRACITE = 0x24282b,
  RED = 0xa81f1f,
  STONE = { surface: 'slabPanels', slab: [0.45, 1.5], colour: 0xc9bca6, wear: 0.18 },
  DARK = { surface: 'slabPanels', slab: [0.9, 1.8], colour: 0x4a4d4e, wear: 0.15 },
  ROOF = { kind: 'flat', surface: 'metal', colour: 0xa9adae, wear: 0.3 },
  panelsAt = (y, xs, zs, more) => ({ thing: 'sunPanels', across: 4, rows: 3, y, ...more, places: xs.flatMap(x => zs.map(z => [x, z, 0])) }),
  WINDOW = { sill: 0.12, head: 2.6, panes: [2, 1], bar: 0.07, frame: ANTHRACITE, room: 'home', sunk: 0.42 },
  GLASS = { band: true, every: 1.35, sill: 0.06, head: EACH - 0.12, panes: [1, 1], bar: 0.07, frame: ANTHRACITE, sunk: 0.12, room: 'hall' };

// A wall's windows: one to each room, a hand to the left or right of its middle and now broad, now narrow, with a slit or two in what is left of the room's stretch.
function scattered({ near, long }, storeys, hash, wall) {
  if (long < 3) return [];
  const many = Math.max(1, Math.round(long / 3.95)),
    bay = long / many;
  return Array.from({ length: storeys }, (_, k) => {
    const at = Array.from({ length: many }, (_, i) => {
      const [a, b, c] = [1, 2, 3].map(n => hash(wall * 97 + i, k * 7 + n)),
        width = a < 0.42 ? 1.75 : 1.2,
        off = (b - 0.5) * 0.9,
        side = off > 0 ? -1 : 1;
      return { at: (i + 0.5) * bay + off, width, panes: [width > 1.5 ? 2 : 1, 1], slits: { at: [side * (width / 2 + 0.5), ...(c < 0.45 ? [side * (width / 2 + 1.02)] : [])], width: 0.2, colour: 0x5d6061 } }; // prettier-ignore
    });
    return { near, storeys: [k], windows: { ...WINDOW, head: k ? 2.6 : 3.4, at } };
  });
}

const slab = ({ outline, storeys, strips, own = [], cellarOpen, seed, ...told }) => {
  const hash = createHash(seed),
    walls = wallsOf(outline).map((wall, i) => ({ ...wall, i })),
    isStrip = ({ near }) => strips.some(place => Math.hypot(place[0] - near[0], place[1] - near[1]) < 0.6);
  return shellPlan({
    ...told,
    outline,
    cellars: 1,
    storeys: [{ height: CELLAR }, ...Array.from({ length: storeys }, (_, i) => ({ height: i ? EACH : FIRST }))],
    front: {
      wall: STONE,
      windows: null,
      margin: 0.7,
      thick: 0.5,
      base: null,
      crown: { kind: 'parapet', high: 1, out: 0.02, ...STONE },
    },
    fronts: [
      ...walls.filter(wall => !isStrip(wall)).flatMap(wall => scattered(wall, storeys, hash, wall.i)),
      // where the hill falls away the cellar has its windows too
      ...walls.filter(({ near, long }) => long > 9 && cellarOpen(near)).map(({ near }) => ({ near, storeys: [-1], windows: { ...WINDOW, every: 3.95, width: 1.5, sill: 0.9, head: 2.5 } })), // prettier-ignore
      // the stairs behind dark glass from the ground to the roof
      ...strips.map(near => ({ near, wall: DARK, margin: 0.03, windows: { ...GLASS, every: 1.1, room: 'stair' }, crown: { kind: 'parapet', high: 1, out: 0, surface: 'metal', colour: 0x3b3f41 } })), // prettier-ignore
      ...own,
    ],
    roof: { ...ROOF, ...told.roof },
  });
};

const LEVEL = 40.45, // both stand on one level
  DEEP = 2.4, // the frame about the glass front of 81
  HIGH = FIRST + 10 * EACH,
  SHAFT = 0.5;

/** The flags continue past the terrace tubs to the kerb, then turn up the east face of 81. */
export const CAFE_CORNER = [
  [-205, 608], [-183, 608], [-182, 598], [-177, 598], [-178, 616], [-181, 620], [-206, 618],
]; // prettier-ignore

/** The paved turn opposite Çatı joins the crossing of the car park entrance. */
export const SOUTH_CORNER = [
  [-185, 624], [-176, 624], [-176, 631], [-180, 630], [-182, 629.5], [-185, 628.5],
]; // prettier-ignore

const sails = [2.4, 7.3, 12.2, 17.1],
  tubs = Array.from({ length: 11 }, (_, i) => 3.6 + i * 1.52),
  seats = terrace(TABLES['81. Yurt'], { color: 0xc9964e, cloth: [0xf0ede4] });
/** 81. Yurt, the high one, its glass front to the south. */
export const yurt81 = slab({
  ...{ name: '81. Yurt', at: [-202, 607.5], turn: -0.1225, y: LEVEL, seed: 81, storeys: 11 },
  // from the north end's head round by the west: the stair's glass in the west wall, then the frame open to the south
  outline: [[7.8, -55.4], [7.8, -51.7], [0, -51.7], [0, -48.6], [SHAFT, -48.6], [SHAFT, -45], [0, -45], [0, 0], [0.75, 0], [0.75, -DEEP], [18.85, -DEEP], [18.85, 0], [19.6, 0], [19.6, -51.7], [17.5, -51.7], [17.5, -55.4]], // prettier-ignore
  strips: [[SHAFT, -46.8]],
  cellarOpen: ([, z]) => z < -20,
  own: [
    // all glass, parted by the floors, black blades before it
    { near: [9.8, -DEEP], wall: DARK, margin: 0.05, base: null, windows: { ...GLASS, every: 1.5, panes: [1, 2] }, louvres: { every: 0.62, low: FIRST, high: HIGH - 0.4, deep: 0.34, thick: 0.05, out: 0.75, surface: 'metal', colour: ANTHRACITE }, bands: { low: -0.24, high: 0.02, out: 0.3, surface: 'metal', colour: ANTHRACITE }, crown: { kind: 'none' } }, // prettier-ignore
    ...[[0.75, -DEEP / 2], [18.85, -DEEP / 2]].map(near => ({ near, wall: DARK, base: null, crown: { kind: 'none' } })), // prettier-ignore
  ],
  doors: [{ at: [6, -DEEP], wide: 2.4, high: 2.5 }],
  around: {
    services: { pipes: 0, units: 5, hoods: 6, boxes: 0, colour: 0x8f9394, seed: 81 },
    // the frame's lintel
    porches: [{ outline: [[0.74, 0], [18.86, 0], [18.86, -DEEP + 0.01], [0.74, -DEEP + 0.01]], under: HIGH - 0.2, thick: 1.2, ...STONE, ceiling: { surface: 'metal', colour: 0x3b3f41 }, piers: { places: [] } }], // prettier-ignore
    aprons: [{ outline: [[0.8, -DEEP + 0.05], [-0.6, 0.05], [-0.6, 5.3], [20.4, 5.3], [20.4, 0.05], [18.8, -DEEP + 0.05]], y: 0, surface: 'flags', colour: 0xb9b4aa }], // prettier-ignore
    things: [
      leavesAt([6, -DEEP - 0.12, 0], { wide: 2.4, high: 2.5, color: ANTHRACITE, side: 1 }),
      letters('81', [19.63, -2.6, Math.PI / 2], 3, { high: 0.6, color: RED }),
      letters('81', [0.38, 0.02, 0], 2.7, { high: 0.42, color: 0x4a4038 }),
      {
        thing: 'wayBoard',
        rows: ['Çatı', 'Açık Büfe'],
        posts: 0,
        wide: 0.9,
        each: 0.22,
        high: 1.9,
        color: 0x232728,
        places: [[8.4, -DEEP + 0.14, 0]],
      },
      panelsAt(
        HIGH + 0.02,
        [5.2, 14.2],
        Array.from({ length: 7 }, (_, i) => -9.4 - i * 6.1),
      ),
      ...sails.map((x, i) => ({ thing: 'shadeSail', wide: 4.6, deep: 4.4, high: 4.9, low: 3.3, girders: true, metal: 0x4b5355, places: [[x, 2.3, i % 2 ? Math.PI / 2 : 0]] })), // prettier-ignore
      ...seats.things,
      { thing: 'plantTub', box: { wide: 1.46, deep: 0.8, high: 0.72, round: false, foot: 1, of: 'iron', color: 0x7f898a }, plant: { shape: 'ball', high: 0.66, wide: 0.78, stem: 0.02 }, places: tubs.map(x => [x, 5.05]) }, // prettier-ignore
    ],
  },
});

const WEST = [[-3.3, -17.9], [-3.3, -8.1], [0, -8.1], [0, 0], [54.3, 0], [54.3, -19.8], [6, -19.8], [6, -19.3], [2.4, -19.3], [2.4, -19.8], [-0.5, -19.8], [-0.5, -17.9]]; // prettier-ignore
/** The long one of seven storeys, along the lawn behind 77, its stairs behind two strips of glass and a door to the garden in the cellar. */
export const yurt82 = slab({
  ...{ name: '82. Yurt', at: [-261.9, 608], turn: 0.0885, y: LEVEL, seed: 82, storeys: 7, outline: WEST },
  strips: [[4.2, -19.3], [-3.3, -13]], // prettier-ignore
  cellarOpen: ([, z]) => z < -10,
  doors: [{ at: [4.2, -19.3], wide: 1.5, high: 2.3, storey: -1 }],
  around: {
    services: { pipes: 0, units: 4, hoods: 8, boxes: 0, colour: 0x8f9394, seed: 82 },
    flights: [{ from: [4.2, -23.9], to: [4.2, -21.3], y0: -CELLAR - 1.25, y1: -CELLAR, width: 1.8, steps: 8, surface: 'concrete', colour: 0xaaa69b, rail: { at: [0.04, 0.96], thick: 0.04, bars: 6, colour: ANTHRACITE } }], // prettier-ignore
    things: [
      panelsAt(
        FIRST + 6 * EACH + 0.02,
        Array.from({ length: 6 }, (_, i) => 12 + i * 6.4),
        [-5.4],
      ),
      panelsAt(FIRST + 6 * EACH + 0.02, [16, 30, 44], [-15.6], { across: 11, rows: 2 }),
    ],
    aprons: [{ outline: [[3, -19.35], [5.4, -19.35], [5.4, -21.3], [3, -21.3]], y: -CELLAR, surface: 'concrete', colour: 0xaaa69b }], // prettier-ignore
  },
});

const DOOR = [57, -2];
/** The glass joint between them with the door of both. */
export const joint = shellPlan({
  ...{ name: '81. - 82. Yurt', at: [-261.9, 608], turn: 0.0885, y: LEVEL },
  outline: [[53.9, -14.4], [53.9, -2], [61.4, -2], [64.2, -14.4]], // prettier-ignore
  storeys: Array.from({ length: 6 }, (_, i) => ({ height: i ? EACH : FIRST })),
  doors: [{ at: DOOR, wide: 2.6, high: 2.5 }],
  front: {
    wall: { surface: 'metal', colour: 0x3b3f41, wear: 0.1 },
    margin: 0.05,
    windows: { ...GLASS, every: 1.4, panes: [1, 2] },
    bands: { low: -0.2, high: 0.05, out: 0.06, surface: 'metal', colour: ANTHRACITE },
    crown: { kind: 'parapet', high: 0.5, out: 0.05, surface: 'metal', colour: 0x3b3f41 },
  },
  roof: ROOF,
  around: {
    aprons: [{ outline: [[54.1, -1.95], [54.1, 9.4], [60.3, 9.4], [61.2, -1.95]], y: 0, surface: 'flags', colour: 0xb9b4aa }], // prettier-ignore
    things: [
      leavesAt([DOOR[0], DOOR[1] - 0.12, 0], { wide: 2.6, high: 2.5, color: ANTHRACITE, side: 1 }),
      { thing: 'glassCanopy', wide: 6, deep: 2.6, y: 2.95, places: [[57.6, -1.98, 0]] },
      letters('82', [53, 0.03, 0], 2.7, { high: 0.6, color: RED }),
    ],
  },
});
