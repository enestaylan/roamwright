import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createShaderWarmup } from '../rendering/shader-warmup.js';

function fixture() {
  const records = new Map();
  const linked = new Set();
  const renderer = {
    info: { programs: [] },
    properties: { get: material => records.get(material) ?? records.set(material, {}).get(material) },
    compile(group) {
      const materials = [];
      group.traverse(object => {
        const material = object.material;
        materials.push(material);
        const record = renderer.properties.get(material);
        if (record.programs) return;
        const program = { material, isReady: () => linked.has(program) };
        record.programs = new Map([['output', program]]);
        renderer.info.programs.push(program);
      });
      return materials;
    },
  };
  const scene = new THREE.Scene();
  for (const name of ['first', 'second']) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ name }));
    mesh.name = name;
    scene.add(mesh);
  }
  return { renderer, scene, linked };
}

const settle = () => new Promise(resolve => setTimeout(resolve, 10));

test('first use follows each completed link while the other programs still link', async () => {
  const { renderer, scene, linked } = fixture();
  const used = [];
  const warmup = createShaderWarmup({
    renderer,
    scene,
    camera: new THREE.PerspectiveCamera(),
    pollIntervalMs: 1,
    useProgram: program => used.push(program),
  });
  const firstBatch = warmup.compiled(scene);
  const [firstProgram, secondProgram] = renderer.info.programs;
  assert.equal(renderer.info.programs.length, 2);
  await settle();
  assert.deepEqual(used, [], 'no query reaches a program before its completion poll');
  assert.equal(warmup.compilingNow(), true);

  linked.add(firstProgram);
  await settle();
  assert.deepEqual(used, [firstProgram], 'the finished program initializes while the other link runs');
  assert.equal(warmup.compilingNow(), true);

  const overlappingBatch = warmup.compiled(scene);
  linked.add(secondProgram);
  await Promise.all([firstBatch, overlappingBatch]);
  assert.deepEqual(used, [firstProgram, secondProgram]);
  await warmup.compiled(scene);
  assert.deepEqual(used, [firstProgram, secondProgram], 'later compile entries never initialize a program twice');
  warmup.dispose();
});

test('deferUse skips synchronous useProgram inside poll and hands ready programs to scheduleUse', async () => {
  const { renderer, scene, linked } = fixture();
  const used = [];
  const scheduled = [];
  const warmup = createShaderWarmup({
    renderer,
    scene,
    camera: new THREE.PerspectiveCamera(),
    pollIntervalMs: 1,
    useProgram: program => used.push(program),
    deferUse: () => true,
    scheduleUse: program => scheduled.push(program),
  });
  const done = warmup.compiled(scene);
  const [firstProgram, secondProgram] = renderer.info.programs;
  linked.add(firstProgram);
  linked.add(secondProgram);
  await done;
  assert.deepEqual(used, [], 'poll must not call useProgram synchronously when deferUse is true');
  assert.deepEqual(scheduled, [firstProgram, secondProgram], 'ready programs are forwarded to scheduleUse');
  warmup.dispose();
});
