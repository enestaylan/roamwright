import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import * as THREE from 'three';
import {
  bindKeyboardOrbit,
  createCrowdSystem,
  createDaylightSky,
  createHouseKit,
  createHouseKitMaterials,
  createHouseKitMeshes,
  createNoise,
  createOrbitCamera,
  createSimpleWater,
  createSkyPanorama,
  createSkyTexture,
  createSpaces,
  createUnitShapes,
  flatNormals,
  GeometryBuilder,
  grazeRound,
  mulberry32,
  planTownsfolk,
  stillMesh,
} from '../index.js';
import { createHash as createSeedHash } from '../math/random.js';
import { createBroadleaf } from '../geometry/plant-broadleaf.js';
import { createPlantTints } from '../geometry/plant-tints.js';
import { createTrees } from '../geometry/plant-trees.js';
import { STILL_LAYER } from '../rendering/still-casters.js';
import { KIT_KEYS } from '../geometry/house-kit-frame.js';
import { fadingOf, handOverOf, handOverShadow, reachOf, whiteInstanceColor } from '../rendering/material-lod.js';
import { createHandOver } from '../runtime/hand-over.js';

// Floats are hashed rounded to a ten-thousandth: a builder's last bit differs between machines (Apple's ARM against CI's x86-64
// Linux), while a real change to a shape moves far more than that.
const rounded = values => Int32Array.from(values, v => Math.round(v * 1e4));

function feed(hash, value) {
  if (value instanceof Float32Array || value instanceof Float64Array) {
    hash.update(value.constructor.name);
    hash.update(new Uint8Array(rounded(value).buffer));
    return;
  }
  if (ArrayBuffer.isView(value)) {
    hash.update(value.constructor.name);
    hash.update(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
    return;
  }
  if (value?.isBufferGeometry) {
    for (const name of Object.keys(value.attributes).sort()) {
      hash.update(name);
      feed(hash, value.attributes[name].array);
    }
    if (value.index) feed(hash, value.index.array);
    return;
  }
  if (Array.isArray(value)) {
    hash.update('[' + value.length);
    if (typeof value[0] === 'number') {
      hash.update(new Uint8Array(rounded(value).buffer));
      return;
    }
    for (const item of value) feed(hash, item);
    return;
  }
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value).sort()) {
      hash.update(key);
      feed(hash, value[key]);
    }
    return;
  }
  hash.update(String(value));
}

const digest = value => {
  const hash = createHash('sha256');
  feed(hash, value);
  return hash.digest('hex').slice(0, 24);
};

test('createDaylightSky and createSkyPanorama reproduce recorded sky pixels and wire sun, hemi and fog', () => {
  const noise = createNoise(42);
  const day = createSkyPanorama(noise);
  const night = createSkyPanorama(noise, {
    zenith: [0.03, 0.06, 0.14],
    horizon: [0.09, 0.14, 0.24],
    ground: [0.05, 0.07, 0.11],
    cloudColor: [0.16, 0.21, 0.32],
    sunGlow: [0.46, 0.56, 0.82],
    sunDir: [-0.5, 0.45, -0.74],
    cloudCover: 0.58,
    stars: 0.9,
  });
  assert.equal(digest(day.image.data), 'c942241c246f8f1f90588510');
  assert.equal(digest(night.image.data), '6e02d0466e5045949cc79124');
  assert.equal(day.mapping, THREE.EquirectangularReflectionMapping);
  assert.equal(day.colorSpace, THREE.SRGBColorSpace);

  const customTex = createSkyTexture(new Uint8Array(16), 2, 2);
  assert.equal(customTex.image.width, 2);

  const scene = new THREE.Scene();
  const fakeRenderer = { shadowMap: { enabled: false, type: null, autoUpdate: true, needsUpdate: false } };
  const rig = createDaylightSky({ scene, renderer: fakeRenderer, staticShadows: true });
  assert.ok(scene.background?.isTexture);
  assert.ok(scene.fog instanceof THREE.FogExp2);
  assert.ok(rig.sun instanceof THREE.DirectionalLight);
  assert.ok(rig.hemi instanceof THREE.HemisphereLight);
  assert.ok(Math.abs(rig.lightDir.length() - 1) < 1e-6);
  assert.equal(fakeRenderer.shadowMap.enabled, true);
  assert.equal(fakeRenderer.shadowMap.autoUpdate, false);
  assert.equal(fakeRenderer.shadowMap.needsUpdate, true);
  rig.dispose();
  assert.equal(scene.children.length, 0);
  day.dispose();
  night.dispose();
  customTex.dispose();
});

test('createSimpleWater reproduces recorded depth-tinted plane geometry and patches wave glint shader', () => {
  const water = createSimpleWater({
    width: 400,
    depth: 300,
    segs: 32,
    level: -0.5,
    depthAt: (x, z) => Math.max(0, 2.5 + 0.02 * x - 0.01 * z),
    shallowColor: 0x62a19d,
    deepColor: 0x1d5266,
    opacity: 0.92,
  });
  assert.equal(digest(water.mesh.geometry), '68b22f0362f031d8f2b6df17');
  assert.equal(water.mesh.position.y, -0.5);
  assert.equal(water.mesh.receiveShadow, true);
  water.update(3.25);
  assert.equal(water.timeUniform.value, 3.25);

  const shader = {
    uniforms: {},
    vertexShader: '#include <begin_vertex>',
    fragmentShader: '#include <color_fragment>',
  };
  water.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uWaterTime, water.timeUniform);
  assert.ok(shader.vertexShader.includes('vWaterXZ = position.xz'));
  assert.ok(shader.fragmentShader.includes('fwidth(wp.y)'));
  assert.ok(water.material.customProgramCacheKey().startsWith('roamwright-simple-water-v1:'));
  water.dispose();

  const plain = createSimpleWater();
  assert.equal(plain.mesh.position.y, 0);
  plain.dispose();
});

test('createCrowdSystem wires batches, poseTexture, herds and updater from one call', () => {
  const scene = new THREE.Group();
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.5, 500);
  camera.position.set(0, 8, 20);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  const spaceKit = createSpaces({ id: 'world', ground: () => 0 });
  const lightDir = new THREE.Vector3(0.4, 0.8, 0.4).normalize();
  let t = 0,
    frame = 0;

  const system = createCrowdSystem({
    scene,
    camera,
    spaceKit,
    groundAt: () => 0,
    getTime: () => t,
    getFrame: () => frame,
    getLightDir: () => lightDir,
  });

  const rng = mulberry32(17);
  const folk = planTownsfolk({
    rng,
    life: { stand: [], routes: [], spots: [], doors: [{ x: -10, z: 0 }] },
    bounds: { x0: -12, spanX: 24, z0: -12, spanZ: 24 },
    avenues: [0],
    crossLane: (_k, u, o) => ({ x: o, z: u }),
    inTown: (x, z) => Math.hypot(x, z) < 14,
    walkers: 6,
  });
  system.addCrowd(folk, [0x7a5540, 0x4c6878], 0, 0, 200, 'city');
  const herd = [grazeRound(rng, 10, 0, 0.9, 0.15)];
  system.addCrowd(herd, [0xe8d9c5], 10, 0, 200, 'herd', system.herdSkins.herdLook('cow'));
  system.build();

  assert.ok(system.poseTexture instanceof THREE.DataTexture);
  assert.equal(system.poseTexture, system.batches.poseTexture);
  assert.ok(system.updater);
  t = 0.5;
  frame = 1;
  system.updateCrowds();
  system.orderLooksAround('world', 0, 0);
  system.dispose();
});

test('createHouseKitMaterials and createHouseKitMeshes work with default materials and optional handOver', async () => {
  const materials = createHouseKitMaterials();
  for (const key of KIT_KEYS) assert.ok(materials[key] instanceof THREE.MeshStandardMaterial, key);
  assert.equal(materials.stain.transparent, true);
  assert.equal(materials.stain.depthWrite, false);
  assert.equal(materials.cloth.side, THREE.DoubleSide);

  const doubleSided = createHouseKitMaterials({ doubleSide: true, roughness: 0.85 });
  assert.equal(doubleSided.wall.side, THREE.DoubleSide);
  assert.equal(doubleSided.wall.roughness, 0.85);

  const shapes = createUnitShapes(createNoise(7).fbm);
  const houseKit = createHouseKit({ shapes });
  const { kits } = houseKit.housesFromSpecs([
    {
      x: 0,
      y: 0,
      z: 0,
      w: 8,
      d: 7,
      h: 6,
      n: 2,
      rot: 0,
      rise: 2.5,
      form: 'gable',
      style: 'any',
      col: [0.6, 0.55, 0.45],
      rc: [0.4, 0.25, 0.2],
      brick: [0.5, 0.35, 0.25],
      party: [0, 0, 0],
      seed: 11,
    },
  ]);

  const kitMesher = createHouseKitMeshes();
  const group = new THREE.Group();
  const meshes = kitMesher.kitMeshes(kits, group);
  assert.ok(meshes.length > 0);
  assert.equal(group.children.length, meshes.length);
  assert.equal(meshes[0].geometry.attributes.color.itemSize, 3);

  const paddedMesher = createHouseKitMeshes({ padded: true });
  const paddedGroup = new THREE.Group();
  const paddedMeshes = paddedMesher.kitMeshes(kits, paddedGroup);
  assert.equal(paddedMeshes.length, meshes.length);
  // padded: four bytes to a vertex on the card, a three-component colour to the shader
  assert.equal(paddedMeshes[0].geometry.attributes.color.itemSize, 3);
  assert.equal(paddedMeshes[0].geometry.attributes.color.data.stride, 4);
  assert.equal(paddedMeshes[0].geometry.attributes.normal.itemSize, 4);

  function* sampleSteps() {
    yield 128;
    yield 256;
    return 'done';
  }
  assert.equal(await kitMesher.toCard(sampleSteps()), 'done');

  // cellPieces accounts for initial whole-batch GPU buffer allocation and per-cell command overhead when pacing live frames.
  let batchPaints = 0;
  const pacedUpload = createHandOver({
    painted: async () => {
      batchPaints++;
    },
    frameShare: () => 4e6,
  });
  class StubBatch extends THREE.Group {
    constructor(_mat, vertices, indices) {
      super();
      this.room = { vertices, indices };
      this.held = { vertices: 0, indices: 0 };
      this.ids = 0;
    }
    add(geometry) {
      if (!this.held.vertices) this.held.vertices = Math.max(this.room.vertices, geometry.attributes.position.count);
      this.held.indices = this.room.indices;
      return this.ids++;
    }
  }
  const cellMesher = createHouseKitMeshes({ PieceBatch: StubBatch, handOver: pacedUpload, worldDrawn: () => true });
  const emptyCells = KIT_KEYS.map(() => []);
  const makeCell = n => ({
    small: false,
    parts: {
      position: new Float32Array(n * 3),
      normal: new Int8Array(n * 3),
      color: new Uint8Array(n * 3),
    },
    sphere: new THREE.Sphere(new THREE.Vector3(), 10),
  });
  // 20 tiny cells in kind 0 plus a large-allocation kind 1 must pace across multiple frames rather than all in one.
  for (let i = 0; i < 20; i++) emptyCells[0].push(makeCell(100));
  for (let i = 0; i < 4; i++) emptyCells[1].push(makeCell(80000));
  const cellGroup = new THREE.Group();
  const cellBatches = await cellMesher.toCard(cellMesher.cellPieces(emptyCells, cellGroup));
  assert.equal(cellBatches.length, 2);
  assert.ok(batchPaints >= 2, `expected multi-frame pacing across cells and batch allocations, got ${batchPaints} paints`);
  const indexed = KIT_KEYS.map(() => []);
  for (let i = 0; i < 2; i++) {
    const cell = makeCell(4);
    cell.parts.index = new Uint16Array([0, 1, 2, 2, 1, 3]);
    indexed[0].push(cell);
  }
  const steps = cellMesher.cellPieces(indexed, new THREE.Group());
  const first = steps.next().value,
    second = steps.next().value;
  const [batch] = steps.next().value;
  assert.deepEqual(batch.room, { vertices: 8, indices: 12 });
  assert.equal(first - second, 8 * 18 + 12 * 4);
});

test('every tree builder returns { near, far } with bytes identical to recorded baseline', () => {
  const noise = createNoise(42);
  const hash = createSeedHash(42);
  const tints = createPlantTints({ vnoise: noise.vnoise, hash });
  const { broadleaf, broadleafArrays } = createBroadleaf(tints);
  const trees = createTrees({ hash, ...tints, seed: 42 });

  const oak = broadleaf();
  const pine = trees.conifer();
  const burnt = trees.burntTree();
  const thorn = trees.thornTree();
  const park = trees.acacia();
  const cedar0 = trees.cedar(0);
  const cedar1 = trees.cedar(1);
  const crown = trees.cedar(0, { crownOnly: true });
  for (const level of ['near', 'far']) {
    const { p, l } = crown[level];
    assert.ok(l.some(leaf => leaf >= 1) && p.length < cedar0[level].p.length);
    for (let i = 0; i < p.length; i += 3) {
      if (p[i + 1] < 1) assert.ok(Math.hypot(p[i], p[i + 2]) < 0.7, 'no flared roots on an elevated crown');
    }
  }

  for (const [name, built] of Object.entries({ oak, pine, burnt, thorn, park, cedar0, cedar1 })) {
    assert.ok(built.near && built.far, `${name} returns { near, far }`);
    assert.ok(built.far.p.length > 0 && built.far.p.length < built.near.p.length, `${name} far is lighter than near`);
  }
  // recorded anew when the leafy crowns became leaf cards (geometry/leaf-cards.js) in place of solid lumps, and the cedar's foot
  // took a stream of its own; the pine and the burnt tree have no leaves and are as they were. Recorded again when the cards
  // came in sprays of smaller leaves with cupped normals, and a broadleaf's near cards grew smaller and its heart thinner
  // The pine and the cedar recorded anew when their needles became plates of needle sprays (geometry/needle-sprays.js) lit
  // above and dark beneath, in place of solid boughs and ellipsoid clumps; the leafy trees are as they were
  assert.equal(digest(oak.near), '66d8d4264003c787d5e04e26');
  assert.equal(digest(oak.far), '4c72427b6b95a61c1faff50c');
  assert.equal(digest(trees.broadleaf().near), '66d8d4264003c787d5e04e26');
  assert.equal(digest(broadleafArrays()), '4d6e87a58daabe5f218d2bfd');
  assert.equal(digest(pine.near), '6d037f45a018e91a9ed00054');
  assert.equal(digest(pine.far), '5338b4442a0f95d30d1662ff');
  assert.equal(digest(burnt.near), '1d87f06a069dfd52f1b9c694');
  assert.equal(digest(burnt.far), 'd992ba82a44f57400ccd8b16');
  assert.equal(digest(thorn), '8c0c01426205543453df6005');
  assert.equal(digest(park), 'a58cffeb10e0eb36f242dc9c');
  assert.equal(digest(cedar0), '189cf4d383c520109c2e2b62');
  assert.equal(digest(cedar1), 'befd876b0872f5aa64c33f7d');
});

test('stillMesh keeps matrixAutoUpdate enabled by default so moved meshes update automatically', () => {
  const gb = new GeometryBuilder();
  gb.box(0, 0, 0, 1, 1, 1, [0.5, 0.5, 0.5]);
  const mesh = gb.mesh(new THREE.MeshBasicMaterial());
  assert.equal(mesh.matrixAutoUpdate, true);
  assert.equal(mesh.castShadow, true);
  assert.equal(mesh.receiveShadow, true);
  assert.ok(mesh.layers.isEnabled(STILL_LAYER));
  mesh.position.set(12, 3, -5);
  mesh.updateMatrixWorld();
  assert.equal(mesh.matrix.elements[12], 12);
  assert.equal(mesh.matrix.elements[13], 3);
  assert.equal(mesh.matrix.elements[14], -5);

  const frozen = stillMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), false, { matrixAutoUpdate: false });
  assert.equal(frozen.matrixAutoUpdate, false);
  assert.equal(frozen.castShadow, false);
  assert.equal(frozen.layers.isEnabled(STILL_LAYER), false);
  frozen.position.set(9, 0, 0);
  frozen.updateMatrixWorld();
  assert.equal(frozen.matrix.elements[12], 0);
});

test('bindKeyboardOrbit and createOrbitCamera clamp clearance, switch views and adapt portrait FOV', () => {
  const listeners = new Map();
  const makeTarget = () => ({
    clientWidth: 400,
    clientHeight: 800,
    style: {},
    ownerDocument: {
      addEventListener() {},
      removeEventListener() {},
      pointerLockElement: null,
    },
    getRootNode() {
      return this.ownerDocument;
    },
    addEventListener(type, fn) {
      listeners.set(type, [...(listeners.get(type) ?? []), fn]);
    },
    removeEventListener(type, fn) {
      listeners.set(
        type,
        (listeners.get(type) ?? []).filter(item => item !== fn),
      );
    },
    setPointerCapture() {},
    releasePointerCapture() {},
    getBoundingClientRect() {
      return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight };
    },
  });

  const canvas = makeTarget();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  const scene = new THREE.Scene();
  let renders = 0;
  const renderer = {
    setPixelRatio() {},
    setSize() {},
    render() {
      renders++;
    },
  };

  const rig = createOrbitCamera({
    camera,
    canvas,
    renderer,
    scene,
    views: {
      low: { eye: [0, 0.2, 10], target: [0, 1, 0] },
      high: { eye: [0, 20, 30], target: [0, 2, 0] },
    },
    initialView: 'low',
    groundAt: () => 5,
    minClearance: 1.5,
    minDistance: 4,
    maxDistance: 80,
    baseFov: 40,
    maxFov: 68,
    viewButtons: false,
  });

  assert.ok(Math.abs(camera.position.y - 6.5) < 1e-9, 'clamped above groundAt + minClearance');
  assert.equal(camera.fov, 68, 'portrait aspect widens FOV up to maxFov');
  assert.ok(renders > 0);

  rig.selectView('high');
  assert.ok(Math.abs(camera.position.y - 20) < 1e-9);

  const beforeDist = camera.position.distanceTo(rig.controls.target);
  let prevented = false;
  for (const fn of listeners.get('keydown') ?? []) {
    fn({ key: '+', preventDefault: () => (prevented = true) });
  }
  assert.equal(prevented, true);
  assert.ok(camera.position.distanceTo(rig.controls.target) < beforeDist);
  rig.dispose();

  const keyListeners = new Map();
  const keyTarget = {
    addEventListener: (t, fn) => keyListeners.set(t, fn),
    removeEventListener: t => keyListeners.delete(t),
  };
  let updated = 0;
  const unbind = bindKeyboardOrbit({
    canvas: keyTarget,
    camera,
    controls: { target: new THREE.Vector3(), update: () => updated++ },
    minDistance: 2,
    maxDistance: 50,
  });
  keyListeners.get('keydown')({ key: 'ArrowLeft', preventDefault() {} });
  assert.equal(updated, 1);
  unbind();
  assert.equal(keyListeners.has('keydown'), false);
});

test('taper16 is a round shaft standing on its base, narrowing from a unit width to 0.6 of it', () => {
  const pos = createUnitShapes().taper16.attributes.position;
  const box = new THREE.Box3().setFromBufferAttribute(pos);
  assert.ok(Math.abs(box.min.y) < 1e-6 && Math.abs(box.max.y - 1) < 1e-6);
  assert.ok(Math.abs(box.max.x - 0.5) < 1e-6);
  let top = 0;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0.999) top = Math.max(top, Math.hypot(pos.getX(i), pos.getZ(i)));
  assert.ok(Math.abs(top - 0.3) < 1e-6);
});

test('flatNormals and GeometryBuilder.flatten bake per-triangle face normals', () => {
  const shapes = createUnitShapes();
  const gb = new GeometryBuilder();
  gb.add(shapes.cyl6, [0.5, 0.5, 0.5], new THREE.Matrix4());
  const smoothParts = gb.parts(true);
  const flatParts = flatNormals(smoothParts);
  assert.ok(flatParts.normal instanceof Int8Array);
  for (let t = 0; t < flatParts.position.length / 3; t += 3) {
    const a = t * 3,
      b = a + 3,
      c = a + 6;
    assert.deepEqual(
      [flatParts.normal[a], flatParts.normal[a + 1], flatParts.normal[a + 2]],
      [flatParts.normal[b], flatParts.normal[b + 1], flatParts.normal[b + 2]],
    );
    assert.deepEqual(
      [flatParts.normal[a], flatParts.normal[a + 1], flatParts.normal[a + 2]],
      [flatParts.normal[c], flatParts.normal[c + 1], flatParts.normal[c + 2]],
    );
  }
  const flattened = gb.flatten().parts(true);
  assert.deepEqual(flattened.normal, flatParts.normal);
  const indexed = flatNormals({
    position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
    normal: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
    index: new Uint16Array([0, 1, 2]),
  });
  assert.equal(indexed.index, undefined);
  assert.deepEqual(Array.from(indexed.normal), [0, 0, 1, 0, 0, 1, 0, 0, 1]);
});

test('material-lod near/far variants share one program cache key and switch via uBeyond/uHalfBand', () => {
  const base = new THREE.MeshStandardMaterial();
  base.customProgramCacheKey = () => 'base-mat';
  const reach = { value: 120 };
  const nearR = reachOf(base, reach, false, 30);
  const farR = reachOf(base, reach, true, 30);
  assert.equal(nearR.customProgramCacheKey(), 'base-mat:gated');
  assert.equal(farR.customProgramCacheKey(), 'base-mat:gated');
  const nearH = handOverOf(base, false);
  const farH = handOverOf(base, true);
  assert.equal(nearH.customProgramCacheKey(), 'base-mat:handed');
  assert.equal(farH.customProgramCacheKey(), 'base-mat:handed');
  assert.equal(handOverShadow(false).customProgramCacheKey(), 'handed-depth');
  assert.equal(handOverShadow(true).customProgramCacheKey(), 'handed-depth');
  const mesh = whiteInstanceColor(new THREE.InstancedMesh(new THREE.BoxGeometry(), base, 3));
  assert.equal(mesh.instanceColor.count, 3);
  assert.deepEqual(Array.from(mesh.instanceColor.array), [1, 1, 1, 1, 1, 1, 1, 1, 1]);
  const full = fadingOf(base, { value: 1 });
  const half = fadingOf(full, { value: 0.5 });
  // a lit material's dissolving copies share the gated program with its reaching ones
  assert.equal(full.customProgramCacheKey(), 'base-mat:gated');
  assert.equal(half.customProgramCacheKey(), 'base-mat:gated');
  const compiled = { uniforms: {}, fragmentShader: '#include <common>\n#include <clipping_planes_fragment>' };
  half.onBeforeCompile(compiled, {});
  assert.equal(compiled.fragmentShader.match(/uniform float uShare;/g).length, 1);
});
