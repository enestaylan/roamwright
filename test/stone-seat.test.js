import assert from 'node:assert/strict';
import test from 'node:test';
import { STONE_SEAT, seatStone } from '../geometry/stones/stone-seat.js';

const seatOn = (groundAt, size, seat) => {
  const out = { sink: 0, slopeX: 0, slopeZ: 0 };
  return seatStone(groundAt, { x: 0, z: 0, size }, out, seat) ? out : null;
};

test('a stone lies on level ground as it was laid', () => {
  assert.deepEqual(
    seatOn(() => 12, 2),
    { sink: 0, slopeX: 0, slopeZ: 0 },
  );
});

test('a stone leans with its slope and is sunk until its downhill side is in the ground', () => {
  const slope = 0.5,
    ground = x => slope * x,
    size = 4;
  for (const seat of [STONE_SEAT, { ...STONE_SEAT, leans: 0 }]) {
    const { sink, slopeX, slopeZ } = seatOn(ground, size, seat);
    assert.ok(Math.abs(slopeX - slope * seat.leans) < 1e-9 && slopeZ === 0);
    const foot = -sink - (slopeX * size) / 2; // the height of its downhill edge
    assert.ok(foot <= ground(-size / 2) + 1e-9, `${foot} stands clear`);
    assert.ok(sink < size * STONE_SEAT.deepest + size * STONE_SEAT.banked);
  }
});

test('none lies on a sheer face, on the brow of a drop or where there is no ground', () => {
  assert.equal(
    seatOn(x => 1.2 * x, 1),
    null,
  );
  assert.equal(
    seatOn(x => (x < -1 ? -9 : 0), 3),
    null,
  );
  assert.equal(
    seatOn(() => NaN, 3),
    null,
  );
});

test('it stands at the foot of a wall, which holds nothing of it up', () => {
  assert.ok(seatOn(x => (x > 1 ? 0.8 : 0), 2));
});
