/**
 * The trees of a title's picture, each kind a silhouette in two greens, its light from the left: `round`, `broad`, `oval`, `cypress`, `poplar`
 * and `pine`.
 *
 * @level page
 * @module
 */
import { between, pick, rect, round, shape } from './title-shapes.js';

const CROWNS = {
  round({ pen, rng }, x, y, high, [dark, bright]) {
    rect(pen, [x - high * 0.03, y - high * 0.4, high * 0.06, high * 0.42], dark);
    const heaps = Array.from({ length: 9 }, () => [
      (rng() - 0.5) * high * 0.5,
      -high * (0.42 + rng() * 0.38),
      high * (0.15 + rng() * 0.09),
    ]);
    for (const [across, up, wide] of heaps) round(pen, [x + across, y + up, wide, wide * 0.92], dark);
    for (const [across, up, wide] of heaps) round(pen, [x + across - wide * 0.24, y + up - wide * 0.24, wide * 0.62, wide * 0.56], bright);
  },
  // a wide crown in two storeys on a trunk that forks
  broad({ pen, rng }, x, y, high, [dark, bright]) {
    shape(pen, [[x - high * 0.035, y], [x - high * 0.02, y - high * 0.4], [x + high * 0.02, y - high * 0.4], [x + high * 0.035, y]], dark); // prettier-ignore
    for (const way of [-1, 1]) shape(pen, [[x - high * 0.018, y - high * 0.3], [x + way * high * 0.24, y - high * 0.62], [x + high * 0.018, y - high * 0.36]], dark); // prettier-ignore
    const lean = (rng() - 0.5) * 0.12,
      storeys = [[-0.2, 0.6, 0.24, 0.14], [0.2, 0.63, 0.25, 0.14], [lean, 0.8, 0.27, 0.17]]; // prettier-ignore
    for (const [across, up, wide, deep] of storeys) round(pen, [x + across * high, y - up * high, wide * high, deep * high], dark);
    for (const [across, up, wide, deep] of storeys)
      round(pen, [x + (across - 0.05) * high, y - (up + 0.035) * high, wide * high * 0.78, deep * high * 0.62], bright);
  },
  // an egg that stands on a short trunk, its light on one side
  oval({ pen, rng }, x, y, high, [dark, bright]) {
    const wide = high * (0.22 + rng() * 0.05);
    rect(pen, [x - high * 0.024, y - high * 0.26, high * 0.048, high * 0.27], dark);
    round(pen, [x, y - high * 0.6, wide, high * 0.4], dark);
    round(pen, [x - wide * 0.26, y - high * 0.64, wide * 0.6, high * 0.31], bright);
    for (const [across, up] of [[0.42, 0.52], [0.1, 0.36], [0.5, 0.72]]) round(pen, [x + wide * across, y - high * up, wide * 0.24, high * 0.045], bright); // prettier-ignore
  },
  cypress({ pen }, x, y, high, [dark, bright]) {
    const leaf = (wide, shift, colour) => {
      pen.fillStyle = colour;
      pen.beginPath();
      pen.moveTo(x + shift, y - high);
      pen.quadraticCurveTo(x + shift + wide, y - high * 0.35, x + shift + wide * 0.4, y);
      pen.lineTo(x + shift - wide * 0.4, y);
      pen.quadraticCurveTo(x + shift - wide, y - high * 0.35, x + shift, y - high);
      pen.fill();
    };
    leaf(high * 0.17, 0, dark);
    leaf(high * 0.08, -high * 0.035, bright);
  },
  poplar({ pen }, x, y, high, [dark, bright]) {
    rect(pen, [x - high * 0.02, y - high * 0.25, high * 0.04, high * 0.26], dark);
    round(pen, [x, y - high * 0.56, high * 0.13, high * 0.44], dark);
    round(pen, [x - high * 0.035, y - high * 0.6, high * 0.07, high * 0.36], bright);
  },
  pine({ pen }, x, y, high, [dark, bright]) {
    rect(pen, [x - high * 0.02, y - high * 0.2, high * 0.04, high * 0.21], dark);
    for (let tier = 0; tier < 4; tier++) {
      const [low, wide] = [y - high * (0.14 + tier * 0.2), high * (0.25 - tier * 0.05)];
      shape(pen, [[x - wide, low], [x, low - high * 0.36], [x + wide, low]], dark); // prettier-ignore
      shape(pen, [[x - wide * 0.86, low - high * 0.01], [x, low - high * 0.34], [x - wide * 0.1, low - high * 0.03]], bright); // prettier-ignore
    }
  },
};

/** What a row of trees is unless it says otherwise; the sizes as shares of the picture's measure. */
export const TREES_ROW = Object.freeze({
  ...{ from: 0, to: 1, count: 16, high: [0.035, 0.06], foot: 0.006, drop: 0.012, kinds: ['round', 'broad', 'oval'] },
  leaves: [['#4c6442', '#7d9560'], ['#556b3f', '#8ba062']], // prettier-ignore
});

/**
 * Draws them, one after another across the ground.
 *
 * @param {object} frame The picture's: `pen`, `rng`, `size`, `width`, `groundAt`.
 * @param {typeof TREES_ROW} row
 * @throws {TypeError} For a kind that is not there.
 */
export function paintTrees(frame, row) {
  const { rng, size, width, groundAt } = frame;
  for (let i = 0; i < row.count; i++) {
    const x = (row.from + ((i + rng()) / row.count) * (row.to - row.from)) * width,
      kind = pick(rng, row.kinds);
    if (!CROWNS[kind]) throw new TypeError(`title: there is no tree "${kind}", only: ${Object.keys(CROWNS).join(', ')}`);
    CROWNS[kind](frame, x, groundAt(x) + size * (row.foot + rng() * row.drop), between(rng, row.high) * size, pick(rng, row.leaves));
  }
}
