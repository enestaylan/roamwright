import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { measureNearLightParts, meshWeight, visibleParts } from '../rendering/perf-probe-meshes.js';

function geometry(corners, { indexed = false, copies = 1, drawn } = {}) {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners * 3), 3));
  if (indexed) shape.setIndex([...Array(corners).keys()]);
  shape.setDrawRange(0, drawn ?? Infinity);
  return shape;
}

test('a mesh is weighed by what it draws now: the corners within its draw range, and a shared corner once', () => {
  // a batch that holds a thousand corners in its buffer and draws a hundred of them, uninstanced: a hundred runs
  assert.deepEqual(meshWeight(new THREE.Mesh(geometry(1000, { drawn: 300 }))), { triangles: 100, vertexRuns: 300, copies: 1 });
  // indexed: three hundred indices over a thousand corners draw a hundred triangles in at most a thousand runs
  assert.deepEqual(meshWeight(new THREE.Mesh(geometry(1000, { indexed: true, drawn: 300 }))), {
    triangles: 100,
    vertexRuns: 300,
    copies: 1,
  });
  // an index count past the range drawn: the range wins
  assert.deepEqual(meshWeight(new THREE.Mesh(geometry(1000, { indexed: true }))), {
    triangles: 333.3333333333333,
    vertexRuns: 1000,
    copies: 1,
  });
  // instanced: every copy counted
  const instanced = new THREE.InstancedMesh(geometry(90), new THREE.MeshBasicMaterial(), 12);
  assert.deepEqual(meshWeight(instanced), { triangles: 360, vertexRuns: 1080, copies: 12 });
  // a mesh drawn empty
  assert.deepEqual(meshWeight(new THREE.Mesh(geometry(90, { drawn: 0 }))), { triangles: 0, vertexRuns: 0, copies: 1 });
});

test('the visible meshes of a scene are told apart by how they are drawn, and its top-level things listed without its lights', () => {
  const scene = new THREE.Scene(),
    group = new THREE.Group(),
    single = new THREE.Mesh(geometry(3), new THREE.MeshBasicMaterial()),
    hidden = new THREE.Mesh(geometry(3), new THREE.MeshBasicMaterial()),
    instanced = new THREE.InstancedMesh(geometry(3), new THREE.MeshBasicMaterial(), 2),
    light = new THREE.DirectionalLight();
  hidden.visible = false;
  group.add(single, hidden, instanced);
  scene.add(group, light);
  const { drawn, meshes } = visibleParts(scene);
  assert.deepEqual(drawn, [group]);
  assert.deepEqual(meshes.single, [single]);
  assert.deepEqual(meshes.instanced, [instanced]);
});

test('the near-light probe leaves multi-material meshes to their own groups', async () => {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    grouped = new THREE.Mesh(geometry(3), [new THREE.MeshStandardMaterial(), new THREE.MeshBasicMaterial()]),
    single = new THREE.Mesh(geometry(3), new THREE.MeshStandardMaterial());
  grouped.geometry.computeBoundingSphere();
  single.geometry.computeBoundingSphere();
  scene.add(grouped, single);
  const report = await measureNearLightParts({ byTurns: async () => 'unchanged' }, { renderer: null, scene, camera, wait: async () => {} });
  assert.match(report, /the 1 near meshes/);
});
