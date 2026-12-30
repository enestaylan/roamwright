/**
 * The tables of a coffee house set out: chairs round each, not one as straight as the next and here and there one short, and on some of them what people left. As rows of
 * things, for a room's `things`, for what stands `around` a house, or for `furnishRows`.
 *
 * ```js
 * import { cafeTables, tableWithChairs } from 'roamwright/geometry/rooms/cafe-tables.js';
 *
 * const things = cafeTables({ places: [[2, 1], [4.4, 1.3]], paints: [0xc8452f, 0x3f7f8c], bears: [['teaGlass', 2], ['laptop', 0.5]], seed: 3 });
 * const oneByOne = tableWithChairs([2, 1], { wide: 1.2, deep: 0.7, turn: 0.3, table: { thing: 'slatTable' }, chair: { thing: 'wovenChair' } }); // where the plan has each
 * ```
 *
 * @level part
 * @need a cafe's terrace, a canteen or a garden with tables and chairs that somebody has sat at
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';

const SHORT = 0.3, // in what share of the places at a table no chair stands
  ASKEW = 0.3; // radians a chair is turned at most from its table

// The chair circle follows the diameter. A roundTable otherwise keeps its usual depth and becomes an oval.
const tableDepth = (thing, wide, deep) => {
  if (deep !== undefined) return { deep };
  return thing === 'roundTable' ? { deep: wide } : {};
};

/**
 * @param {object} o
 * @param {number[][]} o.places Where the tables stand, `[x, z]`, metres.
 * @param {number} [o.y=0] The floor's height. @param {string} [o.table='roundTable'] @param {number} [o.wide=0.8] The table's breadth. @param {number} [o.high=0.76] Its top's height.
 * @param {string} [o.chair='chair'] @param {number[]} [o.paints] The chairs' colours, dealt out; without them, the chair's own.
 * @param {number} [o.off=0.16] Metres from the table's edge to the middle of a chair drawn up to it: 0.4 for a deep one with arms.
 * @param {number} [o.each=4] How many chairs a table has at most; two at least.
 * @param {[string, number, object?][]} [o.bears=[]] What stands on the tables: a thing, how many of it a table has on the average, and its words.
 * @param {number} [o.seed=1]
 * @returns {{ thing: string, places: number[][] }[]} Rows of things.
 */
export function cafeTables({
  places,
  y = 0,
  table = 'roundTable',
  wide = 0.8,
  high = 0.76,
  chair = 'chair',
  paints = [null],
  off: least = 0.16,
  each = 4,
  bears = [],
  seed = 1,
}) {
  const chance = mulberry32(seed),
    chairs = places.flatMap(([x, z]) => {
      const first = chance() * Math.PI * 2;
      return Array.from({ length: each }, (_, i) => first + (i * Math.PI * 2) / each)
        .filter((_, i) => i < 2 || chance() > SHORT)
        .map(turn => {
          const off = wide / 2 + least + 0.14 * chance(); // drawn up to it, or left as one rose
          return {
            paint: paints[Math.floor(chance() * paints.length)],
            place: [x - Math.sin(turn) * off, z - Math.cos(turn) * off, turn + (chance() - 0.5) * 2 * ASKEW],
          };
        });
    });
  return [
    { thing: table, wide, ...tableDepth(table, wide), high, y, places: places.map(([x, z]) => [x, z, 0]) },
    ...paints.map(paint => ({
      thing: chair,
      ...(paint !== null && { wood: paint }),
      y,
      places: chairs.filter(one => one.paint === paint).map(({ place }) => place),
    })),
    ...bears.map(([thing, many, told]) => ({
      ...{ thing, y: y + high, ...told },
      places: places.flatMap(([x, z]) =>
        Array.from({ length: Math.floor(many + chance()) }, () => {
          const [turn, off] = [chance() * Math.PI * 2, wide * (0.12 + 0.2 * chance())];
          return [x + Math.sin(turn) * off, z + Math.cos(turn) * off, chance() * Math.PI * 2];
        }),
      ),
    })),
  ].filter(row => row.places.length);
}

const SIDES = [0, Math.PI, Math.PI / 2, -Math.PI / 2]; // of a square table, those across from each other first

/**
 * One table where a plan has it, with its chairs drawn up to it, none quite as straight as the next.
 *
 * @param {number[]} at `[x, z]`, metres.
 * @param {object} [o]
 * @param {number} [o.wide=0.8] The table's breadth. @param {number} [o.deep] And its depth, of one with four sides; a round one has none, and its chairs evenly about it.
 * @param {number} [o.chairs=3] @param {number} [o.turn=0] Radians.
 * @param {number} [o.apart=0.24] Metres from the table's edge to the middle of a chair.
 * @param {{ thing: string }} [o.table] The row of the table without its places. @param {{ thing: string }} [o.chair] And that of a chair.
 * @param {{ thing: string, y: number }[]} [o.bears=[]] What stands on it, each a little off its middle.
 * @returns {{ thing: string, places: number[][] }[]} Rows of things: the table, its chairs, and what it bears. Each place of a chair looks at the table.
 */
export function tableWithChairs(
  [x, z],
  { wide = 0.8, deep, chairs = 3, turn = 0, apart = 0.24, table = { thing: 'roundTable' }, chair = { thing: 'chair' }, bears = [] } = {},
) {
  const isRound = deep === undefined,
    places = Array.from({ length: isRound ? chairs : Math.min(chairs, SIDES.length) }, (_, i) => {
      const angle = turn + (isRound ? (i * 2 * Math.PI) / chairs : SIDES[i]),
        half = (isRound || i > 1 ? wide : deep) / 2,
        far = half + apart + 0.05 * Math.sin(i * 7 + x);
      return [x + Math.sin(angle) * far, z + Math.cos(angle) * far, angle + Math.PI + 0.14 * Math.sin(i * 5 + z)];
    });
  return [
    { ...table, wide, ...tableDepth(table.thing, wide, deep), places: [[x, z, turn]] },
    { ...chair, places },
    ...bears.map((thing, i) => ({
      ...thing,
      places: [[x + 0.2 * wide * Math.cos(i * 2.4 - 0.6), z + 0.2 * wide * Math.sin(i * 2.4 - 0.6)]],
    })),
  ];
}
