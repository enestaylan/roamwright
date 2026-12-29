// What falls out of a house by night lies on the ground before its doors and low windows, and nowhere behind them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { frontGlows } from '../geometry/premises/front-glows.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { glowTexels } from '../math/light/lamp-texels.js';

const plan = {
    ...{ name: 'Hut', at: [100, 50], turn: Math.PI / 2, y: 2 },
    outline: [[-4, -3], [-4, 3], [4, 3], [4, -3]], // prettier-ignore
    storeys: [3, 3, 3].map((height, i) => ({ height, rooms: { name: `room ${i}`, ...(i || { doors: [{ at: [0, 3], wide: 2 }] }) } })),
    style: { windows: { every: 2, width: 1.2, sill: 0.9, head: 2.2 } },
  },
  building = readBuilding(plan);

test('doors and low windows shine out, and all of it outside', () => {
  const glows = frontGlows(building);
  assert.ok(glows.length > 4, `${glows.length} lights`);
  for (const { x, z, to, out } of glows) {
    const [mx, mz] = [(x + to[0]) / 2 - 100, (z + to[1]) / 2 - 50];
    assert.ok(mx * out[0] + mz * out[1] > 2.5, 'they look away from the house');
    assert.ok(Math.abs(Math.hypot(...out) - 1) < 1e-9);
  }
  const { data, width, rect } = glowTexels(glows),
    at = (x, z) =>
      data[(Math.floor((z - rect[1]) * rect[3] * (data.length / 4 / width)) * width + Math.floor((x - rect[0]) * rect[2] * width)) * 4 + 1],
    door = glows.at(-1),
    before = [(door.x + door.to[0]) / 2, (door.z + door.to[1]) / 2];
  assert.ok(at(before[0] + door.out[0], before[1] + door.out[1]) > 120, 'it is bright before the door');
  assert.equal(at(100, 50), 0, 'and not within');
});

test('a window high over the ground lights none of it', () => {
  const low = frontGlows(building).length,
    deep = frontGlows(building, { groundAt: () => -20 });
  assert.equal(deep.length, 1, 'the door alone');
  assert.ok(frontGlows(building, { highest: 9 }).length > low);
});
