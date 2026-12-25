import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder, createQuarryOre, mulberry32 } from '../index.js';
import { C } from '../geometry/builder/primitives.js';

test('quarry chips keep a separate host palette and use local builder offsets', () => {
  const { oreChip } = createQuarryOre({ oreTones: [0xb04c29], hostTones: [0xcfb38d] });
  const ore = new GeometryBuilder();
  const host = Object.assign(new GeometryBuilder(), { ox: 5, oy: 2, oz: -7 });
  oreChip(ore, 1, 0, 3, 0.4, mulberry32(21));
  oreChip(host, 1, 0, 3, 0.4, mulberry32(21), true);
  const a = ore.parts(false),
    b = host.parts(false);
  assert.ok(a.position.length > 90);
  assert.deepEqual(a.normal, b.normal);
  assert.notDeepEqual(a.color, b.color);
  for (let i = 0; i < a.position.length; i += 3) {
    assert.ok(Math.abs(b.position[i] - a.position[i] - 5) < 1e-6);
    assert.ok(Math.abs(b.position[i + 1] - a.position[i + 1] - 2) < 1e-6);
    assert.ok(Math.abs(b.position[i + 2] - a.position[i + 2] + 7) < 1e-6);
  }
});

test('tips seat their fines on sampled ground and repeat with the same seed', () => {
  const { oreTip } = createQuarryOre({ spoilFines: 0x9e8a75 });
  const ground = (x, z) => 0.3 * x - 0.4 * z;
  const build = () => {
    const builder = new GeometryBuilder();
    oreTip(builder, ground, 5, 8, 3, mulberry32(17), true);
    return builder.parts(false);
  };
  const parts = build();
  assert.deepEqual(parts, build());
  assert.ok(parts.position.length > 8000);
  const [r, g, b] = C(0x9e8a75);
  for (let i = 0; i < 14 * 9; i += 9) {
    for (const point of [i + 3, i + 6]) {
      const [x, y, z] = parts.position.subarray(point, point + 3);
      assert.ok(Math.abs(y - ground(x, z)) < 1e-6);
    }
    const [red, green, blue] = parts.color.subarray(i, i + 3);
    assert.ok(Math.abs(red - r) + Math.abs(green - g) + Math.abs(blue - b) < 1e-6);
  }
});
