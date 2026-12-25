import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createShaderWarmup } from '../rendering/loading/shader-warmup.js';
import { addShadowCut, installShadowDepth, shadowDepthFor } from '../rendering/materials/shadow-depth.js';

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

test('compiledPaced prepares the scene a slice at a time, into its target each time, and skips what was taken away', async () => {
  const { renderer, scene, linked } = fixture();
  for (const name of ['third', 'fourth', 'fifth']) {
    const mesh = scene.children[0].clone();
    mesh.material = new THREE.MeshStandardMaterial({ name });
    mesh.name = name;
    scene.add(mesh);
  }
  const into = { name: 'scene target' },
    slices = [];
  let clock = 0,
    target = null;
  renderer.getRenderTarget = () => target;
  renderer.getActiveCubeFace = () => 0;
  renderer.getActiveMipmapLevel = () => 0;
  renderer.setRenderTarget = t => (target = t);
  const compile = renderer.compile;
  renderer.compile = group => {
    const names = [];
    slices.push({ names, target });
    return compile({
      traverse: visit =>
        group.traverse(object => {
          names.push(object.name);
          clock += 3; // each program 3 ms of the thread
          visit(object);
        }),
    });
  };
  const warmup = createShaderWarmup({ renderer, scene, camera: new THREE.PerspectiveCamera(), pollIntervalMs: 1 });
  let pauses = 0;
  const done = warmup.compiledPaced(scene, undefined, scene, into, {
    budgetMs: 5,
    now: () => clock,
    pause: async () => {
      if (++pauses === 1) scene.remove(scene.getObjectByName('fourth')); // a step took it away meanwhile
    },
  });
  await new Promise(resolve => setTimeout(resolve, 5));
  for (const program of renderer.info.programs) linked.add(program);
  await done;
  assert.deepEqual(
    slices.map(s => s.names),
    [
      ['first', 'second'],
      ['third', 'fifth'],
    ],
    'two programs a slice (5 ms each), the one taken away not compiled',
  );
  assert.ok(
    slices.every(s => s.target === into),
    'each slice compiled into the target its programs draw into',
  );
  assert.equal(target, null, 'the target restored after each slice');
  assert.equal(pauses, 1);
  warmup.dispose();
});

test("warmShadowPass compiles a cut-out caster's shared cut depth program, not a plain twin's", async () => {
  const { renderer, scene, linked } = fixture();
  let target = null;
  renderer.shadowMap = { enabled: true, type: THREE.PCFShadowMap };
  renderer.getRenderTarget = () => target;
  renderer.getActiveCubeFace = () => 0;
  renderer.getActiveMipmapLevel = () => 0;
  renderer.setRenderTarget = t => (target = t);
  const compiledMaterials = [],
    compile = renderer.compile;
  renderer.compile = (group, ...rest) => {
    const materials = compile(group, ...rest);
    compiledMaterials.push(...materials);
    return materials;
  };
  const hooks = installShadowDepth(renderer);
  addShadowCut('warm-cut', material => (material.customProgramCacheKey = () => 'warm-cut'));
  const colour = new THREE.MeshStandardMaterial();
  colour.userData.shadowCut = 'warm-cut';
  const leaves = new THREE.InstancedMesh(scene.children[0].geometry, colour, 3);
  leaves.castShadow = true;
  scene.add(leaves);
  try {
    const warmup = createShaderWarmup({ renderer, scene, camera: new THREE.PerspectiveCamera(), pollIntervalMs: 1 });
    const done = warmup.warmShadowPass(scene, { waitForPoint: false });
    for (const program of renderer.info.programs) linked.add(program);
    await done;
    const shared = shadowDepthFor(renderer, leaves);
    assert.ok(compiledMaterials.includes(shared), 'the cut depth material the pass will use was compiled');
    assert.equal(leaves.material, colour, 'the caster keeps its own material');
  } finally {
    hooks.dispose(scene);
  }
});

test('warmShadowPass passes over casters warmed before in the material they still draw with', async () => {
  const { renderer, scene, linked } = fixture();
  let target = null;
  renderer.shadowMap = { enabled: true, type: THREE.PCFShadowMap };
  renderer.getRenderTarget = () => target;
  renderer.getActiveCubeFace = () => 0;
  renderer.getActiveMipmapLevel = () => 0;
  renderer.setRenderTarget = t => (target = t);
  const visited = [],
    compile = renderer.compile;
  renderer.compile = (group, ...rest) => {
    group.traverse(object => visited.push(object.name));
    return compile(group, ...rest);
  };
  const [first, second] = scene.children;
  first.castShadow = second.castShadow = true;
  const warmup = createShaderWarmup({ renderer, scene, camera: new THREE.PerspectiveCamera(), pollIntervalMs: 1 });
  const pass = async () => {
    visited.length = 0;
    const done = warmup.warmShadowPass(scene, { waitForPoint: false });
    for (const program of renderer.info.programs) linked.add(program);
    await done;
    return [...visited];
  };
  assert.deepEqual(await pass(), ['first'], 'the two casters share one depth program: one stands for both');
  assert.deepEqual(await pass(), [], 'warmed once, neither is handed over again');
  second.material = new THREE.MeshStandardMaterial({ alphaTest: 0.5, map: new THREE.Texture() });
  assert.deepEqual(await pass(), ['second'], 'a caster given another material is warmed in it');
  first.customDepthMaterial = new THREE.MeshDepthMaterial();
  assert.deepEqual(await pass(), ['first'], 'and one given a shadow material of its own');
  first.customDepthMaterial.needsUpdate = true;
  assert.deepEqual(await pass(), ['first'], 'and one whose shadow material was updated (a hook attached, say)');
  renderer.shadowMap.type = THREE.VSMShadowMap;
  assert.equal((await pass()).length, 2, 'every caster again under another shadow map type');
  warmup.dispose();
});

test('compiledPaced and compiledInTurn skip meshes whose geometry lost position before their slice runs', async () => {
  const { renderer, scene, linked } = fixture();
  let clock = 0;
  renderer.getRenderTarget = () => null;
  renderer.getActiveCubeFace = () => 0;
  renderer.getActiveMipmapLevel = () => 0;
  renderer.setRenderTarget = () => {};
  const compiledNames = [];
  const compile = renderer.compile;
  renderer.compile = group =>
    compile({
      traverse: visit =>
        group.traverse(object => {
          compiledNames.push(object.name);
          clock += 6;
          visit(object);
        }),
    });
  const warmup = createShaderWarmup({ renderer, scene, camera: new THREE.PerspectiveCamera(), pollIntervalMs: 1 });
  const done = warmup.compiledPaced(scene, undefined, scene, null, {
    budgetMs: 5,
    now: () => clock,
    pause: async () => {
      // Simulate an emptied PieceBatch swapping in a bare BufferGeometry without position or normal attributes.
      scene.getObjectByName('second').geometry = new THREE.BufferGeometry();
    },
  });
  await new Promise(resolve => setTimeout(resolve, 5));
  for (const program of renderer.info.programs) linked.add(program);
  await done;
  assert.deepEqual(compiledNames, ['first'], 'emptied geometry must not be compiled into a FLAT_SHADED variant');
  warmup.dispose();
});

test('compiledInTurn and compiledPaced compile disjoint subtree wrappers and still skip detached meshes', async () => {
  const { renderer, scene, linked } = fixture();
  renderer.getRenderTarget = () => null;
  renderer.getActiveCubeFace = () => 0;
  renderer.getActiveMipmapLevel = () => 0;
  renderer.setRenderTarget = () => {};
  const [first, second] = scene.children,
    detached = first.clone();
  detached.material = new THREE.MeshStandardMaterial({ name: 'detached' });
  detached.name = 'detached';
  const holder = new THREE.Group();
  holder.add(detached);
  scene.add(holder);
  const compiledNames = [],
    compile = renderer.compile;
  renderer.compile = group =>
    compile({
      traverse: visit =>
        group.traverse(object => {
          compiledNames.push(object.name);
          visit(object);
        }),
    });
  const warmup = createShaderWarmup({ renderer, scene, camera: new THREE.PerspectiveCamera(), pollIntervalMs: 1 });
  const roots = [first, second, holder],
    wrapped = {
      roots,
      traverse: visit => roots.forEach(tree => tree.traverse(visit)),
      traverseVisible: () => {},
    };
  let removed = false;
  const poll = setInterval(() => {
    for (const program of renderer.info.programs) linked.add(program);
    if (!removed && compiledNames.length >= 1) {
      removed = true;
      holder.remove(detached);
    }
  }, 1);
  try {
    await warmup.compiledInTurn(wrapped, undefined, scene, null);
    assert.deepEqual(compiledNames, ['first', 'second'], 'compiledInTurn compiles meshes under wrapped roots and skips detached ones');
    compiledNames.length = 0;
    holder.add(detached);
    let clock = 0;
    const done = warmup.compiledPaced(wrapped, undefined, scene, null, {
      budgetMs: 0,
      now: () => (clock += 1),
      pause: async () => {
        holder.remove(detached);
      },
    });
    await done;
    assert.deepEqual(compiledNames, ['first', 'second'], 'compiledPaced compiles meshes under wrapped roots and skips detached ones');
  } finally {
    clearInterval(poll);
    warmup.dispose();
  }
});
