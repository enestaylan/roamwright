import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { STILL_LAYER } from '../geometry/meshes/still-mark.js';
import { createClothMaterial } from '../rendering/materials/cloth-material.js';
import { RENDER_LAYERS } from '../rendering/gpu/context.js';
import { addShadowCut, installShadowDepth, shadowDepthFor } from '../rendering/materials/shadow-depth.js';
import { createStillCasters, stillCastersFor } from '../rendering/materials/still-casters.js';

test('instance sphere offsets, nonuniform transforms, light changes and custom materials', () => {
  const active = {},
    unrelated = {},
    hooks = installShadowDepth(active);
  const geometry = new THREE.BoxGeometry(2, 2, 2).translate(10, 0, 0);
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial(), 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.scale.set(2, 3, 4);
  mesh.updateMatrixWorld();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2);
  const distance = new THREE.MeshDistanceMaterial();
  const draw = renderer => {
    mesh.onBeforeShadow(renderer, null, null, camera, geometry, distance);
    const count = mesh.count;
    mesh.onAfterShadow(renderer, null, null, camera, geometry, distance);
    assert.equal(mesh.count, 1);
    return count;
  };
  try {
    assert.equal(draw(unrelated), 1);
    assert.equal(draw(active), 0);
    camera.position.set(20, 0, 0);
    assert.equal(draw(active), 1);
    camera.position.set(2, 6, 0); // same x + 3*y, different reach
    assert.equal(draw(active), 0);
    camera.far = 24;
    assert.equal(draw(active), 1);
    mesh.rotation.y = Math.PI;
    mesh.updateMatrixWorld();
    camera.far = 2;
    camera.position.set(-20, 0, 0);
    assert.equal(draw(active), 1);
    const own = new THREE.MeshDistanceMaterial();
    mesh.customDistanceMaterial = own;
    draw(active);
    assert.equal(mesh.customDistanceMaterial, own);
  } finally {
    hooks.dispose(mesh);
  }
  assert.equal(draw(active), 1);
});

test('still casters isolate state per renderer and support overriding layer numbers', () => {
  assert.equal(STILL_LAYER, RENDER_LAYERS.stillCasters);
  assert.deepEqual(Object.keys(RENDER_LAYERS).sort(), [
    'heightProbe',
    'main',
    'mirrorOnly',
    'movingCasters',
    'reflectionMask',
    'shadowOnly',
    'stillCasters',
    'unmirrored',
    'warmDraw',
  ]);
  const firstRenderer = {},
    secondRenderer = {};
  const a = stillCastersFor(firstRenderer);
  const b = stillCastersFor(secondRenderer);
  assert.equal(stillCastersFor(firstRenderer), a);
  assert.notEqual(a.still, b.still);
  const custom = createStillCasters({ layer: 7 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  assert.equal(custom.isStill(mesh), false);
  custom.markStill(mesh);
  assert.equal(custom.isStill(mesh), true);
  assert.equal(a.isStill(mesh), false);
  custom.still.round = 1;
  assert.equal(custom.keptAway(mesh, 42), false);
  custom.still.kept = true;
  assert.equal(custom.keptAway(mesh, 42), true);
  assert.equal(custom.keptAway(mesh, 99), false);
  assert.ok(Number.isNaN(custom.still.sum));
});

test('a material naming a shadow cut casts through one shared cut depth material a kind, plain meshes included', () => {
  const active = {},
    hooks = installShadowDepth(active),
    patched = [];
  addShadowCut('test-cut', material => {
    patched.push(material);
    material.customProgramCacheKey = () => 'test-cut';
  });
  const colour = new THREE.MeshStandardMaterial();
  colour.userData.shadowCut = 'test-cut';
  const twin = colour.clone(); // the name survives a clone (material-lod's twins)
  const geometry = new THREE.BoxGeometry(),
    tinted = new THREE.InstancedMesh(geometry, colour, 2),
    other = new THREE.InstancedMesh(geometry, twin, 2),
    plain = new THREE.Mesh(geometry, colour),
    uncut = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial(), 2),
    depth = new THREE.MeshDepthMaterial(),
    camera = new THREE.OrthographicCamera();
  tinted.setColorAt(0, new THREE.Color(1, 0, 0));
  const cast = mesh => {
    mesh.onBeforeShadow(active, null, null, camera, geometry, depth);
    const used = mesh.customDepthMaterial;
    mesh.onAfterShadow(active, null, null, camera, geometry, depth);
    return used;
  };
  try {
    const a = cast(tinted),
      b = cast(other),
      c = cast(plain),
      d = cast(uncut);
    assert.ok(a && b && c && d);
    assert.notEqual(a, b, 'a tinted and an untinted batch: two kinds');
    assert.ok([a, b, c].every(m => patched.includes(m) && m.userData.keepsShape));
    assert.ok(!patched.includes(d) && !d.userData.keepsShape, 'a material naming no cut keeps the plain shared depth');
    assert.equal(cast(new THREE.InstancedMesh(geometry, colour, 1)), b, 'shared by every batch of a kind');
    assert.equal(patched.length, 3);
    const whole = new THREE.InstancedMesh(geometry, twin, 2);
    whole.userData.solidShadow = true;
    assert.equal(cast(whole), d, 'a mesh asking to cast whole takes the plain depth of its kind, cut material or not');
  } finally {
    hooks.dispose();
  }
});

test('shadowDepthFor names the shared material the pass will draw a mesh with, before it first casts', () => {
  const active = {},
    hooks = installShadowDepth(active);
  addShadowCut('ahead-cut', material => (material.customProgramCacheKey = () => 'ahead-cut'));
  const colour = new THREE.MeshStandardMaterial();
  colour.userData.shadowCut = 'ahead-cut';
  const geometry = new THREE.BoxGeometry(),
    cut = new THREE.InstancedMesh(geometry, colour, 2),
    plain = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial()),
    tested = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ alphaTest: 0.5 }), 2),
    depth = new THREE.MeshDepthMaterial(),
    camera = new THREE.OrthographicCamera();
  try {
    const ahead = shadowDepthFor(active, cut);
    assert.ok(ahead?.isMeshDepthMaterial && ahead.userData.keepsShape, 'the cut depth material, made before any pass');
    // Three picks a caster's depth material before onBeforeShadow: given it now, the first pass already draws with it
    assert.equal(cut.customDepthMaterial, ahead, 'given to the caster before its first pass');
    assert.ok(shadowDepthFor(active, cut, true)?.isMeshDistanceMaterial, "a point light's pass has its own");
    cut.onBeforeShadow(active, null, null, camera, geometry, depth);
    assert.equal(cut.customDepthMaterial, ahead, 'the pass draws it with the very material named before');
    cut.onAfterShadow(active, null, null, camera, geometry, depth);
    assert.equal(shadowDepthFor(active, plain), null, "a plain mesh of no cut keeps Three's own");
    assert.equal(shadowDepthFor(active, tested), null, 'so does an alpha-tested one');
    assert.equal(tested.customDepthMaterial, undefined, 'and is given nothing');
    assert.equal(shadowDepthFor({}, cut), null, 'a renderer without the hooks has none');
  } finally {
    hooks.dispose(cut);
  }
});

test('cloth in the wind casts through a depth that moves with it, and only a cloth that has tags to move by', () => {
  const active = {},
    hooks = installShadowDepth(active),
    uTime = { value: 0 },
    wind = { uWind: { value: new THREE.Vector3(1, 0, 0) }, uWindAxis: { value: new THREE.Vector2(1, 0) } },
    cloth = createClothMaterial({ uniforms: { uTime }, wind }),
    still = new THREE.Mesh(new THREE.PlaneGeometry(), cloth),
    blown = new THREE.Mesh(new THREE.PlaneGeometry(), cloth.clone());
  blown.geometry.setAttribute('aTag', new THREE.BufferAttribute(new Float32Array(4), 1));
  try {
    assert.equal(shadowDepthFor(active, still), null);
    for (const point of [false, true]) {
      const depth = shadowDepthFor(active, blown, point),
        source = THREE.ShaderLib[point ? 'distance' : 'depth'],
        sh = { uniforms: {}, vertexShader: source.vertexShader, fragmentShader: source.fragmentShader };
      assert.equal(depth.userData.keepsShape, false);
      depth.onBeforeCompile(sh);
      assert.equal(sh.uniforms.uTime, uTime);
      assert.match(sh.vertexShader, /blown = clothInWind[\s\S]*#include <begin_vertex>\ntransformed \+= blown;/);
    }
  } finally {
    hooks.dispose(blown);
  }
});
