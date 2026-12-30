import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { vehicleForms } from '../geometry/vehicles/vehicle-jobs.js';
import { BUS_BODY } from '../motion/towns/bus-line.js';
import { LETTERS } from '../math/textures/letter-texels.js';
import { createLineBuses } from '../rendering/vehicles/line-buses.js';
import { createVehicleMaterial } from '../rendering/vehicles/vehicle-material.js';

const uniforms = new Proxy({}, { get: (kept, name) => (kept[name] ??= { value: null }) }),
  bus = { x: 10, y: 2, z: 30, yaw: 0, pitch: 0, open: 0, v: 0, gone: 0, steer: 0, stop: 0 };

test('its leaves fill its doors as they begin to open, and leave them free once they are', async () => {
  const group = new THREE.Group(),
    drawn = createLineBuses({ group, uniforms, buses: [bus] }),
    camera = new THREE.PerspectiveCamera();
  await drawn.ready;
  const [leaves] = group.children;
  // how wide the leaves stand in the plane of the bus's side, metres
  const filled = open => {
    bus.open = open;
    drawn.update(camera, 0.1);
    const box = new THREE.Box3(),
      matrix = new THREE.Matrix4();
    leaves.geometry.computeBoundingBox();
    return Array.from({ length: leaves.count }, (_, i) => {
      leaves.getMatrixAt(i, matrix);
      box.copy(leaves.geometry.boundingBox).applyMatrix4(matrix);
      assert.ok(box.min.x > bus.x - BUS_BODY.width / 2 - 0.05, 'no leaf stands out over the pavement');
      return box.max.z - box.min.z;
    }).reduce((sum, wide) => sum + wide, 0);
  };
  const doors = BUS_BODY.doors.reduce((sum, [from, to]) => sum + to - from, 0);
  assert.equal(filled(0), 0, 'a bus under way is of one piece');
  assert.ok(Math.abs(filled(0.001) - doors) < 0.1);
  assert.ok(filled(1) < doors / 3);
  drawn.dispose();
});

test('its sign says what it is told, and no more than there is room for', () => {
  const told = says => {
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <common>' };
    createVehicleMaterial(uniforms, { says }).onBeforeCompile(shader);
    return shader.fragmentShader.match(/word\[\d+\] = int\[\d+\]\(([^)]*)\)/)?.[1];
  };
  assert.equal(told(null), undefined);
  assert.equal(told('ring'), [...'RING'].map(letter => LETTERS.indexOf(letter)).join(', '));
  assert.throws(() => told('TO THE STATION'), /at most 10/);
});

test('its plates say what they are told, each in the middle of it, and no more than there is room for', () => {
  const told = (plates, cabPlate) => {
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <common>' };
    createVehicleMaterial(uniforms, { plates, cabPlate }).onBeforeCompile(shader);
    return [
      ...(shader.fragmentShader.match(/signs\[\d+\] = vec2\[\d+\]\((.*)\);/)?.[1] ?? '').matchAll(/vec2\(([-\d.]+), ([\d.]+)\)/g),
    ].map(([, sign, at]) => [+sign, +at]);
  };
  assert.deepEqual(told(), told(['?? ## ???']));
  const signs = told(['06 ZWK 41', '7 AB']);
  assert.equal(signs.length, 18);
  assert.deepEqual(signs.slice(0, 3), [[LETTERS.indexOf('0'), 0], [LETTERS.indexOf('6'), 1], [LETTERS.indexOf('Z'), 2.5]]); // prettier-ignore
  assert.deepEqual(signs.slice(9, 13).map(([, at]) => at), [2.25, 3.75, 4.75, 0]); // prettier-ignore
  const taxi = told(['7 AB'], '06 T ####');
  assert.deepEqual(taxi.slice(0, 9), told(['7 AB']));
  assert.deepEqual(
    taxi.slice(9, 16).map(([sign]) => sign),
    [0, 6, LETTERS.indexOf('T'), -3, -3, -3, -3],
  );
  assert.throws(() => told(['06 ZWKX 412']), /at most 9/);
});

test('a bus at its stop has holes where its doors are', () => {
  const [shut] = vehicleForms('bus'),
    [open] = vehicleForms('busAtStop'),
    [from, to] = BUS_BODY.doors[0],
    z = BUS_BODY.length / 2 - (from + to) / 2;
  assert.equal(hits(open, z), 0);
  assert.ok(hits(shut, z) > 0);
});

// How often a line to the right side of a body meets it a metre over the road, going in no deeper than a hand.
function hits({ position, index }, z) {
  const ray = new THREE.Ray(new THREE.Vector3(-3, 1, z), new THREE.Vector3(1, 0, 0)),
    corners = [0, 1, 2].map(() => new THREE.Vector3()),
    at = new THREE.Vector3();
  let met = 0;
  for (let i = 0; i < index.length; i += 3) {
    corners.forEach((corner, k) => corner.fromArray(position, index[i + k] * 3));
    if (ray.intersectTriangle(...corners, false, at) && at.x < -BUS_BODY.width / 2 + 0.15) met++;
  }
  return met;
}

test('the word on the roof of a cab fits its sign and gives way to a fleet number', () => {
  const roof = habits => {
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <common>' },
      material = createVehicleMaterial(uniforms, habits);
    material.onBeforeCompile(shader);
    return { key: material.customProgramCacheKey(), word: shader.fragmentShader.match(/taxi\[\d+\] = int\[\d+\]\(([^)]*)\)/)?.[1] };
  };
  const cabWord = 'TAKSİ',
    local = roof({ cabWord });
  assert.notEqual(local.key, roof({}).key);
  assert.notEqual(LETTERS.indexOf('İ'), -1);
  assert.equal(local.word, [...cabWord].map(letter => LETTERS.indexOf(letter)).join(', '));
  assert.equal(roof({ cabWord, cabNumbers: true }).word, undefined);
  assert.throws(() => roof({ cabWord: 'AIRPORT' }), /six/);
});
