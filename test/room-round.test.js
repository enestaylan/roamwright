import assert from 'node:assert/strict';
import test from 'node:test';
import { ROUND_SIDES, roundWalls } from '../geometry/rooms/room-round.js';

const DOOR = { i: 3, w: 1.8, h: 2.6, sill: 0 };

test('a round room closes: each wall begins where the last one ended', () => {
  const walls = roundWalls({ x: 4, z: -2, radius: 6 }, [DOOR]);
  assert.equal(walls.length, ROUND_SIDES);
  for (const [i, wall] of walls.entries()) {
    const next = walls[(i + 1) % walls.length];
    assert.ok(Math.hypot(wall.to[0] - next.from[0], wall.to[1] - next.from[1]) < 1e-9);
    assert.ok(Math.abs(Math.hypot(wall.from[0] - 4, wall.from[1] + 2) - 6) < 1e-9, 'every corner at the radius');
  }
});

test('a doorway stands in the middle of the wall that has its number', () => {
  const walls = roundWalls({ x: 0, z: 0, radius: 5 }, [DOOR], { sides: 8, turn: 0.2 });
  assert.equal(walls.length, 8);
  const { from, to, holes } = walls[3];
  assert.deepEqual(holes, [{ at: Math.hypot(to[0] - from[0], to[1] - from[1]) / 2, w: 1.8, h: 2.6, sill: 0 }]);
  assert.ok(walls.every((wall, i) => i === 3 || wall.holes.length === 0));
  const bearing = Math.atan2((from[1] + to[1]) / 2, (from[0] + to[0]) / 2);
  assert.ok(Math.abs(bearing - ((3.5 / 8) * 2 * Math.PI + 0.2)) < 1e-9);
});

test('an uneven ring sets its corners in and out by a few hundredths, the same each time', () => {
  const place = { x: 0, z: 0, radius: 10 },
    walls = roundWalls(place, [], { rough: true }),
    off = walls.map(({ from }) => Math.hypot(...from) - 10);
  assert.ok(off.some(d => Math.abs(d) > 0.1) && off.every(d => Math.abs(d) <= 0.6));
  assert.deepEqual(roundWalls(place, [], { rough: true }), walls);
  assert.notDeepEqual(roundWalls(place, [], { rough: true, seed: 3 }), walls);
});
