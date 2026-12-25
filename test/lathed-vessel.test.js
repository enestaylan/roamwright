import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../index.js';
import { revolveProfile, vesselHandle } from '../geometry/shapes/lathed-vessel.js';

test('revolveProfile builds hollow vessels and hooped stave tankards with outward unit normals', () => {
  const builder = new GeometryBuilder();
  revolveProfile(
    builder,
    [
      [0, 0],
      [0.06, 0],
      [0.055, 0.14],
      [0.062, 0.16],
    ],
    {
      origin: [1, 0.5, -2],
      segments: 12,
      wallThickness: 0.008,
      staves: true,
      hoops: [[0.22, 0.015, 0.004, 0.2, 0.2, 0.22]],
      color: [0.42, 0.3, 0.18],
    },
  );
  vesselHandle(builder, [1, 0.5, -2], {
    yaw: 0.4,
    spine: [
      [0.055, 0.03],
      [0.095, 0.08],
      [0.058, 0.13],
    ],
    tubeRadius: 0.009,
    color: [0.35, 0.25, 0.15],
  });
  const parts = builder.parts();
  assert.ok(parts.position.length >= 360);
  assert.equal(parts.position.length, parts.normal.length);
  for (let i = 0; i < parts.normal.length; i += 3) {
    const length = Math.hypot(parts.normal[i], parts.normal[i + 1], parts.normal[i + 2]);
    assert.ok(length > 0.95 && length < 1.05);
  }
});
