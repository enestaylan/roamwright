/**
 * A column of fliers, two abreast, that comes in by one way and settles in the streets of a town: each flier's way down to its place for
 * `createCompanyFlight`, and where its rider stands when he has got off.
 *
 * ```js
 * import { sidedWay } from 'roamwright/math/plane/sided-way.js';
 * import { createCompanyFlight } from 'roamwright/motion/animals/company-flight.js';
 * import { columnWays, dismounts } from 'roamwright/motion/animals/column-landing.js';
 *
 * const street = sidedWay([[0, 0], [0, 200]], [0, 0]),
 *   ways = columnWays({ count: 12, lane: 2.5, skim: 18, route: [[0, -300, 14], [0, -20, 9]], rows: [{ street, pairs: 6, first: 30, gap: 7 }] }),
 *   flight = createCompanyFlight({ ways: ways.map((points, i) => ({ points, start: (i >> 1) * 0.3 })), out: [[0, 40, 40], [0, 34, 400]] }),
 *   onFoot = dismounts(flight, { count: 12, dismount: 0.7 });
 * ```
 *
 * @level part
 * @need winged riders set down in a street, one pair behind another
 * @module
 */

/**
 * Lays each flier's way, as points `[x, height, z]`. The odd ones fly and settle on the left of the way, half a gap behind their fellows on the right.
 *
 * @param {object} told
 * @param {number} told.count How many fly.
 * @param {number} told.lane Metres either side of a street's middle.
 * @param {number} told.skim Metres of the last approach low over the ground.
 * @param {number[][]} told.route The way they share: `[along, aside, height]`, in the streets' own frame, `aside` growing to the right.
 * @param {object[]} told.rows Where they settle, the first pairs in the first row: `street` (`sidedWay`), how many `pairs` (the last row: all that are
 *   left), how far along it is the `first` place, metres, the `gap` from pair to pair, `farFirst` where the first pair flies on to the far end, and `by`,
 *   the points they pass on the way in: `[street, along, height over it]`.
 * @param {(along: number, aside: number, height: number) => number[]} [told.at] From the streets' frame to the scene's.
 * @param {[number, number]} [told.low=[1, 0.45]] How high they skim, and how high they settle, metres.
 * @returns {number[][][]} The ways, for `points`.
 */
export function columnWays({
  count,
  lane,
  skim,
  route,
  rows,
  at = (along, aside, height) => [along, height, aside],
  low: [skims, settled] = [1, 0.45],
}) {
  const over = (street, along, side, height) => {
    const [u, v, ground] = street.at(along, side);
    return at(u, v, ground + height);
  };
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 ? -lane : lane;
    let pair = i >> 1,
      row = 0;
    while (row < rows.length - 1 && pair >= rows[row].pairs) pair -= rows[row++].pairs;
    const { street, pairs, first, gap, farFirst, by = [] } = rows[row],
      place = first + gap * (farFirst ? pairs - 1 - pair : pair) + (side < 0 ? gap / 2 : 0),
      passed = Math.max(0, ...by.filter(([way]) => way === street).map(([, along]) => along));
    return [
      ...route.map(([along, aside, height]) => at(along, aside + side, height)),
      ...by.map(([way, along, height]) => over(way, along, side, height)),
      ...(!by.length || place - skim > passed + 2 ? [over(street, place - skim, side, skims)] : []),
      over(street, place, side, settled),
    ];
  });
}

/**
 * Where each flier's rider stands once he is down: he vaults off across his mount's heading, between its wings.
 *
 * @param {{ landing: Function, poseAt: Function }} flight `createCompanyFlight`'s own.
 * @param {object} told
 * @param {number} told.count
 * @param {number} told.dismount Seconds after it settles that he gets down.
 * @param {number} [told.aside=2.1] Metres from its middle, and `ahead` of it.
 * @param {number} [told.ahead=0.08]
 * @param {number} [told.after=0.01] Seconds later he is there: a scene's times are rounded.
 * @returns {{ side: number, t: number, p: [number, number], ways: { out: number[], on: number[] } }[]} Each: which side he got off, when he is there, his
 *   place, and which way is out from his mount and which on past its head, as `[x, z]`.
 */
export const dismounts = ({ landing, poseAt }, { count, dismount, aside = 2.1, ahead = 0.08, after = 0.01 }) =>
  Array.from({ length: count }, (_, i) => {
    const { t } = landing(i),
      side = i % 2 ? -1 : 1,
      { x, z, ry } = poseAt(i, t + dismount, {}),
      [cos, sin] = [Math.cos(ry), Math.sin(ry)];
    return {
      side,
      t: t + (dismount + after),
      p: [x + side * aside * cos + ahead * sin, z - side * aside * sin + ahead * cos],
      ways: { out: [side * cos, -side * sin], on: [sin, cos] },
    };
  });
