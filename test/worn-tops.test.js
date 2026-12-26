import assert from 'node:assert/strict';
import test from 'node:test';
import { wearTops } from '../geometry/land/worn-tops.js';

const WIDTH = 97,
  MID = 48,
  SPACING = 6,
  FALLS = [
    [12, 2],
    [24, 6],
    [48, 16],
  ],
  CAP = [24, 10];

// A ground of WIDTH × WIDTH from a height by metres east and south of its middle.
function ground(heightAt) {
  const heights = new Float32Array(WIDTH * WIDTH);
  for (let j = 0; j < WIDTH; j++)
    for (let i = 0; i < WIDTH; i++) heights[j * WIDTH + i] = heightAt((i - MID) * SPACING, (j - MID) * SPACING);
  return heights;
}
const all = () => new Float32Array(WIDTH * WIDTH).fill(1),
  wear = (heights, mask = all(), cap = CAP) => wearTops(heights, WIDTH, mask, { spacing: SPACING, falls: FALLS, cap }),
  at = (heights, x, z) => heights[(MID + z / SPACING) * WIDTH + MID + x / SPACING],
  cone = (x, z) => 200 - 1.2 * Math.hypot(x, z);

test('a horn is worn to a round top, and its flanks further down stay', () => {
  const heights = ground(cone),
    turns = wear(heights, all(), [96, 30]); // a cap so wide that the falls alone say where the wear ends
  assert.ok(turns < 60, `the wear comes to rest (${turns} turns)`);
  for (const [reach, fall] of FALLS) {
    const highest = Math.max(at(heights, reach, 0), at(heights, -reach, 0), at(heights, 0, reach), at(heights, 0, -reach));
    assert.ok(at(heights, 0, 0) - highest <= fall + 0.5, `${reach} m off it has fallen no more than ${fall} m`);
    assert.ok(at(heights, 0, 0) - highest > -1.5, 'and there is no hollow where the point stood');
  }
  assert.ok(at(heights, 0, 0) > 140, `most of the hill is left (${at(heights, 0, 0)})`);
  assert.equal(at(heights, 120, 0), Math.fround(cone(120, 0)));
});

test('ridges, the rims of mesas, slopes and round hills are left as they are', () => {
  const shapes = {
    ridge: x => 200 - 1.2 * Math.abs(x),
    'ridge across the grid': (x, z) => 200 - 1.2 * Math.abs(x * 0.92 + z * 0.39),
    rim: (x, z) => (x * 0.92 + z * 0.39 > 0 ? 100 : 0),
    slope: (x, z) => 200 + x * 0.6 + z * 0.3,
    hill: (x, z) => 200 - (x * x + z * z) / 220,
  };
  for (const [name, shape] of Object.entries(shapes)) {
    const heights = ground(shape),
      before = heights.slice();
    assert.equal(wear(heights), 1, `${name}: one look is enough`);
    assert.deepEqual(heights, before, name);
  }
});

test('a horn on a narrow crest is worn down to that crest where its mean fall is told, and a table with sheer walls is not', () => {
  const horned = (x, z) => 200 - 1.0 * Math.abs(x) - 0.1 * Math.abs(z) + Math.max(0, 14 - 0.5 * Math.hypot(x, z)),
    crest = ground((x, z) => horned(x, z)),
    before = crest.slice(),
    told = [
      [12, 2, 5],
      [24, 12, 11],
      [48, 26, 24],
    ],
    only = told.map(([reach, fall]) => [reach, fall]),
    top = heights => at(heights, 0, 0) - at(heights, 0, 48);
  wearTops(crest, WIDTH, all(), { spacing: SPACING, falls: told, cap: CAP });
  const least = before.slice();
  wearTops(least, WIDTH, all(), { spacing: SPACING, falls: only, cap: CAP });
  assert.ok(top(crest) < 0.55 * top(least), `it stands ${top(crest)} m over the crest, by the least fall alone ${top(least)} m`);
  assert.equal(at(crest, 0, 150), at(before, 0, 150), 'the crest further along stays');
  const table = ground((x, z) => (Math.hypot(x, z) < 30 ? 200 - 0.05 * Math.hypot(x, z) : 90)),
    whole = table.slice();
  wearTops(table, WIDTH, all(), { spacing: SPACING, falls: [[48, 120, 24]], cap: CAP });
  assert.deepEqual(table, whole);
});

test('a steep mountain and a broad table are rounded, never levelled', () => {
  const told = [
      [24, 6, 11],
      [48, 16, 24],
    ],
    worn = shape => {
      const heights = ground(shape);
      const turns = wearTops(heights, WIDTH, all(), { spacing: SPACING, falls: told, cap: CAP });
      assert.ok(turns < 60, `the wear comes to rest (${turns} turns)`);
      return heights;
    };
  // twice as steep as the falls allow at every reach: without its cap it was worn until it was a mound
  const steep = (x, z) => Math.max(0, 300 - 2 * Math.hypot(x, z)),
    mountain = worn(steep);
  assert.ok(at(mountain, 0, 0) < 290, `its point is gone (${at(mountain, 0, 0)})`);
  assert.ok(at(mountain, 0, 0) >= 300 - 2 * CAP[0], `and its body stands (${at(mountain, 0, 0)})`);
  assert.equal(at(mountain, 48, 0), Math.fround(steep(48, 0)));
  // a table 96 m across whose walls lean out: its middle holds a whole cap, so nothing is dug out of it
  const table = (x, z) => Math.min(200, 200 - 1.6 * (Math.hypot(x, z) - 48));
  assert.equal(at(worn(table), 0, 0), 200);
});

test('ground that is kept stays whole, and the wear fades out towards it', () => {
  const heights = ground(cone),
    before = heights.slice();
  wear(heights, new Float32Array(WIDTH * WIDTH));
  assert.deepEqual(heights, before);
  const half = all();
  for (let j = 0; j < WIDTH; j++) for (let i = 0; i < MID; i++) half[j * WIDTH + i] = 0;
  wear(heights, half);
  assert.equal(at(heights, -SPACING, 0), at(before, -SPACING, 0));
});

test('the same ground wears the same way twice, and wrong grids are refused', () => {
  const [one, two] = [0, 1].map(() => ground((x, z) => cone(x, z) + 5 * Math.sin(x / 7) * Math.cos(z / 5)));
  wear(one);
  wear(two);
  assert.deepEqual(one, two);
  assert.throws(() => wearTops(one, WIDTH + 1, all(), { spacing: SPACING, falls: FALLS, cap: CAP }), /square width/);
  assert.throws(() => wearTops(one, WIDTH, all(), { spacing: 0, falls: FALLS, cap: CAP }), /spacing/);
  assert.throws(() => wearTops(one, WIDTH, all(), { spacing: SPACING, falls: FALLS, cap: null }), /cap/);
});
