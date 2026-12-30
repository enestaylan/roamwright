import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { IRON_FENCES, buildIronFence } from '../geometry/towns/iron-fence.js';

function built(form) {
  const faces = new CityFaces(),
    { solids } = buildIronFence(faces, form),
    { position } = faces.parts(),
    axis = k => Array.from({ length: position.length / 3 }, (_, i) => position[i * 3 + k]);
  return { solids, count: faces.faces, x: axis(0), y: axis(1), z: axis(2) };
}

test('an iron fence is as long and as high as told, in each of its forms', () => {
  for (const [name, form] of Object.entries(IRON_FENCES)) {
    const { x, y, z, solids } = built({ ...form, line: [[0, 0], [10, 0], [10, 6]] }), // prettier-ignore
      top = (form.high ?? 0.75) + (form.wall?.high ?? 0);
    assert.ok(Math.abs(Math.max(...x) - 10) < 0.2 && Math.abs(Math.max(...z) - 6) < 0.2, name);
    assert.ok(Math.max(...y) > top && Math.max(...y) < top + 0.2, `${name}: ${Math.max(...y)}`);
    assert.ok(solids.length >= 7 && solids.every(({ y1 }) => Math.abs(y1 - top) < 1e-9), name);
  }
});

test('its open stretch is open, and it climbs with the ground', () => {
  const { x, y, solids } = built({ line: [[0, 0], [12, 0]], open: [[4, 7]], heightAt: at => at * 0.1 }); // prettier-ignore
  assert.ok(x.every(at => at < 4.1 || at > 6.9));
  assert.ok(!solids.some(({ points }) => points.some(([at]) => at > 4.1 && at < 6.9)));
  const highest = [0, 11].map(from => Math.max(...y.filter((_, i) => x[i] >= from - 0.1 && x[i] <= from + 1.1)));
  assert.ok(Math.abs(highest[1] - highest[0] - 1.1) < 0.15, highest.join(' '));
});

test('ringed points sit above linked circles and the plinth closes at gates only between road sections', () => {
  const form = { ...IRON_FENCES.park, heads: 'ringedPoints', post: 2, bar: 0.2, heightAt: x => x / 10 },
    fence = built({
      ...form,
      line: [
        [0, 0],
        [2, 0],
        [6, 0],
      ],
      open: [[2, 4]],
    }),
    top = form.high + form.wall.high,
    at = (x, y) => fence.x.some((v, i) => Math.abs(v - x) < 1e-5 && Math.abs(fence.y[i] - y) < 1e-5);
  assert.ok(at(0.2, top + 0.02 + 0.13));
  assert.ok(at(0.3, top + 0.03 - 0.024));
  assert.ok(at(0.3, top + 0.03 - 0.024 - 2 * 0.092));
  const joined = built({
    ...form,
    line: [
      [0, 0],
      [2, 0],
      [4, 0],
    ],
    joinedStart: true,
    joinedEnd: true,
  });
  assert.equal(
    joined.count,
    built({
      ...form,
      line: [
        [0, 0],
        [4, 0],
      ],
      joinedStart: true,
      joinedEnd: true,
    }).count,
  );
  const caps = shape => shape.x.filter((x, i) => Math.abs(shape.z[i]) > 0.15 && Number.isInteger(x)).length;
  assert.equal(caps(fence) - caps(joined), 4 * 4);
});
