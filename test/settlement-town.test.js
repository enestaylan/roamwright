import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createTowns, TOWN_PARTS } from '../rendering/towns/settlement-town.js';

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
  assert.deepEqual(Object.keys(view.attributes), ['aDress', 'aDressFront']);
  assert.equal(view.index, null);
  assert.ok(shapes.box.attributes.position);
  assert.equal(otherPart.geometry.attributes.position, shapes.box.attributes.position);
});

test("a far wall hidden behind its near house leaves the others' window dressing on their own walls", () => {
  const shapes = Object.fromEntries(
    TOWN_PARTS.map(kind => [
      kind,
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)),
    ]),
  );
  const { Town } = createTowns({
    shapes,
    farMaterial: () => new THREE.MeshBasicMaterial(),
    gableMaterial: () => new THREE.MeshBasicMaterial(),
  });
  const material = new THREE.MeshBasicMaterial(),
    town = new Town(material, material),
    parent = new THREE.Group();
  const ids = [1, 2, 3].map(k => town.add('box', k * 10, 0, 0, 4, 5, 6, 0, [1, 1, 1], 0, 0, 0, [k, k, k, k]));
  town.build(parent);
  const mesh = town.meshes[0],
    dress = mesh.geometry.attributes.aDress,
    matrix = new THREE.Matrix4(),
    at = new THREE.Vector3();
  // each drawn wall's dressing, by where its instance stands
  const drawn = () =>
    Array.from({ length: mesh.count }, (_, i) => {
      mesh.getMatrixAt(i, matrix);
      return [at.setFromMatrixPosition(matrix).x, dress.array[i * 4]];
    }).sort((a, b) => a[0] - b[0]);
  town.hide([ids[0]], true);
  assert.deepEqual(drawn(), [
    [20, 2],
    [30, 3],
  ]);
  town.hide([ids[0]], false);
  town.hide([ids[1]], true);
  assert.deepEqual(drawn(), [
    [10, 1],
    [30, 3],
  ]);
  assert.ok(dress.version > 0, 'the moved dressing is sent again');
  Town.releaseParent(parent);
});

test("a town's walls carry a round tower's openings only on the meshes where one stands", () => {
  const shapes = Object.fromEntries(
    [...TOWN_PARTS, 'cyl16'].map(kind => [
      kind,
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)),
    ]),
  );
  const { Town } = createTowns({
    shapes,
    farMaterial: () => new THREE.MeshBasicMaterial(),
    gableMaterial: () => new THREE.MeshBasicMaterial(),
  });
  const material = new THREE.MeshBasicMaterial(),
    town = new Town(material, material),
    parent = new THREE.Group();
  // a wall's dressing is five numbers; a round tower's drum carries three more, its openings (window-dress.js's packDrumDress)
  town.add('box', 0, 0, 0, 4, 5, 6, 0, [1, 1, 1], 0, 0, 0, [7, 7, 7, 7, 7]);
  town.add('cyl16', 10, 0, 0, 4, 12, 4, 0, [1, 1, 1], 0, 0, 0, [7, 7, 7, 7, 7, 9, 8, 7]);
  town.add('cyl16', 20, 0, 0, 4, 12, 4, 0, [1, 1, 1]);
  town.build(parent);
  assert.deepEqual(
    Object.keys(town.items).filter(kind => town.items[kind].length),
    ['box', 'cyl16'],
    'a list for each kind the town holds',
  );
  const [box, drums] = town.meshes,
    names = geometry => Object.keys(geometry.attributes).filter(name => name !== 'position');
  assert.deepEqual(
    [box.geometry.attributes.position, drums.geometry.attributes.position],
    [shapes.box.attributes.position, shapes.cyl16.attributes.position],
  );
  assert.deepEqual(names(box.geometry), ['aDress', 'aDressFront'], 'no wall of the boxes is a drum: its mesh holds no openings');
  assert.deepEqual(names(drums.geometry), ['aDress', 'aDressFront', 'aDressDrum']);
  assert.deepEqual(
    [...drums.geometry.attributes.aDressDrum.array],
    [9, 8, 7, 0, 0, 0],
    "the drum's openings, and none on the drum dressed as none",
  );
  assert.deepEqual([...drums.geometry.attributes.aDress.array].slice(0, 8), [7, 7, 7, 7, 0, 0, 0, 0]);
  Town.releaseParent(parent);
  assert.deepEqual(
    names(drums.geometry),
    ['aDress', 'aDressFront', 'aDressDrum'],
    'a released view lets go of the shape, not the dressing',
  );
});

test('a plain house is a body let into the ground and a roof that stands out over it', () => {
  const shapes = Object.fromEntries(TOWN_PARTS.map(kind => [kind, new THREE.BufferGeometry()])),
    material = () => new THREE.MeshBasicMaterial(),
    { Town } = createTowns({ shapes, farMaterial: material, gableMaterial: material }),
    town = new Town(material(), material());
  town.plainHouse({ x: 3, y: 10, z: 4, wide: 8, deep: 6, high: 7, rise: 2, over: 0.25, sunk: 1, wall: [1, 1, 1], roof: [0.5, 0.2, 0.2] });
  const [body] = town.items.box,
    [roof] = town.items.pyr;
  assert.deepEqual([body.y, body.sy, body.sx, body.sz], [9, 8, 8, 6]);
  assert.deepEqual([roof.y, roof.sy, roof.sx, roof.sz], [17, 2, 8.5, 6.5]);
});
