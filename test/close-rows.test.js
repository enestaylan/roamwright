/** Houses wall to wall along crooked lanes. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { planCloseRows } from '../geometry/towns/close-rows.js';
import { rectangleCorners, rectanglesOverlap } from '../math/plane/rectangles.js';

const lanes = [
  { line: [[-60, 0], [-10, 8], [40, -4]], width: 3 }, // prettier-ignore
  { line: [[-10, 8], [-16, 60]], width: 2.5 }, // prettier-ignore
];
const cornersOf = ({ x, z, wide, deep, turn }) => rectangleCorners(x, z, wide, deep, turn);

test('houses stand close along a lane, their fronts to it, and none in another', () => {
  const plots = planCloseRows({ lanes, seed: 7 });
  assert.ok(plots.length > 24, `${plots.length} houses`);
  const corners = plots.map(cornersOf);
  corners.forEach((mine, i) => corners.slice(i + 1).forEach(other => assert.ok(!rectanglesOverlap(mine, other))));
  for (const { x, z, turn, deep, lane } of plots) {
    // a step from its middle to its front and over the lane's edge comes nearer to the lane
    const away = (px, pz) => {
        let least = Infinity;
        for (let i = 1; i < lane.line.length; i++)
          for (let share = 0; share <= 1; share += 0.02) {
            const [[ax, az], [bx, bz]] = [lane.line[i - 1], lane.line[i]];
            least = Math.min(least, Math.hypot(ax + (bx - ax) * share - px, az + (bz - az) * share - pz));
          }
        return least;
      },
      front = away(x + (Math.sin(turn) * deep) / 2, z + (Math.cos(turn) * deep) / 2);
    assert.ok(front < away(x, z) - 1, 'its front is nearer');
    assert.ok(front < 4.5, `it stands on the lane: ${front}`);
  }
});

test('a plot is left empty, a place kept off and a bound kept, as told', () => {
  const all = planCloseRows({ lanes, seed: 7 }),
    some = planCloseRows({ lanes, seed: 7, empty: 0.5 }),
    kept = planCloseRows({ lanes, seed: 7, keepOff: [{ x: -10, z: 8, reach: 15 }], within: x => x < 20 });
  assert.ok(some.length < all.length * 0.75 && some.length > all.length * 0.25);
  assert.ok(kept.every(plot => Math.hypot(plot.x + 10, plot.z - 8) > 15 && cornersOf(plot).every(([x]) => x < 20)));
  assert.deepEqual(all, planCloseRows({ lanes, seed: 7 }));
  assert.equal(planCloseRows({ lanes: [{ ...lanes[0], houses: false }, lanes[1]] }).filter(({ lane }) => lane.width === 3).length, 0);
});
