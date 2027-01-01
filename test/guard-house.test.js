import test from 'node:test';
import assert from 'node:assert/strict';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';

const built = row => {
  const faces = new CityFaces();
  buildFitting(faces, { x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.5, kind: 'guardHouse', ...row });
  const { position, normal, faces: count } = faces.parts(),
    corners = Array.from({ length: count * 4 }, (_, i) => [...position.slice(i * 3, i * 3 + 3)]);
  return { count, corners, normal, reach: axis => [Math.min(...corners.map(p => p[axis])), Math.max(...corners.map(p => p[axis]))] };
};
const form = {
  ...{ wide: 5, deep: 4, high: 3, fall: 0.5 },
  windows: { front: [[0.1, 0.9]], left: [[0.2, 0.5]] },
  doors: { right: [[0.4, 0.65]] },
};

test('a guard house is as wide, as deep and as high as it is told, and its roof falls to the back', () => {
  const house = built(form),
    [left, right] = house.reach(0),
    top = z => Math.max(...house.corners.filter(([, , at]) => Math.abs(at - z) < 0.3).map(([, y]) => y));
  assert.ok(right - left > 5 && right - left < 5.5);
  assert.ok(Math.abs(top(2) - 3.15) < 0.1 && Math.abs(top(-2) - 2.65) < 0.1, `${top(2)}, ${top(-2)}`);
  assert.ok(house.reach(1)[0] < -0.2, 'its foot goes into the ground');
  assert.ok(house.count < 400, `${house.count} faces`);
});

test('every wall bears faces that look out of it, and its windows lie behind it', () => {
  const { corners, normal } = built(form);
  for (const [axis, sign, at] of [[2, 1, 2], [2, -1, -2], [0, 1, 2.5], [0, -1, -2.5]]) // prettier-ignore
    assert.ok(
      corners.some((p, i) => Math.abs(p[axis] - at) < 1e-6 && normal[i * 3 + axis] * sign > 0.9),
      `none at ${at} along ${axis}`,
    );
  // nothing of the wall is left before the glass of the front
  const middle = corners.filter(([x, y, z]) => Math.abs(x) < 1.8 && y > 1.2 && y < 2 && z > 1.95);
  assert.deepEqual(middle, []);
});

test('its board keeps the name between its ends, however long, and the shield stands before it', () => {
  for (const text of ['Park', 'Kuzey Kampüsü', 'A very long name for a small house at a gate']) {
    const board = built({ ...form, board: { text, badge: 'shield', out: 0.3 } }),
      [left, right] = board.reach(0);
    assert.ok(right - left < 5.4, text);
    assert.ok(board.count > built({ ...form, board: { out: 0.3 } }).count + 10, 'no letters');
  }
});

test('on a platform its floor lies higher, and the steps lead down on the side they are told', () => {
  const house = built({ ...form, platform: { high: 0.8, out: [1, 0.3, 0.3, 0.3], steps: { side: 'right', at: 0, wide: 1.4 } } }),
    beyond = house.corners.filter(([x]) => x > 2.85);
  assert.ok(house.reach(1)[1] > 3.8);
  const heights = [...new Set(beyond.filter(([, y]) => y > 0).map(([, y]) => y.toFixed(2)))];
  assert.ok(heights.length >= 3, heights.join());
  assert.ok(beyond.every(([, y]) => y < 0.8));
});

test("a barrier's cabinet bears its beacon on its top", () => {
  const [plain, lit] = [undefined, 0xd8281c].map(beacon => built({ kind: 'barrierCabinet', size: [0.4, 1, 1.2], beacon }));
  assert.ok(Math.abs(plain.reach(1)[1] - 1.23) < 0.01 && lit.reach(1)[1] > 1.35);
});

test('the railing of a platform goes along every edge one could step off, but for the steps and the edge close to a wall', () => {
  const rail = { colour: 0x12ab34 },
    platform = { high: 0.8, out: [1.3, 0, 0.2, 2], steps: { side: 'front', at: 1, wide: 2 } },
    house = built({ ...form, platform: { ...platform, rail } }),
    plain = built({ ...form, platform }),
    over = house.corners.filter(([, y]) => y > 1.75 && y < 1.86),
    has = (x, z) => over.some(p => Math.hypot(p[0] - x, p[2] - z) < 0.2);
  assert.ok(house.count > plain.count + 100);
  assert.ok(has(-3, 3.22) && has(-4.42, 0) && has(-3.5, -2.12) && has(2.42, 3.22), 'before the front, on the left and beyond the steps');
  assert.ok(!has(1, 3.22) && !has(0, -2.12) && !has(2.5, -1), 'none at the steps, close behind the house, or on its right');
});

test('cabinet cameras sit in a pair on the chosen side, clear of the beacon', () => {
  const row = { kind: 'barrierCabinet', size: [0.36, 0.8, 1.2], beacon: 0xb12a24 },
    plain = built(row);
  for (const side of [-1, 1]) {
    const equipped = built({ ...row, cameras: { side, apart: 0.4, reach: 0.24 } }),
      heads = equipped.corners.slice(plain.corners.length);
    assert.ok(heads.length);
    assert.deepEqual(equipped.corners.slice(0, plain.corners.length), plain.corners);
    for (const sign of [-1, 1]) {
      const half = heads.filter(([, , z]) => z * sign > 0);
      assert.ok(half.some(([x]) => Math.abs(x * side - 0.18) < 1e-5));
      assert.ok(half.some(([x]) => x * side > 0.42));
      assert.ok(half.every(([x, y, z]) => x * side >= 0.179 && y < 1.2 && Math.abs(Math.abs(z) - 0.2) < 0.09));
    }
  }
});
