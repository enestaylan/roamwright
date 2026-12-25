import assert from 'node:assert/strict';
import test from 'node:test';
import { createLandWaters } from '../geometry/land/land-waters.js';
import { RIVER_RUN_SHAPE, runRiverOn } from '../geometry/land/river-run.js';
import { spacedCurve } from '../math/plane/curve.js';
import { createNoise } from '../math/numbers/noise.js';

const { vnoise } = createNoise(9),
  river = {
    pts: [
      [0, 0],
      [500, 40],
      [1000, 0],
    ],
    level: [12, 8],
    width: 30,
    depth: 3,
    dryBank: { side: 1, t: [0.25, 0.5] },
  },
  plain = () => 11,
  run = (options = {}) =>
    runRiverOn(river, {
      source: { metres: 4000, toward: [-1, 0] },
      mouth: { metres: 4000, toward: [1, 0] },
      ground: plain,
      sea: 0,
      vnoise,
      seed: 3,
      ...options,
    });

test('a river runs on from both ends in bends, and keeps what was drawn of it', () => {
  const longer = run(),
    { line } = longer,
    course = spacedCurve(river.pts, RIVER_RUN_SHAPE.step),
    first = Math.round(longer.own[0] * (line.length - 1));
  assert.deepEqual(line.slice(first, first + course.length), course);
  assert.ok(line[0][0] < -2000 && line.at(-1)[0] > 3000, 'it makes for where it was sent');
  // no straight reach: within the longest bend the line leaves its chord
  const straight = Math.ceil((RIVER_RUN_SHAPE.bend[1] * river.width) / RIVER_RUN_SHAPE.step);
  for (let i = first + course.length + 20; i + straight < line.length; i++) {
    const [a, b] = [line[i], line[i + straight]],
      length = Math.hypot(b[0] - a[0], b[1] - a[1]),
      off = Math.max(
        ...line.slice(i, i + straight).map(p => Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / length),
      );
    assert.ok(off > 12, `points ${i} on lie ${off} m off a straight line at the most`);
  }
  assert.deepEqual(run(), longer, 'the same each time');
  assert.notDeepEqual(run({ seed: 8 }).pts, longer.pts);
});

test('its water never climbs, its marks keep to its length and what was drawn keeps its levels', () => {
  const longer = run({ ground: (x, z) => 11 - x * 0.002 + 3 * Math.sin(x * 0.004) + z * 0 }),
    levels = [longer.level[0], ...longer.marks.map(([, y]) => y), longer.level[1]],
    at = [0, ...longer.marks.map(([t]) => t), 1];
  for (let i = 1; i < levels.length; i++) {
    assert.ok(levels[i] <= levels[i - 1] + 1e-9);
    assert.ok(at[i] > at[i - 1]);
  }
  const [from, to] = longer.own,
    channel = river => {
      const waters = createLandWaters({ vnoise, site: {} });
      waters.layOut({ rivers: [river], lakes: [], sea: 0, fordOf: () => undefined });
      return waters.channels[0];
    },
    whole = channel(longer),
    drawn = channel({ ...river, into: 'none' });
  for (const t of [0, 0.25, 0.5, 0.75, 1]) assert.ok(Math.abs(whole.level(from + (to - from) * t) - drawn.level(t)) < 0.02);
  assert.deepEqual(
    longer.dryBank.t.map(t => Math.round(((t - from) / (to - from)) * 1e6) / 1e6),
    river.dryBank.t,
  );
});

test('upstream it springs in the hills where the ground falls away under it', () => {
  const hills = run({ ground: x => (x > -1500 ? 30 : 5) });
  assert.ok(hills.pts[0][0] < -1300 && hills.pts[0][0] > -1510);
});

test('it ends where it comes to the sea, and dies on dry land where it comes to none', () => {
  const toSea = run({ ground: x => (x > 2500 ? -3 : 11) });
  assert.ok(toSea.pts.at(-1)[0] > 2500 && toSea.pts.at(-1)[0] < 2600);
  assert.equal(toSea.level[1], 0);
  assert.equal(toSea.dies, undefined);
  assert.equal(run().dies, true);
  assert.equal(run({ mouth: null }).dies, undefined);
});
