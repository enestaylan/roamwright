import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { FOUNTAINS, buildFountain } from '../geometry/towns/landmark-fountain.js';

function built(form, at = { x: 0, z: 0, yaw: 0 }) {
  const faces = new CityFaces(),
    told = buildFountain(faces, at, form),
    { position } = faces.parts(),
    axis = k => Array.from({ length: position.length / 3 }, (_, i) => position[i * 3 + k]);
  return { ...told, x: axis(0), y: axis(1), z: axis(2) };
}

test('each fountain is as broad and high as told, and its water stands in its trough', () => {
  for (const [name, form] of Object.entries(FOUNTAINS)) {
    const { x, y, z, spouts, water, solid } = built(form),
      [wide, high] = [form.wide ?? 4.6, form.high ?? 4.3];
    assert.ok([...x, ...y, ...z].every(Number.isFinite), name);
    assert.ok(Math.max(...x) >= wide / 2 && Math.max(...x) < wide / 2 + 1.1, name);
    assert.ok(Math.max(...y) > high && Math.max(...y) < high + 0.8, `${name}: ${Math.max(...y)}`);
    assert.equal(spouts.length, form.spouts ?? 1);
    assert.ok(
      spouts.every(([, up]) => up > water[1]),
      `${name}: it runs down`,
    );
    assert.ok(Math.abs(solid.points[1][0] - wide / 2) < 1e-9);
  }
});

test('it turns to where it is told to look, and says what it cannot be made of', () => {
  const { water, solid } = built({}, { x: 10, y: 2, z: 5, yaw: Math.PI / 2 });
  assert.ok(water[0] > 10.7 && Math.abs(water[2] - 5) < 1e-9 && water[1] > 2);
  assert.ok(solid.y1 > 6);
  assert.throws(() => built({ stuff: ['butter', 0, 0] }), /butter/);
});
