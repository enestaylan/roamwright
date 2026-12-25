import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { lieOnGround, lyingProp } from '../geometry/land/ground-lie.js';
import { TRS } from '../geometry/builder/primitives.js';
import { createKitFrame } from '../geometry/towns/house-kit-frame.js';

const FOOT = { wide: 2.4, deep: 4.8 };

test('a thing with a broad foot lies on the slope under it, whichever way it is turned', () => {
  const ground = (x, z) => 7 + 0.18 * x - 0.11 * z;
  for (const turn of [0, 0.7, Math.PI / 2, 2.9, -1.3]) {
    const { y, tip, roll } = lieOnGround(ground, 20, -30, turn, FOOT),
      frame = TRS(20, y, -30, 1, 1, 1, turn, tip, roll).clone();
    for (const across of [-1.2, 0, 1.2])
      for (const along of [-2.4, 0, 2.4]) {
        const p = new Vector3(across, 0, along).applyMatrix4(frame);
        assert.ok(Math.abs(p.y - ground(p.x, p.z)) < 1e-6, `at ${across}, ${along}, turned ${turn}`);
      }
  }
  const level = lieOnGround(() => 3, 1, 2, 0.4, FOOT);
  assert.deepEqual([level.y, Math.abs(level.tip), Math.abs(level.roll)], [3, 0, 0]);
  // a stone under one corner lifts it a little, and does not throw it over
  const bumpy = lieOnGround((x, z) => (x > 1 && z > 2 ? 0.4 : 0), 0, 0, 0, FOOT);
  assert.ok(bumpy.y < 0.05 && Math.abs(bumpy.tip) < 0.05 && Math.abs(bumpy.roll) < 0.1);
});

test('a lying prop is built tipped, and what comes after it in the kit is not', () => {
  const { kitNew, kitAt } = createKitFrame(),
    board = kit => (kit.wood.box(0, 0, 0, 2, 0.2, 4, [0.5, 0.4, 0.3]), 'made'),
    highest = prop => {
      const kit = kitNew();
      let made;
      kitAt(kit, 0, 0, 0, 0, false, k => (made = prop(k)));
      const { position } = kit.wood.parts();
      return [made, Math.max(...position.filter((_, i) => i % 3 === 1)), kit];
    },
    [, flat] = highest(board),
    [made, tipped, kit] = highest(lyingProp(board, { tip: 0.2, roll: 0 }));
  assert.equal(made, 'made');
  assert.ok(tipped > flat + 0.3, 'its far end stands higher');
  assert.deepEqual(kit.stone.M.elements, TRS(0, 0, 0).elements, 'the kit has its own frame again');
});
