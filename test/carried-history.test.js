import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCarriedHistory } from '../rendering/picture/carried-history.js';
import { createTemporalAA } from '../rendering/picture/taa.js';

const lens = (x, z) => {
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 4000);
  camera.position.set(x, 3, z + 12);
  camera.lookAt(x, 1, z);
  camera.updateMatrixWorld();
  return new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
};
// A hull 4 by 2 by 10 metres, turned askew within the group that moves.
function deck() {
  const group = new THREE.Group(),
    hull = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 10));
  hull.rotation.y = 0.6;
  group.add(hull);
  return group;
}
const at = (matrix, point) => {
  const p = new THREE.Vector4(point.x, point.y, point.z, 1).applyMatrix4(matrix);
  return p.divideScalar(p.w);
};
// Where the final pass looks a point up: by the carrier within its box, else by the lens alone (what CARRIED_FS does).
function lookedUp(uniforms, viewProj, lastViewProj, point) {
  const clip = at(viewProj, point),
    b = clip.clone().applyMatrix4(uniforms.uCarryBox.value),
    within = uniforms.uCarried.value > 0.5 && [b.x, b.y, b.z].every(v => Math.abs(v) < Math.abs(b.w)),
    matrix = within ? uniforms.uCarry.value : lastViewProj.clone().multiply(viewProj.clone().invert()),
    p = clip.applyMatrix4(matrix);
  return { within, x: p.x / p.w, y: p.y / p.w };
}
const near = (a, b, what) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-6, `${what}: ${a.x},${a.y} for ${b.x},${b.y}`);

test('a point on the carrier is looked up where it stood on her, one off her where it stood in the world', () => {
  const history = createCarriedHistory(),
    ship = deck(),
    before = lens(100, 50),
    now = lens(101.5, 50.5);
  ship.position.set(100, 0, 50);
  history.carry(ship);
  assert.equal(history.follow(before, before), false, 'her first frame has none before it');
  ship.position.set(101.5, 0, 50.5);
  assert.equal(history.follow(now, before), true);
  const aboard = new THREE.Vector3(102.2, 0.9, 51),
    then = at(before, new THREE.Vector3(100.7, 0.9, 50.5)),
    found = lookedUp(history.uniforms, now, before, aboard);
  assert.ok(found.within);
  near(found, then, 'aboard');
  near(found, at(now, aboard), 'and she stands still on the screen, since the lens rides with her');
  // beyond her side, though within a box laid along the group's own axes
  const water = new THREE.Vector3(101.5 + 3.2, -0.9, 50.5 - 3.2),
    off = lookedUp(history.uniforms, now, before, water);
  assert.equal(off.within, false, 'the box is laid along the hull');
  near(off, at(before, water), 'the water beside her');
});

test('nothing is carried while she lies still, after she is let go, or before she is built', () => {
  const history = createCarriedHistory(),
    a = lens(0, 0),
    b = lens(1, 0),
    ship = deck();
  assert.equal(history.follow(b, a), false);
  history.carry(new THREE.Group());
  assert.equal(history.follow(b, a), false);
  history.carry(ship);
  history.follow(a, a);
  assert.equal(history.follow(b, a), false);
  assert.equal(history.uniforms.uCarried.value, 0);
  ship.position.x = 1;
  assert.equal(history.follow(b, a), true);
  history.carry(null);
  assert.equal(history.uniforms.uCarried.value, 0);
  ship.position.x = 2;
  assert.equal(history.follow(b, a), false);
});

test('what moves its limbs is carried in the box it is given, and nothing beside it', () => {
  const history = createCarriedHistory(),
    bird = deck(),
    room = new THREE.Box3(new THREE.Vector3(-1, -0.2, -0.5), new THREE.Vector3(1, 0.3, 0.5));
  history.carry(bird, room);
  history.follow(lens(0, 0), lens(0, 0));
  bird.position.x = 1;
  assert.equal(history.follow(lens(1, 0), lens(0, 0)), true);
  const inBox = (x, y, z) => {
    const p = new THREE.Vector4(x, y, z, 1).applyMatrix4(lens(1, 0)).applyMatrix4(history.uniforms.uCarryBox.value);
    return Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < Math.abs(p.w);
  };
  assert.ok(inBox(1.9, 0, 0) && inBox(1, 0.25, 0.4));
  assert.ok(!inBox(1, -0.3, 0) && !inBox(2.2, 0, 0), 'the ground under it stays the ground');
});

test('a still lens takes the last picture as it is, unless the carrier moves under it', () => {
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 100),
    aa = createTemporalAA(camera, { now: () => 0 }),
    ship = deck();
  camera.updateMatrixWorld();
  const frame = () => {
    aa.jitterLens(100, 100);
    aa.steadyLens();
    return aa.taaUniforms.uStill.value;
  };
  aa.carryHistory(ship);
  frame();
  assert.equal(frame(), 1);
  ship.position.x = 0.5;
  assert.equal(frame(), 0);
  assert.equal(frame(), 1);
});
