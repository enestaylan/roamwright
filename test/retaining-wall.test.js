// Check the actual height sampler at both edges, including walls that run against the grain of the grid.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SURFACE } from '../geometry/builder/city-surface.js';
import { heldHeights, workedHeights } from '../geometry/ground/ground-heights.js';
import { retainingWall } from '../geometry/towns/retaining-wall.js';

test('the grade breaks inside the concrete at every bearing and closes over both ends', () => {
  for (const angle of [0, 0.4, Math.PI / 4, 2.6, 4.7, 5.83]) {
    const ax = Math.cos(angle),
      az = Math.sin(angle),
      at = (u, w) => [0.37 + u * ax - w * az, -1.24 + u * az + w * ax],
      cell = 2,
      depth = 2 * cell * Math.SQRT2,
      { grade } = retainingWall({ from: at(0, 0), to: at(40, 0), foot: -3, high: 6, cell }),
      y = heldHeights(workedHeights({ heightAt: () => -8, cell, grades: [grade] }), cell);
    for (let u = 0; u <= 40; u += 0.25) {
      assert.ok(Math.abs(y(...at(u, -depth)) - 2.94) < 1e-6);
      if (u >= 12 && u <= 28) assert.ok(Math.abs(y(...at(u, 0)) + 3) < 1e-6);
    }
    for (const u of [0, 40]) assert.ok(y(...at(u, 0)) > 2.5);
  }
});

test('both views keep the face, the rail and a planted lip above the same solid', () => {
  const plan = { from: [0, 0], to: [40, 0], high: 5, cell: 2 },
    {
      walls: [{ near, far }],
      solids: [body, ...bars],
    } = retainingWall({ ...plan, ivy: [{ start: 21, long: 5 }] }).build(),
    plain = retainingWall(plan).build().walls[0];
  assert.ok(near.faces > far.faces && far.faces > plain.far.faces && near.faces > plain.near.faces);
  for (const parts of [near, far]) {
    assert.ok(parts.position.every(Number.isFinite));
    assert.ok(parts.box[1] < 0 && parts.box[4] > 5.9);
  }
  assert.equal(body.y1, 5);
  // the bank lies over its thickness up to the coping
  for (const { kind } of [near, far]) assert.ok(kind.some((stuff, i) => i % 4 === 0 && stuff === SURFACE.soil));
  assert.ok(bars.length && bars.every(({ y0, y1 }) => y0 <= 5 && y1 > 5.9));
  for (const options of [{ pitch: 0 }, { lift: -1 }, { cell: 0 }, { to: plan.from }])
    assert.throws(() => retainingWall({ ...plan, ...options }), RangeError);
});
