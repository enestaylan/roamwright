import assert from 'node:assert/strict';
import test from 'node:test';
import { pastGlass, stepBetween } from '../geometry/premises/inner-walls.js';

test('an open corner closes against both partitions on this floor whichever was read first', () => {
  const corner = [0, 0],
    open = (a, b) => ({ a, b, inner: [a, b], wall: { y: 3, kind: 'open' } }),
    piece = open([-2, 0], corner),
    next = open(corner, [0, 2]),
    east = { kind: 'glass', y: 3, from: corner, to: [2, 0], length: 2, thick: 0.08 },
    north = { kind: 'wall', y: 3, from: [0, -2], to: corner, length: 2, thick: 0.2 },
    walls = [{ ...north, y: 0, thick: 0.4 }, east, north],
    expected = [[-0.1, 0], corner, [0, 0.04]];
  assert.deepEqual(stepBetween({ walls }, piece, next), expected);
  assert.deepEqual(stepBetween({ walls: walls.reverse() }, piece, next), expected);
});

test('a partition reaches the pane, or the far face of its frame where the other side opens out', () => {
  const at = [3, 4],
    piece = { wall: { kind: 'wall' } },
    next = { wall: { kind: 'glass', a: 'office', b: 'hall', thick: 0.08 } },
    opening = { kind: 'open', from: at, to: [3, 7], a: 'study', b: 'hall' };
  assert.equal(pastGlass({ walls: [] }, piece, next, at), 0.0405);
  assert.equal(pastGlass({ walls: [opening] }, piece, next, at), 0.08);
  assert.equal(pastGlass({ walls: [opening] }, piece, { ...next, isB: true }, at), 0.0405);
});
