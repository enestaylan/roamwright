import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { FERRY, FERRY_FORMS, layFerry } from '../geometry/vehicles/ferry.js';
import { createCityFerry } from '../rendering/towns/city-ferry.js';
import { cityUniforms } from '../rendering/towns/city-material.js';

test('a ferry of every form is as long, broad and deep as it says, and stands on nothing but her hull', () => {
  for (const [name, form] of Object.entries(FERRY_FORMS)) {
    const faces = new CityFaces();
    layFerry(faces, form);
    const { position } = faces.parts(),
      low = [Infinity, Infinity, Infinity],
      high = low.map(value => -value);
    position.forEach((value, i) => {
      low[i % 3] = Math.min(low[i % 3], value);
      high[i % 3] = Math.max(high[i % 3], value);
    });
    assert.ok(position.every(Number.isFinite), name);
    assert.ok(Math.abs(high[0] - low[0] - form.length) < 0.1, `${name}: ${high[0] - low[0]} m long`);
    assert.ok(high[2] - low[2] >= form.beam && high[2] - low[2] < form.beam + 1.2, `${name}: ${high[2] - low[2]} m broad`);
    assert.ok(Math.abs(low[1] + form.draught) < 0.01 && high[1] > form.upper + 4);
  }
  // her rings look away from her on both sides
  const faces = new CityFaces();
  layFerry(faces);
  const { position, normal } = faces.parts(),
    most = Math.max(...position.filter((_, i) => i % 3 === 2));
  const looks = [...position].flatMap((value, i) =>
    i % 3 === 2 && Math.abs(value) > most - 0.01 ? [normal[((i - 2) / 3) * 4 + 2] * value] : [],
  );
  assert.ok(looks.every(look => look >= 0) && looks.some(look => look > 1));
  assert.throws(() => layFerry(new CityFaces(), { ...FERRY, wheelhouses: 'aft' }), /aft.*middle/);
});

test('a ferry goes from any place to any other, and two on one way are apart', () => {
  const route = { from: { x: -60, z: 440 }, to: { x: 700, z: 900 }, stream: [0.8, 0.6], level: 2 },
    make = late => createCityFerry({ group: new THREE.Group(), uniforms: cityUniforms(), route, form: FERRY_FORMS.launch, late }),
    [one, two] = [make(0), make(120)],
    camera = new THREE.PerspectiveCamera();
  one.update(0.1, 0, camera);
  two.update(0.1, 0, camera);
  assert.ok(Math.hypot(one.mesh.position.x + 60, one.mesh.position.z - 440) < 1);
  assert.ok(Math.hypot(two.mesh.position.x - one.mesh.position.x, two.mesh.position.z - one.mesh.position.z) > 50);
  assert.ok(Math.abs(one.mesh.position.y - 2) < 0.1);
  assert.throws(() => createCityFerry({ group: new THREE.Group(), uniforms: cityUniforms() }), /river.*route/);
});
