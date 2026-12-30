/**
 * Two small things by a place where people sit down and read or are quiet: a low rest of two crossed boards that holds an open book, and a row of
 * pegs with strings of beads.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { beadRow, bookRest } from 'roamwright/geometry/props/reading-rest.js';
 *
 * const into = new GeometryBuilder();
 * const { book } = bookRest(into, { high: 0.3 }); // an open book lies at `book`
 * bookRest(into, { wide: 0.6, deep: 0.4, high: 1.05 }); // for one who stands and sings
 * beadRow(into, { strings: 9 }); // its back at the wall
 * ```
 *
 * @level part
 * @need a folding rest for a book, or strings of beads on pegs
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { joinersBench, standAt, within } from './craft.js';
import { WOODEN } from './plank-top.js';
import { bentRod, turned } from './turned.js';

/** Two boards that go through one another, with a V above for the book and four feet below. Its front, where the reader is, to +z. Joint: `book`. */
export const bookRest = definePart(
  'bookRest',
  {
    wide: [0.42, 0.1, 2, 'm'], // from edge to edge of the V
    deep: [0.24, 0.05, 1.2, 'm'],
    high: [0.3, 0.08, 1.6, 'm'],
    cross: [0.55, 0.2, 0.9], // how high up the boards go through one another
    thick: [0.014, 0.004, 0.08, 'm'],
    ...WOODEN,
  },
  (into, own) => {
    const { wide, deep, high, cross, thick, wood, detail } = own,
      foot = Math.min(wide * 0.36, 0.3),
      knot = high * cross;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (const way of [-1, 1]) {
        board([0, knot, 0], [way * (wide / 2), high, 0], deep, thick, { across: [0, 0, 1] });
        // below the knot each board is cut out to two feet
        const low = [way * foot, 0];
        if (detail > 1) board([0, knot, 0], [...low, 0], deep, thick, { across: [0, 0, 1] });
        else {
          const at = 0.3 * knot;
          board([0, knot, 0], [way * foot * 0.7, at, 0], deep, thick, { across: [0, 0, 1], tone: 0.92 });
          for (const side of [-1, 1])
            board([way * foot * 0.7, at, side * deep * 0.36], [...low, side * deep * 0.36], deep * 0.28, thick, {
              across: [0, 0, 1],
              tone: 0.92,
            });
        }
      }
    });
    // an open book lies in the V a little over its valley
    return { book: standAt(own, [0, knot + (high - knot) * 0.55, 0], wide * 0.9, deep) };
  },
);

/** A board with pegs and a string of beads on each, some with a second one: its back at the wall, its joint at the board's middle. Joint: `pegs`. */
export const beadRow = definePart(
  'beadRow',
  {
    strings: [7, 1, 60],
    each: [0.075, 0.03, 0.5, 'm'], // between two pegs
    long: [0.24, 0.05, 1.2, 'm'], // how far a string hangs
    bead: [0.011, 0.004, 0.08, 'm'], // the breadth of a bead
    colors: [[0x6b3f22, 0x2b2320, 0x9a5b2c, 0xd9cfb8, 0x3f5a4c]],
    ...WOODEN,
  },
  (into, own) => {
    const { strings, each, long, bead, colors, wood, seed, detail } = own,
      wide = strings * each,
      chance = mulberry32(seed + 7),
      pegs = Array.from({ length: strings }, (_, i) => (i + 0.5) * each - wide / 2);
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      board([-wide / 2 - 0.03, 0, 0.009], [wide / 2 + 0.03, 0, 0.009], 0.07, 0.018, { across: [0, 1, 0] });
      for (const x of pegs) board([x, 0, 0.018], [x, 0.008, 0.07], 0.012, 0.012, { across: [1, 0, 0] });
    });
    within(into, 'cloth', own, builder => {
      for (const x of pegs) {
        const tint = C(colors[Math.floor(chance() * colors.length)]),
          reach = long * (0.86 + 0.28 * chance()),
          half = Math.min(each * 0.36, reach * 0.24),
          z = 0.046,
          count = detail ? 10 : Math.max(8, Math.round((reach * 2) / bead)),
          // up one side, over the peg and down the other to where the ends are tied
          line = Array.from({ length: count }, (_, i) => {
            const turn = (i / count) * TAU,
              down = (1 - Math.cos(turn)) / 2;
            return [x + Math.sin(turn) * half * (0.55 + 0.45 * down), 0.008 - down * reach, z];
          });
        if (detail) bentRod(builder, line, { thick: bead, across: [0, 0, 1], sides: 3, closed: true }, tint);
        else
          for (const at of line)
            turned(builder, [[0, -bead / 2], [bead / 2, 0], [0, bead / 2]], { sides: 5, at }, tint); // prettier-ignore
        const end = 0.008 - reach;
        turned(builder, [[0, end - 0.06], [0.009, end - 0.056], [0.005, end - 0.02], [0.006, end], [0, end + 0.004]], { sides: detail ? 4 : 6, at: [x, 0, z] }, tint); // prettier-ignore
      }
    });
    return { pegs: pegs.map(x => standAt(own, [x, 0, 0.05])) };
  },
);
