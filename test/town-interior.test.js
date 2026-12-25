import assert from 'node:assert/strict';
import test from 'node:test';
import { townFrame, townMask } from '../geometry/towns/land-town-ground.js';
import { paintTown } from '../geometry/towns/town-ground.js';
import { FREE, KEPT, insideOutline, townPlan } from '../geometry/towns/town-plan.js';

const points = [
  [-6, 0.5],
  [5, 0.5],
  [2, 5],
  [1.5, 4.5],
  [0.5, 2.5],
  [-2, 6],
  [-2, 6],
  [-7, 6],
];
const p = { yaw: 0, inland: true, half: 4, depth: 7, town: {}, outline: points.map((a, i) => ({ a, b: points[(i + 1) % points.length] })) };

test('lots and paving use the same wall crossings at corners, recesses and clipped rows', () => {
  const plan = townPlan(p);
  const { data } = paintTown(plan, {}, []);
  for (let j = 0; j < plan.nv; j++)
    for (let i = 0; i < plan.nu; i++) {
      const k = j * plan.nu + i,
        inside = insideOutline(p, i + 0.5 - p.half, j + 0.5);
      assert.equal(plan.cells[k], inside ? FREE : KEPT);
      assert.equal(data[k * 4 + 3], inside ? 255 : 0);
    }
});

test('wall reach follows the surveyed legs even beyond the lot grid', () => {
  const f = townFrame({ id: 'port', plan: p, x: 0, z: 0, water: 0 });
  for (const near of [0, 3])
    for (let u = -20; u <= 20; u++)
      for (let v = -10; v <= 16; v++) {
        const reach = { near, far: near + 4 };
        assert.equal(townMask([f], u, -v, reach), townMask([{ ...f, outlineBounds: undefined }], u, -v, reach));
      }
});
