// The places of a scene are worked out where something moved: each is where three.js alone would have put it, whatever is moved, turned, hung elsewhere or read in between.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { mulberry32 } from '../math/numbers/random.js';
import { settlePlaces } from '../rendering/world/settled-places.js';

test('everything stands where three.js would put it', () => {
  const random = mulberry32(5),
    pair = [new THREE.Scene(), new THREE.Scene()],
    all = pair.map(scene => [scene]);
  for (let i = 1; i < 120; i++) {
    const under = Math.floor(random() * i),
      place = [random() * 9, random() * 9, random() * 9],
      byHand = i % 11 === 0;
    for (const objects of all) {
      const object = new THREE.Object3D();
      object.position.set(...place);
      if (byHand) {
        object.matrixAutoUpdate = false;
        object.updateMatrix();
      }
      objects[under].add(object);
      objects.push(object);
    }
  }
  settlePlaces(pair[0]);
  for (let turn = 0; turn < 60; turn++) {
    const [i, j, much] = [1 + Math.floor(random() * 119), Math.floor(random() * 120), random()];
    for (const objects of all) {
      const object = objects[i];
      if (turn % 5 === 0) object.rotation.y = much;
      else if (turn % 5 === 1) object.scale.setScalar(1 + much);
      else if (turn % 5 === 2) object.position.x += much;
      else if (turn % 5 === 3) {
        // somebody asks where it is before the picture is drawn: what hangs under it has still to follow
        object.position.z += much;
        object.updateWorldMatrix(true, false);
      } else {
        let isUnderItself = false;
        object.traverse(each => (isUnderItself ||= each === objects[j]));
        if (!isUnderItself) objects[j].add(object);
      }
      // (one written by hand is told to nobody)
      if (!object.matrixAutoUpdate) object.matrix.compose(object.position, object.quaternion, object.scale);
    }
    for (const scene of pair) scene.updateMatrixWorld();
    all[0].forEach((object, k) =>
      object.matrixWorld.elements.forEach((value, n) =>
        assert.ok(Math.abs(value - all[1][k].matrixWorld.elements[n]) < 1e-9, `${turn}: ${k}`),
      ),
    );
  }
});
