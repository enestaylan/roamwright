/**
 * Shelves of a library, a cart for returns and a stand for current issues. A row of volumes fits one bay. A room with a painter for goods draws the same rows as stock.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 * import { bookRun, shelfEnd, slopingRack, cartShelves } from 'roamwright/geometry/props/stack-parts.js';
 *
 * const hall = new GeometryBuilder();
 * buildThing(hall, 'bookStack', { wide: 5.4, text: 'QA 76\nQA 90' });
 * buildThing(new GeometryBuilder(), 'bookStack', { sides: 1, shelves: 4, high: 1.4, wood: 0xe4e2da }); // children's books
 * buildThing(new GeometryBuilder(), 'bookStack', { wide: 1.8, goods: 'files', run: 8, full: 1 }); // records
 * bookRun(new GeometryBuilder(), { full: 0.6 });
 * shelfEnd(new GeometryBuilder(), { text: 'A - F' });
 * slopingRack(new GeometryBuilder(), { rows: 2, high: 0.94 }); // sheet music
 * buildThing(new GeometryBuilder(), 'journalRack', { wide: 2.4 });
 * buildThing(new GeometryBuilder(), 'journalRack', { rows: 3, shows: ['plan'], full: 1 }); // maps
 * cartShelves(new GeometryBuilder(), { tiers: 2 });
 * buildThing(new GeometryBuilder(), 'bookCart', { full: 0.4 });
 * buildThing(new GeometryBuilder(), 'bookCart', { metal: 0xd0d2cf, goods: 'boxes', tiers: 2 }); // supplies
 * ```
 *
 * @level part
 * @need stacks of books or files, an end panel, sloped shelves for journals, a cart for returns
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { drawnSheet } from './drawn-sheet.js';
import { shelfGoods } from './goods-shelves.js';
import { metalBench } from './sheet-metal.js';
import { timber } from './timber.js';

const BACKS = [
  0x2f3e52, 0x5a2a2c, 0x3b4a38, 0x7a6a50, 0x23262b, 0x8c3b30, 0x4d5f73, 0xb9ad93, 0x6b4f63, 0x35606a, 0xc9c2b0, 0x9a7b3f, 0x434b54, 0x7f8f8a, 0xd9d4c6, 0x54402f,
]; // prettier-ignore
const HONEY = 0xa9753f,
  IRON = 0x2b2d30,
  PANEL = 0.03; // metres through an end panel

/** Volumes from the left of a shelf, with a space at the right for those on loan. Joint: `free`, the remaining length. */
export const bookRun = definePart(
  'bookRun',
  {
    goods: ['books'], // any kind shelfGoods takes
    colors: [BACKS],
    full: [0.85, 0, 1], // mean share occupied, varying from bay to bay
    run: [4, 1, 40], // volumes of one work
  },
  (into, own) => {
    const { fits, goods, colors, full, run, seed, detail, bone } = own,
      { wide = 0.9, deep = 0.25, high = 0.32 } = fits ?? {},
      spread = Math.min(full, 1 - full),
      length = wide * (full + spread * (2 * mulberry32(seed)() - 1)),
      start = standAt(own, [(length - wide) / 2, 0, 0]);
    if (length >= 0.06) shelfGoods(into, { at: start.at, bone, goods, colors, run, detail, wide: length, deep, high, full: 1, seed });
    return { free: standAt(own, [length / 2, 0, 0], wide - length, deep, { high }) };
  },
);

/** A wooden end panel with an optional shelf mark. Joint: `face`, at the foot of its outer face. */
export const shelfEnd = definePart('shelfEnd', { wood: [HONEY], text: [null], card: [0xf1efe6] }, (into, own) => {
  const { fits, wood, text, card, detail, seed, bone } = own,
    { wide = 0.54, high = 2.2 } = fits ?? {},
    face = standAt(own, [0, 0, PANEL], wide, undefined, { high });
  within(into, 'wood', own, builder => {
    timber(
      builder,
      [0, 0, PANEL / 2],
      [0, high, PANEL / 2],
      { wide, thick: PANEL, across: [1, 0, 0], ease: detail ? 0 : 0.006, seed },
      C(wood),
    );
  });
  if (text && detail < 2)
    drawnSheet(into, {
      ...{ wide: Math.min(0.2, wide * 0.85), high: 0.15, text, paper: card, curls: 0, over: 0.002, detail, bone, seed },
      at: standAt(own, [0, Math.min(1.5, high * 0.6), PANEL]).at,
    });
  return { face };
});

/** A stand with sloping trays and shallow lips. Joint: `places`, one for each cover, tilted with the tray. */
export const slopingRack = definePart(
  'slopingRack',
  {
    wide: [1.8, 0.4, 8, 'm'],
    high: [1.7, 0.6, 2.4, 'm'],
    deep: [0.38, 0.2, 0.7, 'm'],
    rows: [4, 1, 8],
    each: [0.28, 0.15, 0.6, 'm'],
    full: [0.85, 0, 1],
    wood: [HONEY],
    metal: [IRON],
  },
  (into, own) => {
    const { wide, high, deep, rows, each, full, wood, metal, seed, detail } = own,
      chance = mulberry32(seed),
      tall = (high - 0.12) / rows,
      many = Math.max(1, Math.floor((wide - 0.08) / each)),
      pitch = (wide - 0.08) / many,
      rise = tall * 0.94,
      run = Math.min(deep * 0.55, rise * 0.8),
      slope = new Matrix4().makeRotationX(-Math.atan2(run, rise)),
      front = deep * 0.88,
      places = [];
    within(into, 'wood', own, builder => {
      for (const side of [-1, 1]) {
        const x = (side * (wide - PANEL)) / 2;
        timber(
          builder,
          [x, 0, deep / 2],
          [x, high, deep / 2],
          { wide: deep, thick: PANEL, across: [0, 0, 1], ease: detail ? 0 : 0.006, seed },
          C(wood),
        );
      }
    });
    within(into, 'iron', own, builder => {
      const { plate, casing } = metalBench(builder, own, metal),
        x = wide / 2 - PANEL;
      casing([-x, 0, 0.03], [x, 0.1, deep - 0.03], { tone: 0.8 });
      for (let i = 0; i < rows; i++) {
        const y = 0.12 + tall * i;
        plate([0, y, front], [0, y + rise, front - run], 2 * x, 0.006, { across: [1, 0, 0] });
        casing([-x, y - 0.005, front - 0.006], [x, y, front + 0.02]);
        casing([-x, y, front + 0.016], [x, y + 0.024, front + 0.02]);
        for (let k = 0; k < many; k++) {
          if (chance() >= full) continue;
          const place = standAt(own, [(k + 0.5 - many / 2) * pitch, y, front], pitch, undefined, { high: Math.hypot(run, rise) });
          place.at.multiply(slope);
          places.push(place);
        }
      }
    });
    return { places };
  },
);

/** One issue facing out, with a printed cover that fits the tray. Joint: `face`, the centre of the cover. */
export const journalCover = definePart(
  'journalCover',
  {
    papers: [[0xf3f0e6, 0xc9d7e6, 0xe9d9a0, 0xb84a35, 0x2f5f6a, 0xd98a3a]],
    shows: [['poster', 'fields', 'land', 'words']],
  },
  (into, { at, bone, fits, papers, shows, seed, detail }) =>
    drawnSheet(into, {
      ...{ wide: Math.min(0.21, (fits?.wide ?? 0.28) * 0.92), high: Math.min(0.28, (fits?.high ?? 0.32) * 0.92), shows },
      ...{ at, bone, seed, detail, paper: papers[Math.floor(mulberry32(seed + 1)() * papers.length)], over: 0.006, curls: 0 },
    }),
);

/** Flat shelves on a rolling frame with a handle at either end. Joints: `boards` to both sides and `grips` on the handles. */
export const cartShelves = definePart(
  'cartShelves',
  {
    wide: [0.92, 0.4, 1.6, 'm'],
    deep: [0.46, 0.25, 0.8, 'm'],
    high: [0.89, 0.45, 1.4, 'm'], // from the frame, excluding the handles
    tiers: [3, 1, 4],
    metal: [0x8f2f2b],
  },
  (into, own) => {
    const { wide, deep, high, tiers, metal } = own,
      each = high / tiers,
      boards = [],
      grips = [];
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, metal);
      for (const side of [-1, 1]) {
        const x = side * (wide / 2 - 0.01),
          end = x + side * 0.05;
        casing([x - 0.01, 0, -deep / 2], [x + 0.01, high, deep / 2]);
        tube([[x, high - 0.02, -deep * 0.35], [end, high + 0.03, -deep * 0.35], [end, high + 0.03, deep * 0.35], [x, high - 0.02, deep * 0.35]], { thick: 0.022, bend: 0.03 }); // prettier-ignore
        grips.push(standAt(own, [end, high + 0.03, 0], deep * 0.5, undefined, { turn: (side * Math.PI) / 2 }));
      }
      const x = wide / 2 - 0.02;
      for (let i = 0; i < tiers; i++) {
        const y = each * i + 0.015;
        casing([-x, y - 0.015, -deep / 2], [x, y, deep / 2]);
        for (const way of [1, -1])
          boards.push(
            standAt(own, [0, y, (way * deep) / 4], wide - 0.06, deep / 2 - 0.02, { turn: way < 0 ? Math.PI : 0, high: each - 0.03 }),
          );
      }
      casing([-x, 0.015, -0.004], [x, high - each * 0.3, 0.004], { tone: 0.9 });
    });
    return { boards, grips };
  },
);
