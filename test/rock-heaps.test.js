import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { heapRocks, lineRocks } from '../geometry/land/rock-heaps.js';

// What a sink is given, each with the middle of its breadth, how high it is and which way its top leans.
function sinkOf() {
  const given = [];
  return { given, add: (shape, color, matrix) => given.push({ shape, color, at: matrix.clone() }) };
}
const shape = {},
  ground = (x, z) => 0.1 * x + 0.05 * z;

test('rocks heaped about a middle stand highest there and none where they may not', () => {
  const sink = sinkOf(),
    laid = heapRocks(sink, {
      shape,
      ground,
      x: 5,
      z: -3,
      reach: [20, 10],
      count: 200,
      wide: [2, 4],
      high: 9,
      edge: 0.1,
      vary: 0.1,
      but: x => x < 0,
    });
  assert.equal(laid.length, sink.given.length);
  assert.ok(laid.length < 200 && laid.every(({ x }) => x >= 0));
  for (const { x, z, wide } of laid) {
    assert.ok(Math.hypot((x - 5) / 20, (z + 3) / 10) <= 1.0001);
    assert.ok(wide >= 2 && wide <= 4);
  }
  const mean = some => some.reduce((sum, { high }) => sum + high, 0) / some.length,
    far = ({ x, z }) => Math.hypot((x - 5) / 20, (z + 3) / 10) > 0.7;
  assert.ok(mean(laid.filter(far)) * 2 < mean(laid.filter(rock => !far(rock))));
  const lowest = new Vector3().setFromMatrixPosition(sink.given[0].at);
  assert.ok(Math.abs(lowest.y - (ground(laid[0].x, laid[0].z) - 0.1 * laid[0].high)) < 1e-9, 'each is sunk by its share');
});

test('rocks along a line stand on it, turned with it, and lean over to its left', () => {
  const sink = sinkOf(),
    laid = lineRocks(sink, { shape, ground: () => 0, line: [[0, 0], [0, 60]], every: 3, wide: 3, deep: 1, high: 8, lean: 0, turn: 0, over: 0.4 }); // prettier-ignore
  assert.equal(laid.length, 20);
  for (const [i, { x, z }] of laid.entries()) {
    assert.ok(Math.abs(x) < 1e-9 && z > 0 && z < 60);
    const top = new Vector3(0, 1, 0).applyMatrix4(sink.given[i].at).sub(new Vector3().setFromMatrixPosition(sink.given[i].at)),
      broad = new Vector3(1, 0, 0).applyMatrix4(sink.given[i].at).sub(new Vector3().setFromMatrixPosition(sink.given[i].at));
    assert.ok(Math.abs(broad.x) < 1e-6, 'its breadth lies along the line');
    assert.ok(top.x > 1, 'it leans to the left of one who goes along it');
  }
  const ring = lineRocks(sinkOf(), { shape, ground: () => 0, line: [[0, 0], [30, 0], [30, 30], [0, 30]], closed: true, every: 4, wide: 3, deep: 2, high: 3 }); // prettier-ignore
  assert.equal(ring.length, 30, 'a closed line runs on to its first point');
});
