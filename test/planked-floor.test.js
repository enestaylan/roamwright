import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../index.js';
import { buildPlankedFloor } from '../geometry/towns/planked-floor.js';

test('buildPlankedFloor conforms continuously to a sagged bowl with upward normals', () => {
  const builder = new GeometryBuilder();
  const bowlHeight = (x, z) => -0.45 * Math.exp(-(x * x + z * z) * 0.15);
  buildPlankedFloor(builder, { xMin: -3, xMax: 3, zMin: -3, zMax: 3 }, bowlHeight, {
    plankWidth: 0.3,
    lengthStep: 0.5,
    color: [0.36, 0.28, 0.19],
  });
  const parts = builder.parts();
  assert.ok(parts.position.length > 1000);
  let minY = Infinity,
    maxY = -Infinity;
  for (let i = 0; i < parts.position.length; i += 3) {
    minY = Math.min(minY, parts.position[i + 1]);
    maxY = Math.max(maxY, parts.position[i + 1]);
    assert.ok(parts.normal[i + 1] > 0.85, 'floor normal should point upward');
  }
  assert.ok(minY < -0.4, 'centre of bowl should sag');
  assert.ok(maxY > -0.1, 'outer rim should stay near level');
});
