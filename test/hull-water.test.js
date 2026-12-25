import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { hullCollar, hullCollarReach, hullOutline } from '../geometry/people/hull-collar.js';
import { shipLines } from '../geometry/ships/ship-lines.js';
import { createHullWater } from '../rendering/water/hull-water.js';
import { waterPlane } from '../rendering/water/water-material.js';

const SPECS = {
  transom: { L: 13, beam: 3.4, draught: 2.4, waist: 1.6, rake: [0.1, 0.05] },
  pointed: { L: 4, beam: 1, draught: 0.5, waist: 0.4, stern: 'pointed' },
};

for (const [name, spec] of Object.entries(SPECS))
  test(`a ${name} hull's collar of water leaves her side on every quarter and closes round her`, () => {
    const outline = hullOutline(shipLines(spec)),
      { position, hull, index } = hullCollar(outline),
      n = outline.length / 3,
      rings = position.length / 3 / n;
    assert.ok(position.every(Number.isFinite) && hull.every(Number.isFinite));
    assert.ok(Math.max(...index) < position.length / 3);
    assert.deepEqual(
      [hull[1], hull[2]].map(v => Math.round(v * 1e6) / 1e6 + 0),
      [0, -1],
    ); // straight ahead at her stem
    for (let i = 0; i < n; i++) {
      const out = outline[i * 3] * hull[i * 4 + 1] + outline[i * 3 + 1] * hull[i * 4 + 2];
      assert.ok(out > 0, `the way out at point ${i}`);
      const last = (rings - 1) * n + i;
      const reach = Math.hypot(position[last * 3] - outline[i * 3], position[last * 3 + 2] - outline[i * 3 + 1]);
      assert.ok(reach > hullCollarReach * 0.8 && reach < hullCollarReach + 0.2, `reaches ${reach} m at point ${i}`);
    }
    // every face looks up
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map(k => new THREE.Vector3().fromArray(position, index[t + k] * 3));
      if (index[t] < n) continue; // the ring inside her folds over itself at a fine bow
      assert.ok(b.sub(a).cross(c.sub(a)).y > -1e-6);
    }
  });

function harbour() {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    material = new THREE.MeshBasicMaterial();
  material._waterMaterials = [material];
  const sea = new THREE.Mesh(waterPlane(400, 400), material);
  sea.position.y = 2;
  sea.layers.set(1);
  scene.add(sea);
  const outline = hullOutline(shipLines(SPECS.transom));
  const ship = (x, y) => {
    const group = new THREE.Group();
    group.userData.afloat = { outline };
    group.position.set(x, y, 0);
    group.rotation.set(0.02, 0.7, 0.03);
    scene.add(group);
    return group;
  };
  let now = 0;
  const waters = createHullWater({ scene, camera, elapsed: () => now, slots: 2 });
  const frame = (dt = 1) => {
    now += dt;
    scene.updateMatrixWorld();
    waters.update();
    return waters.collars.filter(mesh => mesh.visible);
  };
  return { scene, sea, ship, frame, waters };
}

test('the water of a hull lies at the level of the sheet she floats on, turned with her, in its own material', () => {
  const { sea, ship, frame } = harbour();
  ship(20, 2.2);
  const [collar] = frame();
  assert.equal(collar.material, sea.material);
  assert.equal(collar.layers.mask, sea.layers.mask);
  const at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    scale = new THREE.Vector3();
  collar.matrixWorld.decompose(at, turn, scale);
  assert.ok(at.distanceTo(new THREE.Vector3(20, 2, 0)) < 1e-6);
  const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(turn);
  assert.ok(Math.abs(ahead.y) < 1e-6 && Math.abs(Math.atan2(-ahead.x, -ahead.z) - 0.7) < 0.01);
  assert.ok(Math.abs(scale.x - 1) < 1e-6);
});

test('the nearest hulls have the water; one drawn up ashore, sunk, hidden or far off has none', () => {
  const { ship, frame } = harbour();
  const near = ship(10, 2),
    next = ship(-40, 2);
  ship(80, 2);
  const beached = ship(5, 4.5);
  const at = () =>
    frame(3)
      .map(mesh => mesh.matrixWorld.elements[12])
      .sort((a, b) => a - b);
  assert.ok(beached.visible);
  assert.deepEqual(at(), [-40, 10]);
  near.visible = false;
  assert.deepEqual(at(), [-40, 80]);
  next.position.x = 180;
  assert.deepEqual(at(), [80]);
});

test('each hull of an instanced fleet has her own water, by her own size', () => {
  const { scene, frame, waters } = harbour(),
    fleet = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
  fleet.userData.afloat = { outline: hullOutline(shipLines(SPECS.pointed)) };
  fleet.setMatrixAt(0, new THREE.Matrix4().makeScale(0.5, 0.5, 0.5).setPosition(6, 2, 0));
  fleet.setMatrixAt(1, new THREE.Matrix4().makeTranslation(30, 2, 0));
  scene.add(fleet);
  const [first, second] = frame();
  assert.ok(Math.abs(new THREE.Vector3().setFromMatrixScale(first.matrixWorld).x - 0.5) < 1e-6);
  assert.equal(second.matrixWorld.elements[12], 30);
  waters.forget();
  assert.ok(!scene.children.some(child => child.userData.collar));
});
