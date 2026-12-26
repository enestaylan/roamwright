// What stands in the air of a realm unlike the land, bound to a world's camera, clock and light; and its trees, bones and mist.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { strewBones } from '../geometry/props/bone-field.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createRealmAir } from '../rendering/world/realm-air.js';
import { standTrees } from '../rendering/plants/stand-trees.js';
import { mistPatches } from '../runtime/towns/effect-sites.js';
import { withCanvasStub } from './canvas-stub.js';

let light = 1;
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 5000),
  air = createRealmAir({ camera, clock: () => 3, day: () => light, light: () => light, layer: 1 }),
  slope = (x, z) => x * 0.1 + z * 0.05;

test('strange stars stand inside the camera’s far plane, and write depth only where a sky drawn later asks it', () => {
  const place = new THREE.Group();
  air.strangeSky(place, { stars: 20 })();
  air.strangeSky(place, { stars: 20, holdDepth: true });
  const [plain, deep] = place.children;
  assert.deepEqual([plain.material.depthWrite, deep.material.depthWrite], [false, true]);
});

test('a ring of storm turned to a bearing stands on the ground that is there', () => {
  withCanvasStub(() => {
    const place = new THREE.Group(),
      ring = { x: 40, z: -20, radius: 100, width: 10, height: 30, sweep: 0.4, ground: slope, along: 4, up: 2, layers: 1 },
      tick = air.stormRing(place, { ...ring, turn: 0.9 });
    place.updateMatrixWorld(true);
    let wall;
    place.traverse(one => one.isMesh && (wall ??= one));
    assert.equal(wall.layers.mask, 2);
    const { position, aFoot } = wall.geometry.attributes,
      at = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i).applyMatrix4(wall.matrixWorld);
      if (i % 3 === 0) assert.ok(Math.abs(at.y - (slope(at.x, at.z) - 8)) < 0.6, 'its foot, sunk a little under the ground');
    }
    assert.equal(aFoot.count, position.count);
    tick.setStrength(0);
    tick();
    assert.equal(wall.visible, false, 'dropped at once, and held there');
    tick.setStrength(1);
    tick();
    assert.equal(wall.visible, true);
  });
});

test('a gateway’s veil stands at its threshold and glows less by night', () => {
  const place = new THREE.Group(),
    tick = air.gatewayVeil(place, { x: 1, y: 2, z: 3, yaw: 0.5 }, { width: 2, height: 3 }),
    [veil] = place.children,
    numbers = () => JSON.stringify(Object.values(veil.material.uniforms).map(({ value }) => value));
  assert.deepEqual(veil.position.toArray(), [1, 2, 3]);
  assert.equal(veil.rotation.y, 0.5);
  tick();
  const byDay = numbers();
  light = 0;
  tick();
  light = 1;
  assert.notEqual(numbers(), byDay);
});

test('trees set down one by one are dealt from a list, and a camera is told only of the tall ones', () => {
  const shape = tall => new THREE.BoxGeometry(1, tall, 1).translate(0, tall / 2, 0).toNonIndexed(),
    material = new THREE.MeshStandardMaterial(),
    placements = Array.from({ length: 6 }, (_, i) => [i * 8, 0, 0, 1, 0, 0.5]),
    told = [],
    group = new THREE.Group(),
    trees = [
      { near: shape(6), far: shape(6) },
      { near: shape(1), far: shape(1) },
    ];
  assert.equal(standTrees(group, trees, placements, { material, sight: ({ count }) => told.push(count) }), null);
  assert.ok(group.children.length >= 2);
  assert.deepEqual(told, [3]);
  assert.equal(standTrees(group, trees, [], { material }), null);
});

test('bones lie between the rings on their ground, every which one a skull', () => {
  const laid = { femur: 0, skull: 0 },
    shapes = createUnitShapes();
  let far = 0;
  const sink = {
    add(shape, colour, matrix) {
      const [x, y, z] = matrix.elements.slice(12, 15);
      far = Math.max(far, Math.hypot(x - 5, z));
      assert.ok(Math.abs(y - slope(x, z)) < 0.3);
      assert.equal(colour.length, 3);
      laid[shape === shapes.cone6 ? 'skull' : 'femur']++;
    },
  };
  strewBones(sink, shapes, { x: 5, z: 0, inner: 4, outer: 9, count: 40, skulls: 5, groundAt: slope, random: mulberry32(3) });
  assert.ok(laid.femur > 100 && far > 8 && far < 9.8);
});

test('bones over a square of ground keep to it and off a way that is told', () => {
  const places = [],
    sink = { add: (shape, colour, matrix) => places.push(matrix.elements.slice(12, 15)) };
  strewBones(sink, createUnitShapes(), {
    ...{ area: [10, -5, 30, 5], but: x => x > 18 && x < 20, tone: [0xffffff, 0x222222], count: 200, groundAt: slope },
    random: mulberry32(3),
  });
  assert.ok(places.every(([x, , z]) => x > 9 && x < 31 && Math.abs(z) < 6));
  assert.ok(places.filter(([x]) => x > 18.7 && x < 19.3).length < 12, 'but for an end that reaches in');
});

test('patches of mist lie on the ground of their disc and carry what they are told', () => {
  const sites = mistPatches({ x: 10, z: 10, radius: 20, count: 16, groundAt: slope, random: mulberry32(1), space: 'hollow', size: 2 });
  assert.equal(sites.length, 16);
  for (const { type, x, y, z, r, space, size } of sites) {
    assert.ok(Math.hypot(x - 10, z - 10) <= 20);
    assert.deepEqual([type, y, r, space, size], ['mist', slope(x, z), 7, 'hollow', 2]);
  }
});
