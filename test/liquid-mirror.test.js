import assert from 'node:assert/strict';
import test from 'node:test';
import { LIQUID_MIRROR_LOOK, createLiquidMirror, mirrorRing } from '../index.js';

const room = { min: [-3, 0, 0], max: [3, 5, 20] };

test('a ring runs out past the frame, turns back and closes where it began', () => {
  const reach = 4,
    crest = age => {
      let best = 0,
        at = 0;
      for (let r = 0; r < 6; r += 0.005) {
        const h = Math.abs(mirrorRing(r, age, reach));
        if (h > best) [best, at] = [h, r];
      }
      return at;
    },
    { speed } = LIQUID_MIRROR_LOOK;
  assert.ok(Math.abs(crest(2) - 2 * speed) < 0.1, 'out at its pace');
  assert.ok(crest(3) > crest(2));
  assert.ok(crest((reach + 2) / speed) < 2.2 && crest((reach + 2) / speed) > 1.8, 'and back in');
  assert.equal(mirrorRing(1, -1, reach), 0);
  assert.equal(mirrorRing(0, (2 * reach) / speed + 5, reach), 0, 'then the face is quiet');
  assert.ok(Math.abs(mirrorRing(5, 5 / speed, 9)) < Math.abs(mirrorRing(1, 1 / speed, 9)), 'lower the further it has gone');
});

test('a door of liquid metal keeps its rings and the people it shows', () => {
  const door = createLiquidMirror({ width: 3, height: 4, front: room, lights: [{ at: [0, 2, 9], radius: 1, color: [0.1, 0.2, 0.2] }] }),
    { uTouches, uReaches, uFigures } = door.mesh.material.uniforms;
  door.update(10, 0.5);
  door.touch(0.5, 1.2, 0.8);
  assert.deepEqual(uTouches.value[0].toArray(), [0.5, 1.2, 10, 0.8]);
  assert.ok(uReaches.value[0] > Math.hypot(2, 2.8));
  for (let i = 0; i < 6; i++) door.touch(0, 1);
  assert.equal(uTouches.value[0].x, 0, 'the oldest ring gives way');
  door.show(1, 0, 0, 3, 1.9, [0.1, 0.1, 0.1]);
  assert.equal(uFigures.value[1].w, 1.9);
  assert.ok(door.inside(1.4, 1) && !door.inside(1.4, 3.8) && !door.inside(0, 4.1));
  door.still();
  assert.ok(uTouches.value.every(t => t.w === 0) && uFigures.value.every(f => f.w === 0));
  door.dispose();
});
