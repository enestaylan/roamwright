import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group } from 'three';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { WORK_BOATS, layWorkBoat } from '../geometry/vehicles/work-boat.js';
import { cityUniforms } from '../rendering/towns/city-material.js';
import { boatsAlong, createMooredBoats } from '../rendering/vehicles/moored-boats.js';

const AT = { x: 0, y: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0 };

test('a boat has the length, the breadth and the draught of her form', () => {
  for (const [name, form] of Object.entries(WORK_BOATS)) {
    const faces = new CityFaces();
    layWorkBoat(faces.place(AT), form);
    const { position } = faces.parts(),
      [x, y, z] = [0, 1, 2].map(axis => Array.from({ length: position.length / 3 }, (_, i) => position[i * 3 + axis]));
    assert.ok(position.every(Number.isFinite), name);
    assert.ok(
      Math.abs(Math.max(...z) - Math.min(...z) - form.length) < form.length * 0.12,
      `${name} is ${Math.max(...z) - Math.min(...z)} m long`,
    );
    assert.ok(Math.max(...x) - Math.min(...x) < form.beam * 1.4 && Math.max(...x) - Math.min(...x) > form.beam * 0.95, name);
    assert.ok(Math.min(...y) <= -form.draught * 0.9 && Math.min(...y) > -form.draught * 1.5, name);
  }
});

test('boats lie along a quay on its water side, clear of its wall, and are rocked no two alike', () => {
  const quay = [[0, 0], [60, 0], [60, 40]], // prettier-ignore
    boats = boatsAlong(quay, { out: 0.5, forms: ['fishing', 'dinghy'], every: 12, taken: 1, post: 1.8, seed: 3 });
  assert.ok(boats.length >= 7);
  for (const { x, z, form, line } of boats) {
    const off = z > 0.5 && x < 60 ? Math.min(z, 60 - x) : 0;
    assert.ok(off > WORK_BOATS[form].beam / 2 + 0.4, `${form} at ${x}, ${z}`);
    assert.equal(line[1], 1.8);
  }
  const group = new Group(),
    moored = createMooredBoats({ group, uniforms: cityUniforms(), boats });
  moored.update(10);
  const [a, b] = moored.meshes.map(({ rotation, position }) => [rotation.z, position.y]);
  assert.notDeepEqual(a, b);
  for (let t = 0; t < 60; t += 0.7) {
    moored.update(t);
    for (const { rotation, position } of moored.meshes) assert.ok(Math.abs(rotation.z) < 0.1 && Math.abs(position.y) < 0.12);
  }
  moored.update(1, { x: 5000, z: 0 });
  assert.ok(moored.meshes.every(({ visible }) => !visible));
  assert.throws(() => createMooredBoats({ group, uniforms: cityUniforms(), boats: [{ form: 'canoe', x: 0, z: 0, yaw: 0 }] }), RangeError);
});

test('a boat that sells from her deck carries her counter and her bulbs, and tells where it smokes', () => {
  const group = new Group(),
    plain = { form: { ...WORK_BOATS.launch, awning: undefined, house: undefined, deck: 0.7 }, x: 20, z: 6, yaw: Math.PI / 2 },
    sells = {
      ...plain,
      aboard: [{ form: { base: 'grill', wheels: { count: 0 }, clear: 0 }, y: 0.7, turn: Math.PI / 2 }],
      strings: [{ from: [0, 3.4, -4], to: [0, 3.4, 4], posts: 2.7 }],
    },
    moored = createMooredBoats({ group, uniforms: cityUniforms(), boats: [plain, sells] }),
    [bare, full] = moored.meshes.map(({ geometry }) => geometry.index.count);
  assert.ok(full > bare * 1.5);
  assert.equal(moored.smoke.length, 1);
  const [x, y, z] = moored.smoke[0];
  assert.ok(Math.abs(x - 20) < 2 && Math.abs(z - 6) < 1 && y > 2.5 && y < 5, `${x}, ${y}, ${z}`);
});
