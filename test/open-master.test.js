import assert from 'node:assert/strict';
import test from 'node:test';
import { openMaster } from '../rendering/camera/open-master.js';

const two = { ann: { p: [-1, 0], face: [1, 0] }, bob: { p: [1, 0], face: [-1, 0] } };

test('it stands across the line between two who face one another, and before the faces of those who look one way', () => {
  const [[at, x, y, z, lookX, lookY, lookZ], [end]] = openMaster(two, 12);
  assert.deepEqual([at, end, lookX, lookZ], [0, 12, 0, 0]);
  assert.ok(Math.abs(z) > Math.abs(x) && y > lookY, 'the two of them are seen from the side');
  const [[, , , before]] = openMaster({ ann: { p: [0, 0], face: [0, 1] }, bob: { p: [2, 0], face: [2, 1] } }, 5);
  assert.ok(before > 3, 'they look south, and it stands there');
});

test('it goes round to where nothing is before it, and nearer where there is no room', () => {
  const [[, , , first]] = openMaster(two, 5),
    [[, , , other]] = openMaster(two, 5, { isBlocked: (_x, _y, z) => Math.sign(z) === Math.sign(first) });
  assert.ok(first * other < 0, 'from the other side');
  const [[, x, , z]] = openMaster(two, 5, { isBlocked: (east, _y, south) => Math.hypot(east, south) > 5 });
  assert.ok(Math.hypot(x, z) <= 5);
});

test('in a narrow street it comes nearer before it looks along them, one behind the other', () => {
  const street = (_x, _y, z) => Math.abs(z) > 4.6,
    [[, x, , z], [, endX, , endZ]] = openMaster({ ann: { p: [-3.5, 0] }, bob: { p: [3.5, 0] } }, 9, { isBlocked: street });
  for (const [east, south] of [
    [x, z],
    [endX, endZ],
  ]) {
    // prettier-ignore
    assert.ok(Math.abs(south) <= 4.6);
    const apart = Math.abs(Math.atan2(-3.5 - east, -south) - Math.atan2(3.5 - east, -south));
    assert.ok(Math.min(apart, 2 * Math.PI - apart) > 0.14, 'one stands before the other');
  }
  assert.ok(
    openMaster(two, 5, { isBlocked: (_x, _y, south) => Math.abs(south) > 0.7 })[0].every(Number.isFinite),
    'and along them where there is nothing else',
  );
});

test('nobody walks into it: it stands off the ways they go', () => {
  const [[, x, , z]] = openMaster(two, 5),
    steps = [[1, 'move', 'ann', x, z, 3], [3, 'act', 'ann', 'wave'], [4, 'place', 'bob', 30, 30], [5, 'move', 'bob', 30, 40, 3]], // prettier-ignore
    [[, east, , south]] = openMaster(two, 5, { steps });
  assert.ok(Math.hypot(east - x, south - z) > 2.2);
  assert.deepEqual(openMaster(two, 5, { steps: steps.slice(1) }), openMaster(two, 5));
});

test('one who comes later is not looked for as it opens', () => {
  const rows = openMaster({ ...two, eve: { p: [40, 0], hide: true } }, 5);
  assert.deepEqual(rows, openMaster(two, 5));
});
