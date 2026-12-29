/**
 * The ground under the rows of a car park on a slope: each row lies as one even plane that goes up and down with its lane and falls away from it no more than a car park does, so that no car hangs over an
 * edge of the land. Rows whose ground is even already are left as they are. Worker-safe.
 *
 * ```js
 * import { bayGrades } from 'roamwright/geometry/ground/bay-grades.js';
 * import { carPark } from 'roamwright/geometry/ground/car-park.js';
 * import { workedHeights } from 'roamwright/geometry/ground/ground-heights.js';
 *
 * const bareLand = (x, z) => -0.02 * Math.max(0, z - 8) ** 2, // it falls away behind the lane
 *   lane = [[0, 6], [40, 6]], // prettier-ignore
 *   { bays } = carPark({ points: [[0, 3], [40, 3], [40, 14], [0, 14]], aisles: [{ line: lane, width: 6 }] }), // prettier-ignore
 *   heightAt = workedHeights({ heightAt: bareLand, grades: bayGrades(bays, { heightAt: bareLand, lanes: [lane] }) });
 * console.log(heightAt(20, 13.5)); // hardly under the lane
 * ```
 *
 * @level part
 * @need a car park on a slope, whose cars stand on their four wheels
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { lineDistance } from './path-field.js';

/** What a row of bays has that does not say. */
export const BAY_GRADES = Object.freeze({
  deep: 5.2, // metres from the front of a bay to its back
  apart: 3.4, // metres from bay to bay at the most in one row
  steepest: 0.07, // metres up or down in one, from the lane to the back
  even: 0.05, // metres a wheel may be off a plane before the row is made even
  by: 14, // metres from a lane to a row that lies at it; one farther off goes up and down about its middle
  blend: 4, // metres in which the land beside comes back to its own height
});

const WHEELS = [
  [1.4, 0.8],
  [1.4, -0.8],
  [-1.4, 0.8],
  [-1.4, -0.8],
]; // metres along a car and across it

function rowsOf(bays, apart) {
  const rows = [];
  for (const bay of bays) {
    const last = rows.at(-1)?.at(-1),
      isNext = last && Math.hypot(bay.x - last.x, bay.z - last.z) < apart && bay.way[0] * last.way[0] + bay.way[1] * last.way[1] > 0.99;
    if (isNext) rows.at(-1).push(bay);
    else rows.push([bay]);
  }
  return rows;
}

// How far off a plane the worst wheel of a car in this bay is.
function unevenAt({ x, z, way: [wx, wz] }, heightAt) {
  const [a, b, c, d] = WHEELS.map(([on, aside]) => heightAt(x + wx * on - wz * aside, z + wz * on + wx * aside));
  return Math.max(Math.abs(a + d - b - c) / 4, Math.abs((a + b + c + d) / 4 - heightAt(x, z)));
}

// Every height taken together with those beside it, so that one hump of the land does not tilt a single bay.
const evened = heights => heights.map((y, i) => ((heights[i - 1] ?? y) + 2 * y + (heights[i + 1] ?? y)) / 4);

/**
 * @param {{ x: number, z: number, way: number[] }[]} bays As `carPark` gives them, row by row.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The land as it is without this, its lanes graded.
 * @param {number[][][]} [o.lanes=[]] The lines cars come by, each of `[x, z]`: a row keeps the height it has on that side.
 * @param {Partial<typeof BAY_GRADES>} [o.told] Others of {@link BAY_GRADES}.
 * @returns {{ points: number[][], y: Function, blend: number, flat: number }[]} Grades for `workedHeights`, one for each row that needs it.
 */
export function bayGrades(bays, { heightAt, lanes = [], told }) {
  const { deep, apart, steepest, even, by, blend } = { ...BAY_GRADES, ...told },
    half = deep / 2,
    most = deep * steepest;
  return rowsOf(bays, apart)
    .filter(row => row.some(bay => unevenAt(bay, heightAt) > even))
    .map(row => {
      const first = row[0],
        [wx, wz] = first.way,
        middle = row[row.length >> 1],
        offOf = on => Math.min(Infinity, ...lanes.map(line => lineDistance(line, middle.x + wx * on, middle.z + wz * on))),
        [atNose, atTail] = [offOf(half), offOf(-half)],
        isAtLane = Math.min(atNose, atTail) < by,
        side = atNose < atTail ? 1 : -1, // where the lane is
        endsOf = on => evened(row.map(({ x, z }) => heightAt(x + wx * half * on, z + wz * half * on))),
        [near, far] = [endsOf(side), endsOf(-side)],
        rises = near.map((y, i) => clamp(far[i] - y, -most, most)),
        starts = isAtLane ? near : near.map((y, i) => (y + far[i] - rises[i]) / 2),
        along = row.map(({ x, z }) => (first.z - z) * wx + (x - first.x) * wz),
        turned = Math.sign(along.at(-1)) || 1, // which way the row runs
        at = along.map(value => value * turned),
        end = at.at(-1),
        corner = (on, u) => [first.x + wz * u * turned + wx * on, first.z - wx * u * turned + wz * on];
      return {
        points: [corner(-half, -1.25), corner(half, -1.25), corner(half, end + 1.25), corner(-half, end + 1.25)],
        y(x, z) {
          const [dx, dz] = [x - first.x, z - first.z],
            u = clamp((dx * wz - dz * wx) * turned, 0, end),
            back = clamp(0.5 - (side * (dx * wx + dz * wz)) / deep, 0, 1);
          let i = 0;
          while (i < at.length - 2 && at[i + 1] < u) i++;
          const j = Math.min(i + 1, at.length - 1),
            share = j > i ? clamp((u - at[i]) / (at[j] - at[i]), 0, 1) : 0;
          return lerp(starts[i], starts[j], share) + back * lerp(rises[i], rises[j], share);
        },
        ...{ blend, flat: 0.8 },
      };
    });
}
