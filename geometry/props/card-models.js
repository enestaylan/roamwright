/**
 * A model of a house or of a whole quarter, cut from white card and glued on a board: what stands on the benches and plinths of a school of architecture.
 *
 * ```js
 * import { cardModel } from 'roamwright/geometry/props/card-models.js';
 *
 * cardModel(into, { at: top.at, shows: 'house', seed: 4 }); // storeys on posts, its roof lifted off beside it
 * cardModel(into, { wide: 0.9, deep: 0.7, shows: 'quarter', seed: 9 }); // blocks between streets, trees of wire
 * ```
 *
 * @level part
 * @need models of houses in an architect's office or a school, on a table or under glass
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';

const SHEET = 0.004, // metres a card is thick
  TREES = 0.03; // metres a small tree is high

// Storeys of card on posts, walls with openings between them, the roof beside.
function house(box, { wide, deep, random }) {
  const [broad, long] = [wide * 0.5, deep * 0.56],
    x = -wide * 0.14,
    z = -deep * 0.05,
    storeys = 2 + Math.floor(random() * 3),
    each = 0.055;
  for (let k = 0; k <= storeys; k++) {
    const back = k * 0.012 * (random() > 0.5 ? 1 : 0),
      y = k * each;
    if (k < storeys) box(x, y, z, broad - back, SHEET, long, 0);
    if (k === storeys) break;
    for (const side of [-1, 1]) {
      box(x + (side * (broad - back - SHEET)) / 2, y, z, SHEET, each, long * (side < 0 ? 0.96 : 0.45), 0.02);
      for (const u of [-0.42, -0.14, 0.14, 0.42]) box(x + u * broad, y, z + side * long * 0.46, SHEET * 1.4, each, SHEET * 1.4, 0.05);
    }
    // rooms within, by a wall or two that stop short
    for (let i = 0; i < 2; i++)
      box(x + (random() - 0.5) * broad * 0.6, y, z + (random() - 0.5) * long * 0.3, SHEET, each * 0.96, long * 0.5, 0.03);
    box(x + broad * 0.1, y, z - long * 0.48, broad * 0.62, each * 0.9, SHEET, 0.01);
  }
  box(x, storeys * each, z - long * 0.2, broad * 0.98, SHEET, long * 0.5, 0);
  box(wide * 0.33, 0, deep * 0.12, broad * 0.4, SHEET, long * 0.9, 0.01); // what is lifted off, to see within
}

// Blocks between streets, one of them the scheme, in wood.
function quarter(box, { wide, deep, random }, accent) {
  const [nx, nz] = [Math.max(3, Math.round(wide / 0.14)), Math.max(2, Math.round(deep / 0.14))],
    own = Math.floor(random() * nx * nz);
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      const [px, pz] = [((i + 0.5) / nx - 0.5) * wide * 0.92, ((k + 0.5) / nz - 0.5) * deep * 0.92],
        isOwn = i + k * nx === own,
        [w, d] = [(wide / nx) * (0.42 + 0.26 * random()), (deep / nz) * (0.42 + 0.26 * random())],
        high = isOwn ? 0.13 : 0.02 + 0.07 * random() ** 1.6;
      box(px, 0, pz, w, high, d, 0.02 * random(), isOwn ? accent : undefined);
      if (random() > 0.5) box(px + w * 0.2, high, pz, w * 0.5, 0.018, d * 0.7, 0, isOwn ? accent : undefined);
    }
}

/** A model of card on its board. Joint: `top` (over the board, for glass). */
export const cardModel = definePart(
  'cardModel',
  {
    wide: [0.6, 0.15, 3, 'm'],
    deep: [0.45, 0.12, 3, 'm'],
    shows: ['house'], // or 'quarter'
    board: [0x9c8462],
    card: [0xf1eee6],
    accent: [0xb7834f], // of the scheme among a quarter's blocks
    trees: [5, 0, 40],
    green: [0x8d9a78],
  },
  (into, own) => {
    const { wide, deep, shows, board, card, accent, trees, green, seed, detail } = own,
      random = mulberry32(seed * 131 + 7),
      thick = 0.02;
    within(into, 'cloth', own, builder => {
      const box = (x, y, z, w, high, d, down = 0, paint = card) => builder.box(x, thick + y, z, w, high, d, dim(C(paint), 1 - down));
      builder.box(0, 0, 0, wide, thick, deep, C(board));
      (shows === 'quarter' ? quarter : house)(box, { wide, deep, random }, accent);
      if (detail > 1) return;
      for (let i = 0; i < trees; i++) {
        const [x, z] = [(random() > 0.5 ? 1 : -1) * wide * (0.42 + 0.05 * random()), (random() - 0.5) * deep * 0.9];
        box(x, 0, z, 0.003, TREES * 0.5, 0.003, 0.3);
        box(x, TREES * 0.4, z, TREES * 0.7, TREES * 0.7, TREES * 0.7, 0.1 * random(), green);
      }
    });
    return { top: standAt(own, [0, thick, 0], wide, deep) };
  },
);
