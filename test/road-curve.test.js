// The line of a map becomes a road without corners, and its points stay where others join it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gradeWays } from '../geometry/ground/graded-ways.js';
import { curvedLine } from '../math/plane/curve.js';

const turns = line =>
  line.slice(1, -1).map(([x, z], i) => {
    const [a, b] = [Math.atan2(z - line[i][1], x - line[i][0]), Math.atan2(line[i + 2][1] - z, line[i + 2][0] - x)];
    return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
  });

test('a bend is shared out over the stretches beside it and every point stays', () => {
  const line = [[0, 0], [30, 0], [52, 21], [60, 50], [60, 90], [60, 120]], // prettier-ignore
    curved = curvedLine(line);
  for (const [x, z] of line) assert.ok(curved.some(([u, v]) => u === x && v === z));
  assert.ok(Math.max(...turns(line)) > 0.7);
  assert.ok(Math.max(...turns(curved)) < 0.16, `${Math.max(...turns(curved))}`);
});

test('a straight line gains no points and a short stretch no crumbs', () => {
  assert.equal(curvedLine([[0, 0], [30, 0], [60, 0]]).length, 3); // prettier-ignore
  assert.equal(curvedLine([[0, 0], [1, 0], [1, 1]]).length, 3); // prettier-ignore
  assert.ok(curvedLine([[0, 0], [1, 0], [1, 1]], { least: 0.2 }).length > 6); // prettier-ignore
});

test('points of a graded road that fall together are given once', () => {
  const [{ line }] = gradeWays({ heightAt: () => 2, ways: [{ line: [[0, 0], [10, 0], [10.2, 0.1], [20, 3]] }] }); // prettier-ignore
  assert.deepEqual(line.map(([x, , z]) => [x, z]), [[0, 0], [10, 0], [20, 3]]); // prettier-ignore
  assert.equal(gradeWays({ heightAt: () => 2, ways: [{ line: [[0, 0], [0.1, 0]] }] })[0].line.length, 2); // prettier-ignore
});
