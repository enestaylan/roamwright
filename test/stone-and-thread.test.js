import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCornerCobweb, buildStandingStones, GeometryBuilder, mulberry32 } from '../index.js';

test('a megalith ring seats upright stones, skips fallen colliders and leaves an approach to a sealed door', () => {
  const builder = new GeometryBuilder();
  const ground = (x, z) => 10 + x / 8 - z / 4;
  const circles = [];
  const boxes = [];
  const center = { x: 24, z: -16 };
  const doorway = { x: 19, z: -16 };
  const ring = {
    ground,
    random: mulberry32(78),
    radius: 12,
    count: 4,
    phase: 0,
    fallen: [2],
    doorway,
    rubbleCount: 0,
    addCircle: (...circle) => circles.push(circle),
    addBox: (...box) => boxes.push(box),
  };
  assert.deepEqual(buildStandingStones(builder, center, ring), { x: 15, y: ground(19, -16), z: -16 });
  assert.deepEqual(circles, [
    [36, -16, 1.1],
    [24, -4, 1.1],
    [23.999999999999996, -28, 1.1],
  ]);
  assert.deepEqual(boxes, [[19, -16, 1, 2.6]]);
  const parts = builder.parts(true);
  assert.ok(parts.position.length > 500);
  assert.ok(parts.position.every(Number.isFinite));
  const repeated = new GeometryBuilder();
  buildStandingStones(repeated, center, { ...ring, random: mulberry32(78), addCircle: undefined, addBox: undefined });
  assert.deepEqual(repeated.parts(true), parts);
  assert.equal(buildStandingStones(new GeometryBuilder(), center, { count: 0, rubbleCount: 0 }), null);
});

test('cobweb spokes share the corner and rings run inside either wall', () => {
  for (const wallSign of [-1, 1]) {
    const strands = [];
    const builder = { add: (_shape, _color, matrix) => strands.push(matrix.clone()) };
    buildCornerCobweb(builder, 8, 3, 2, { wallSign, random: () => 0.5 });
    assert.equal(strands.length, 16);
    for (const strand of strands.slice(0, 6)) assert.deepEqual(strand.elements.slice(12, 15), [8, 3, 2]);
    assert.ok(Math.abs(strands[6].elements[14] - (2 - wallSign * 0.2)) < 1e-12);
    assert.ok(Math.abs(strands[11].elements[14] - (2 - wallSign * 0.36)) < 1e-12);
    const first = strands[0].elements;
    assert.ok(Math.abs(first[6] + wallSign * 0.675) < 1e-12);
  }
});
