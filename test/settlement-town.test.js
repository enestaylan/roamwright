import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createTowns, TOWN_PARTS } from '../rendering/settlement-town.js';

test('releasing one town removes its registry entry, placements and meshes but keeps another town', () => {
  const shapes = Object.fromEntries(
    TOWN_PARTS.map(kind => [
      kind,
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)),
    ]),
  );
  const towns = [];
  const { Town } = createTowns({
    shapes,
    farMaterial: () => new THREE.MeshBasicMaterial(),
    gableMaterial: () => new THREE.MeshBasicMaterial(),
    towns,
  });
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  const parent = new THREE.Group();
  const otherParent = new THREE.Group();
  const town = new Town(material, material),
    inner = new THREE.Group(); // a set may raise a town within a group of its own
  parent.add(inner);
  town.add('box', 1, 2, 3, 4, 5, 6, 0.2, [1, 0.8, 0.6]);
  town.build(inner);
  town.buildFar(inner, { position: new Float32Array(9), normal: new Int8Array(9), color: new Uint8Array(12) });
  const other = new Town(material, material);
  other.add('box', 0, 0, 0, 1, 1, 1, 0, [1, 1, 1]);
  other.build(otherParent);
  assert.deepEqual(towns, [town, other]);
  assert.equal(parent.children.length, 1);
  assert.equal(inner.children.length, 2, 'the parts and the mesh for the distance');
  // every town draws the unit shape through a view of its arrays, and one white colour serves each of them
  const part = town.meshes[0],
    otherPart = other.meshes[0];
  assert.notEqual(part.geometry, shapes.box);
  assert.equal(part.geometry.attributes.position, shapes.box.attributes.position);
  assert.equal(part.geometry.attributes.color, otherPart.geometry.attributes.color);
  // a wall carries its window dressing as an instance attribute of its own, zeros where none was given
  assert.deepEqual([...part.geometry.attributes.aDress.array], [0, 0, 0, 0]);
  assert.notEqual(part.geometry.attributes.aDress, otherPart.geometry.attributes.aDress);
  let viewsDisposed = 0,
    farDisposed = 0,
    instanceBuffersReleased = 0;
  part.geometry.addEventListener('dispose', () => viewsDisposed++);
  town.far.geometry.addEventListener('dispose', () => farDisposed++);
  part.addEventListener('dispose', () => instanceBuffersReleased++);
  Town.releaseParent(parent);
  assert.deepEqual(towns, [other]);
  assert.equal(parent.children.length, 1, 'the group of the set’s own stays; what the town raised in it goes');
  assert.equal(inner.children.length, 0);
  assert.equal(otherParent.children.length, 1);
  assert.equal(town.items.box.length, 0);
  assert.equal(other.items.box.length, 1);
  const view = part.geometry;
  assert.deepEqual(
    [viewsDisposed, farDisposed, instanceBuffersReleased],
    [1, 1, 1],
    'the view gives up its instance buffers and its own dressing; the far mesh is the town’s own',
  );
  // the view let go of the unit shape's arrays before it was disposed: they stay, which the other town draws
  assert.deepEqual(Object.keys(view.attributes), ['aDress']);
  assert.equal(view.index, null);
  assert.ok(shapes.box.attributes.position);
  assert.equal(otherPart.geometry.attributes.position, shapes.box.attributes.position);
});
