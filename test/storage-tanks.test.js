import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildStorageTanks } from '../geometry/towns/storage-tanks.js';

const build = tank => {
  const faces = new CityFaces(),
    [solid] = buildStorageTanks(faces, [tank], () => 4),
    { position, normal, faces: count } = faces.parts();
  const corners = Array.from({ length: count * 4 }, (_, i) => ({
    at: [...position.slice(i * 3, i * 3 + 3)],
    looks: [...normal.slice(i * 4, i * 4 + 3)],
  }));
  return { solid, corners, count };
};

test('a standing tank reaches from under the ground to its rail, and nothing of it stands far from its shell', () => {
  const { solid, corners, count } = build({ x: 10, z: -3, radius: 5, high: 7 }),
    heights = corners.map(({ at }) => at[1]);
  assert.ok(Math.min(...heights) < 3.5 && Math.max(...heights) > 11.9 && Math.max(...heights) < 12.5);
  assert.ok(corners.every(({ at: [x, , z] }) => Math.hypot(x - 10, z + 3) < 5.5));
  assert.ok(count < 2600, `${count} faces`);
  assert.equal(solid.y1, 11);
});

test('a lying tank is round, closed at its ends and clear of the ground, and its shell looks outward', () => {
  const { corners } = build({ x: 0, z: 0, radius: 1.3, long: 11, turn: 0 }),
    shell = corners.filter(({ at: [x, y] }) => Math.abs(x) > 3.6 && y > 4.3);
  assert.ok(Math.max(...shell.map(({ at }) => at[0])) > 5.4);
  for (const { at, looks } of shell) {
    const [x, y, z] = at,
      off = Math.hypot(y - 4 - 0.45 - 1.3, z);
    assert.ok(off < 1.31 && y > 4.4, `${at}`);
    if (off > 1) assert.ok(looks[1] * (y - 5.75) + looks[2] * z > 0, `inward at ${x}`);
  }
});
