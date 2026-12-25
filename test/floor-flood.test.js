import assert from 'node:assert/strict';
import test from 'node:test';
import { floodFloor } from '../motion/solids/floor-flood.js';
import { createPlayer } from '../motion/visitor/player.js';
import { createSpaces } from '../motion/solids/spaces.js';

// A hall of 8 x 8 m parted by a wall with a doorway `door` metres wide, and a closed cell in its far corner.
function hall(door) {
  const spatial = createSpaces({ id: 'land', flyable: true }),
    side = (4 - door / 2) / 2,
    solid = [
      { x: -4 + side, z: 0, hx: side, hz: 0.1, rot: 0 },
      { x: 4 - side, z: 0, hx: side, hz: 0.1, rot: 0 },
      { x: 2, z: 3, hx: 0.1, hz: 1, rot: 0 },
      { x: 3, z: 2, hx: 1, hz: 0.1, rot: 0 },
    ],
    sp = spatial.addSpace({ id: 'hall', origin: { x: 0, z: 0 }, cx: 0, cz: 0, bx: 4, bz: 4, ground: () => 0, flyInside: true, solid });
  spatial.useSpace(sp);
  const { tread } = createPlayer(spatial, { eye: 1.7, radius: 0.55, radiusRoom: 0.3 });
  return { tread, sp };
}
const flood = (door, reach) => {
  const { tread, sp } = hall(door);
  return floodFloor((at, x, z) => tread(at, x, z, reach), { x: 0, y: 1.7, z: -3 }, sp);
};

test('a floor is come to through a doorway as wide as the walker, and a closed cell is not', () => {
  const wide = flood(0.9);
  assert.ok(wide.near(0, 3) < 0.2, 'through the door');
  assert.ok(wide.near(3, 3) > 0.5, 'not into the cell');
  assert.equal(wide.patches.length, 1);
  assert.ok(Math.hypot(wide.patches[0].x - 3, wide.patches[0].z - 3) < 1.2 && wide.patches[0].area > 1);
  assert.ok(flood(0.5).near(0, 3) > 2, 'half a metre is too narrow');
  assert.ok(flood(0.9, 0.55).near(0, 3) > 2, 'and so is 0.9 m for the width of open country');
});
