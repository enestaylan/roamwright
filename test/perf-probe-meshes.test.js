import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createShadowCasterCulling } from '../rendering/shadows/shadow-caster-bounds.js';
import { measureMeshFamilies, meshFamilies } from '../rendering/measure/perf-probe-families.js';
import {
  measureNearLightParts,
  meshGroupName,
  meshWeight,
  nearUninstancedMeshes,
  visibleParts,
} from '../rendering/measure/perf-probe-meshes.js';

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

function familyScene() {
  const scene = new THREE.Scene(),
    material = new THREE.MeshBasicMaterial(),
    crowd = new THREE.InstancedMesh(geometry(3), material, 4),
    figure = new THREE.SkinnedMesh(geometry(3), material),
    ground = new THREE.Mesh(geometry(3), material),
    house = new THREE.Mesh(geometry(3), material),
    trees = new THREE.InstancedMesh(geometry(3), material, 3),
    hidden = new THREE.Mesh(geometry(3), material);
  crowd.name = 'Crowd walker near';
  ground.name = 'ground';
  crowd.castShadow = figure.castShadow = true;
  hidden.visible = false;
  scene.add(crowd, figure, ground, house, trees, hidden);
  return { scene, crowd, figure, ground, house, trees };
}

test('the visible meshes of a scene are sorted into crowds, skinned figures, the ground and the rest by how they are drawn', () => {
  const { scene, crowd, figure, ground, house, trees } = familyScene();
  assert.deepEqual(meshFamilies(scene), {
    crowds: [crowd],
    figures: [figure],
    ground: [ground],
    'other instanced': [trees],
    'other single': [house],
  });
});

test('each family is left out by turns and given back as it was, and the crowds and figures measured without their shadows', async () => {
  const { scene, crowd, figure } = familyScene(),
    seen = [],
    sampler = {
      async byTurns(change, back) {
        change();
        seen.push([crowd.visible, figure.visible, crowd.castShadow, figure.castShadow].join());
        back();
        return '60 against 55';
      },
    };
  const told = await measureMeshFamilies(sampler, scene);
  assert.equal(told.length, 10);
  assert.match(told[9], /^the crowds' 1 per-frame instance uploads held/);
  assert.match(told[5], /^without the other instanced MeshBasicMaterial \(1 meshes, 3 triangles\)/);
  assert.match(told[0], /^without the crowds \(1 meshes\) 60 against 55$/);
  assert.match(told[8], /^the 1 figures meshes casting no shadow/);
  assert.deepEqual(seen, [
    'false,true,true,true',
    'true,false,true,true',
    'true,true,true,true',
    'true,true,true,true',
    'true,true,true,true',
    'true,true,true,true',
    'true,true,true,true',
    'true,true,false,true',
    'true,true,true,false',
    'true,true,true,true',
  ]);
  assert.equal(crowd.visible && figure.visible && crowd.castShadow && figure.castShadow, true);
});

test('one named other-mesh group can be measured without the broad trials, and a miss says so', async () => {
  const { scene } = familyScene();
  let calls = 0;
  const sampler = {
    async byTurns(change, back) {
      calls++;
      change();
      back();
      return '60 against 55';
    },
  };
  const told = await measureMeshFamilies(sampler, scene, 'MeshBasicMaterial');
  assert.equal(told.length, 2);
  assert.match(told[0], /^without the other instanced MeshBasicMaterial/);
  assert.match(told[1], /^without the other single MeshBasicMaterial/);
  assert.equal(calls, 2);
  assert.deepEqual(await measureMeshFamilies(sampler, scene, 'not here'), ['no visible group named not here among the other meshes']);
  assert.equal(calls, 2);
});

test('each family figure is told as its trial ends, only the trials named run, and the far crowds and shadow redraw have their own', async () => {
  const { scene } = familyScene(),
    far = new THREE.InstancedMesh(geometry(6), new THREE.MeshBasicMaterial(), 5),
    renderer = { shadowMap: { autoUpdate: true } },
    heard = [],
    redrawn = [];
  far.name = 'Crowd remote outside shadow map';
  scene.add(far);
  const sampler = {
    async byTurns(change, back) {
      change();
      redrawn.push(renderer.shadowMap.autoUpdate);
      back();
      heard.push(`measured ${heard.length}`);
      return '60 against 50';
    },
  };
  const told = await measureMeshFamilies(sampler, scene, null, null, {
    tell: line => heard.push(line),
    only: ['far crowds', 'redraw'],
    renderer,
  });
  assert.deepEqual(told, [
    'without the far crowds (1 meshes, 10 triangles) 60 against 50',
    'the shadow maps not drawn again 60 against 50',
  ]);
  // each line reached the teller right after its own trial, not all at the end
  assert.deepEqual(heard, ['measured 0', told[0], 'measured 2', told[1]]);
  assert.deepEqual(redrawn, [true, false]);
  assert.equal(renderer.shadowMap.autoUpdate, true);
});

test('the held trial keeps the crowds per-frame rows from the card while it runs, and lets them go after', async () => {
  const { scene, crowd } = familyScene(),
    seen = [];
  const sampler = {
    async byTurns(change, back) {
      change();
      const before = crowd.instanceMatrix.version;
      crowd.instanceMatrix.needsUpdate = true;
      seen.push(crowd.instanceMatrix.version - before);
      back();
      return '60 against 58';
    },
  };
  const told = await measureMeshFamilies(sampler, scene, null, null, { only: ['held'] });
  assert.deepEqual(told, ["the crowds' 1 per-frame instance uploads held 60 against 58"]);
  assert.deepEqual(seen, [0]);
  const before = crowd.instanceMatrix.version;
  crowd.instanceMatrix.needsUpdate = true;
  assert.equal(crowd.instanceMatrix.version, before + 1, 'sent again once let go');
});

test('the held trial holds apart the data textures a family’s compiled programs read, as a crowd’s pose rows', async () => {
  const { scene, crowd, figure } = familyScene();
  crowd.material = new THREE.MeshBasicMaterial(); // a crowd's own program, apart from the figure's
  const pose = new THREE.DataTexture(new Float32Array(16), 2, 2),
    bones = new THREE.DataTexture(new Float32Array(16), 2, 2),
    compiled = new Map([[crowd.material, { uniforms: { uCrowdPose: { value: pose }, plain: { value: 1 } } }]]),
    renderer = { shadowMap: { autoUpdate: true }, properties: { get: material => compiled.get(material) } },
    seen = [];
  figure.skeleton = { boneTexture: bones };
  const sampler = {
    async byTurns(change, back) {
      change();
      const before = [pose.version, bones.version];
      pose.needsUpdate = bones.needsUpdate = true;
      seen.push([pose.version - before[0], bones.version - before[1]].join());
      back();
      return '60 against 57';
    },
  };
  const told = await measureMeshFamilies(sampler, scene, null, null, { only: ['held'], renderer });
  assert.deepEqual(told, [
    "the crowds' 1 per-frame instance uploads held 60 against 57",
    "the crowds' 1 data textures held 60 against 57",
    "the figures' 1 data textures held 60 against 57",
  ]);
  // the instance rows' trial leaves the textures alone; each texture trial holds its own family's texture only
  assert.deepEqual(seen, ['1,1', '0,1', '1,0']);
});

test('a group of meshes goes by its own name, its parent name, or else its program name', () => {
  const material = new THREE.MeshStandardMaterial(),
    parent = new THREE.Group(),
    named = new THREE.Mesh(geometry(3), material),
    child = new THREE.Mesh(geometry(3), material),
    bare = new THREE.Mesh(geometry(3), material);
  named.name = 'cattle';
  parent.name = 'wagons';
  parent.add(child);
  material.customProgramCacheKey = () => 'surf:leaf:false:true';
  assert.equal(meshGroupName(named), 'cattle');
  assert.equal(meshGroupName(child), 'wagons');
  assert.equal(meshGroupName(bare), 'surf:leaf');
  material.customProgramCacheKey = () => 'strata:\nfloat layer;';
  assert.equal(meshGroupName(bare), 'strata:');
});

test('family hiding clears layers.mask so per-frame visibility updaters cannot re-enable a hidden family, and measures fxScene', async () => {
  const { scene, crowd } = familyScene(),
    fxScene = new THREE.Scene(),
    fx = new THREE.Points(geometry(3), new THREE.PointsMaterial());
  crowd.layers.set(2);
  fxScene.add(fx);
  const masks = [];
  const sampler = {
    async byTurns(change, back) {
      change();
      crowd.visible = true; // simulates crowd-skinning.js overwriting visible every frame
      masks.push([crowd.layers.mask, fx.layers.mask]);
      back();
      return '60 against 45';
    },
  };
  const told = await measureMeshFamilies(sampler, scene, null, fxScene);
  assert.ok(told.some(line => line.startsWith('without the effects (1 items)')));
  assert.equal(masks[0][0], 0, 'crowd layers.mask stays 0 while hidden even when visible is reset');
  assert.equal(masks[5][1], 0, 'fxScene items are masked while hidden');
  assert.equal(crowd.layers.mask, 1 << 2, 'original crowd layer mask is restored');
  assert.equal(fx.layers.mask, 1, 'original fx layer mask is restored');
});

test('the near-light probe leaves multi-material meshes to their own groups', async () => {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    grouped = new THREE.Mesh(geometry(3), [new THREE.MeshStandardMaterial(), new THREE.MeshBasicMaterial()]),
    single = new THREE.Mesh(geometry(3), new THREE.MeshStandardMaterial());
  grouped.geometry.computeBoundingSphere();
  single.geometry.computeBoundingSphere();
  scene.add(grouped, single);
  assert.equal(nearUninstancedMeshes(scene, camera).length, 2, 'the density set includes a multi-material mesh');
  const report = await measureNearLightParts({ byTurns: async () => 'unchanged' }, { renderer: null, scene, camera, wait: async () => {} });
  assert.match(report, /the 1 near meshes/);
});

test('a caster-bounds trial restores both lights when the sampler stops early', async () => {
  const scene = new THREE.Scene(),
    a = new THREE.DirectionalLight(),
    b = new THREE.DirectionalLight();
  a.castShadow = b.castShadow = true;
  scene.add(a, b);
  const first = createShadowCasterCulling(a),
    second = createShadowCasterCulling(b);
  first(true);
  const sampler = {
    async byTurns(enable) {
      enable();
      throw new Error('sampling stopped');
    },
  };
  await assert.rejects(measureMeshFamilies(sampler, scene, null, null, { only: ['shadow bounds'] }), /sampling stopped/);
  assert.equal(first(false), true);
  assert.equal(second(false), false);
});
