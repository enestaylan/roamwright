import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AMPHITHEATRE_DEFAULTS, buildAmphitheatre } from '../geometry/towns/amphitheatre.js';
import { GB } from '../geometry/builder/builder.js';

const extent = pos => {
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3)
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], pos[i + k]);
      hi[k] = Math.max(hi[k], pos[i + k]);
    }
  return { lo, hi };
};

test('an amphitheatre fills its ellipse, its wall the height of its storeys and attic, founded below the ground', () => {
  const colliders = [];
  const { builder, arena, gates, top } = buildAmphitheatre(
    new GB(),
    { x: 100, z: -40, y: 10 },
    {
      ground: () => 9,
      addCollider: (...box) => colliders.push(box),
    },
  );
  const D = AMPHITHEATRE_DEFAULTS,
    { lo, hi } = extent(builder.parts(false).position);
  assert.equal(top, 10 + D.storeys * D.storey + D.attic);
  assert.ok(hi[1] >= top && hi[1] < top + 0.02, 'nothing stands above the attic but what keeps two faces out of one plane');
  assert.ok(lo[1] <= 9 - D.sink + 1e-6, 'the footings reach below the ground');
  assert.ok(Math.abs(hi[0] - (100 + D.rx)) < 1.5 && Math.abs(lo[0] - (100 - D.rx)) < 1.5, 'the long axis along x');
  assert.ok(Math.abs(hi[2] - (-40 + D.rz)) < 1.5 && Math.abs(lo[2] - (-40 - D.rz)) < 1.5, 'the short axis along z');
  assert.deepEqual(arena, { rx: D.rx * D.arena, rz: D.rz * D.arena });
  assert.equal(gates.length, 4);
  assert.ok(Math.abs(gates[0][0] - (100 + D.rx)) < 1e-6 && Math.abs(gates[0][1] + 40) < 1e-6, 'the first gate ends the long axis');
  assert.equal(colliders.length, D.bays - D.gates * D.gateBays, 'every closed bay is walled; a gateway is open');
});

test('an amphitheatre turns its long axis with `turn`, and two gates stand on that axis alone', () => {
  const { builder, gates } = buildAmphitheatre(new GB(), { x: 0, z: 0, y: 0, turn: Math.PI / 2 }, { gates: 2, rx: 40, rz: 30 });
  const { lo, hi } = extent(builder.parts(false).position);
  assert.ok(hi[2] - lo[2] > hi[0] - lo[0], 'a quarter turn puts the long axis along z');
  assert.equal(gates.length, 2);
  assert.ok(Math.abs(gates[0][0]) < 1e-6 && Math.abs(Math.abs(gates[0][1]) - 40) < 1e-6);
  assert.ok(Math.abs(gates[0][1] + gates[1][1]) < 1e-6, 'the two gates face each other');
});
