import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { kerbBags, placesBeside, strewBeside } from '../geometry/towns/beside-line.js';
import { FERRY_HALLS } from '../geometry/towns/ferry-hall.js';
import { cityUniforms } from '../rendering/towns/city-material.js';
import { createQuayside } from '../rendering/towns/quayside.js';
import { createShoreLights } from '../rendering/towns/shore-lights.js';

const line = [[0, 0], [30, 0], [30, 40]]; // prettier-ignore

test('places beside a line keep their distance from it, also round a bend, and look over it', () => {
  const places = placesBeside(line, 3, 7);
  assert.equal(places.length, 10);
  places.forEach(([x, z, yaw]) => {
    const over = [x + Math.sin(yaw) * 3, z + Math.cos(yaw) * 3];
    assert.ok(Math.min(Math.abs(over[1]), Math.abs(over[0] - 30)) < 1e-9, `${x}, ${z}`);
  });
  assert.ok(places[0][1] < 0, 'the land lies to the left');
});

test('things are strewn within their strip, as thick as told, the same for the same seed', () => {
  const o = { kind: 'bags', every: 2, back: [1, 4], seed: 5, more: own => ({ count: 1 + Math.floor(own(1) * 3) }) },
    rows = strewBeside([[0, 0], [400, 0]], o); // prettier-ignore
  assert.ok(rows.length > 115 && rows.length < 165, `${rows.length} of 200`);
  assert.ok(rows.every(({ z, count, kind }) => z <= -1 && z >= -4 && count >= 1 && count <= 3 && kind === 'bags'));
  assert.deepEqual(rows, strewBeside([[0, 0], [400, 0]], o)); // prettier-ignore
  assert.equal(strewBeside(line, { ...o, taken: 0 }).length, 0);
});

test('a quayside stands with or without a landing and walls, and says where one can walk', () => {
  const group = new THREE.Group(),
    [material, glass] = [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()],
    built = o => createQuayside({ group, material, glass, ...o });
  assert.equal(built({ quay: { line, y: 1.1 } }).meshes.length, 1);
  assert.equal(built({ walls: [{ line, y: 6, foot: 1.1, open: [[4, 9]] }] }).decks.length, 0); // prettier-ignore
  const { decks, meshes } = built({
    landing: { at: { x: 0, y: 0, z: 10, up: 1.1, ax: 1, az: 0, nx: 0, nz: 1 }, form: FERRY_HALLS.hall, gap: 2.4 },
  });
  assert.ok(decks.length && meshes.length === 2);
  assert.equal(group.children.length, 4);
});

test('far lights take the night and the height of the window, and go again', () => {
  const group = new THREE.Group(),
    uniforms = cityUniforms(),
    positions = new Float32Array([0, 5, 0, 40, 5, 0]),
    lights = createShoreLights({ group, uniforms, rows: [{ positions }, { positions, colour: [1, 0.8, 0.5], halo: 13 }] });
  assert.equal(group.children.length, 2);
  lights.update({ height: 1080 }, new THREE.PerspectiveCamera(50, 1, 0.1, 100));
  assert.ok(lights.points.every(({ material }) => material.uniforms.uIntensity === uniforms.uNight));
  lights.dispose();
  assert.equal(group.children.length, 0);
});

test('kerb bags follow the closing edge too and keep out of crossings', () => {
  const block = [[0, 0], [0, 20], [20, 20], [20, 0]]; // prettier-ignore
  const options = { every: 10, taken: 1, count: [3, 3], size: [1.5, 1.5], colours: [0x223344], isFree: x => x < 18 };
  const rows = kerbBags([block], options);
  assert.equal(rows.length, 6);
  assert.equal(rows.filter(row => row.z < 1).length, 2);
  assert.ok(rows.every(row => row.x < 18 && row.kind === 'bags' && row.count === 3 && row.size === 1.5 && row.colours[0] === 0x223344));
  assert.deepEqual(kerbBags([[], block], { ...options, taken: 0 }), []);
});
