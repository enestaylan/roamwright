import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder/builder.js';
import {
  bakeInteriorLightBuffers,
  bakeInteriorLightSliced,
  createRoomKit,
  createRoomMaterials,
  createUnitShapes,
  finishRoom,
} from '../index.js';
import { createHash as roomHash } from '../math/numbers/random.js';
import { AABB_STRIDE, isSegmentBlocked, pointInsidePackedBox } from '../math/light/room-bake-boxes.js';
import { isSegmentBlockedBvh, queryNearBoxes } from '../math/light/room-bake-bvh.js';
import { prepareInteriorBake } from '../math/light/interior-bake.js';
import {
  bakeInteriorLight,
  bakeInteriorLightAsync,
  createInteriorLightUniforms,
  patchInteriorMaterial,
} from '../rendering/light/interior-bake.js';
import { createSunbeamMotes, sampleSunbeamShaft } from '../rendering/rooms/sunbeam-motes.js';

test('bakeInteriorLight computes corner AO, per-side window sky light, and occluded RGB lamp light', () => {
  // Points: [0] open mid-wall facing east (+x) in sight of west window, [1] tight bottom-north-west corner,
  // [2] floor directly under a table slab, [3] floor in the open beside the table, [4] behind a partition wall.
  const positions = new Float32Array([
    2.5,
    1.6,
    0.0, // [0] east wall facing -x toward west window? Wait: normal (-1, 0, 0) faces the west window!
    -3.92,
    0.06,
    -3.92, // [1] tight floor corner
    0.0,
    0.0,
    0.0, // [2] floor directly beneath table top occluder
    0.0,
    0.0,
    2.4, // [3] open floor clear of table, below hanging lamp
    3.4,
    1.2,
    -3.2, // [4] sealed alcove behind solid partition wall
  ]);
  const normals = new Float32Array([
    -1,
    0,
    0, // [0] faces west window at x = -4
    0,
    1,
    0, // [1] corner floor
    0,
    1,
    0, // [2] under-table floor
    0,
    1,
    0, // [3] open floor
    -1,
    0,
    0, // [4] behind partition
  ]);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));

  const bounds = { x0: -4, x1: 4, y0: 0, y1: 3.4, z0: -4, z1: 4 };
  const windows = [{ x: -4, y: 1.7, z: 0, w: 1.6, h: 2.0, nx: 1, ny: 0, nz: 0 }];
  const occluders = [
    // Table slab at y = 0.78 over (0, 0)
    { x: 0, y: 0.78, z: 0, hx: 0.85, hy: 0.04, hz: 0.75, ry: 0 },
    // Tall partition wall sealing off the north-east corner around (3.4, *, -3.2)
    { x: 2.6, y: 1.7, z: -2.4, hx: 0.18, hy: 1.7, hz: 1.8, ry: 0 },
    { x: 3.3, y: 1.7, z: -1.6, hx: 0.8, hy: 1.7, hz: 0.18, ry: 0 },
  ];
  const lamps = [
    // Equidistant (2.0 m) from under-table [2] (0, 0, 0) and open floor [3] (0, 0, 2.4), blocked on the [2] side by the table slab.
    { x: 0, y: 1.6, z: 1.2, r: 1.0, g: 0.62, b: 0.24, power: 1.2, range: 6.5 },
  ];

  const { sky, lamp } = bakeInteriorLight(geometry, { bounds, windows, occluders, lamps });
  assert.ok(geometry.getAttribute('aInteriorSky'));
  assert.ok(geometry.getAttribute('aInteriorLamp'));

  const aoMidWall = sky[0];
  const aoCorner = sky[4];
  const aoUnderTable = sky[8];
  const aoOpenFloor = sky[12];
  assert.ok(aoMidWall > 0.9, `open mid-wall stays uncrushed (got ${aoMidWall})`);
  assert.ok(aoCorner < aoOpenFloor - 0.12, `room corner (${aoCorner}) is darker than open floor (${aoOpenFloor})`);
  assert.ok(aoUnderTable < aoOpenFloor - 0.1, `under-table floor (${aoUnderTable}) has stronger AO than open floor (${aoOpenFloor})`);
  assert.ok(aoCorner >= 0.28, 'corner AO respects minimum floor');

  // West window (inward normal +x) illuminates east wall [0] and records +x window side.
  const winMidWall = sky[1];
  const winSideX = sky[2];
  const winBehindPartition = sky[4 * 4 + 1];
  assert.ok(winMidWall > 0.12, `wall facing west window receives sky light (got ${winMidWall})`);
  assert.ok(winSideX > 0.85, `window direction tracks +x inward normal (got ${winSideX})`);
  assert.ok(winBehindPartition < winMidWall * 0.2, 'partition wall occludes window light and bounce');

  // Lamp at (0, 1.6, 0) is blocked by table slab at y = 0.78 from reaching under-table floor [2],
  // while open floor [3] at (0, 0, 2.4) has clear line of sight and warm R > G > B tint.
  const lampUnderTableR = lamp[2 * 3];
  const lampOpenFloorR = lamp[3 * 3];
  const lampOpenFloorG = lamp[3 * 3 + 1];
  const lampOpenFloorB = lamp[3 * 3 + 2];
  assert.ok(lampOpenFloorR > lampUnderTableR * 1.8, 'table occluder blocks direct overhead lamp on floor beneath it');
  assert.ok(lampOpenFloorR > lampOpenFloorG && lampOpenFloorG > lampOpenFloorB, 'lamp preserves warm RGB ratios');
});

test('bakeInteriorLight handles compact Int8Array normals from GB and bakes large rooms quickly', () => {
  const builder = new GB();
  for (let i = 0; i < 220; i++) {
    builder.box((i % 15) * 0.5 - 3.5, 0, Math.floor(i / 15) * 0.5 - 3.5, 0.45, 0.4, 0.45, [0.7, 0.65, 0.58]);
  }
  const geo = builder.build(true);
  assert.ok(geo.getAttribute('normal').array instanceof Int8Array);

  // The thread's own time (process.threadCpuUsage), the fastest of three bakes: what the bake costs the thread that runs
  // it on a free core, so a Mac busy with other builds, which only lengthens its wall-clock time, never decides it. This
  // catches a bake grown many times slower, not one that met a loaded CPU.
  const bake = () =>
    bakeInteriorLight(geo, {
      bounds: { x0: -4, x1: 4, y0: 0, y1: 3.5, z0: -4, z1: 4 },
      windows: [{ x: -4, y: 1.8, z: 0, w: 1.5, h: 1.8, nx: 1, ny: 0, nz: 0 }],
      occluders: [{ x: 0, y: 0.8, z: 0, hx: 1.0, hy: 0.05, hz: 0.6 }],
      lamps: [{ x: 0, y: 2.6, z: 0, r: 1, g: 0.7, b: 0.35, power: 1, range: 7 }],
    });
  let elapsedUs = Infinity,
    sky;
  for (let i = 0; i < 3; i++) {
    const from = process.threadCpuUsage();
    ({ sky } = bake());
    const to = process.threadCpuUsage();
    elapsedUs = Math.min(elapsedUs, to.user - from.user + to.system - from.system);
  }

  assert.equal(sky.length, geo.getAttribute('position').count * 4);
  assert.ok(sky[0] >= 0.28 && sky[0] <= 1.0);
  const elapsedMs = elapsedUs / 1000;
  assert.ok(elapsedMs < 300, `expected fast CPU bake, took ${elapsedMs.toFixed(2)} ms of the thread's own time`);
});

test('patchInteriorMaterial clones cleanly, chains prior hooks, and injects low-sun floor bend', () => {
  const base = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  let baseCompiled = false;
  base.onBeforeCompile = shader => {
    baseCompiled = true;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nfloat customBaseMarker = 1.0;');
  };
  base.customProgramCacheKey = () => 'base-surface';

  const uniforms = createInteriorLightUniforms();
  const interiorMat = patchInteriorMaterial(base, uniforms, { clone: true });
  assert.notEqual(interiorMat, base, 'clone option leaves shared outdoor material untouched');
  assert.equal(base.customProgramCacheKey(), 'base-surface');
  assert.equal(interiorMat.customProgramCacheKey(), 'base-surface:interior-bake');

  const mockShader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.physical.vertexShader,
    fragmentShader: THREE.ShaderLib.physical.fragmentShader,
  };
  interiorMat.onBeforeCompile(mockShader, {});
  assert.equal(baseCompiled, true, 'chains base onBeforeCompile hook');
  assert.ok(mockShader.uniforms.uWindowSky === uniforms.uWindowSky);
  assert.ok(mockShader.uniforms.uLampGlow === uniforms.uLampGlow);
  assert.match(mockShader.vertexShader, /attribute vec4 aInteriorSky/);
  assert.match(mockShader.fragmentShader, /interiorDirectNormal/);
  assert.match(mockShader.fragmentShader, /smoothstep\(\s*0\.75,\s*0\.92,\s*interiorWorldN\.y\s*\)/);
  assert.match(mockShader.fragmentShader, /uShadowLift/);
  // a film's rim, a spot against the lens, is no glare on a room; lamps and the sun are none of its business
  const spared = /directLight\.color \*= smoothstep\( -0\.25, 0\.25, dot\( directLight\.direction, geometryViewDir \) \)/,
    from = kind => mockShader.fragmentShader.indexOf(`#if ( NUM_${kind}_LIGHTS > 0 ) && defined( RE_Direct )`);
  const [spots, suns] = [from('SPOT'), from('DIR')];
  assert.match(mockShader.fragmentShader.slice(spots, suns), spared);
  assert.doesNotMatch(mockShader.fragmentShader.slice(0, spots) + mockShader.fragmentShader.slice(suns), spared);
});

test('patchInteriorMaterial patches a material in place with a cache key that returns, patched once or twice', () => {
  const uniforms = createInteriorLightUniforms(),
    own = new THREE.MeshStandardMaterial();
  own.customProgramCacheKey = () => 'own-surface';
  const plain = new THREE.MeshStandardMaterial();

  // in place: the same material, its key now naming the interior variant of its program
  assert.equal(patchInteriorMaterial(own, uniforms), own);
  assert.equal(own.customProgramCacheKey(), 'own-surface:interior-bake');
  // a material with no key of its own keeps the one every material has
  assert.ok(patchInteriorMaterial(plain, uniforms).customProgramCacheKey().endsWith(':interior-bake'));
  // and patching a patched material again (another set of uniforms) stacks without a key calling itself
  patchInteriorMaterial(own, createInteriorLightUniforms(), { cacheKey: 'second' });
  assert.equal(own.customProgramCacheKey(), 'own-surface:interior-bake:second');
});

test('createSunbeamMotes lights motes strictly inside window sun shafts and swirls on actor wake', () => {
  const bounds = { x0: -4, x1: 4, y0: 0, y1: 3.6, z0: -4, z1: 4 };
  const windows = [{ x: -4, y: 2.0, z: 0, w: 1.4, h: 1.6, nx: 1, ny: 0, nz: 0 }];
  const occluders = [{ x: -1.5, y: 1.3, z: 0, hx: 0.4, hy: 0.4, hz: 0.4 }];

  const motes = createSunbeamMotes({ bounds, windows, occluders, count: 2000, seed: 42 });
  assert.equal(motes.points.geometry.getAttribute('position').count, 2000);
  assert.match(motes.points.material.vertexShader, /MIN_PIXEL_RADIUS|clamp\(trueRadius, 1\.1/);
  assert.match(motes.points.material.vertexShader, /energyRatio \* energyRatio/);
  assert.match(motes.points.material.vertexShader, /hgPhase/);

  // Sun in the west-upward sky (-x, +y): ray from (-2.0, 1.0, 0) along (-2, +1, 0) hits west window (-4, 2.0, 0).
  const sunDir = new THREE.Vector3(-2, 1, 0).normalize();
  const insideShaft = sampleSunbeamShaft(-2.0, 1.0, 0.0, sunDir, windows, [], bounds);
  const outsideShaft = sampleSunbeamShaft(-2.0, 1.0, 2.5, sunDir, windows, [], bounds);
  const nightShaft = sampleSunbeamShaft(-2.0, 1.0, 0.0, { x: -0.9, y: -0.3, z: 0 }, windows, [], bounds);
  // Point at (-0.5, 0.85, 0): ray along (-2, +1, 0) passes through occluder at (-1.5, 1.35, 0) on the way to (-4, 2.6, 0).
  const occludedShaft = motes.sampleShaft(-0.5, 0.85, 0.0, sunDir);

  assert.ok(insideShaft > 0.9, `expected bright shaft inside window beam, got ${insideShaft}`);
  assert.equal(outsideShaft, 0, 'mote outside window beam stays unlit');
  assert.equal(nightShaft, 0, 'motes stay unlit when sun is below horizon');
  assert.equal(occludedShaft, 0, 'interior box occluder blocks sunbeam motes in its shadow');

  motes.disturbAt(-2.0, 1.1, 0.0, 1.4, 0, 0.5);
  assert.ok(motes.uniforms.uActors.value[0].w > 0.5, 'actor disturbance populates uActors wake slot');
  motes.update(0.5, { time: 3.2, sunDir, sunColor: { r: 1, g: 0.9, b: 0.7 }, intensity: 1 });
  const decayed = motes.uniforms.uActors.value[0].w;
  assert.ok(decayed > 0 && decayed < 0.87, 'actor wake decays smoothly across frames');
  motes.dispose();
});

const hashBytes = array =>
  createHash('sha256')
    .update(Buffer.from(array.buffer, array.byteOffset, array.byteLength))
    .digest('hex')
    .slice(0, 16);

test('bakeInteriorLight and finishRoom produce bit-identical baked light buffers across Float32, Int8, and room-kit builds', async () => {
  const positions = new Float32Array([
    2.5, 1.6, 0.0, -3.92, 0.06, -3.92, 0.0, 0.0, 0.0, 0.0, 0.0, 2.4, 3.4, 1.2, -3.2, -1.2, 2.9, 1.1, 1.1, 0.82, -0.5,
  ]);
  const normals = new Float32Array([-1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, -1, 0, 0, 0, -1, 0, 0.6, 0.8, 0]);
  const cfg = {
    bounds: { x0: -4, x1: 4, y0: 0, y1: 3.4, z0: -4, z1: 4 },
    windows: [
      { x: -4, y: 1.7, z: 0, w: 1.6, h: 2.0, nx: 1, ny: 0, nz: 0 },
      { x: 0, y: 3.4, z: 0.5, w: 1.2, h: 1.2, nx: 0, ny: -1, nz: 0, weight: 0.7 },
    ],
    occluders: [
      { x: 0, y: 0.78, z: 0, hx: 0.85, hy: 0.04, hz: 0.75, ry: 0.35 },
      { x: 2.6, y: 1.7, z: -2.4, hx: 0.18, hy: 1.7, hz: 1.8, ry: 0 },
      { x: 3.3, y: 1.7, z: -1.6, hx: 0.8, hy: 1.7, hz: 0.18, ry: 0 },
    ],
    lamps: [
      { x: 0, y: 1.6, z: 1.2, r: 1.0, g: 0.62, b: 0.24, power: 1.2, range: 6.5 },
      { x: -2.2, y: 2.4, z: -1.5, r: 0.5, g: 1.0, b: 0.86, power: 0.9, range: 5.0 },
    ],
  };
  const r1 = bakeInteriorLight({ position: positions, normal: normals }, cfg);
  assert.deepEqual([hashBytes(r1.sky), hashBytes(r1.lamp)], ['46bcda3f978ef356', 'ddc4e1a7911d29ca']);

  const builder = new GB();
  for (let i = 0; i < 36; i++) {
    builder.box((i % 6) * 1.1 - 2.75, 0, Math.floor(i / 6) * 1.1 - 2.75, 0.5, 0.7 + (i % 3) * 0.2, 0.5, [0.7, 0.65, 0.58]);
  }
  const r2 = bakeInteriorLight(builder.build(true), cfg);
  assert.deepEqual([hashBytes(r2.sky), hashBytes(r2.lamp)], ['8b9f8c578fd8a079', '96301b30be536429']);

  const kit = createRoomKit({ shapes: createUnitShapes(), hash: roomHash(5) });
  const R = kit.startRoom('refroom', { x: 100, z: -40 });
  kit.boards(R, -3, 3, -2.5, 2.5);
  kit.beamedCeiling(R, -3, 3, -2.5, 2.5, 3);
  const north = kit.wallRun(R, [-3, -2.5], [3, -2.5], 3);
  kit.wallRun(R, [3, -2.5], [3, 2.5], 3, [{ at: 2.5, w: 1.2, h: 1.3, sill: 0.9, fill: kit.glazed({ shutters: true }) }]);
  kit.wallRun(R, [3, 2.5], [-3, 2.5], 3, [{ at: 4.5, w: 1.1, h: 2.1, sill: 0, fill: kit.doorLeaf({ open: 1.2 }) }]);
  kit.wallRun(R, [-3, 2.5], [-3, -2.5], 3);
  const mantel = kit.hearth(R, north, 3, 3);
  kit.lamp(R, 'candlestick', { x: 0.4, y: mantel.y, z: -2.5 + mantel.d / 2 });
  kit.lamp(R, 'hangingLamp', { y: 2.06, z: 0.5, ceiling: 3 });
  const space = await finishRoom(
    R,
    { name: 'Ref', spawn: { x: 1, z: 1.5, yaw: 0 }, bx: 3, bz: 2.5, ceiling: () => 3 },
    { materials: createRoomMaterials(), register: s => s, warm: async () => {}, updateLight: () => {} },
  );
  const roomHashes = space.group.children
    .filter(c => c.isMesh && c.geometry.getAttribute('aInteriorSky'))
    .map(c => [hashBytes(c.geometry.getAttribute('aInteriorSky').array), hashBytes(c.geometry.getAttribute('aInteriorLamp').array)]);
  assert.deepEqual(roomHashes, [
    ['0f3f064df3f9bea9', 'e9a62f69a40a630d'],
    ['ece3bd4e6b659222', 'e5ba162eede04f7f'], // the wood: points on the face of a box that shades are lit like their neighbours
    ['5def4f14800d3689', '8da38587810a330d'],
    ['cb1465b931203000', '63b3f94c29e238bb'],
    ['b6cfc4334f173a69', 'b0b1c79a2187a651'], // the metal: the candlestick, the lamp and its chain
  ]);
});

test('bakeInteriorLightAsync matches sync bytes across sliced, multi-chunk worker, and worker-fallback paths', async () => {
  const builder = new GB();
  for (let i = 0; i < 36; i++) {
    builder.box((i % 6) * 1.1 - 2.75, 0, Math.floor(i / 6) * 1.1 - 2.75, 0.5, 0.7 + (i % 3) * 0.2, 0.5, [0.7, 0.65, 0.58]);
  }
  const cfg = {
    bounds: { x0: -4, x1: 4, y0: 0, y1: 3.4, z0: -4, z1: 4 },
    windows: [
      { x: -4, y: 1.7, z: 0, w: 1.6, h: 2.0, nx: 1, ny: 0, nz: 0 },
      { x: 0, y: 3.4, z: 0.5, w: 1.2, h: 1.2, nx: 0, ny: -1, nz: 0, weight: 0.7 },
    ],
    occluders: [
      { x: 0, y: 0.78, z: 0, hx: 0.85, hy: 0.04, hz: 0.75, ry: 0.35 },
      { x: 2.6, y: 1.7, z: -2.4, hx: 0.18, hy: 1.7, hz: 1.8, ry: 0 },
      { x: 3.3, y: 1.7, z: -1.6, hx: 0.8, hy: 1.7, hz: 0.18, ry: 0 },
    ],
    lamps: [
      { x: 0, y: 1.6, z: 1.2, r: 1.0, g: 0.62, b: 0.24, power: 1.2, range: 6.5 },
      { x: -2.2, y: 2.4, z: -1.5, r: 0.5, g: 1.0, b: 0.86, power: 0.9, range: 5.0 },
    ],
  };

  // 1. Time-sliced main-thread path yields multiple times and matches sync hashes bit-for-bit.
  const geoSliced = builder.build(true);
  let yields = 0;
  let fakeNow = 0;
  const sliced = await bakeInteriorLightAsync(geoSliced, {
    ...cfg,
    budgetMs: 1,
    batchVertices: 128,
    releaseOnUpload: true,
    now: () => (fakeNow += 2),
    yieldFrame: async () => {
      yields++;
    },
  });
  assert.ok(yields >= 5, `expected multiple frame yields during sliced bake (got ${yields})`);
  assert.deepEqual([hashBytes(sliced.sky), hashBytes(sliced.lamp)], ['8b9f8c578fd8a079', '96301b30be536429']);
  assert.equal(typeof geoSliced.getAttribute('aInteriorSky').onUploadCallback, 'function');
  assert.equal(typeof geoSliced.getAttribute('aInteriorLamp').onUploadCallback, 'function');

  // 2. Multi-chunk worker path dispatches chunks with transferable buffers and matches sync hashes bit-for-bit.
  const geoWorker = builder.build(true);
  const chunkSizes = [];
  const workerResult = await bakeInteriorLightAsync(geoWorker, {
    ...cfg,
    chunkVertices: 256,
    minWorkerVertices: 0,
    bakeWorker: async (payload, transfer) => {
      assert.equal(transfer.length, 2);
      assert.equal(transfer[0], payload.position.buffer);
      assert.equal(transfer[1], payload.normal.buffer);
      chunkSizes.push(payload.vertexCount);
      return bakeInteriorLightBuffers(payload);
    },
  });
  assert.ok(chunkSizes.length >= 4, `expected geometry split across chunks (got ${chunkSizes.length})`);
  assert.deepEqual([hashBytes(workerResult.sky), hashBytes(workerResult.lamp)], ['8b9f8c578fd8a079', '96301b30be536429']);

  // 3. Worker failure falls back cleanly to sliced main-thread bake without corrupting source attributes.
  const geoFallback = builder.build(true);
  let fallbackYields = 0;
  const fallback = await bakeInteriorLightAsync(geoFallback, {
    ...cfg,
    chunkVertices: 256,
    minWorkerVertices: 0,
    budgetMs: 0,
    batchVertices: 512,
    yieldFrame: async () => {
      fallbackYields++;
    },
    bakeWorker: async () => {
      throw new Error('simulated worker failure');
    },
  });
  assert.ok(fallbackYields >= 1);
  assert.deepEqual([hashBytes(fallback.sky), hashBytes(fallback.lamp)], ['8b9f8c578fd8a079', '96301b30be536429']);
  assert.ok(geoFallback.getAttribute('position').array.byteLength > 0);

  // 4. Direct math/light/interior-bake sliced API matches sync hashes too.
  const raw = builder.parts(true);
  const directSliced = await bakeInteriorLightSliced(
    { ...cfg, position: raw.position, normal: raw.normal },
    { budgetMs: 0, batchVertices: 256 },
  );
  assert.deepEqual([hashBytes(directSliced.sky), hashBytes(directSliced.lamp)], ['8b9f8c578fd8a079', '96301b30be536429']);
});

test('interior bake BVH matches linear scan at large room origins and vertex cache preserves exact repeated vertices', () => {
  const ox0 = 52000;
  const oz0 = 6000;
  const occluders = [];
  for (let i = 0; i < 64; i++) {
    occluders.push({
      x: ox0 + ((i % 16) - 8) * 1.1,
      y: 1.5,
      z: oz0 + (Math.floor(i / 16) - 2) * 1.3,
      hx: 0.35,
      hy: 1.5,
      hz: 0.35,
      ry: (i % 3) * 0.25,
    });
  }
  const ctx = prepareInteriorBake({
    occluders,
    windows: [{ x: ox0, y: 1.6, z: oz0 + 4, w: 1.2, h: 1.4, nx: 0, ny: 0, nz: -1 }],
    lamps: [{ x: ox0 + 1.5, y: 2.4, z: oz0, r: 1, g: 0.7, b: 0.3, power: 1.1, range: 9 }],
  });
  const allIdx = new Int32Array(ctx.boxCount);
  for (let v = 0; v < 200; v++) {
    const ox = ox0 + Math.sin(v * 1.3) * 8;
    const oy = 0.05 + (v % 25) * 0.12;
    const oz = oz0 + Math.cos(v * 1.9) * 3.5;
    let ac = 0;
    let nc = 0;
    for (let b = 0; b < ctx.boxCount; b++) {
      const ab = b * AABB_STRIDE;
      const inAabb =
        ox > ctx.aabb[ab] &&
        ox < ctx.aabb[ab + 1] &&
        oy > ctx.aabb[ab + 2] &&
        oy < ctx.aabb[ab + 3] &&
        oz > ctx.aabb[ab + 4] &&
        oz < ctx.aabb[ab + 5];
      if (inAabb && pointInsidePackedBox(ctx.occ, b, ox, oy, oz)) continue;
      allIdx[ac++] = b;
      if (
        ox + 1.7 >= ctx.aabb[ab] &&
        ox - 1.7 <= ctx.aabb[ab + 1] &&
        oy + 1.7 >= ctx.aabb[ab + 2] &&
        oy - 1.7 <= ctx.aabb[ab + 3] &&
        oz + 1.7 >= ctx.aabb[ab + 4] &&
        oz - 1.7 <= ctx.aabb[ab + 5]
      ) {
        nc++;
      }
    }
    assert.equal(queryNearBoxes(ctx.occBvh, ctx.occ, ctx.aabb, ox, oy, oz, 1.7, ctx.nearIdx, ctx.bvhStack), nc);
    const dx = Math.cos(v * 0.9);
    const dy = Math.sin(v * 0.5) * 0.25;
    const dz = Math.sin(v * 0.9);
    const len = Math.hypot(dx, dy, dz);
    assert.equal(
      isSegmentBlockedBvh(ctx.occBvh, ctx.occ, ctx.aabb, ox, oy, oz, dx / len, dy / len, dz / len, 6, ctx.bvhStack),
      isSegmentBlocked(ctx.occ, ctx.aabb, allIdx, ac, ox, oy, oz, dx / len, dy / len, dz / len, 6),
    );
  }

  // Repeated non-indexed (position, normal) tuples must produce bit-identical sky and lamp outputs.
  const pos = new Float32Array([ox0, 0.5, oz0, ox0 + 1.2, 1.1, oz0 - 0.8, ox0, 0.5, oz0, ox0 + 1.2, 1.1, oz0 - 0.8]);
  const nrm = new Int8Array([0, 127, 0, -127, 0, 0, 0, 127, 0, -127, 0, 0]);
  const baked = bakeInteriorLightBuffers({ context: ctx, position: pos, normal: nrm });
  assert.deepEqual([...baked.sky.subarray(0, 4)], [...baked.sky.subarray(8, 12)]);
  assert.deepEqual([...baked.sky.subarray(4, 8)], [...baked.sky.subarray(12, 16)]);
  assert.deepEqual([...baked.lamp.subarray(0, 3)], [...baked.lamp.subarray(6, 9)]);
  assert.deepEqual([...baked.lamp.subarray(3, 6)], [...baked.lamp.subarray(9, 12)]);
});

test('a shell that rises through the lid of the box it shades by has no dark points among its bright ones', () => {
  const lid = 0.725,
    context = prepareInteriorBake({
      bounds: { x0: -4, x1: 4, y0: 0, y1: 3.4, z0: -4, z1: 4 },
      occluders: [{ x: 0, y: lid / 2, z: 0, hx: 0.38, hy: lid / 2, hz: 0.34, ry: 0.4 }],
      lamps: [{ x: 0.4, y: 3.2, z: 0.3, r: 1, g: 1, b: 1, power: 1.6, range: 9 }],
    }),
    heights = Array.from({ length: 41 }, (_, i) => lid - 0.02 + i * 0.001),
    { lamp } = bakeInteriorLightBuffers({
      context,
      position: new Float32Array(heights.flatMap(y => [0.2, y - 0.035, 0.1])),
      normal: new Float32Array(heights.flatMap(() => [0, 1, 0])),
    });
  for (let i = 1; i < heights.length; i++)
    assert.ok(
      Math.abs(lamp[i * 3] - lamp[i * 3 - 3]) < 0.1 * lamp[0],
      `${heights[i].toFixed(3)} m up: ${lamp[i * 3]} after ${lamp[i * 3 - 3]}`,
    );
});
