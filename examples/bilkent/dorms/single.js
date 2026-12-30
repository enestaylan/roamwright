/**
 * 75. and 76. Yurt, sisters: a deep middle and a narrower bar to either side of it, of pale panels with small square windows in red-brown frames, under gabled roofs of red tiles that step from one to the
 * next; in a slot of every gable a red stair winds down. Before the middle lies a wing of one storey with the way in, the common rooms and at 76 the canteen with its terrace.
 * @module
 */
import { bayedOutline } from 'roamwright/geometry/premises/wall-bays.js';
import { terrace } from 'roamwright/geometry/rooms/furniture-groups.js';
import { TRAVERTINE, baysOf, leavesAt, letters, shellPlan, wallOf } from './shell.js';
import { TABLES } from './tables.js';

const FIRST = 3.4, // metres
  EACH = 2.88,
  RUST = 0x6d2c22,
  RED = 0xa8302a,
  VIOLET = 0x8f2a7c,
  GREY = { surface: 'slabPanels', slab: [3, 2.7], colour: 0xd9d6cb, wear: 0.25 },
  PANE = { every: 2.95, width: 1.12, sill: 0.95, head: 2.1, panes: [2, 1], bar: 0.1, frame: RUST, room: 'home', sunk: 0.12 },
  BARRED = { every: 4.4, width: 2.9, sill: 0.45, head: 2.95, panes: [5, 3], bar: 0.055, frame: 0x1b1c1d, room: 'school', sunk: 0.2 },
  TILES = {
    kind: 'gabled',
    rise: 1.7,
    eave: 0.35,
    verge: 0.12,
    surface: 'tiles',
    colour: 0xa95540,
    wear: 0.35,
    gable: { surface: 'render', colour: 0xd9d6cb },
  };

const FRONT = {
  wall: GREY,
  windows: PANE,
  margin: 0.9,
  base: { high: 0.5, out: 0.04, surface: 'concrete', colour: 0xa9a59b },
};

// A gable as one stands before it: a blind strip, the slot with the stair, and a window on every floor beside it.
const SLOT = { from: 2.1, to: 4.2, deep: 1.25 },
  LOOKS = {
    slot: {
      wall: { surface: 'render', colour: 0x5e5a53, wear: 0.4 },
      windows: { ...PANE, every: 9, width: 1, sill: 0.05, head: 2.2, panes: [1, 2], room: 'stair', sunk: 0.1 },
      margin: 0.05,
      base: null,
    },
  };
const gable = (from, to, floors) => {
  const wall = wallOf(from, to);
  return {
    fronts: [
      { near: wall.at(SLOT.from / 2), windows: null },
      { near: wall.at((SLOT.to + wall.long) / 2), windows: { ...PANE, at: [(wall.long - SLOT.to) / 2] } },
    ],
    bay: ['slot', SLOT.from, SLOT.to, SLOT.deep],
    stair: { thing: 'spiralFireStair', floors, each: EACH, first: FIRST, wide: 1.9, founded: 3, color: RED, places: [wall.place((SLOT.from + SLOT.to) / 2, -SLOT.deep)] }, // prettier-ignore
  };
};

/** A bar beside the middle, on a floor of its own `fall` metres lower: from `x0` to `x1`, its gable to the west or to the east. */
function bar({ number, side, at, turn, y, fall, z, x, buried }) {
  const [[z0, z1], [x0, x1]] = [z, x],
    isWest = side === 'west',
    outline = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], // prettier-ignore
    end = isWest ? gable(outline[0], outline[1], 4) : gable(outline[2], outline[3], 4);
  return shellPlan({
    ...{ name: `${number}. Yurt, ${isWest ? 'batı' : 'doğu'}`, at, turn, y: y - fall, outline },
    bays: baysOf(isWest ? 0 : 2, [end.bay]),
    looks: LOOKS,
    storeys: [{ height: FIRST }, ...Array.from({ length: 4 }, () => ({ height: EACH }))],
    doors: [[isWest ? x1 : x0, (z0 + z1) / 2]], // into the middle
    front: FRONT,
    fronts: [...end.fronts, ...(buried ? [{ near: [(x0 + x1) / 2, z1], storeys: [0], windows: null }] : [])],
    roof: { ...TILES, along: [1, 0], rise: 1.5, parts: [outline] },
    around: { services: { pipes: 15, boxes: 0.04, colour: 0x5a3a30, seed: number + x0 }, things: [end.stair] },
  });
}

/**
 * The middle, the wing before it, and the eastern bar where that stands on the same floor.
 * @param {object} o What is each one's own: `deep`, how far its eastern bar goes through; `nose`, the corners of the wing from the yard behind it to its far end, `[x, z]`; `porch`, metres from the wing's eastern corner to the way in along its front;
 *   `isLong`, whether the eastern bar is of one piece with it; `wing`, the stuff of the wing's walls; `buried`, whether the slope stands against the ground floor behind.
 */
function middle({ number, deep, nose, porch, more, isLong, wing, ink, frame, buried, ...told }) {
  const east = isLong ? [[52.3, 0], [52.3, -deep], [28.8, -deep]] : [[28.8, 0]], // prettier-ignore
    upper = [[0, -15.7], [0, 0], ...east, [28.8, -15.7]], // prettier-ignore
    last = nose.at(-1),
    outline = [[0, -15.7], [0, 0], ...east, ...nose.slice(isLong ? 1 : 0), [18.1, -29.2], [9.2, -29.2], [9.2, -15.7]].filter(([x, z], i, all) => i === 0 || Math.hypot(x - all[i - 1][0], z - all[i - 1][1]) > 0.05), // prettier-ignore
    side = outline.findIndex(([x, z]) => x === last[0] && z === last[1]) - 1,
    [from, z] = outline[side],
    doorX = from - porch,
    [left, right] = [doorX + 2.1, doorX - 2.1],
    end = isLong && gable([52.3, 0], [52.3, -deep], 4),
    own = more({ doorX, z, right });
  return shellPlan({
    ...{ name: `${number}. Yurt`, ...told, outline },
    bays: [...baysOf(side, [['porch', from - left, from - right, 2.1]]), ...(end ? baysOf(2, [end.bay]) : [])],
    looks: { ...LOOKS, porch: { wall: wing.wall, windows: null, crown: { kind: 'none' }, base: null } },
    storeys: [
      { height: FIRST },
      ...Array.from({ length: 4 }, () => ({ height: EACH, outline: end ? bayedOutline(upper, baysOf(2, [end.bay])).outline : upper })),
    ],
    doors: [{ at: [doorX, z + 2.1], wide: 3.2, high: 2.7 }],
    front: FRONT,
    fronts: [
      ...(end ? end.fronts : []),
      ...[left, right].map(x => ({ near: [x, z + 1.05], wall: wing.wall, windows: null, base: wing.base, crown: { kind: 'none' } })),
      // the wing's walls
      ...outline.flatMap(([x, z0], i) => {
        const [x1, z1] = outline[(i + 1) % outline.length],
          long = Math.hypot(x1 - x, z1 - z0),
          near = [(x + x1) / 2, (z0 + z1) / 2];
        if (near[1] > -14 || (near[0] < 9 && near[1] > -16)) return [];
        // the way in parts its wall in two
        const pieces = i === side ? [[x, left], [right, x1]].map(([a, b]) => ({ near: [(a + b) / 2, z0], long: Math.abs(a - b) })) : [{ near, long }]; // prettier-ignore
        return pieces.map(piece => ({ near: piece.near, windows: piece.long > 4.2 ? { ...BARRED, frame } : null, margin: 0.5, ...wing, crown: { kind: 'parapet', high: 0.85, out: 0.09, ...wing.wall } })); // prettier-ignore
      }),
      ...(buried ? [{ near: [14, 0], storeys: [0], windows: null }] : []),
    ],
    roof: {
      ...TILES,
      along: [1, 0],
      parts: [[[0, -15.7], [0, 0], [28.8, 0], [28.8, -15.7]], ...(isLong ? [[[28.8, -deep], [28.8, 0], [52.3, 0], [52.3, -deep]]] : [])], // prettier-ignore
      houses: [
        { at: [14, -7.85], wide: 6.4, deep: 3.2, high: 2.5, panes: [5, 1], surface: 'render', colour: 0xe4e1d8 }, // over the stairs, with panes all round
        ...[3.6, 24.6].map(x => ({ at: [x, -7.85], wide: 1.6, deep: 1.2, high: 2.7, surface: 'render', colour: 0x8d8a83 })),
      ],
    },
    around: {
      services: { pipes: 17, boxes: 0.03, colour: 0x5a3a30, seed: number },
      ...own,
      porches: [{ outline: [[right, z], [right, z + 2.1], [left, z + 2.1], [left, z]], under: 2.95, thick: FIRST + 0.9 - 2.95, piers: { places: [] }, ...wing.wall }, ...(own.porches ?? [])], // prettier-ignore
      things: [
        leavesAt([doorX, z + 2.1 + 0.1, Math.PI], { wide: 3.2, high: 2.7, color: frame, side: 1 }),
        letters(String(number), [right - 1.7, z - 0.05, Math.PI], 2.3, { high: 0.92, color: ink }),
        { thing: 'wallGlobe', y: 2.3, places: [[left - 0.02, z + 1, -Math.PI / 2]] }, // prettier-ignore
        { thing: 'doormat', wide: 2, deep: 1.1, cloth: 0x33353a, places: [[doorX, z + 1.3, 0]] },
        ...(end ? [end.stair] : []),
        ...own.things,
      ],
    },
  });
}

const steps = ({ doorX, z }, out, count, wide = 4.2) => ({ from: [doorX, z - out - count * 0.34], to: [doorX, z - out], y0: -count * 0.155, y1: 0, width: wide, steps: count, surface: 'granite', colour: 0xb7afa0, rail: { at: [0.5], thick: 0.055, bars: 1, colour: 0x44494d } }); // prettier-ignore

const CREAMY = { wall: { surface: 'render', colour: 0xe8d2ae, wear: 0.2 }, base: { high: 0.45, out: 0.05, surface: 'granite', colour: 0x9b8f7c } },
  // white over travertine to a man's height
  STONED = { wall: { surface: 'render', colour: 0xe6e4e0, wear: 0.15 }, base: { high: 1.9, out: 0.04, surface: 'slabPanels', slab: [1.25, 0.46], colour: TRAVERTINE, wear: 0.2 } }; // prettier-ignore

// a white drum of a planter with a dark band round it, as by every door here
const drums = (...places) => ({ thing: 'plantTub', box: { wide: 0.72, high: 0.68, foot: 0.82, belly: 0.16, band: 0x3a3c3e, of: 'stone', color: 0xecebe6, wall: 0.07 }, plant: { shape: 'ball', high: 0.34, wide: 0.6, stem: 0.02 }, places }); // prettier-ignore

const AT_75 = { number: 75, at: [-138, 572.3], turn: -0.2012, y: 39.1, buried: true },
  AT_76 = { number: 76, at: [-143.1, 519.6], turn: -0.1843, y: 30.1, buried: true };

const ANNEX = [[30.6, -31.02], [30.6, -33.1], [33.8, -33.1], [33.8, -31.02]]; // prettier-ignore
/** 75. Yurt, with the common rooms behind their own door of glass. */
export const yurt75 = middle({
  ...{ ...AT_75, deep: 8.8, porch: 11.4, isLong: true, wing: CREAMY, ink: 0x6e2320, frame: 0x33211b },
  nose: [[28.8, -8.8], [28.8, -14.8], [40, -14.8], [40, -28.6], [34.4, -28.6], [34.4, -31], [18.1, -31]], // prettier-ignore
  more: door => ({
    aprons: [{ outline: [[18.4, -31], [38.6, -31], [38.6, -34.6], [18.4, -34.6]], y: 0, surface: 'flags', colour: 0xb1aba0 }], // prettier-ignore
    flights: [steps(door, 3.6, 10)],
    porches: [{ outline: ANNEX, under: 2.62, thick: 0.16, surface: 'metal', colour: 0x25282a, piers: { places: [] } }],
    things: [
      // the glass box before the way into the common rooms
      {
        thing: 'glazedEntrance',
        front: { wide: 3.2, high: 2.6, across: 4, up: [2.15, 0.45], doors: [{ column: 1, columns: 2, high: 2.15, leaves: 2 }] },
        color: 0x1d2022,
        bars: false,
        places: [[ANNEX[0][0] + 1.6, ANNEX[1][1] + 0.05, Math.PI]],
      },
      ...[ANNEX[0][0] + 0.05, ANNEX[2][0] - 0.05].map((x, i) => ({
        thing: 'glazedEntrance',
        front: { wide: 1.9, high: 2.6, across: 1, up: [1.15, 1.45], doors: [] },
        color: 0x1d2022,
        bars: false,
        places: [[x, ANNEX[1][1] + 1, i ? Math.PI / 2 : -Math.PI / 2]],
      })),
      drums([door.right - 0.6, door.z - 0.7, 0], [door.right - 1.5, door.z - 0.7, 0]),
      { thing: 'parcelLockers', wide: 5.2, high: 2.2, places: [[15.4, -34.8, Math.PI]] },
      {
        thing: 'wallName',
        letters: { text: 'Kargomat', high: 0.2, out: 0.02, color: 0x25356f },
        y: 1.72,
        places: [[14.2, -35.45, Math.PI]],
      },
      // the white sails over the round lawn across the road
      {
        thing: 'shadeSail',
        wide: 7,
        deep: 9.4,
        high: 5.2,
        low: 3,
        y: 3.95,
        places: [
          [-3.01, 48.28, 0.2012],
          [4.04, 46.84, 0.2012 + Math.PI / 2],
        ],
      },
    ],
  }),
});

const tables = terrace(TABLES['76. Yurt'], { color: 0x8b2a24, cloth: [0xb8261f, 0xb8261f, 0xc63a2c] }); // prettier-ignore
/** 76. Yurt, with the canteen's terrace over the great lawn. */
export const yurt76 = middle({
  ...{ ...AT_76, deep: 10.2, porch: 3.6, isLong: false, wing: STONED, ink: VIOLET, frame: 0x44291f },
  nose: [[28.8, -10.2], [28.8, -15.2], [40.7, -15.2], [40.7, -29.2], [35.8, -29.2], [35.8, -36.8], [27.2, -36.8], [27.2, -31.3], [18.1, -31.3]], // prettier-ignore
  more: door => ({
    aprons: [{ outline: [[18.4, -31.4], [27.1, -31.4], [27.1, -36.9], [35.9, -36.9], [35.9, -30], [43.4, -30], [43.4, -44.4], [18.4, -44.4]], y: 0, surface: 'flags', colour: 0x8f9296 }], // prettier-ignore
    parasols: [tables.parasols],
    ramps: [{ from: [16.2, -45.6], to: [19.2, -42.6], y0: -0.6, y1: 0, width: 2.2, surface: 'flags', colour: 0xb1aba0 }],
    flights: [{ ...steps(door, 13.1, 15, 3.4) }],
    things: [
      ...tables.things,
      drums([door.right - 1.1, door.z - 0.7, 0]),
      { thing: 'doormat', wide: 1.7, deep: 2.6, cloth: 0x7d1f2c, places: [[door.doorX, door.z - 1.5, 0]] },
      {
        thing: 'wayBoard',
        rows: ['Bilka'],
        posts: 0,
        wide: 1.7,
        each: 0.55,
        high: 3.75,
        color: 0x14332f,
        places: [[31.5, -36.86, Math.PI]],
      },
    ],
  }),
});

/** The narrower bars to either side of the two. */
export const bars = [
  bar({ ...AT_75, side: 'west', fall: 1.4, z: [-15.7, -7.4], x: [-22.6, 0.3] }),
  bar({ ...AT_76, side: 'west', fall: 1.4, z: [-15.7, -7.4], x: [-22.6, 0.3] }),
  bar({ ...AT_76, side: 'east', fall: 1.4, z: [-10.2, 0], x: [28.5, 52.3] }),
];
