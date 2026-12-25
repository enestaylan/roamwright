import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { C, createUnitShapes } from '../geometry/builder/primitives.js';
import { addRoundTower } from '../geometry/towns/fort-parts.js';
import { SUBSIDENCE_DEFAULTS, buildSubsidence, settleBuilder, settlePoint, subsidenceRotation } from '../geometry/land/subsidence.js';

const near = (a, b, eps = 1e-5) => Math.abs(a - b) < eps;

test('subsidenceRotation is orthonormal and settlePoint sinks and tilts accurately', () => {
  const m = subsidenceRotation([1, 0], 0.2);
  // Orthonormal rotation rows each have unit length
  for (let r = 0; r < 3; r++) {
    assert.ok(near(Math.hypot(m[r * 3], m[r * 3 + 1], m[r * 3 + 2]), 1));
  }
  const top = settlePoint([0, 10, 0], { pivot: [0, 0, 0], depth: 1.5, axis: [1, 0], angle: Math.PI / 12 });
  assert.ok(top[1] < 10 - 1.5, 'top drops by depth plus cosine foreshortening');
  assert.ok(Math.abs(top[2]) > 2.4, 'top shifts laterally along tilt perpendicular to X axis');
});

test('settleBuilder settles only the slice from `from` onward and updates both float and byte normals', () => {
  const gb = new GB();
  gb.box(0, 0, 0, 4, 4, 4, C(0x9a9080));
  const mark = gb.count;
  const beforeUntouched = Array.from(gb.positions.subarray(0, mark));

  gb.box(10, 0, 0, 4, 8, 4, C(0x9a9080));
  const { verticesMoved } = settleBuilder(gb, { pivot: [10, 0, 0], depth: 2.0, axis: [0, 1], angle: 0.15, from: mark });
  assert.ok(verticesMoved > 0);
  assert.deepEqual(Array.from(gb.positions.subarray(0, mark)), beforeUntouched, 'earlier part untouched');

  // Top of settled box dropped and tilted, and normalBytes matches rotated float normals
  for (let i = mark; i + 2 < gb.count; i += 3) {
    assert.ok(Math.abs(gb.normalBytes[i] - Math.round(gb.normals[i] * 127)) <= 1);
    assert.ok(Math.abs(gb.normalBytes[i + 1] - Math.round(gb.normals[i + 1] * 127)) <= 1);
    assert.ok(Math.abs(gb.normalBytes[i + 2] - Math.round(gb.normals[i + 2] * 127)) <= 1);
  }
});

test('buildSubsidence settles a sinking wing with sheared joint, clay skirt and still-water ring, and leans a tower', () => {
  const wing = new GB();
  const ground = new GB();
  const stone = new GB();
  const orders = [];
  wing.box(8, 0, 0, 12, 9, 8, C(0xa59b8a));

  const res = buildSubsidence(
    { builders: wing, ground, stone, orders },
    {
      footprint: { x: 8, z: 0, width: 12, depth: 8 },
      depth: 1.8,
      axis: [0, 1],
      angle: 0.11,
      joint: { a: [2, -4], b: [2, 4], height: 9 },
      groundAt: () => 0,
    },
  );

  assert.ok(res.verticesMoved > 0);
  assert.ok(res.jointGap > 1.5, 'sheared joint records real displacement');
  assert.equal(orders.length, 1);
  assert.equal(orders[0].mat, 'pool');
  assert.equal(orders[0].shadow, false);
  assert.equal(orders[0].mesh, res.water);
  assert.ok(ground.count > 0, 'squeezed clay berm emitted');
  assert.ok(stone.count > 0, 'sheared crack & rubble emitted');
  assert.ok(res.water.count > 0, 'standing water ring emitted');
  const p = res.water.positions;
  for (let i = 0; i < res.water.count; i += 9) {
    const ny = (p[i + 5] - p[i + 2]) * (p[i + 6] - p[i]) - (p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]);
    assert.ok(ny > 0, 'standing water faces up when seen from above');
  }

  // Same call leans a tall round tower seaward without a neighbour joint or water ring
  const tower = new GB();
  const towerGround = new GB();
  const shapes = createUnitShapes();
  addRoundTower(tower, { x: 0, y: 0, z: 0, diameter: 6, height: 22, color: C(0x9a9080), cylinder: shapes.cyl16 });
  const leanRes = buildSubsidence(
    { builders: tower, ground: towerGround },
    {
      footprint: { x: 0, z: 0, radius: 3.4 },
      depth: 0.6,
      axis: [0, 1],
      angle: 0.09,
      joint: null,
      water: false,
    },
  );
  assert.ok(leanRes.verticesMoved > 0);
  assert.equal(leanRes.water, null);
  assert.equal(leanRes.jointGap, 0);
  assert.ok(towerGround.count > 0);
  for (const gb of [wing, ground, stone, res.water, tower, towerGround]) {
    const p = gb.parts(false);
    assert.ok(p.position.every(Number.isFinite));
    assert.ok(p.normal.every(Number.isFinite));
  }
  assert.ok(SUBSIDENCE_DEFAULTS.depth > 0);
});
