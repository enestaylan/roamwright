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
    assert.ok(Math.max(...y) > top - (form.ends === 'bent' ? 0.01 : 0) && Math.max(...y) < top + 0.2, `${name}: ${Math.max(...y)}`);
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

test('a railing of tube bends down at its open ends, has a post at each corner and goes over the slope in one', () => {
  const form = { ...IRON_FENCES.bent, heightAt: x => x / 10 },
    { x, y, z, solids } = built({ ...form, line: [[0, 0], [12, 0], [12, 6]], open: [[5, 7]] }); // prettier-ignore
  assert.ok(x.every((at, i) => z[i] > 0.05 || at < 5.05 || at > 6.95));
  const near = (u, w) => y.filter((_, i) => Math.hypot(x[i] - u, z[i] - w) < 0.05);
  for (const [u, w] of [
    [0, 0],
    [5, 0],
    [7, 0],
    [12, 0],
    [12, 6],
  ]) {
    assert.ok(Math.min(...near(u, w)) < u / 10 - 0.2, `it stands in the ground at ${u} ${w}`);
    assert.ok(Math.max(...near(u, w)) <= u / 10 + form.high + 0.02, `nothing stands over the rail at ${u} ${w}`);
  }
  assert.ok(solids.length >= 6 && solids.every(({ points }) => points.every(([at, on]) => on > 0.2 || at < 5.2 || at > 6.8)));
});

test('where its low wall turns, the wedge on the outer side is closed, however it turns', () => {
  const wall = { high: 1, thick: 0.4, stuff: ['concrete', 0xb5b2a6, 0.5] },
    count = (line, more = {}) => built({ wall, heads: 'none', rails: 0, line, ...more }).count,
    straight = count([[0, 0], [5, 0], [10, 0]]); // prettier-ignore
  assert.equal(count([[0, 0], [5, 0], [5, 5]]), straight + 2); // prettier-ignore
  assert.equal(count([[0, 0], [5, 0], [5, -5]]), straight + 2); // prettier-ignore
  const { x, y, z } = built({ wall, heads: 'none', rails: 0, line: [[0, 0], [5, 0], [5, 5]], heightAt: () => 2 }), // prettier-ignore
    top = x.map((_, i) => i).filter(i => Math.abs(y[i] - 3) < 1e-6 && Math.hypot(x[i] - 5, z[i]) < 1e-6);
  assert.ok(top.length >= 1, 'its top reaches the middle of the bend at the height of the wall');
});

test('several runs share a form, and a wall may stand without iron on it', () => {
  const wall = { high: 0.9, thick: 0.2, stuff: ['concrete', 0xb5b2a6, 0.5] },
    bare = built({ wall, heads: 'none', rails: 0, runs: [{ line: [[0, 0], [6, 0]] }, { line: [[9, 0], [15, 0]], wall: { ...wall, high: 0.5 } }] }), // prettier-ignore
    topOver = (from, to) => Math.max(...bare.y.filter((_, i) => bare.x[i] >= from && bare.x[i] <= to));
  assert.ok(Math.abs(topOver(0, 6) - 0.9) < 1e-6 && Math.abs(topOver(9, 15) - 0.5) < 1e-6);
  assert.ok(bare.x.every(at => at < 6.01 || at > 8.99));
  assert.ok(bare.solids.every(({ y1 }) => y1 <= 0.9 + 1e-9));
});

test('a low wall of its own may have a coping of another stuff, which stands out over both its faces and takes no height', () => {
  const wall = { high: 0.7, thick: 0.24, stuff: ['render', 0xb0abb0, 0.4] },
    line = [[0, 0], [8, 0]], // prettier-ignore
    [plain, coped] = [null, { high: 0.06, over: 0.04, stuff: ['stone', 0xdedcd6, 0.2] }].map(cope =>
      built({ line, high: 0, wall: { ...wall, cope } }),
    ),
    reach = ({ z, y }, from) => Math.max(...z.filter((_, i) => y[i] > from));
  assert.ok(Math.abs(Math.max(...coped.y) - Math.max(...plain.y)) < 1e-6);
  assert.ok(Math.abs(reach(coped, 0.63) - 0.16) < 1e-6 && Math.abs(reach(plain, 0.63) - 0.12) < 1e-6);
  assert.ok(Math.max(...coped.z.filter((_, i) => coped.y[i] < 0.6)) < 0.121, 'below it the wall keeps its breadth');
});
