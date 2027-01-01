// What stands behind something else is left out of the picture only once it has been hidden for a second, and is back as soon as the card sees it, or as soon as somebody flies.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { behindOthersOf, createBehindOthers } from '../rendering/picture/behind-others.js';

// As much of a renderer as it asks of: the card answers each question in the next picture.
function stage(seenOf) {
  const asked = [],
    lists = { opaque: [], transparent: [], finish() {} };
  let at = null;
  const gl = {
    getUniformLocation: () => 1,
    createQuery: () => ({}),
    deleteQuery() {},
    uniform3fv: (_place, corners) => (at = (corners[0] + corners[3]) / 2),
    beginQuery: (_kind, query) => (query.seen = seenOf(at)),
    drawElements() {},
    endQuery: () => asked.push(at),
    getQueryParameter: (query, what) => (what === gl.QUERY_RESULT ? query.seen : true),
    ...{ QUERY_RESULT: 1, QUERY_RESULT_AVAILABLE: 2 },
  };
  const renderer = {
    getContext: () => gl,
    renderLists: { get: () => lists },
    properties: { get: () => ({ currentProgram: { program: {} } }) },
  };
  return { renderer, lists, asked };
}

test('a hidden thing is left out after a second, and comes back at once', () => {
  let isHidden = true,
    time = 0;
  const { renderer, lists } = stage(x => !(isHidden && Math.abs(x - 5) < 0.1)),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    things = [0, 5].map(x => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
      mesh.position.set(x, 0, -30);
      mesh.updateMatrixWorld();
      mesh.geometry.computeBoundingBox();
      return mesh;
    }),
    behind = createBehindOthers({ renderer, scene, now: () => time }),
    asker = scene.children[0];
  assert.equal(behindOthersOf(scene), behind);
  behind.watch(camera);
  const draw = (x = 0) => {
    time += 1000 / 60;
    camera.position.x = x;
    camera.updateMatrixWorld();
    lists.opaque.splice(0, Infinity, ...things.map(object => ({ object, material: object.material })));
    scene.onBeforeRender(renderer, scene, camera, null);
    lists.finish();
    asker.onAfterRender(renderer, scene, camera);
    scene.onAfterRender(renderer, scene, camera);
    return lists.opaque.length;
  };
  for (let i = 0; i < 60; i++) assert.equal(draw(), 2, 'drawn while nobody knows for long enough');
  for (let i = 0; i < 90; i++) draw();
  assert.equal(draw(), 1);
  assert.deepEqual(behind.leftOut(camera), [things[1]]);
  isHidden = false;
  for (let i = 0; i < 4; i++) draw();
  assert.equal(draw(), 2, 'back within four pictures');
  isHidden = true;
  for (let i = 0; i < 120; i++) draw();
  assert.equal(draw(), 1);
  assert.equal(draw(3), 2, 'who is set down elsewhere has everything drawn');
});
