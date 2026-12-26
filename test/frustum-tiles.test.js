import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { tilePoints, tileTriangles } from '../geometry/meshes/triangle-tiles.js';
import { tileGeometry, tiledMesh, tileInstances, tileMeshes, tileMeshesPaced } from '../rendering/batches/frustum-tiles.js';

// A square grid of `n` cells a side, `size` metres across, finer towards one side as a land's edge grid is.
function grid(n, size) {
  const position = new Float32Array((n + 1) * (n + 1) * 3),
    index = new Uint32Array(n * n * 6);
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) position.set([size * (i / n) ** 2, Math.sin(i + j), size * (j / n)], (j * (n + 1) + i) * 3);
  let k = 0;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      index.set([a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2], k);
      k += 6;
    }
  return { position, index };
}
const triangleKeys = (index, start = 0, count = index.length) => {
  const keys = [];
  for (let k = start; k < start + count; k += 3) keys.push(`${index[k]},${index[k + 1]},${index[k + 2]}`);
  return keys.sort();
};

test('tiles hold every triangle once, in order of corners, each tile no larger than asked and boxed round its vertices', () => {
  const { position, index } = grid(60, 1000),
    { index: tiled, tiles } = tileTriangles(index, position, { maxTriangles: 500 });
  assert.equal(tiled.constructor, Uint32Array);
  assert.deepEqual(triangleKeys(tiled), triangleKeys(index), 'the same triangles, each wound as before');
  assert.ok(tiles.length >= 7200 / 500 && tiles.length <= 32, `${tiles.length} tiles`);
  let next = 0;
  for (const tile of tiles) {
    assert.equal(tile.start, next, 'the tiles run on one after another');
    next += tile.count;
    assert.ok(tile.count / 3 <= 500 && tile.count / 3 >= 200, `balanced: ${tile.count / 3} triangles`);
    for (let k = tile.start; k < tile.start + tile.count; k++)
      for (let axis = 0; axis < 3; axis++) {
        const value = position[tiled[k] * 3 + axis];
        assert.ok(value >= tile.min[axis] && value <= tile.max[axis]);
      }
    assert.ok(tile.max[0] - tile.min[0] < 1000 && tile.max[2] - tile.min[2] < 1000, 'no tile spans the mesh');
  }
  assert.equal(next, index.length);
});

test('a draw range is tiled alone, and a small mesh stays one tile', () => {
  const { position, index } = grid(10, 100),
    { index: tiled, tiles } = tileTriangles(index, position, { maxTriangles: 30, start: 60, count: 120 });
  assert.equal(tiled.length, 120);
  assert.deepEqual(triangleKeys(tiled), triangleKeys(index, 60, 120));
  assert.ok(tiles.every(tile => tile.count <= 90));
  assert.equal(tileTriangles(index, position).tiles.length, 1);
});

test("tile geometries share the source's attributes and one index, each drawing its own range inside its own bounds", () => {
  const { position, index } = grid(40, 400),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  const release = () => {};
  geometry.index.onUpload(release);
  const parts = tileGeometry(geometry, { maxTriangles: 400 });
  assert.ok(parts.length > 4);
  let drawn = 0;
  for (const part of parts) {
    assert.equal(part.attributes.position, geometry.attributes.position, 'the same vertex buffer');
    assert.equal(part.attributes.uv, geometry.attributes.uv);
    assert.equal(part.index, parts[0].index, 'one index for all the tiles');
    assert.equal(part.index.onUploadCallback, release, 'let go on upload as the source index would be');
    drawn += part.drawRange.count;
    const box = new THREE.Box3();
    for (let k = part.drawRange.start; k < part.drawRange.start + part.drawRange.count; k++)
      box.expandByPoint(new THREE.Vector3().fromArray(position, part.index.array[k] * 3));
    assert.ok(part.boundingBox.equals(box), 'boxed round its own triangles');
    for (const corner of [box.min, box.max]) assert.ok(part.boundingSphere.distanceToPoint(corner) < 1e-6, 'and the sphere round the box');
  }
  assert.equal(drawn, index.length);
  const one = new THREE.BufferGeometry();
  one.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  assert.deepEqual(tileGeometry(one), [one], 'an unindexed geometry comes back as it was');
});

test('a tiled mesh is a group of still meshes in the one material, and a view takes in only the tiles before it', () => {
  const { position, index } = grid(40, 400),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  const material = new THREE.MeshBasicMaterial(),
    seen = [],
    group = tiledMesh(geometry, material, { maxTriangles: 200, each: mesh => seen.push(mesh) });
  assert.deepEqual(group.children, seen);
  assert.ok(group.children.every(mesh => mesh.material === material && !mesh.matrixAutoUpdate));
  // a camera looking down at one corner sees a few tiles, not all
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 5000);
  camera.position.set(380, 30, 380);
  camera.lookAt(395, 0, 395);
  camera.updateMatrixWorld();
  group.updateMatrixWorld(true);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    ),
    inView = group.children.filter(mesh => frustum.intersectsObject(mesh));
  assert.ok(inView.length > 0 && inView.length < group.children.length / 2, `${inView.length} of ${group.children.length}`);
});

test('points tile into compact runs that hold every point once', () => {
  const points = new Float32Array(300 * 3);
  for (let i = 0; i < 300; i++) points.set([(i % 20) * 10, 0, Math.floor(i / 20) * 10], i * 3);
  const { order, tiles } = tilePoints(points, { maxPoints: 32 });
  assert.equal(order.length, 300);
  assert.deepEqual(
    [...order].sort((a, b) => a - b),
    [...Array(300).keys()],
  );
  assert.ok(tiles.every(t => t.count <= 32 && t.count >= 16));
  assert.equal(
    tiles.reduce((sum, t) => sum + t.count, 0),
    300,
  );
  for (const t of tiles) {
    const xs = [...order.subarray(t.start, t.start + t.count)].map(i => points[i * 3]);
    assert.ok(Math.max(...xs) - Math.min(...xs) <= 100, 'a tile is compact');
  }
});

test('an instanced mesh in tiles draws every instance with its own matrix and colour, and the view leaves out far tiles', () => {
  const geometry = new THREE.BoxGeometry(1, 1, 1),
    material = new THREE.MeshBasicMaterial(),
    mesh = new THREE.InstancedMesh(geometry, material, 200),
    m = new THREE.Matrix4(),
    c = new THREE.Color();
  for (let i = 0; i < 200; i++) {
    mesh.setMatrixAt(i, m.makeTranslation((i % 20) * 50, 0, Math.floor(i / 20) * 50));
    mesh.setColorAt(i, c.setRGB(i / 200, 0, 0));
  }
  mesh.castShadow = true;
  mesh.name = 'scrub';
  mesh.layers.set(2);
  const tiled = tileInstances(mesh, { maxInstances: 25 });
  assert.ok(tiled.isGroup);
  assert.equal(tiled.name, 'scrub');
  const seen = new Map();
  for (const part of tiled.children) {
    assert.equal(part.geometry, geometry);
    assert.equal(part.material, material);
    assert.ok(part.castShadow && part.layers.mask === mesh.layers.mask);
    assert.ok(part.count <= 25);
    for (let k = 0; k < part.count; k++) {
      part.getMatrixAt(k, m);
      part.getColorAt(k, c);
      const x = m.elements[12],
        z = m.elements[14];
      seen.set(Math.round(x / 50) + Math.round(z / 50) * 20, c.r);
    }
  }
  assert.equal(seen.size, 200);
  for (const [i, red] of seen) assert.ok(Math.abs(red - i / 200) < 1e-6);
  // a camera at one corner looking along the row sees a few tiles, not all
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  camera.position.set(-5, 2, -5);
  camera.lookAt(20, 0, 20);
  camera.updateMatrixWorld();
  const view = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  const drawn = tiled.children.filter(part => view.intersectsObject(part)).length;
  assert.ok(drawn >= 1 && drawn < tiled.children.length / 2, `${drawn} of ${tiled.children.length}`);
  // a few instances are left as they are
  const few = new THREE.InstancedMesh(geometry, material, 10);
  assert.equal(tileInstances(few, { maxInstances: 25 }), few);
});

test('wide still meshes under a parent are put in tiles where they stood, small and instanced ones left be', () => {
  const parent = new THREE.Group(),
    wide = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000, 100, 100), new THREE.MeshBasicMaterial()),
    small = new THREE.Mesh(new THREE.BoxGeometry(), wide.material),
    flat = new THREE.Mesh(new THREE.PlaneGeometry(10, 10, 100, 100).toNonIndexed(), wide.material),
    many = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 100, 100), wide.material, 2);
  wide.name = 'field';
  wide.castShadow = true;
  wide.layers.enable(3);
  wide.position.set(5, 0, 0);
  wide.updateMatrix();
  wide.matrixAutoUpdate = false;
  parent.add(small, wide, flat, many);
  const [group, unindexed] = tileMeshes(parent, { maxTriangles: 2000 });
  assert.equal(parent.children.length, 4);
  assert.equal(parent.children[1], group);
  assert.equal(parent.children[2], unindexed);
  assert.deepEqual([parent.children[0], parent.children[3]], [small, many]);
  // a mesh with no index is given one, its corners in order, and drawn in tiles as well
  let corners = 0;
  for (const tile of unindexed.children) {
    assert.equal(tile.geometry.attributes.position, flat.geometry.attributes.position);
    corners += tile.geometry.drawRange.count;
  }
  assert.equal(corners, flat.geometry.attributes.position.count);
  assert.deepEqual(
    [...unindexed.children[0].geometry.index.array].sort((a, b) => a - b),
    [...Array(flat.geometry.attributes.position.count).keys()],
  );
  assert.equal(group.parent, parent);
  assert.equal(wide.parent, null);
  assert.equal(group.name, 'field');
  assert.equal(group.matrixWorld.elements[12], 5);
  assert.ok(group.children.length >= 10);
  let triangles = 0;
  for (const tile of group.children) {
    assert.ok(tile.castShadow && tile.layers.mask === wide.layers.mask && tile.name === 'field');
    assert.equal(tile.matrixWorld.elements[12], 5);
    triangles += tile.geometry.drawRange.count / 3;
  }
  assert.equal(triangles, 20000);
});

test('meshes tiled over frames are the very tiles made at once', async () => {
  const { position, index } = grid(120, 1000),
    parentOf = () => {
      const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(position.slice(), 3));
      geometry.setIndex(new THREE.BufferAttribute(index.slice(), 1));
      return new THREE.Group().add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()));
    },
    facts = parent => {
      const all = [];
      parent.traverse(o => o.isMesh && all.push([[...o.geometry.index.array], o.geometry.drawRange, o.geometry.boundingSphere]));
      return all;
    },
    once = parentOf(),
    paced = parentOf();
  let breaths = 0;
  tileMeshes(once, { maxTriangles: 2000 });
  await tileMeshesPaced(paced, async () => void breaths++, { maxTriangles: 2000 });
  assert.ok(breaths > 0, 'a frame could be given back on the way');
  assert.ok(facts(once).length > 1);
  assert.deepEqual(facts(paced), facts(once));
});
