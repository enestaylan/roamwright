/**
 * A row of houses with staggered windows and stepped approaches.
 *
 * ```js
 * import { steppedHouses } from 'roamwright/geometry/premises/stepped-houses.js';
 * const row = steppedHouses({
 *   outline: [[0,0],[0,6],[10,6],[10,0]], levels: [3,3], window: {width:0.8}, piers: {out:0.1},
 *   doors: [[5,0]], sign: {place:[5,-0.15,Math.PI], y:2.6, high:0.25}, way: {from:[5,0], width:3, surface:'flags'},
 * }, [
 *   {name:'Low', number:1, at:[0,0], y:2, out:-7},
 *   {name:'High', number:2, at:[10,0], y:2.45, out:-7, way:{from:[5,-3]},
 *     around:{flights:[{from:[5,-3], to:[5,-2], y0:-0.45, y1:0, width:3, steps:3}]}},
 * ]);
 * ```
 *
 * @level place
 * @need a row of houses with staggered windows and stepped approaches
 * @module
 */
import { FRONT_DEFAULTS } from './front-plan.js';
import { letters, shellPlan, wallsOf } from './shell-plan.js';

const CLEAR = 0.02; // metres of wall between frame and pier

/**
 * Alternate window positions along a wall and up its storeys between full-height piers.
 * The end piers stand wholly on the wall. Where necessary the piers narrow to leave room for the frames.
 * @param {object} wall Wall with near and long.
 * @param {object} o Levels, piers and window, with spacing, narrow and wide pier widths in metres.
 * @param {number[]} o.levels Floor heights in metres. @param {object} o.window Pane pattern. @param {object} o.piers Pier finish.
 * @param {number} [o.spacing=3.15] Bay pitch in metres. @param {number} [o.narrow=1.05] Width of a short wall pier in metres.
 * @param {number} [o.wide=1.75] Width of a long wall pier in metres.
 * @returns {object[]} Front rows.
 */
export function pierWindows({ near, long }, { levels, piers, window, spacing = 3.15, narrow = 1.05, wide = 1.75 }) {
  const frame = window.width ?? FRONT_DEFAULTS.windows.width,
    bay = frame + 2 * CLEAR,
    wanted = long < 5 ? 1 : long < 10 ? 2 : Math.round(long / spacing),
    many = Math.max(1, Math.min(wanted, Math.ceil(long / bay) - 1));
  if (long <= bay) return [];
  // There is one more full pier than there are bays. Use the same pitch for both.
  const width = Math.min(long < 5 ? narrow : wide, (long - many * bay) / (many + 1)),
    pitch = (long - width) / many,
    at = Array.from({ length: many + 1 }, (_, i) => width / 2 + i * pitch),
    middles = Array.from({ length: many }, (_, i) => at[i] + pitch / 2),
    off = Math.max(0, (pitch - width - bay) / 2),
    rows = levels.map((_, k) => ({
      near,
      storeys: [k],
      windows: { ...window, at: middles.map((u, i) => u + ((k * 3 + i * 2) % 4 < 2 ? off : -off)) },
      margin: 0.1,
    }));
  return [{ near, piers: { ...piers, at, width } }, ...rows];
}

/**
 * Repeat a plan on a slope. Each house has an elevation, a sign and a path ending at its own street edge.
 * @param {object} plan Shell with levels, piers, window, sign placement and a way to the street on either side.
 * @param {number[]} plan.levels Floor heights in metres. @param {object} plan.window Pane pattern. @param {object} plan.piers Pier finish.
 * @param {number} [plan.spacing=3.15] Bay pitch in metres. @param {number} [plan.narrow=1.05] Width of a short wall pier in metres.
 * @param {number} [plan.wide=1.75] Width of a long wall pier in metres.
 * @param {object} [plan.around] Fittings and approaches. @param {object} plan.sign Placement and size. @param {object} plan.way Path start, width and finish.
 * @param {object[]} rows Each gives name, at, turn, y, number, ink and path endpoint out (local z). A row's sign, way and around override the shared fields.
 *   Give way.from in local metres and the landing and stair levels in around relative to this house's y. An empty array clears a shared row of fittings or flights.
 * @returns {object[]} Closed houses in row order.
 */
export function steppedHouses({ levels, piers, window, sign, way, around = {}, spacing, narrow, wide, ...plan }, rows) {
  const fronts = wallsOf(plan.outline)
    .filter(({ long }) => long > 3.4)
    .flatMap(wall => pierWindows(wall, { levels, piers, window, spacing, narrow, wide }));
  return rows.map(({ number, ink, out, sign: ownSign, way: ownWay, around: ownGround, ...site }) => {
    const { place, y, high } = { ...sign, ...ownSign },
      { from, ...finish } = { ...way, ...ownWay },
      { services, things = [], ways = [], ...ground } = { ...around, ...ownGround };
    return shellPlan({
      ...plan,
      ...site,
      storeys: levels.map(height => ({ height })),
      fronts,
      around: {
        services: { ...services, seed: number },
        things: [...things, letters(String(number), place, y, { high, color: ink })],
        ...ground,
        ways: [{ line: [from, [from[0], out]], ...finish }, ...ways],
      },
    });
  });
}
