import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHash, mulberry32 } from '../math/random.js';
import { FLY_LOOK, flierArrays, flyShape } from '../geometry/flier-shapes.js';
import { beetleGeometry, ratGeometry } from '../geometry/crawl-shapes.js';
import { createCrawlFlight } from '../motion/flier-swarm-flight.js';
import { createCarpetFlight } from '../motion/flier-carpet-flight.js';
import { createLampSwarmFlight, pickNearestAnchors } from '../motion/flier-lamp-swarm.js';
import { createEchelonFlight, createEchelonPatrol } from '../motion/flier-flight-echelon.js';
import { createLandAirFlight, fitGridSpots } from '../motion/flier-flight-air.js';
import { bindFlockOrbit, createFlockCloud, pickHearthSites } from '../motion/flier-flight-roost.js';
import { createPenFlocks, packPenAnimals } from '../rendering/pen-flocks.js';
import { createSwarm } from '../rendering/flier-swarm.js';
import { createCanineStrideCast, createCarpetSwarm } from '../rendering/flier-carpet.js';
import { createRippleRingMaterial, createWaterRises, fishGeometry } from '../rendering/effects-water-rises.js';
import { createEffectsFrame, syncEffectsUniforms } from '../rendering/effects-frame.js';
import { createPracticalFlame, createSceneLights } from '../rendering/scene-lights.js';
import { createFlameSources } from '../rendering/flame-sources.js';

const hash2 = createHash(42);
const finite = arr => [...arr].every(Number.isFinite);

test('echelon flight clears terrain and ceiling, banks into turns, and patrols on approach', async () => {
  const wings = [
    { off: [-40, 20], r: 300, up: 60, turn: 1, phase: 0 },
    { off: [50, -30], r: 420, up: 80, turn: -1, phase: 2.1 },
  ];
  const flight = createEchelonFlight({
    center: { x: 100, z: -200 },
    baseY: 10,
    wings,
    ground: (x, z) => (x > 300 ? 120 : 5),
    groundClear: 38,
    ceiling: (x, z, y) => (Math.hypot(x - 100, z + 200) < 350 ? Math.min(y, 90) : y),
  });
  const p0 = flight.poseAt(0, 0, 5, {});
  const p1 = flight.poseAt(0, 1, 5, {});
  assert.ok(p0.rz > 0 && p1.y >= p0.y - 25);
  assert.ok(p0.y <= 90, 'ceiling clamp respected');
  const beatVals = new Set();
  for (let t = 0; t < 100; t += 2) beatVals.add(flight.beatAt(0, 0, t));
  assert.ok(beatVals.has(1) && beatVals.has(0.15));

  let built = 0,
    drawn = 0;
  const patrol = createEchelonPatrol({
    center: () => ({ x: 0, z: 0 }),
    view: 500,
    ahead: 200,
    wings,
    each: 2,
    order: async () => ({ ok: true }),
    build: () => {
      built++;
      return {
        group: { visible: true },
        place() {},
        draw() {
          drawn++;
        },
      };
    },
  });
  patrol.update({ position: { x: 600, z: 0 } }, 1);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(built, 0, 'ordered ahead of view, not yet built');
  patrol.update({ position: { x: 200, z: 0 } }, 2);
  assert.equal(built, 1);
  assert.equal(drawn, 1);
  patrol.update({ position: { x: 900, z: 0 } }, 3);
  assert.equal(drawn, 1, 'hidden when out of view');
});

test('land air flight fits grid spots, toggles day/night swarms, gates sites, and drifts kettle', () => {
  const anchorsDay = new Float32Array(12),
    anchorsNight = new Float32Array(12);
  fitGridSpots(50, -20, { hash: hash2, surface: () => 4, swarms: [{ anchors: anchorsDay, up: 1 }] });
  assert.ok(finite(anchorsDay));
  for (let k = 0; k < 4; k++) assert.equal(anchorsDay[k * 3 + 1], 5);

  let dayTicks = 0,
    nightTicks = 0,
    siteTicks = 0,
    kettlePos = null;
  const makeMock = onTick => ({ mesh: { visible: false }, update: onTick });
  const tick = createLandAirFlight({
    hash: hash2,
    ground: () => 2,
    waterLevel: 5,
    swarms: [
      { anchors: anchorsDay, up: 1, night: false, swarm: makeMock(() => dayTicks++) },
      { anchors: anchorsNight, up: 3, night: true, swarm: makeMock(() => nightTicks++) },
    ],
    sites: [{ flock: makeMock(() => siteTicks++), x: 100, y: 20, z: 0, wide: 40 }],
    kettle: {
      flock: makeMock((x, y, z) => (kettlePos = [x, y, z])),
      up: [70, 30],
      wide: 120,
      airspeed: 11,
      follow: 0.1,
      lost: 500,
    },
  });
  tick(0, 12, 0, 1, 0.5, 0.1);
  assert.equal(dayTicks, 1);
  assert.equal(nightTicks, 0);
  assert.equal(siteTicks, 1);
  assert.ok(kettlePos && kettlePos[1] === 75);
  tick(2000, 12, 0, 2, 0.5, 0.1);
  assert.equal(siteTicks, 1, 'site hidden past reach');
  assert.equal(kettlePos[0], 2000, 'kettle snaps when left beyond lost distance');
  tick(2000, 12, 0, 3, 0.5, 0.8);
  assert.equal(nightTicks, 1);
  tick(2000, 120, 0, 4, 0.5, 0.8);
  assert.equal(nightTicks, 1, 'swarms hide above close altitude');
});

test('roost orbit deduplicates per frame, flock cloud eases states, and hearth sites pick roofs deterministically', () => {
  let updates = 0;
  const flock = { mesh: {}, reach: h => h + 2, update: () => updates++ };
  let frame = 1;
  bindFlockOrbit(flock, { x: 10, y: 20, z: 30, radius: 50, height: 8, elapsed: () => 2, frame: () => frame });
  flock.mesh.onBeforeRender();
  flock.mesh.onBeforeRender();
  assert.equal(updates, 1);
  frame = 2;
  flock.mesh.onBeforeRender();
  assert.equal(updates, 2);

  let lastWide = 0,
    lastHeight = 0;
  const cloudFlock = {
    mesh: { visible: true },
    reach: h => h + 3,
    update: (x, y, z, w) => {
      lastWide = w;
      lastHeight = y;
    },
  };
  const cloud = createFlockCloud(cloudFlock, { start: 120, ring: 40, gathered: 6, floor: 2, low: 5, wheel: 10, aloft: 55 });
  assert.equal(cloudFlock.mesh.visible, false);
  cloud.show();
  cloud.gather();
  cloud.tick(0.5, 0, 0, 0, 1);
  assert.ok(lastWide < 120 && lastWide > 40);
  cloud.descend();
  for (let i = 0; i < 20; i++) cloud.tick(0.5, 0, 0, 0, i);
  assert.ok(lastWide < 10);
  cloud.scatter();
  cloud.tick(0.5, 0, 0, 0, 25);
  assert.ok(lastWide > 100);
  for (let i = 0; i < 100; i++) cloud.tick(0.5, 0, 0, 0, 26 + i);
  assert.ok(Math.abs(lastHeight - 55) < 0.01, 'a scattered cloud settles at its caller’s altitude');
  cloud.hide();
  assert.equal(cloudFlock.mesh.visible, false);

  const sites = pickHearthSites(
    [
      { x: 10, y: 2, z: 20, sx: 8, sy: 9, sz: 6 },
      { x: 30, y: 4, z: -10, sx: 7, sy: 8, sz: 7 },
    ],
    { random: mulberry32(9), count: 5 },
  );
  assert.equal(sites.length, 5);
  assert.ok(sites.every(s => s.type === 'smoke' && s.hearth));
});

test('pen flocks pack standing and grazing instances and stream near/far LOD meshes', async () => {
  const animals = [
    [1, 2, 3, 0.5, 1, 0xffffff, false],
    [4, 2, 5, 1.2, 0.9, 0x888888, true],
    [6, 2, 7, 2.0, 1.1, 0x444444, true],
  ];
  const standing = packPenAnimals(animals, false),
    grazing = packPenAnimals(animals, true);
  assert.equal(standing.matrices.length / 16, 1);
  assert.equal(grazing.matrices.length / 16, 2);
  const shapes = [0, 1, 2, 3].map(() => new THREE.BoxGeometry(1, 1, 1));
  const streamer = createPenFlocks({
    material: () => new THREE.MeshStandardMaterial(),
    castShapes: async () => shapes,
    geometryView: g => g.clone(),
    warmShaders: async () => {},
    handToCard: async () => {},
    anyFrameDrawn: () => true,
  });
  const sp = { group: new THREE.Group(), nearGroups: [] };
  streamer.addPenFlocks(sp, [{ x: 10, y: 2, z: 20, animals }]);
  assert.equal(sp.nearGroups.length, 1);
  sp.nearGroups[0].group = sp.nearGroups[0].raise();
  await new Promise(r => setTimeout(r, 10));
  assert.equal(sp.nearGroups.length, 3, 'adds standing and feeding LOD entries');
});

test('fly shape, beetle/rat crawl shapes, and crawl swarm build finite geometry and ground-following transforms', () => {
  const fly = flierArrays(flyShape(FLY_LOOK));
  assert.ok(fly.position.length > 0 && fly.aW.some(w => w > 0) && finite(fly.position));
  const beetle = beetleGeometry(),
    rat = ratGeometry();
  assert.ok(beetle.attributes.position.count > 0 && rat.attributes.position.count > 0);
  const flight = createCrawlFlight({ count: 16, size: 1.1, pace: 2, seed: 7, hash: hash2 });
  const m = new Float32Array(16 * 16);
  flight.place(1.5, 10, -5, 4, (x, z) => 0.1 * x + 0.05 * z, m);
  assert.ok(finite(m));
  for (let i = 0; i < 16; i++) {
    const x = m[i * 16 + 12],
      y = m[i * 16 + 13],
      z = m[i * 16 + 14];
    assert.ok(Math.abs(y - (0.1 * x + 0.05 * z)) < 1e-4);
  }
  const parent = new THREE.Group();
  const swarm = createSwarm({
    manner: 'crawl',
    parent,
    geometry: beetle,
    material: new THREE.MeshStandardMaterial(),
    count: 10,
    size: 1,
    pace: 0.5,
    seed: 3,
    hash: hash2,
  });
  assert.equal(parent.children[0], swarm.mesh);
  swarm.update(2, 0, 0, 3, () => 1.5);
  assert.ok(finite(swarm.mesh.instanceMatrix.array));
});

test('water rises compile ripple ring shader and place rings and leaping fish over deep water', () => {
  const time = { value: 0 },
    mat = createRippleRingMaterial({ time }),
    shader = {
      uniforms: {},
      vertexShader: THREE.ShaderLib.basic.vertexShader,
      fragmentShader: THREE.ShaderLib.basic.fragmentShader,
    };
  mat.onBeforeCompile(shader, null);
  assert.equal(shader.uniforms.uTime, time);
  assert.match(shader.vertexShader, /aRise/);
  assert.match(shader.fragmentShader, /vFade/);
  assert.equal(mat.customProgramCacheKey(), 'lake-rings');
  assert.ok(fishGeometry().attributes.position.count > 0);

  const parent = new THREE.Group(),
    camera = { position: new THREE.Vector3(0, 10, 0) },
    rises = createWaterRises({
      parent,
      camera,
      time,
      ground: () => -3,
      waterLevel: 2,
      random: mulberry32(7),
    });
  rises.update(5);
  assert.equal(rises.rings.visible, true);
  assert.ok(finite(rises.rings.instanceMatrix.array));
  camera.position.y = 120;
  rises.update(6);
  assert.equal(rises.rings.visible, false);
});

test('effects frame syncs uniforms and runs schedule, shake, after hook, and flushes', () => {
  const uniforms = {
    uTime: { value: 0 },
    uFog: { value: new THREE.Color() },
    uFogD: { value: 0 },
    uLight: { value: 0 },
    uSunW: { value: new THREE.Vector3() },
    uSunC: { value: new THREE.Color() },
    uSkyC: { value: new THREE.Color() },
    uGndC: { value: new THREE.Color() },
    uWind: { value: new THREE.Vector2() },
  };
  syncEffectsUniforms(uniforms, {
    elapsed: 4.5,
    fogColor: new THREE.Color(0.2, 0.3, 0.4),
    fogDensity: 0.001,
    day: 0.5,
    lightDir: new THREE.Vector3(0, 1, 0),
    sunColor: new THREE.Color(1, 0.8, 0.6),
    sunIntensity: 2,
    skyColor: new THREE.Color(0.4, 0.5, 0.6),
    groundColor: new THREE.Color(0.2, 0.2, 0.1),
    ambientIntensity: 0.5,
    windX: 0.6,
    windZ: 0.8,
    windSpeed: 5,
  });
  assert.equal(uniforms.uTime.value, 4.5);
  assert.ok(Math.abs(uniforms.uLight.value - (0.22 + 0.78 * 0.5)) < 1e-6);
  assert.deepEqual(uniforms.uWind.value.toArray(), [3, 4]);

  const flushed = [];
  let afterCalls = 0,
    scheduled = 0;
  const update = createEffectsFrame({
    uniforms,
    emitters: { mist() {}, smoke() {}, fire() {} },
    schedule: {
      run: () => scheduled++,
    },
    sites: [],
    fx: { add: 'add', alpha: 'alpha', shake: 0, shakeT: 0, shakeDur: 1, off: new THREE.Vector3() },
    flush: p => flushed.push(p),
    camera: { position: new THREE.Vector3() },
    wind: { x: 1, z: 0, speed: 2 },
    env: { fog: new THREE.Color(0.1, 0.1, 0.1), day: 1, lightDir: new THREE.Vector3(0, 1, 0), ambIntensity: 0.5 },
    sun: { color: new THREE.Color(1, 1, 1), intensity: 1 },
    hemi: { color: new THREE.Color(1, 1, 1), groundColor: new THREE.Color(0.5, 0.5, 0.5) },
    fogDensity: () => 0.002,
    elapsed: () => 10,
    spaceId: () => 'world',
    groundOfSite: () => () => 0,
    qualityFx: () => 1,
    hearthShare: () => 0.5,
    after: () => afterCalls++,
  });
  update(1 / 60);
  assert.equal(scheduled, 1);
  assert.equal(afterCalls, 1);
  assert.deepEqual(flushed, ['add', 'alpha']);
});

test('scene lights attach rig to parent and practical flame picks strongest nearby flame or falls back', () => {
  const scene = new THREE.Scene(),
    rig = createSceneLights({ parent: scene });
  assert.equal(rig.fill.intensity, 0);
  assert.equal(rig.rim.intensity, 0);
  assert.equal(rig.bounce.intensity, 0);
  assert.equal(scene.children.length, 5, 'three lights plus two spotlight targets');

  const { sourceOf, flicker, hourShare } = createFlameSources();
  const flameOf = s => (s.glow ??= sourceOf(s, s.type === 'fire' ? 'fire' : 'lantern', s.type === 'fire' ? 1.1 : 0));
  const fallback = { on: true, position: new THREE.Vector3(20, 2, 0), intensity: 3 };
  const sites = [
    { type: 'fire', space: 'world', x: 2, y: 0, z: 1, size: 1.4, rate: 4 },
    { type: 'light', kind: 'flash', space: 'world', x: 0, y: 0, z: 0, light: 20, born: 0, life: 1, rate: 0 },
  ];
  const practical = createPracticalFlame({ sites, flameOf, flicker, hourShare, fallback });
  practical.update({ x: 0, y: 1, z: 0 }, 'world', false, 0.1, 5);
  assert.equal(practical.flame.on, true);
  assert.equal(practical.flame.position.x, 2);
  practical.update({ x: 50, y: 1, z: 0 }, 'world', false, 0.1, 5);
  assert.equal(practical.flame.position.x, 20, 'falls back to world fire lead out of reach');
});

test('lamp swarm picks nearest lights, wraps remaining slots, scales glow at night, and hides by day or far away', () => {
  const anchors = new Float32Array(9),
    near = new Int32Array(3),
    nearD = new Float32Array(3),
    points = [
      { x: 50, y: 4, z: 0 },
      { x: 5, y: 3, z: 0 },
      { x: 15, y: 3.5, z: 0 },
      { x: 200, y: 4, z: 0 },
    ];
  const found = pickNearestAnchors(0, 2, 0, points, { count: 3, reach: 60, drop: 0.2, anchors, near, nearD });
  assert.equal(found, 3);
  assert.deepEqual([...anchors.slice(0, 3)], [5, Math.fround(2.8), 0]);
  assert.deepEqual([...anchors.slice(3, 6)], [15, Math.fround(3.3), 0]);
  assert.deepEqual([...anchors.slice(6, 9)], [50, Math.fround(3.8), 0]);

  const foundOne = pickNearestAnchors(0, 2, 0, points, { count: 3, reach: 10, drop: 0.2, anchors, near, nearD });
  assert.equal(foundOne, 1);
  assert.deepEqual([...anchors.slice(6, 9)], [5, Math.fround(2.8), 0], 'unused slots wrap back to nearest light');

  let ticks = 0;
  const rgb = [0, 0, 0];
  const swarm = {
    mesh: { visible: false },
    glow: {
      setRGB(r, g, b) {
        rgb[0] = r;
        rgb[1] = g;
        rgb[2] = b;
      },
    },
    update() {
      ticks++;
    },
  };
  const tick = createLampSwarmFlight({
    swarm,
    anchors,
    points,
    count: 3,
    reach: 60,
    refit: 0.5,
    dark: 0.3,
    glow: 1.0,
    tint: [0.2, 1.0, 0.8],
  });
  tick(0, 2, 0, 0, 0.1);
  assert.equal(swarm.mesh.visible, false);
  assert.equal(ticks, 0);
  tick(0, 2, 0, 0.6, 0.8);
  assert.equal(swarm.mesh.visible, true);
  assert.equal(ticks, 1);
  assert.ok(Math.abs(rgb[1] - 0.8) < 1e-6);
  tick(500, 2, 0, 1.2, 0.8);
  assert.equal(swarm.mesh.visible, false, 'hides when all lights are past reach');
  assert.equal(ticks, 1);
});

test('carpet swarm casts canine strides in turns identically to sync and distributes creatures across LODs and moments', async () => {
  const mat = new THREE.MeshStandardMaterial(),
    look = { kind: 'hound', breed: 'rat', h: 1, c1: 0x5c4c3f, c2: 0x3a3029 };
  const pageRandom = Math.random;
  Math.random = mulberry32(13);
  const syncRun = createCanineStrideCast({ look, material: mat }).get();
  Math.random = mulberry32(13);
  const asyncCast = createCanineStrideCast({ look, material: mat });
  let breaths = 0;
  await asyncCast.inTurns(async () => {
    breaths++;
  });
  Math.random = pageRandom;
  const asyncRun = asyncCast.get();
  assert.ok(breaths >= 10);
  assert.equal(asyncRun.stride, syncRun.stride);
  assert.equal(asyncRun.levels.length, 3);
  assert.equal(asyncRun.levels[0].length, 6);
  assert.deepEqual(asyncRun.levels[0][0].attributes.position.array, syncRun.levels[0][0].attributes.position.array);

  const parent = new THREE.Group(),
    camera = { position: new THREE.Vector3(0, 2, 0) },
    carpet = createCarpetSwarm({ parent, count: 40, run: asyncRun, material: mat, camera, size: 0.052, spread: 0.6, hash: hash2 });
  assert.equal(parent.children[0], carpet.mesh);
  assert.equal(carpet.mesh.visible, false);
  carpet.flow(1.2, 0, 0, 0.5, (x, z) => 0.1 * x - 0.05 * z, 3.0);
  const total = carpet.mesh.children.reduce((sum, m) => sum + m.count, 0);
  assert.equal(total, 40, 'every creature placed in exactly one LOD and stride moment');
  for (const m of carpet.mesh.children) assert.ok(finite(m.instanceMatrix.array.slice(0, m.count * 16)));

  const staticSwarm = createCarpetSwarm({
    parent,
    count: 15,
    geometry: new THREE.BoxGeometry(0.1, 0.1, 0.1),
    material: mat,
    camera,
    spread: 0.4,
    hash: hash2,
  });
  staticSwarm.flow(2.0, 4, -3, 0, () => 1.0);
  assert.equal(staticSwarm.mesh.children.length, 1);
  assert.equal(staticSwarm.mesh.children[0].count, 15);

  const flight = createCarpetFlight({ count: 8, moments: 2, reach: [0, 5], hash: hash2 });
  const mats = [
      [new Float32Array(8 * 16), new Float32Array(8 * 16)],
      [new Float32Array(8 * 16), new Float32Array(8 * 16)],
    ],
    counts = [new Int32Array(2), new Int32Array(2)];
  flight.place(1.0, 0, 0, 0, () => 0, 0, 0, mats, counts, null);
  assert.equal(counts[0][0] + counts[0][1] + counts[1][0] + counts[1][1], 8);
});

test('bindFlockOrbit skips updates and zeros instance count beyond showNear, restoring on return', () => {
  let updates = 0;
  const flock = { mesh: { count: 5 }, birds: [1, 2, 3, 4, 5], update: () => updates++ },
    lens = { position: { x: 0, y: 0, z: 0 } };
  let frame = 1;
  bindFlockOrbit(flock, { x: 0, y: 10, z: 0, radius: 20, height: 5, elapsed: () => 1, frame: () => frame, showNear: 100, lens });
  flock.mesh.onBeforeRender();
  assert.equal(updates, 1);
  assert.equal(flock.mesh.count, 5);
  lens.position.x = 250;
  frame = 2;
  flock.mesh.onBeforeRender();
  assert.equal(updates, 1, 'skipped update past showNear');
  assert.equal(flock.mesh.count, 0, 'zero instances drawn past showNear');
  lens.position.x = 30;
  frame = 3;
  flock.mesh.onBeforeRender();
  assert.equal(updates, 2, 'resumed updates when returning inside showNear');
  assert.equal(flock.mesh.count, 5, 'restored full instance count');
});

test('createEchelonPatrol.prepare stages order, build, and async onBuild once when inside view', async () => {
  let orders = 0,
    builds = 0,
    warmed = false,
    drawn = 0;
  const patrol = createEchelonPatrol({
    center: () => ({ x: 0, z: 0 }),
    view: 500,
    wings: [{ off: [0, 0], r: 100, up: 40, turn: 1, phase: 0 }],
    each: 2,
    order: async () => {
      orders++;
      return { shape: true };
    },
    build: () => {
      builds++;
      return { group: { visible: false }, place() {}, draw: () => drawn++ };
    },
    onBuild: async () => {
      await Promise.resolve();
      warmed = true;
    },
  });
  assert.equal(await patrol.prepare(900, 0), false, 'outside view does not order');
  assert.equal(orders, 0);
  assert.equal(await patrol.prepare(100, 0), true, 'inside view builds and awaits onBuild');
  assert.equal(orders, 1);
  assert.equal(builds, 1);
  assert.equal(warmed, true);
  assert.equal(await patrol.prepare(100, 0), true, 'repeated prepare is idempotent');
  assert.equal(orders, 1);
  assert.equal(builds, 1);
  patrol.update({ position: { x: 100, z: 0 } }, 1);
  assert.equal(drawn, 1, 'update draws prepared company immediately');
});
