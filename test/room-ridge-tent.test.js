import assert from 'node:assert/strict';
import test from 'node:test';
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';
import { pitchRidgeTent } from 'roamwright/geometry/rooms/room-ridge-tent.js';

const ORIGIN = { x: 40, z: -60 };

test('a ridge tent to go into: canvas between its ridge and its walls, a doorway off its middle, and its ceiling the slope', () => {
  const room = createRoomKit().startRoom('tent', ORIGIN),
    { half, doorway, ceiling, linen } = pitchRidgeTent(room, {
      wide: 6,
      long: 5,
      eaves: 1.8,
      peak: 3,
      door: { at: 1.5, wide: 1.2, high: 1.7 },
    });
  assert.deepEqual([half, doorway, linen], [[3, 2.5], [1.5, 2.5], true]); // prettier-ignore
  assert.equal(ceiling(0), 3);
  assert.ok(Math.abs(ceiling(-3) - 1.8) < 1e-9 && ceiling(-1.5) > 2.3);
  const [day] = room.windows;
  assert.deepEqual([day.x - ORIGIN.x, day.z - ORIGIN.z, day.w, day.h], [1.5, 2.5, 1.2, 1.7]);
  // no wall keeps the light off the doorway, and the four about it do
  const bars = (x, z) =>
    room.occluders.some(box => Math.abs(x - box.x) < box.hx && Math.abs(z - box.z) < box.hz && Math.abs(1 - box.y) < box.hy);
  const at = (x, z) => bars(ORIGIN.x + x, ORIGIN.z + z);
  assert.deepEqual([at(1.5, 2.5), at(-1, 2.5), at(2.8, 2.5), at(3, 0), at(-3, 0), at(0, -2.5)], [false, true, true, true, true, true]);
  const { p } = room.B.cloth,
    out = Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3] - ORIGIN.x, p[i * 3 + 1], p[i * 3 + 2] - ORIGIN.z]);
  assert.ok(
    out.every(([x, y, z]) => Math.abs(x) < 3.2 && y > -0.1 && y < 3.2 && Math.abs(z) < 3),
    'its cloth keeps to its measures',
  );
  assert.ok(!out.some(([x, y, z]) => Math.abs(x - 1.5) < 0.5 && y > 0.1 && y < 1.6 && z > 2.45), 'nothing hangs in the doorway');
});

test('its floor may be the bare earth', () => {
  const cloth = sheet => {
    const room = createRoomKit().startRoom('tent', ORIGIN);
    pitchRidgeTent(room, { sheet });
    return room.B.cloth.count;
  };
  assert.ok(cloth(null) < cloth(0x5c4e3c));
});
