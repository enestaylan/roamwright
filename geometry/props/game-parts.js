/**
 * What games are played with, on a table, a doorstep or the ground beside a fire: a board with rows of cups, in which seeds or stones are
 * counted round, and the round counters that are won and lost.
 *
 * ```js
 * const into = new GeometryBuilder();
 * const { cups, beside } = pitBoard(into, { wide: 0.7, cups: 6, sown: [4, 0, 3, 5, 1, 0] });
 * counters(into, { at: beside.at, count: 6 }); // what one has won
 * console.log(cups.length); // 12: where each cup is, for a hand to reach into
 * ```
 *
 * @level part
 * @need a board game with cups and stones, or a pile of counters or coins
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../assemble.js';
import { C } from '../primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { WOODEN } from './plank-top.js';
import { hollow, sidesFor, turned } from './turned.js';

// A seed or a pebble a metre across, flat beneath.
const PEBBLE = [[0.3, 0, 0.6], [0.5, 0.24], [0.34, 0.56], [0, 0.64]]; // prettier-ignore

/**
 * A board with rows of cups on it and a rim at its two long sides, the players on either side. Joints: `top`, the middle of its upper face;
 * `cups`, the floor of each, row by row from the left, the front row first; `beside`, the ground before its right end.
 */
export const pitBoard = definePart(
  'pitBoard',
  {
    wide: [0.7, 0.05, 6, 'm'],
    deep: [null, 0.03, 4, 'm'], // as its rows ask for, if not said
    thick: [0.035, 0.005, 0.5, 'm'],
    rows: [2, 1, 8],
    cups: [6, 1, 30], // in a row
    cup: [null, 0.01, 1, 'm'], // across one of them
    tall: [null, 0.003, 0.5, 'm'], // how high its wall stands over the board
    rim: [0.3, 0, 2], // how high the board's own is, times its thickness
    sown: [[4, 3, 0, 5]], // how many pieces lie in each cup, by turns
    sizes: [0.3, 0.02, 0.9], // a piece, times the breadth of a cup
    piece: [0x28241c],
    cupWood: [null], // the board's, paler, if not said
    ...WOODEN,
  },
  (into, own) => {
    const { wide, rows, cups: many, thick, rim, sown, sizes, piece, wood, detail, seed } = own,
      each = (wide * 0.96) / many,
      across = own.cup ?? each * 0.82,
      deep = own.deep ?? rows * across * 1.35 + thick,
      tall = own.tall ?? across * 0.24,
      apart = (deep - thick) / rows,
      cups = []; // where each stands on the board
    for (let row = 0; row < rows; row++)
      for (let i = 0; i < many; i++) cups.push([(i - (many - 1) / 2) * each, ((rows - 1) / 2 - row) * apart]);
    const color = C(own.cupWood ?? wood).map(value => value * (own.cupWood === null ? 1.5 : 1)), // the ends of the wood, worn pale by hands
      wall = across * 0.08,
      floor = thick + wall,
      stones = cups.map((_, i) => sown[i % sown.length]);
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      board([-wide / 2, thick / 2, 0], [wide / 2, thick / 2, 0], deep, thick);
      if (rim && !detail)
        for (const side of [-1, 1]) {
          const [y, z] = [thick * (1 + rim / 2), side * (deep / 2 - thick * 0.25)];
          board([-wide / 2, y, z], [wide / 2, y, z], thick * 0.5, thick * rim, { against: [[0, -1, 0]] });
        }
    });
    const chance = mulberry32(seed),
      joints = cups.map(([x, z]) => standAt(own, [x, floor, z], across - 2 * wall, across - 2 * wall));
    if (detail < 2)
      for (const [i, [x, z]] of cups.entries()) {
        const half = across / 2,
          outside = [[half * 0.93, 0, 0.7], [half, tall * 0.6], [half * 0.96, tall]]; // prettier-ignore
        within(into, 'wood', standAt(own, [x, thick, z]), builder =>
          turned(
            builder,
            hollow(outside, wall, detail),
            { sides: detail ? 10 : 14 },
            color.map(value => value * (0.9 + 0.2 * chance())),
          ),
        );
        for (let k = 0; k < stones[i]; k++) {
          const size = across * sizes * (0.85 + 0.3 * chance()),
            // one alone lies in the middle, a few side by side, and what is more than a ring of them on those
            angle = k * 2.4 + i,
            out = stones[i] > 1 ? Math.min(half - wall - size / 2, size * (k < 5 ? 0.62 : 0.3)) : 0,
            at = [x + Math.sin(angle) * out, floor + (k < 5 ? 0 : size * 0.5), z + Math.cos(angle) * out];
          pebble(into, standAt(own, at, size, size, { turn: chance() * TAU }), size, C(piece, 0.2, chance), detail);
        }
      }
    return {
      top: standAt(own, [0, thick, 0], wide, deep),
      cups: joints,
      beside: standAt(own, [wide * 0.3, 0, deep / 2 + Math.max(0.06, deep * 0.22)], wide * 0.3, deep * 0.4),
    };
  },
);

function pebble(into, stands, size, color, detail) {
  within(into, 'stone', stands, builder =>
    turned(
      builder,
      PEBBLE.map(([radius, y, bright = 1]) => [radius * size, y * size, bright]),
      { sides: detail ? 5 : 7, flat: 0.86 },
      color,
    ),
  );
}

/** Round counters or coins one on another, in a pile that was set down by hand, or in several. Joint: `top`, the last one's upper face. */
export const counters = definePart(
  'counters',
  {
    count: [6, 1, 200],
    piles: [1, 1, 20], // side by side along x, each as high as the next but for what is left over
    wide: [0.04, 0.004, 1, 'm'], // across one of them
    thick: [null, 0.0005, 0.5, 'm'], // 0.2 of that, if not said
    askew: [0.12, 0, 1, 'times'], // how far one lies out over the one under it
    color: [0xa96947],
    of: ['clay'], // the stuff: 'wood', 'iron' or 'stone' likewise
  },
  (into, own) => {
    const { count, piles, wide, askew, color, of, seed, detail } = own,
      thick = own.thick ?? wide * 0.2,
      chance = mulberry32(seed),
      high = Math.ceil(count / piles);
    let top = [0, 0, 0];
    for (let i = 0; i < count; i++) {
      const pile = Math.floor(i / high),
        up = (i % high) * thick,
        x = (pile - (piles - 1) / 2) * wide * 1.35 + (chance() - 0.5) * wide * askew,
        z = (chance() - 0.5) * wide * askew,
        half = (wide / 2) * (0.95 + 0.1 * chance()),
        soft = thick * 0.2;
      within(into, of, standAt(own, [x, up, z]), builder =>
        turned(
          builder,
          detail
            ? [[half, 0, 0.75], [half, thick], [half, thick], [0, thick]] // prettier-ignore
            : [[half - soft, 0, 0.7], [half, soft], [half, thick - soft], [half - soft, thick], [half - soft, thick], [0, thick]], // prettier-ignore
          { sides: sidesFor(half, detail) },
          C(color, 0.16, chance),
        ),
      );
      top = [x, up + thick, z];
    }
    return { top: standAt(own, top, wide, wide) };
  },
);
