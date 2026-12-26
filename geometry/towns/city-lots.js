/**
 * Divides a block of a street plan into the plots houses stand on: rows along every street, shoulder to shoulder, the corner houses
 * turned to both streets, a yard left in the middle where the block is deep enough; or one plot for the whole block. Worker-safe.
 *
 * @level whole
 * @module
 */

import { insetPolygon, lineCrossing, polygonArea, polygonSides } from '../../math/plane/polygon.js';

const LEAST_FRONT = 4.5; // metres: a front shorter than this is left to its neighbour
const LEAST_DEPTH = 7; // metres: a row of houses less deep is not built
const LEAST_YARD = 3.5; // metres from the back of a row to the middle of its block, or the rows stand back to back

/**
 * A plot.
 * @typedef {object} Lot
 * @property {number[][]} footprint Four corners or more, `[x, z]` in metres, counter-clockwise seen from above; the first side is the
 *   front.
 * @property {Array<'street' | 'party' | 'court'>} sides What each side looks at: a street, the neighbour's wall, or the yard behind.
 * @property {number[]} legs The street along each side, a number of the plan's `legs`, or -1.
 */

/**
 * How far inside a block its innermost point lies.
 *
 * @param {number[][]} outline The block, counter-clockwise seen from above, bulging outward everywhere.
 * @returns {number} Metres to the nearest side.
 */
export function blockDepth(outline) {
  let least = 0,
    most = Math.sqrt(Math.abs(polygonArea(outline)));
  for (let i = 0; i < 18; i++) {
    const middle = (least + most) / 2;
    if (insetPolygon(outline, middle)) least = middle;
    else most = middle;
  }
  return least;
}

// Widths that fill a length: each between the least and the most where that can be, no two alike.
function widthsOf(length, [least, most], random) {
  const count = Math.max(1, Math.round(length / ((least + most) / 2))),
    drawn = Array.from({ length: count }, () => least + (most - least) * random()),
    whole = drawn.reduce((sum, width) => sum + width, 0);
  return drawn.map(width => (width / whole) * length);
}

const moved = (side, along, inward) => [
  side.from[0] + side.way[0] * along - side.out[0] * inward,
  side.from[1] + side.way[1] * along - side.out[1] * inward,
];
// Whether an outline turns inward to the left at the corner between two sides, so that both rows want the ground behind it.
const turnsIn = (before, side) => before.way[0] * side.way[1] - before.way[1] * side.way[0] < -0.2;

function rowAlong(sides, k, legs, depth, { widths, random }) {
  const side = sides[k],
    before = sides[(k + sides.length - 1) % sides.length],
    after = sides[(k + 1) % sides.length],
    cornerBefore = turnsIn(before, side),
    cornerAfter = turnsIn(side, after),
    backAt = moved(side, 0, depth),
    afterBack = moved(after, 0, depth),
    // the row ends where the next street's row has its back; that row takes the corner
    endFront = cornerAfter ? lineCrossing(side.from, side.way, afterBack, after.way) : moved(side, side.length, 0),
    endBack = cornerAfter ? lineCrossing(backAt, side.way, afterBack, after.way) : moved(side, side.length, depth),
    startBack = cornerBefore ? lineCrossing(backAt, side.way, before.from, before.way) : backAt;
  if (!endFront || !endBack || !startBack) return [];
  const front = (endFront[0] - side.from[0]) * side.way[0] + (endFront[1] - side.from[1]) * side.way[1];
  if (front < LEAST_FRONT) return [];
  const lots = [];
  let at = 0;
  const cuts = widthsOf(front, widths, random);
  cuts.forEach((width, i) => {
    const first = i === 0,
      last = i === cuts.length - 1,
      to = last ? front : at + width;
    lots.push({
      footprint: [
        moved(side, at, 0),
        last ? endFront : moved(side, to, 0),
        last ? endBack : moved(side, to, depth),
        first ? startBack : moved(side, at, depth),
      ],
      sides: ['street', last && !cornerAfter ? 'court' : 'party', 'court', first ? (cornerBefore ? 'street' : 'court') : 'party'],
      legs: [legs[k], -1, -1, first && cornerBefore ? legs[(k + sides.length - 1) % sides.length] : -1],
    });
    at = to;
  });
  return lots.filter(({ footprint }) => polygonArea(footprint) > LEAST_FRONT * LEAST_DEPTH);
}

/**
 * Divides one block.
 *
 * @param {{ outline: number[][], legs: number[], outer: boolean }} block The block, of `planStreets`. Of the ground outside all
 *   streets (`outer`) the rows along those streets are taken.
 * @param {object} options
 * @param {() => number} options.random Gives the next number from 0 to 1.
 * @param {number[]} [options.widths=[8, 15]] The least and the most breadth of a front, metres.
 * @param {number} [options.depth=14] How deep the houses are, metres, where the block has room.
 * @param {boolean} [options.whole=false] Whether the block is one plot, for a tower or a hall that stands by itself.
 * @param {number} [options.margin=2.5] How far such a plot keeps from the pavement, metres.
 * @returns {{ lots: Lot[], yard: number[][] | null }} The plots, and the outline of the open ground behind them, if there is any.
 */
export function divideBlock({ outline, legs, outer }, { random, widths = [8, 15], depth = 14, whole = false, margin = 2.5 }) {
  if (whole && !outer) {
    const footprint = insetPolygon(outline, margin);
    if (!footprint) return { lots: [], yard: null };
    return { lots: [{ footprint, sides: outline.map(() => 'street'), legs }], yard: null };
  }
  const room = outer ? Infinity : blockDepth(outline),
    deep = room - LEAST_YARD >= depth ? depth : room - LEAST_YARD >= LEAST_DEPTH + 2 ? room - LEAST_YARD : room - 0.02;
  if (deep < LEAST_DEPTH) return { lots: [], yard: outer ? null : outline };
  const sides = polygonSides(outline),
    lots = sides.flatMap((_, k) => rowAlong(sides, k, legs, deep, { widths, random }));
  return { lots, yard: !outer && room - deep > 1 ? insetPolygon(outline, deep) : null };
}
