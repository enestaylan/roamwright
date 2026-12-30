/**
 * 69. and 70. Yurt, sisters turned to one another, and the round house between them through which both are entered, with the canteen in it: travertine in courses, bays of white boards with broad
 * windows between the blocks, a white floor on top under a low curved roof, and stair towers through that.
 * @module
 */
import { bentOutline } from 'roamwright/math/plane/curve.js';
import { terrace } from 'roamwright/geometry/rooms/furniture-groups.js';
import { GREEN, TRAVERTINE, WHITE, baysOf, leavesAt, letters, shellPlan, wallOf } from './shell.js';
import { TABLES } from './tables.js';

const BRONZE = 0x3d3731,
  LONG = 52, // metres
  DEEP = 17,
  FRONT = 2.2, // where the wall of the front stands
  BACK = FRONT - DEEP,
  ENDS = { out: 3, front: 0, back: -12.2 }, // the narrower blocks at both gables
  SET = 0.72, // metres the white bays stand back,
  HIGH_SET = 1.2, // and the white floor on top
  LEVELS = [3.2, 2.95, 2.95, 2.95, 2.95],
  TOP = LEVELS.length; // the white floor's number

const STONE = { surface: 'slabPanels', slab: [1.2, 0.45], colour: TRAVERTINE, wear: 0.25 },
  BOARDS = { surface: 'slabPanels', slab: [4.5, 0.3], colour: WHITE, wear: 0.15 },
  PANE = { bar: 0.07, frame: BRONZE, room: 'home', sunk: 0.2 },
  block = { windows: { ...PANE, every: 3.9, width: 1.25, sill: 0.95, head: 2.2, panes: [2, 1] }, margin: 0.9 },
  boarded = {
    wall: BOARDS,
    margin: 0.12,
    windows: { ...PANE, every: 9, width: 2.5, sill: 0.95, head: 2.05, panes: [4, 1], sunk: 0.1 },
    base: { high: 3.1, out: 0.02, ...STONE },
    crown: { kind: 'none' },
  };

const LOOKS = {
  block,
  one: block,
  boarded,
  // the shaft beside the way in: grey blades from top to foot before the windows of the corridors
  louvred: {
    wall: { surface: 'render', colour: 0x8f8e88, wear: 0.3 },
    margin: 0.2,
    windows: { ...PANE, every: 9, width: 1.9, sill: 0.8, head: 2.1, panes: [2, 1], sunk: 0.1 },
    louvres: { every: 0.24, low: 0.5, deep: 0.1, thick: 0.05, out: 0.35, colour: 0xa9a9a3 },
    crown: { kind: 'none' },
  },
  // the slot in the gable: a dark loggia on every floor
  loggia: {
    wall: { surface: 'render', colour: 0x6b645a, wear: 0.3 },
    margin: 0.05,
    windows: { ...PANE, band: true, every: 1.1, sill: 0.08, head: 2.55, panes: [1, 2], room: 'stair', sunk: 0.12 },
    bands: { low: -0.3, high: 0.95, out: 0.62, surface: 'slabPanels', slab: [1.2, 0.45], colour: TRAVERTINE },
    crown: { kind: 'none' },
  },
};

// The front as one sees it who stands before 70: to the left the part over the round house, to the right what goes down to the lawn. 69 is its mirror.
const FACE = [
    ['one', 0, 3.9, 0],
    ['boarded', 3.9, 6.8, SET],
    ['block', 6.8, 14.4, 0],
    ['boarded', 14.4, 17.4, SET],
    ['block', 17.4, 25.6, 0],
    ['louvred', 25.6, 28.4, 1.5],
    ['block', 28.4, 36.6, 0],
    ['boarded', 36.6, 40.6, SET],
    ['block', 40.6, 48.4, 0],
    ['boarded', 48.4, LONG, SET],
  ],
  REAR = [
    ['boarded', 0, 3.4, SET],
    ['block', 3.4, 11.4, 0],
    ['boarded', 11.4, 14.6, SET],
    ['block', 14.6, 22.6, 0],
    ['boarded', 22.6, 29.4, SET],
    ['block', 29.4, 37.4, 0],
    ['boarded', 37.4, 40.6, SET],
    ['block', 40.6, 48.6, 0],
    ['boarded', 48.6, LONG, SET],
  ],
  mirrored = rows => rows.map(([look, from, to, deep]) => [look, LONG - to, LONG - from, deep]).reverse();

/** @param {{ isLeft: boolean }} o Whether the round house is at its left end, seen from before it, as 70's is. @returns {object} What the two share, in their own frame. */
function superior({ isLeft, cellars, ...told }) {
  const { out, front, back } = ENDS,
    outline = [[0, BACK], [0, back], [-out, back], [-out, front], [0, front], [0, FRONT], [LONG, FRONT], [LONG, front], [LONG + out, front], [LONG + out, back], [LONG, back], [LONG, BACK]], // prettier-ignore
    slot = side => ({ side, look: 'loggia', from: 4.9, to: 7.3, deep: 0.9 }),
    face = isLeft ? FACE : mirrored(FACE),
    top = [[-out, back], [-out, front], [0, front], [0, FRONT - HIGH_SET], [LONG, FRONT - HIGH_SET], [LONG, front], [LONG + out, front], [LONG + out, back], [LONG, back], [LONG, BACK + HIGH_SET], [0, BACK + HIGH_SET], [0, back]], // prettier-ignore
    towers = [24.6, 31.2].map(x => ({ at: [isLeft ? x : LONG - x, -3], wide: 4.3, deep: 4.6, high: 4.7, panes: [2, 2] }));
  return shellPlan({
    ...told,
    outline,
    bays: [...baysOf(5, face), ...baysOf(11, REAR), slot(2), slot(8)],
    looks: LOOKS,
    cellars,
    storeys: [
      ...Array.from({ length: cellars }, () => ({ height: 3, front: { windows: { ...block.windows, sill: 1.5, head: 2.4 } } })),
      ...LEVELS.map(height => ({ height })),
      // white, set back behind the blocks' stone rim, and only at the gables stone up to the roof
      { height: 2.75, outline: top },
    ],
    doors: [[26, BACK]],
    front: { wall: STONE, ...block, crown: { kind: 'parapet', high: 0.95, out: 0.03, ...STONE } },
    fronts: [
      [0, FRONT - HIGH_SET, LONG],
      [LONG, BACK + HIGH_SET, 0],
    ].map(([from, z, to]) => ({
      near: [(from + to) / 2, z],
      storeys: [TOP],
      wall: BOARDS,
      windows: { ...PANE, every: 4.05, width: 1.7, sill: 1.15, head: 2.1, panes: [2, 1], sunk: 0.1 },
    })),
    roof: {
      ...{
        kind: 'barrel',
        rise: 1.7,
        eave: 1.15,
        over: 0.7,
        surface: 'metal',
        colour: 0x8d948c,
        wear: 0.2,
        ends: { surface: 'render', colour: 0x55585a },
      },
      parts: [[[-out, BACK + HIGH_SET], [-out, FRONT - HIGH_SET], [LONG + out, FRONT - HIGH_SET], [LONG + out, BACK + HIGH_SET]]], // prettier-ignore
      houses: [...towers, { at: [isLeft ? 27.9 : LONG - 27.9, -3.4], wide: 2.6, deep: 3.4, high: 3.2 }].map(house => ({ ...house, surface: 'render', colour: WHITE })), // prettier-ignore
    },
    around: { services: { pipes: 13, boxes: 0, colour: 0xe6e4dc, seed: cellars + 3 } },
  });
}

/** 69. Yurt, on the lower side, its cellar open to the north. */
export const yurt69 = superior({ isLeft: false, cellars: 1, name: '69. Yurt', at: [-21.3, 492.8], turn: -Math.PI / 4, y: 30.6 });
/** 70. Yurt, a floor higher up the hill. */
export const yurt70 = superior({ isLeft: true, cellars: 0, name: '70. Yurt', at: [20.8, 538.1], turn: (-3 * Math.PI) / 4, y: 34.6 });

// ── The round house ──

const LOWER = 3.9, // metres from the floor of 69 up to that of 70
  UPPER = 4.6,
  ROUND = [[0, 0], [6.6, 2.8], [13.5, 4], [21.1, 3], [29.9, 2], [37.7, -0.7], [46.3, -6.2]], // prettier-ignore
  slabs = { surface: 'slabPanels', slab: [0.9, 1.8], colour: TRAVERTINE, wear: 0.2 },
  // the round front in flat pieces of one bay each
  [far, back, ...bent] = bentOutline([[46.6, -6.6], [26.2, -26.7], [-0.4, -0.4], ...ROUND.slice(1, -1)], {
    spacing: 4.6,
    straight: 12,
    corner: 0.5,
  }),
  arc = [...bent, far],
  walls = arc.slice(1).map((to, i) => wallOf(arc[i], to)),
  // where the land comes up to: the lower windows are over it only as far as here
  BURIED = 5,
  DOORS = { 69: 1, 70: walls.length - 2 },
  bay = { ...PANE, every: 20, width: 2.9, panes: [2, 1], sunk: 0.85, frame: 0x4a3426, room: 'hall' };

const [low, high] = [walls[DOORS[69]], walls[DOORS[70]]],
  PURPLE = 0x6d2354,
  WINE = 0x5a1a24;

// Where the round wall stands on level ground it is an arcade: deep bays to the ground between broad piers, and in each a pale wall with a window over another.
const ARCADE = { bays: 4, wide: 2.7, deep: 1.5, high: 6.2 },
  PALE = { surface: 'render', colour: 0xe6dfcf, wear: 0.15 },
  arcade = walls.slice(0, ARCADE.bays).map(({ long }, i) => ({ side: i, look: i === DOORS[69] ? 'way' : 'pier', from: (long - ARCADE.wide) / 2, to: (long + ARCADE.wide) / 2, deep: ARCADE.deep })), // prettier-ignore
  inBay = storeys => storeys.map(storey => ({ wall: PALE, base: null, crown: { kind: 'none' }, margin: 0.1, storeys: [storey], windows: { ...bay, at: [ARCADE.wide / 2], width: 2.15, sill: storey ? 1.1 : 0.95, head: storey ? 3.5 : 2.6, sunk: 0.14 } })), // prettier-ignore
  lintels = arcade.map(({ from, to }, i) => ({ outline: [walls[i].at(from), walls[i].at(to), walls[i].at(to, -ARCADE.deep), walls[i].at(from, -ARCADE.deep)], under: ARCADE.high, thick: LOWER + UPPER + 0.7 - ARCADE.high, ...slabs, piers: { places: [] }, ceiling: PALE })); // prettier-ignore

const tables = terrace(TABLES['Yurt Kantini'], { color: 0x6a4a30, cloth: [GREEN, 0xe4ddca] }); // prettier-ignore

/** The canteen of the dormitories in the round house, with the doors of 69 and 70. */
export const canteen = shellPlan({
  name: 'Yurt Kantini',
  ...{ at: [-7.6, 509.6], turn: -Math.PI / 2, y: 30.6 },
  outline: [...arc, back],
  bays: arcade,
  looks: { pier: inBay([0, 1]), way: [...inBay([1]), { wall: PALE, base: null, crown: { kind: 'none' }, storeys: [0], windows: null }] },
  storeys: [{ height: LOWER }, { height: UPPER }],
  doors: [
    { at: low.at(low.long / 2, -ARCADE.deep), wide: 1.9 },
    { at: high.at(high.long / 2), wide: 2.6, high: 2.7, storey: 1 },
  ],
  front: {
    wall: slabs,
    margin: 0.4,
    windows: null,
    base: { high: 0.35, out: 0.03, surface: 'granite', colour: 0x8f877b },
    crown: { kind: 'parapet', high: 0.7, out: 0.04, ...slabs },
  },
  fronts: walls.slice(ARCADE.bays).map((wall, i) => ({
    near: wall.at(wall.long / 2),
    storeys: [i + ARCADE.bays > BURIED ? 1 : 0, 1],
    windows: i + ARCADE.bays > BURIED ? { ...bay, sill: 0.3, head: 2.75 } : { ...bay, sill: 0.55, head: 2.6, span: 2, panes: [2, 4] },
  })),
  roof: { kind: 'flat', surface: 'gravel', colour: 0x9c988e },
  around: {
    porches: lintels,
    things: [
      ...tables.things,
      letters('69', low.place(low.long / 2 + 1.9, 0.02), 3.5, { high: 0.72, color: PURPLE }),
      letters('70', high.place(high.long / 2 + 1.9, 0.02), LOWER + 2.95, { high: 0.72, color: WINE }),
      ...[low, high].map((wall, k) => ({
        thing: 'wallGlobe',
        y: 2.35 + k * LOWER,
        places: [-1.75, 1.75].map(off => wall.place(wall.long / 2 + off, 0.01)),
      })),
      // the café's name behind the lower half of every upper window
      ...[
        { rows: ['sofa'], each: 0.56, high: 0.8, color: 0xd9cfb4, ink: 0x3a2a24 },
        { rows: ['cafe & restaurant'], each: 0.22, high: 0.22, color: 0x33211f, ink: 0xe6dcc6 },
      ].map(board => ({
        ...{ thing: 'wayBoard', posts: 0, wide: 2.05, y: LOWER + 1.14, ...board },
        places: walls.slice(0, ARCADE.bays).map(wall => wall.place(wall.long / 2, -ARCADE.deep - 0.11)),
      })),
      leavesAt(low.place(low.long / 2, -ARCADE.deep - 0.12), { wide: 1.9, color: 0x4a3426 }),
      leavesAt(high.place(high.long / 2, -0.12), { y: LOWER, wide: 2.6, high: 2.7, color: 0x4a3426, side: 1 }),
      { thing: 'doorCanopy', shape: 'awning', wide: 4.4, deep: 1.9, high: 2.3, rise: 0.75, thick: 0.02, of: 'cloth', color: 0x23695a, posts: 0, places: [walls[0].place(walls[0].long * 0.42, 0)] }, // prettier-ignore
      { thing: 'roundPavilion', wide: 3.8, high: 2.35, color: 0x1b8f80, places: [low.place(low.long / 2 + 8.2, 4.2)] },
    ],
    // the forecourt goes on level before the lower door, and the steps come down from the upper one
    aprons: [
      { outline: [walls[0].at(0.3, 0.05), walls[0].at(0.3, 7.6), low.at(low.long / 2, 8.8), [13, 12], [20, 10.8], [23.5, 8.6], walls[4].at(walls[4].long, 0.05), walls[3].at(walls[3].long, 0.05), walls[2].at(0, 0.05), low.at(0, 0.05)], y: 0, surface: 'flags', colour: 0xc9bfa9 }, // prettier-ignore
      ...arcade.map(({ from, to }, i) => ({ outline: [walls[i].at(from, 0.05), walls[i].at(to, 0.05), walls[i].at(to, -ARCADE.deep), walls[i].at(from, -ARCADE.deep)], y: 0, surface: 'flags', colour: 0xc9bfa9 })), // prettier-ignore
    ],
    flights: [{ from: high.at(high.long / 2, 4.1), to: high.at(high.long / 2, 1.9), y0: LOWER - 0.96, y1: LOWER, width: 4.6, steps: 6, surface: 'stone', colour: 0xcdbf9f, cheeks: { width: 0.35, rise: 0.25, colour: TRAVERTINE }, rail: { at: [0.06, 0.94], colour: 0xb9bcbe } }], // prettier-ignore
  },
});
