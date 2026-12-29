// The bird a visitor is in flight: they look out of its eyes, and its small head lies still at the foot of the picture.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';
import { createVisitorBird } from '../rendering/animals/visitor-bird.js';

const FRAME = 1 / 60;

function visitorIn(options = {}) {
  const spaces = createSpaces({ id: 'yard', flyable: true, bound: 300 }),
    { player, input, update, applyCamera, liftOff } = createPlayer(spaces, { fly: 24, flyFast: 70, solidClearance: 1.2, gravity: 24 }),
    camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.25, 4000),
    bird = createVisitorBird({ parent: new THREE.Group(), spaces, input, ...options });
  camera.rotation.order = 'YXZ';
  function go(seconds) {
    for (let i = 0; i < Math.round(seconds / FRAME); i++) {
      update(FRAME);
      applyCamera(camera);
      bird.update(FRAME);
      bird.applyTo(camera);
    }
  }
  // the head's corners in the picture: from its left to its right, and from its foot to its top, -1 to 1
  function seen() {
    camera.updateMatrixWorld();
    bird.group.updateMatrixWorld(true);
    const at = new THREE.Vector3(),
      box = new THREE.Box2();
    bird.group.traverse(mesh => {
      if (!mesh.isSkinnedMesh || !mesh.visible) return;
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, at).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        if (at.z > -camera.near) continue; // before the lens
        at.applyMatrix4(camera.projectionMatrix);
        if (Math.abs(at.x) < 1 && at.y > -1 && at.y < 1) box.expandByPoint(at);
      }
    });
    return box;
  }
  return { spaces, player, input, camera, bird, go, seen, liftOff };
}
const flying = options => {
  const all = visitorIn(options);
  Object.assign(all.player, { x: 0, y: 60, z: -40, yaw: 0 });
  all.input.fly = true;
  all.bird.settle();
  return all;
};

test('in flight as on foot the camera is the visitor’s own eyes, and on foot there is no bird', () => {
  const { player, input, camera, bird, go, liftOff } = visitorIn(),
    atEyes = () => assert.ok(Math.hypot(camera.position.x - player.x, camera.position.y - player.y, camera.position.z - player.z) < 0.1);
  go(0.5);
  atEyes();
  assert.ok(!bird.isShown());
  input.fly = true;
  liftOff();
  go(2);
  atEyes();
  assert.ok(bird.isShown());
  input.fly = false;
  go(4);
  assert.ok(player.grounded && !bird.isShown());
});

test('only its head is seen, very small, at the foot of the picture, whichever way one looks', () => {
  const { player, go, seen } = flying();
  let first = null;
  for (const [pitch, yaw] of [
    [0, 0],
    [-0.9, 1],
    [1.2, 3],
    [-1.4, -2],
  ]) {
    // prettier-ignore
    Object.assign(player, { pitch, yaw });
    go(0.2);
    const { min, max } = seen();
    assert.ok(max.x - min.x < 0.08 && Math.abs(max.x + min.x) < 0.01, `${min.x} to ${max.x}: in the middle, and no wing`);
    assert.ok(max.y > -0.96 && max.y < -0.82, `its bill at ${max.y}`);
    first ??= max.y;
    assert.ok(Math.abs(max.y - first) < 1e-3, 'it lies still in the view');
  }
});

test('it comes up from below as one takes off, and goes again under a lid and for a film', () => {
  const { spaces, input, bird, go, seen, liftOff } = visitorIn();
  input.fly = true;
  liftOff();
  go(0.1);
  assert.ok(seen().isEmpty(), 'not there yet');
  go(1);
  assert.ok(!seen().isEmpty());
  bird.hide();
  assert.ok(!bird.isShown());
  go(FRAME);
  assert.ok(bird.isShown());
  spaces.space.flight = { ...spaces.space.flight, ceiling: 5 };
  go(FRAME);
  assert.ok(!bird.isShown());
});

test('the smoothed picture is told of it while it is shown, and once that it is gone', () => {
  const { bird, go } = flying(),
    told = [];
  go(FRAME);
  bird.carriedIn((object, room) => told.push([object, room?.isBox3]));
  bird.rest();
  for (let i = 0; i < 3; i++) bird.carriedIn(object => told.push(object));
  assert.deepEqual(told, [[bird.group, true], null]);
});

test('it calls now and then', () => {
  let calls = 0;
  const { bird, go } = flying({ onCall: () => calls++ });
  go(FRAME);
  for (let i = 0; i < 400; i++) bird.update(1);
  assert.ok(calls >= 3 && calls <= 11, `${calls} in 400 s`);
});
