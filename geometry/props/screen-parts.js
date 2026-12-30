/**
 * Screens and what is typed on: a flat screen on a foot, on a wall or on an arm, a keyboard, a mouse, a computer that opens, its case, a telephone, a
 * projector under a ceiling and the sheet it throws its picture on. A lit screen shows a page, code, a chart, a picture, a receipt or a menu of tiles.
 * It glows by itself and lights nothing.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { flatScreen } from 'roamwright/geometry/props/screen-parts.js';
 *
 * flatScreen(new GeometryBuilder(), { wide: 1.4, high: 0.8, foot: 'wall', shows: 'menu', seed: 4 }); // on a wall, its middle at the joint
 * ```
 *
 * @level part
 * @need a screen, a keyboard, a laptop, a telephone, a projector and its sheet, for an office, a school, a shop or a control room
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { BEHIND, standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { writeShared } from './shared-corners.js';
import { letterRow } from './stroke-letters.js';
import { bentRod, turnedAt } from './turned.js';

const BLACK = 0x17181a,
  GREY = 0xb9bcbd,
  OFF = 0x0c0d10, // a face that shows nothing
  PAD = 0x82868b,
  DRIVE = 0x3b3e42,
  LENS = 0x2a2b2d,
  BEAM = 0xf4f8ff,
  STEP = 0.0006, // metres from one piece to the piece it lies on
  GLOW = 0.3; // how bright a lit page is beside a flame, which the builder of what glows is made for

// The colours of what a screen shows: its ground, the bar over it, and what lies on it.
const SHOWN = {
  page: { ground: 0xf2f3f1, bar: 0x3f6a94, marks: [0x6a6f74] },
  code: { ground: 0x1f2329, bar: 0x343a42, marks: [0x8fb573, 0x9cb4d1, 0xc8ccd0, 0xd39a6a] },
  chart: { ground: 0xf6f7f8, bar: 0x3f6a94, marks: [0x3f7fb5, 0xd98a3a, 0x5a9a68] },
  picture: { ground: 0x5c86a8, marks: [0x5d7a45, 0xb9a58a] },
  menu: { ground: 0x2149c3, bar: 0xeff5ff, marks: [0x7bafff, 0x5686f5, 0x3969df] },
  till: { ground: 0xeef1f0, bar: 0x2f6b57, marks: [0x5d6468, 0x2b3034, 0xc9d6d1] }, // what was bought and its price, row by row, and a field for the sum
};

const SUM = { top: 0.72, high: 0.22 }; // the field for the sum on a till's screen, shares of its height

// Flat pieces a hair before a face that looks to +z: `[x, y, wide, high, color]` from the face's middle, later ones over earlier ones.
function flatPieces(builder, pieces, z, bright) {
  const corners = [],
    triangles = [];
  for (const [i, [x, y, wide, high, color]] of pieces.entries()) {
    const first = corners.length,
      tone = C(color).map(value => value * bright),
      depth = z + Math.min(i, 2) * STEP; // what lies on the ground lies side by side, but for the third, which may cross the second
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) corners.push([x + (sx * wide) / 2, y + (sy * high) / 2, depth, 0, 0, 1, tone]); // prettier-ignore
    triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  writeShared(builder, corners, triangles, [1, 1, 1]);
}

// What a screen shows, as pieces of a `wide` by `high` face: seen from two metres these are a page of writing, a program, a chart, a picture.
function shownOn(shows, wide, high, seed, detail) {
  const chance = mulberry32(seed),
    colors = SHOWN[shows];
  if (!colors) throw new Error(`A screen shows no "${shows}". It is one of page, code, chart, picture, menu, till, dark.`);
  const { ground, bar, marks } = colors,
    pieces = [[0, 0, wide, high, ground]];
  if (detail > 1) return pieces;
  const [left, top] = [-wide / 2, high / 2],
    put = (x, y, w, h, color) => pieces.push([left + (x + w / 2) * wide, top - (y + h / 2) * high, w * wide, h * high, color]);
  if (shows === 'picture') {
    put(0, 0.55 + 0.1 * chance(), 1, 0.45, marks[0]);
    put(0.1 + 0.4 * chance(), 0.3, 0.3, 0.35, marks[1]);
    return pieces;
  }
  if (shows === 'menu') {
    // The selected tile grows towards the title and has a short underline.
    const selected = Math.floor(chance() * 5);
    put(0.08, 0.16, 0.21, 0.035, bar);
    for (let i = 0; i < 5; i++) {
      const x = 0.08 + i * 0.17;
      if (i === selected) {
        put(x - 0.008, 0.29, 0.166, 0.32, bar);
        put(x, 0.66, 0.1, 0.02, bar);
      } else put(x, 0.32, 0.15, 0.29, marks[i % marks.length]);
    }
    return pieces;
  }
  if (shows === 'till') {
    const rows = 7,
      sold = 4 + Math.floor(chance() * (rows - 3));
    put(0, 0, 1, 0.09, bar);
    for (let i = 0; i < sold; i++) {
      const y = 0.15 + (i * 0.52) / rows,
        price = 0.1 + 0.05 * Math.floor(chance() * 2);
      put(0.06, y, 0.25 + 0.3 * chance(), 0.032, marks[0]);
      put(0.94 - price, y, price, 0.032, marks[1]);
    }
    put(0.04, SUM.top, 0.92, SUM.high, marks[2]);
    return pieces;
  }
  put(0, 0, 1, 0.06, bar);
  if (shows === 'chart') {
    const bars = 5 + Math.floor(chance() * 4);
    for (let i = 0; i < bars; i++) {
      const tall = 0.15 + 0.5 * chance();
      put(0.1 + (i * 0.8) / bars, 0.88 - tall, 0.55 / bars, tall, marks[i % marks.length]);
    }
    return pieces;
  }
  const lines = detail ? 5 : 13;
  for (let i = 0; i < lines; i++) {
    const indent = shows === 'code' ? 0.05 * Math.floor(chance() * 4) : 0;
    if (chance() < 0.14) continue;
    put(0.07 + indent, 0.13 + (i * 0.8) / lines, 0.25 + 0.5 * chance(), 0.3 / lines, marks[shows === 'code' ? Math.floor(chance() * marks.length) : 0]); // prettier-ignore
  }
  return pieces;
}

const screenWords = {
  shows: ['page'], // or 'code', 'chart', 'picture', 'menu', 'till', 'dark' for one that is off
  bright: [1, 0, 6], // how strongly it glows
};

/**
 * The face of a screen, lit or dark, for a part with a screen of its own: as bright as every other screen, and no brighter than a lamp.
 *
 * @param {object} into The builders. @param {{ shows: string, bright?: number, seed: number, detail: number, at?: Matrix4 }} own What the part was told, `at` the frame of the face's middle, from which it looks to +z.
 * @param {number} wide @param {number} high Metres. @param {number} [z=0] How far before that frame it lies.
 */
export function screenFace(into, own, wide, high, z = 0) {
  if (own.shows === 'dark') within(into, 'polished', own, builder => flatPieces(builder, [[0, 0, wide, high, OFF]], z, 1));
  else
    within(into, 'glow', own, builder =>
      flatPieces(builder, shownOn(own.shows, wide, high, own.seed, own.detail), z, GLOW * (own.bright ?? 1)),
    );
  if (own.shows === 'till' && own.detail < 2) {
    const cents = Math.floor(mulberry32(own.seed + 5)() * 30000) + 900,
      size = high * SUM.high * 0.55,
      foot = standAt(own, [wide * 0.42, high * (0.5 - SUM.top - SUM.high / 2) - size / 2, z + STEP * 3]);
    letterRow(into, { at: foot.at, bone: own.bone, text: `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`, high: size, fit: wide * 0.8, align: 'right', color: SHOWN.till.marks[1] }); // prettier-ignore
  }
}

/**
 * A flat screen: on a foot that stands on a desk, on a wall (its joint is in the wall, behind its middle), or by itself, for an arm to hold. Joints:
 * `face`, the middle of what it shows.
 */
export const flatScreen = definePart(
  'flatScreen',
  {
    wide: [0.54, 0.05, 12, 'm'],
    high: [0.32, 0.04, 7, 'm'],
    thick: [0.022, 0.004, 0.4, 'm'],
    rim: [0.012, 0, 0.2, 'm'],
    foot: ['stand'], // or 'wall', 'none'
    rise: [0.12, 0, 1, 'm'], // from the desk to its lower edge
    tilt: [0.08, -0.6, 0.6, 'radians'], // its top leans back by
    ...screenWords,
    of: ['polished'],
    color: [BLACK],
  },
  (into, own) => {
    const { wide, high, thick, rim, foot, rise, tilt, of, color, detail } = own,
      stands = foot === 'stand',
      hung = standAt(own, [0, stands ? rise + high / 2 : 0, foot === 'wall' ? thick / 2 + 0.03 : 0]);
    hung.at.multiply(new Matrix4().makeRotationX(foot === 'wall' ? 0 : -tilt));
    const placed = { ...own, at: hung.at };
    within(into, of, placed, builder =>
      metalBench(builder, own, color).casing([-wide / 2, -high / 2, -thick / 2], [wide / 2, high / 2, thick / 2]),
    );
    screenFace(into, placed, wide - rim * 2, high - rim * 2, thick / 2 + 0.0008);
    if (foot !== 'none')
      within(into, of, own, builder => {
        const { casing, plate } = metalBench(builder, own, color);
        if (foot === 'wall') return casing([-wide * 0.2, -high * 0.2, 0], [wide * 0.2, high * 0.2, 0.03], { against: BEHIND });
        plate([0, 0.006, -0.05], [0, rise + high * 0.45, -0.03], 0.045, 0.016);
        if (detail < 2) casing([-0.12, 0, -0.13], [0.12, 0.011, 0.07]);
      });
    return { face: standAt(placed, [0, 0, thick / 2]) };
  },
);

/** A keyboard, its keys in rows, a little higher at the back. Joint: `keys`, the middle of them, where hands lie. */
export const keyPad = definePart(
  'keyPad',
  {
    wide: [0.44, 0.05, 2, 'm'],
    deep: [0.14, 0.03, 1, 'm'],
    rows: [5, 1, 12],
    across: [15, 1, 60],
    slope: [0.06, 0, 0.6, 'radians'],
    of: ['polished'],
    color: [BLACK],
    key: [0x303236],
  },
  (into, own) => {
    const { wide, deep, rows, across, slope, of, color, key, detail } = own,
      tipped = standAt(own, [0, 0, deep / 2]);
    tipped.at.multiply(new Matrix4().makeRotationX(slope));
    within(into, of, { ...own, at: tipped.at }, builder => {
      metalBench(builder, own, color).casing([-wide / 2, 0, -deep], [wide / 2, 0.012, 0]);
      if (detail > 1) return;
      const { casing } = metalBench(builder, { ...own, detail: 2 }, key),
        [w, d] = [(wide - 0.02) / across, (deep - 0.02) / rows],
        cap = { against: [[0, -1, 0]] };
      for (let row = 0; row < rows; row++) {
        const z = -0.01 - (row + 0.5) * d;
        // from across a room a row is one strip; near by the lowest has its long key in the middle
        const caps = detail ? [[0, across]] : row ? Array.from({ length: across }, (_, i) => [i, 1]) : longKeyed(across);
        for (const [from, many] of caps) {
          const x = -wide / 2 + 0.01 + (from + many / 2) * w;
          casing([x - (many * w) / 2 + 0.0012, 0.012, z - d / 2 + 0.0012], [x + (many * w) / 2 - 0.0012, 0.0165, z + d / 2 - 0.0012], cap);
        }
      }
    });
    return { keys: standAt(own, [0, 0.017 + deep * 0.5 * slope, 0], wide, deep) };
  },
);

// The lowest row of a keyboard: single keys either side of one that takes the middle of it.
function longKeyed(across) {
  const long = across > 6 ? Math.round(across * 0.42) : 1,
    before = Math.floor((across - long) / 2),
    caps = [];
  for (let i = 0; i < before; i++) caps.push([i, 1]);
  caps.push([before, long]);
  for (let i = before + long; i < across; i++) caps.push([i, 1]);
  return caps;
}

/** A computer that opens like a book: its lid with the screen and its lower half with the keys. Joint: `keys`. */
export const laptopBody = definePart(
  'laptopBody',
  {
    wide: [0.32, 0.1, 1, 'm'],
    deep: [0.22, 0.08, 0.7, 'm'],
    thick: [0.014, 0.004, 0.1, 'm'],
    open: [1.95, 0, 3.1, 'radians'], // 0 is shut
    ...screenWords,
    of: ['polished'],
    color: [0x9a9ea3],
    key: [0x26282b],
  },
  (into, own) => {
    const { wide, deep, thick, open, of, color, key, detail } = own,
      isShut = open < 0.05,
      hinge = standAt(own, [0, thick, -deep / 2]);
    hinge.at.multiply(new Matrix4().makeRotationX(-open)); // laid shut it reaches forward over the keys
    within(into, of, own, builder => {
      metalBench(builder, own, color).casing([-wide / 2, 0, -deep / 2], [wide / 2, thick, deep / 2]);
      if (!isShut && detail < 2)
        flatLying(builder, [[0, -deep * 0.12, wide * 0.88, deep * 0.44, key], [0, deep * 0.28, wide * 0.36, deep * 0.28, PAD]], thick + 0.0006); // prettier-ignore
    });
    const lid = { ...own, at: hinge.at };
    within(into, of, lid, builder => metalBench(builder, own, color).casing([-wide / 2, 0, 0], [wide / 2, thick * 0.55, deep]));
    if (!isShut) {
      // its inner face looks down when it is shut: turned so that what it shows stands upright once it is open
      const shown = standAt(lid, [0, 0, deep / 2]);
      shown.at.multiply(new Matrix4().makeRotationX(Math.PI / 2));
      screenFace(into, { ...own, at: shown.at }, wide - 0.018, deep - 0.024, 0.0008);
    }
    return { keys: standAt(own, [0, thick, 0], wide, deep), top: standAt(own, [0, thick * 1.6, 0], wide, deep) };
  },
);

// Flat pieces that lie on a top: `[x, z, wide, deep, color]`.
function flatLying(builder, pieces, y) {
  const corners = [],
    triangles = [];
  for (const [i, [x, z, wide, deep, color]] of pieces.entries()) {
    const first = corners.length;
    for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) corners.push([x + (sx * wide) / 2, y + Math.min(i, 2) * STEP, z + (sz * deep) / 2, 0, 1, 0, C(color)]); // prettier-ignore
    triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  writeShared(builder, corners, triangles, [1, 1, 1]);
}

/** A computer's case, on the floor or a shelf: its front with a drive, a button and a small light, slots in its side. Joint: `top`. */
export const towerCase = definePart(
  'towerCase',
  {
    wide: [0.18, 0.03, 1, 'm'],
    deep: [0.4, 0.05, 1.5, 'm'],
    high: [0.4, 0.05, 2.4, 'm'],
    bays: [1, 0, 40], // drives and other faces across its front, from the top down
    lamp: [0x59c27a], // the small light's colour; null for one that is off
    of: ['iron'],
    color: [0x232528],
  },
  (into, own) => {
    const { wide, deep, high, bays, lamp, of, color, detail } = own,
      z = deep / 2;
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-wide / 2, 0.01, -z], [wide / 2, high, z]);
      if (detail) return;
      const { casing: faced } = metalBench(builder, own, DRIVE);
      for (let i = 0; i < bays; i++) faced([-wide * 0.4, high - 0.07 - i * 0.05, z], [wide * 0.4, high - 0.032 - i * 0.05, z + 0.003], { against: BEHIND }); // prettier-ignore
    });
    if (lamp !== null && !detail)
      within(into, 'glow', own, builder =>
        flatPieces(builder, [[wide * 0.3, high - 0.1 - bays * 0.05, 0.006, 0.006, lamp]], z + 0.0008, 1),
      );
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** A mouse and the pad it lies on. Joint: `back`, where a palm rests. */
export const mouseOnPad = definePart(
  'mouseOnPad',
  { pad: [0.22, 0, 0.6, 'm'], of: ['polished'], color: [BLACK], cloth: [0x2c3a4c] },
  (into, own) => {
    const { pad, of, color, cloth, detail } = own,
      lying = own.at?.clone() ?? new Matrix4();
    if (pad)
      within(into, 'cloth', own, builder =>
        metalBench(builder, own, cloth).casing([-pad / 2, 0, -pad * 0.42], [pad / 2, 0.003, pad * 0.42]),
      );
    const low = pad ? 0.003 : 0;
    within(into, of, own, builder =>
      turnedAt(
        builder,
        new Matrix4().makeTranslation(0, low, 0),
        [[0.03, 0], [0.032, 0.008], [0.028, 0.02], [0.016, 0.031], [0, 0.034]], // prettier-ignore
        { sides: detail ? 6 : 12, flat: 1.75 },
        C(color),
      ),
    );
    return { back: standAt({ at: lying }, [0, low + 0.034, 0]) };
  },
);

/**
 * A desk telephone or, with `wall`, a call box whose back is centred at the joint and whose armoured cord hangs below.
 * With `off` the receiver lies beside the set or hangs by the cord. `wide` sizes the case, `color` the finish, `key` the buttons.
 */
export const deskTelephone = definePart(
  'deskTelephone',
  { wide: [0.19, 0.05, 0.6, 'm'], wall: [false], off: [false], of: ['polished'], color: [0x2b2d30], key: [0xd2d4d3] },
  (into, own) => {
    const { wide, wall, off, of, color, key, detail } = own,
      deep = wide * (wall ? 1.45 : 1.05),
      back = wall ? standAt(own, [0, 0, 0]) : own,
      foot = wall ? wide * 0.48 : 0.018;
    // The keys and receiver lie in the same plane on either mounting.
    if (wall) back.at.multiply(new Matrix4().makeRotationX(Math.PI / 2));
    const face = standAt(back, [0, wall ? foot : 0, deep / 2]);
    if (!wall) face.at.multiply(new Matrix4().makeRotationX(0.22));
    within(into, of, back, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-wide / 2, 0, -deep / 2], [wide / 2, foot, deep / 2]);
    });
    within(into, of, face, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      casing([-wide / 2, wall ? 0 : 0.004, -deep], [wide / 2, 0.036, 0]);
      if (!detail) {
        const keys = metalBench(builder, { ...own, detail: 2 }, key).casing;
        for (let i = 0; i < 12; i++) {
          const [x, z] = [(0.05 + (i % 3) * 0.13) * wide, -deep * (0.18 + Math.floor(i / 3) * 0.13)];
          keys([x, 0.036, z - 0.006], [x + wide * 0.09, 0.0405, z + 0.006], { against: [[0, -1, 0]] });
        }
      }
      const grip = -wide * 0.27,
        long = wall ? Math.min(deep * 0.9, 0.23) : deep * 0.96,
        centre = wall ? (off ? wide + long / 2 : -deep * 0.54) : -deep / 2;
      if (wall) {
        casing([-wide * 0.5, 0, -deep - 0.014], [wide * 0.5, 0.105, -deep]);
        const hook = -deep * 0.54 - long / 2 + 0.02,
          end = centre + (off ? -1 : 1) * (long / 2 - 0.02);
        casing([grip - 0.023, 0.036, hook - 0.013], [grip + 0.023, 0.052, hook + 0.013]);
        tube(
          [
            [wide * 0.23, 0.012, 0],
            [wide * 0.23, 0.012, wide * 0.7],
            [grip, 0.048, off ? wide * 0.84 : wide * 0.7],
            [grip, 0.048, end],
          ],
          { thick: 0.01, bend: wide * 0.19, tone: 0.32, sunk: true },
        );
      }
      if (!off || wall) receiver(builder, new Matrix4().makeTranslation(grip, 0.036, centre), long, C(color), detail);
    });
    if (off && !wall) within(into, of, own, builder => receiver(builder, new Matrix4().makeRotationY(0.5).setPosition(-wide, 0, 0), deep * 0.96, C(color), detail)); // prettier-ignore
    return { top: wall ? standAt(own, [0, deep / 2 + 0.014, foot / 2], wide, foot) : standAt(own, [0, 0.05, 0], wide, deep) };
  },
);

// A receiver that lies with its two ends down, along z.
function receiver(builder, place, long, color, detail) {
  const points = [[0, 0.012, -long / 2 + 0.02], [0, 0.034, -long * 0.25], [0, 0.034, long * 0.25], [0, 0.012, long / 2 - 0.02]], // prettier-ignore
    laid = points.map(([x, y, z]) => {
      const e = place.elements;
      return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
    });
  bentRod(builder, laid, { thick: 0.024, wide: 0.036, sides: detail ? 4 : 8 }, color);
}

/** A projector, standing or hung under a ceiling on its pole. `drop` is the pole's length, 0 for one that stands. */
export const projectorBody = definePart(
  'projectorBody',
  {
    wide: [0.34, 0.1, 1.4, 'm'],
    drop: [0, 0, 6, 'm'], // the pole on it that it hangs by
    hung: [false], // its joint is on the ceiling, at the pole's end, and not under it
    lit: [false],
    of: ['polished'],
    color: [0xdedfdc],
  },
  (into, told) => {
    const { wide, drop, hung, lit, of, color, detail } = told,
      deep = wide * 0.78,
      high = wide * 0.32,
      own = hung ? { ...told, at: standAt(told, [0, -high - drop, 0]).at } : told,
      lens = [wide * 0.22, high * 0.5, deep / 2];
    within(into, of, own, builder => metalBench(builder, own, color).casing([-wide / 2, 0, -deep / 2], [wide / 2, high, deep / 2]));
    within(into, 'iron', own, builder => {
      const ahead = new Matrix4().makeRotationX(Math.PI / 2).setPosition(...lens);
      turnedAt(builder, ahead, [[0.036, 0], [0.036, 0.022], [0.028, 0.024], [0.026, 0.004], [0, 0.004]], { sides: detail ? 8 : 14 }, C(LENS)); // prettier-ignore
      if (drop) turnedAt(builder, [0, high, 0], [[0.05, 0], [0.05, 0.008], [0.014, 0.01], [0.014, drop - 0.012], [0.055, drop - 0.01], [0.055, drop]], { sides: 8 }, C(GREY)); // prettier-ignore
    });
    if (lit) within(into, 'glow', own, builder => flatPieces(builder, [[lens[0], lens[1], 0.036, 0.036, BEAM]], lens[2] + 0.0055, 1));
    return { lens: standAt(own, lens), top: standAt(own, [0, high + drop, 0]) };
  },
);

/**
 * A sheet that rolls down before a wall out of its case, for a picture to be thrown on. Its joint is in the wall at the floor. With `shows` it carries a
 * picture. Joint: `face`.
 */
export const rollSheet = definePart(
  'rollSheet',
  {
    wide: [2.4, 0.3, 20, 'm'],
    high: [1.6, 0.2, 14, 'm'],
    from: [1, 0, 10, 'm'], // its lower edge, over the floor
    off: [0.12, 0.02, 3, 'm'], // before the wall
    down: [1, 0, 1], // how far it is let down
    ...screenWords,
    shows: ['dark'], // no picture: the bare sheet
    cloth: [0xeeeeea],
    color: [0xe2e2de],
  },
  (into, own) => {
    const { wide, high, from, off, down, shows, bright, cloth, color, seed, detail } = own,
      top = from + high,
      low = top - high * down,
      middle = standAt(own, [0, (top + low) / 2, off]);
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-wide / 2 - 0.06, top, off - 0.05], [wide / 2 + 0.06, top + 0.1, off + 0.05]);
      if (down) casing([-wide / 2, low - 0.03, off - 0.012], [wide / 2, low, off + 0.012], { tone: 0.8 });
      for (const s of [-1, 1])
        casing([s * wide * 0.4 - 0.02, top + 0.02, 0], [s * wide * 0.4 + 0.02, top + 0.06, off - 0.05], { against: BEHIND });
    });
    if (down) {
      const tall = top - low;
      within(into, 'cloth', middle, builder => metalBench(builder, { seed, detail: 2 }, cloth).casing([-wide / 2, -tall / 2, -0.001], [wide / 2, tall / 2, 0.001])); // prettier-ignore
      if (shows !== 'dark' && down > 0.9)
        within(into, 'glow', middle, builder =>
          flatPieces(builder, shownOn(shows, wide * 0.94, tall * 0.92, seed, detail), 0.003, GLOW * 0.7 * bright),
        );
    }
    return { face: middle };
  },
);
