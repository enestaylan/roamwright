import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BoxGeometry,
  BufferGeometry,
  DataTexture,
  FloatType,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  WebGLRenderTarget,
} from 'three';
import { estimateMemory, geometryBytes, textureBytes } from '../rendering/gpu/memory-estimate.js';
import { createShotCuts } from '../rendering/picture/shot-cuts.js';

test('memory is reckoned from the scene`s meshes, the textures its materials sample and the targets named', () => {
  const scene = new Scene();
  const geometry = new BoxGeometry(1, 1, 1);
  const map = new DataTexture(new Uint8Array(16 * 16 * 4), 16, 16, RGBAFormat);
  const field = new DataTexture(new Float32Array(8 * 8 * 4), 8, 8, RGBAFormat, FloatType);
  scene.add(new Mesh(geometry, new MeshBasicMaterial({ map })));
  scene.add(new Mesh(geometry, [new MeshBasicMaterial({ map }), new ShaderMaterial({ uniforms: { uField: { value: field } } })]));
  const empty = estimateMemory(new Scene());
  assert.equal(empty.meshes + empty.textures + empty.targets, 0);
  const held = estimateMemory(scene);
  assert.equal(held.meshes, geometryBytes(geometry), 'a geometry shared by two meshes is counted once');
  assert.equal(held.textures, 16 * 16 * 4 + 8 * 8 * 16);
  assert.equal(textureBytes(map), 16 * 16 * 4);
  const target = new WebGLRenderTarget(32, 16);
  const withTarget = estimateMemory(scene, { targets: [target, target, null] });
  assert.equal(withTarget.targets, 32 * 16 * 4 + 32 * 16 * 4, 'its picture and its depth, once');
  assert.ok(estimateMemory(scene).script >= 0);
});

test('memory counts a buffer shared by many geometries once, and an instanced mesh`s copies', () => {
  const model = new BoxGeometry(1, 1, 1);
  const view = () => {
    const g = new BufferGeometry();
    g.setIndex(model.index);
    for (const name in model.attributes) g.setAttribute(name, model.attributes[name]);
    return g;
  };
  const scene = new Scene();
  for (let i = 0; i < 5; i++) scene.add(new Mesh(view(), new MeshBasicMaterial()));
  assert.equal(estimateMemory(scene).meshes, geometryBytes(model), 'five views of one model hold its buffers once');
  const copies = new InstancedMesh(view(), new MeshBasicMaterial(), 10);
  scene.add(copies);
  assert.equal(estimateMemory(scene).meshes, geometryBytes(model) + 10 * 16 * 4, 'and the copies their matrices');
});

test('a cut is a jump, a turn, another lens, a scene beginning or ending, or the caller`s word', () => {
  const camera = new PerspectiveCamera(50, 1, 0.1, 100);
  let staged = false;
  const cuts = createShotCuts({ camera, inScene: () => staged });
  assert.equal(cuts.poll(), true, 'the first ask is a cut');
  assert.equal(cuts.poll(), false);
  camera.position.x += 1;
  assert.equal(cuts.poll(), false, 'a step is not a jump');
  camera.position.x += 10;
  assert.equal(cuts.poll(), true);
  camera.rotation.y = 0.1;
  assert.equal(cuts.poll(), false);
  camera.rotation.y = 0.8;
  assert.equal(cuts.poll(), true);
  camera.fov = 30;
  assert.equal(cuts.poll(), true);
  staged = true;
  assert.equal(cuts.poll(), true);
  assert.equal(cuts.inScene, true);
  assert.equal(cuts.poll(), false);
  cuts.reset();
  assert.equal(cuts.poll(), true);

  const heard = {},
    told = createShotCuts({ camera, on: (name, work) => (heard[name] = work), cutOn: ['panel'] });
  told.poll();
  assert.equal(told.poll(), false);
  heard.panel();
  assert.equal(told.poll(), true, 'the page told of a cut');

  const strict = createShotCuts({ camera, inScene: () => staged, turnInSceneOnly: true, lensInSceneOnly: true, jumpMetresInScene: 1 });
  strict.poll();
  staged = false;
  strict.poll();
  camera.rotation.y = 2;
  camera.fov = 70;
  assert.equal(strict.poll(), false, 'out of a scene a turn and a lens are a viewer`s own');
});
