/** One posed figure at two distances. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { posedFigureLevels } from '../rendering/people/posed-figure.js';

test('a posed figure shown close is fine near and plain far off, and stands where it is told', () => {
  const [fine, plain] = [12, 4].map(sides => new THREE.CylinderGeometry(0.3, 0.3, 1.8, sides)),
    material = new THREE.MeshStandardMaterial({ vertexColors: true }),
    figure = posedFigureLevels([[fine, 0], [plain, 15]], material, [3, 1, -2, Math.PI / 2]), // prettier-ignore
    camera = new THREE.PerspectiveCamera(),
    seenFrom = z => {
      camera.position.set(3, 1, z);
      camera.updateMatrixWorld();
      figure.updateMatrixWorld();
      figure.update(camera);
      return figure.levels.find(({ object }) => object.visible).object.geometry;
    };
  assert.equal(seenFrom(0), fine);
  assert.equal(seenFrom(40), plain);
  assert.deepEqual(figure.position.toArray(), [3, 1, -2]);
  assert.ok(figure.levels.every(({ object }) => object.castShadow && object.count === 1));
});
