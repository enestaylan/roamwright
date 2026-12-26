import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Scene, Texture } from 'three';
import { particleNoise } from '../math/textures/particle-noise.js';
import { createDailyClock } from '../motion/crowds/daily-clock.js';
import { createParticleSystem } from '../rendering/effects/particles.js';
import { createParticleEmitters } from '../rendering/effects/particle-emitters.js';
import { mulberry32 } from '../math/numbers/random.js';
import { fireOnCoals } from '../runtime/towns/effect-sites.js';
import { createDeviceQuality } from '../runtime/device/device-quality.js';
import { createNoiseLoop, createSpatialPanner, placeListener } from '../runtime/sound/spatial-audio.js';

test('the daily clock samples once per frame and distinguishes midnight from a jump', () => {
  let frame = 0,
    hour = 23.995,
    reads = 0;
  const clock = createDailyClock({
    getFrame: () => frame,
    getHour: () => {
      reads++;
      return hour;
    },
  });
  assert.equal(clock.clockTurned(), true);
  assert.equal(clock.hourNow(), hour);
  assert.equal(reads, 1);
  assert.equal(clock.isOut([20, 22], [2, 4], 0.5, 2), true);
  frame++;
  hour = 0.01;
  assert.equal(clock.clockTurned(), false);
  assert.equal(clock.shareOut([20, 22], [2, 4]), 1);
  assert.equal(clock.hoursApart(23, 3), 4);
  frame++;
  hour = 13;
  assert.equal(clock.clockTurned(), true);
});

test('device quality caches the GPU name and still reads current device settings', () => {
  let queries = 0,
    memory = 16,
    handheld = false;
  const gl = {
    RENDERER: 1,
    getExtension: () => null,
    getParameter() {
      queries++;
      return 'Apple GPU';
    },
  };
  const quality = createDeviceQuality({ renderer: { getContext: () => gl }, handheld: () => handheld, memoryGB: () => memory });
  assert.equal(quality.deviceQuality(), 'high');
  handheld = true;
  assert.equal(quality.deviceQuality(), 'medium');
  memory = 4;
  assert.equal(quality.deviceQuality(), 'low');
  assert.equal(quality.drawnInSoftware(), false);
  assert.equal(queries, 1);
});

test('particle uploads track dirty ranges, wrap and expire', () => {
  const scene = new Scene();
  let time = 3,
    textures = 0;
  const particles = createParticleSystem({
    scene,
    elapsed: () => time,
    pointScale: { value: 10 },
    noiseTexture: () => {
      textures++;
      return new Texture();
    },
    random: () => 0.25,
  });
  const alpha = particles.makeParticles(2, false);
  particles.makeParticles(2, true);
  assert.equal(textures, 1);
  Object.assign(particles.spawn, { x: 2, life: 1, size: 4 });
  particles.pSpawn(alpha);
  particles.pFlush(alpha);
  assert.deepEqual([...alpha.dat.slice(0, 4)], [3, 1, 4, 0]);
  assert.deepEqual([...alpha.sed.slice(0, 2)], [0.25, 0.5]);
  assert.deepEqual(alpha.attrs[0].updateRanges, [{ start: 0, count: 3 }]);
  particles.pSpawn(alpha);
  particles.pFlush(alpha);
  assert.deepEqual(alpha.attrs[0].updateRanges, []);
  time = 4;
  particles.pFlush(alpha);
  assert.equal(alpha.pts.visible, false);
  assert.equal(scene.children.length, 2);
  assert.deepEqual(particles.fxU.uWind.value.toArray(), [0, 0]);

  time = 1;
  particles.pReset(alpha);
  particles.pFlush(alpha);
  assert.equal(alpha.pts.visible, false);
  assert.equal(alpha.pts.geometry.instanceCount, 0);
  particles.pSpawn(alpha);
  particles.pFlush(alpha);
  assert.equal(alpha.pts.geometry.instanceCount, 1);
  const version = alpha.attrs[0].version;
  particles.pFlush(alpha, true);
  assert.equal(alpha.attrs[0].version, version + 1);
  assert.deepEqual(alpha.attrs[0].updateRanges, []);

  const custom = createParticleSystem({
    scene: new Scene(),
    elapsed: () => 0,
    pointScale: { value: 1 },
    noiseTexture: () => new Texture(),
    wind: [2.5, -1.5],
    hazeNear: { offset: 12, start: 8, end: 24 },
    emberColors: { glow: [1.5, 0.4, 0.1], core: [0.8, 0.4, 0.1] },
    fireColors: { tip: [0.9, 0.3, 0.1], core: [0.9, 0.7, 0.2], underglow: [0.8, 0.25, 0.05] },
  });
  assert.deepEqual(custom.fxU.uWind.value.toArray(), [2.5, -1.5]);
  assert.match(custom.emberMaterial(1).fragmentShader, /vec3\(1\.5, 0\.4, 0\.1\)/);
  assert.match(custom.makeParticles(1, true).pts.material.vertexShader, /dist - 12\.0/);
  assert.match(custom.makeParticles(1, false).pts.material.fragmentShader, /vec3\(0\.8, 0\.25, 0\.05\)/);
  const spawned = [];
  const emitters = createParticleEmitters({
    spawn: custom.spawn,
    put: () => spawned.push([custom.spawn.r, custom.spawn.g, custom.spawn.b]),
    random: () => 0.5,
    colors: { flame: [2.0, 0.5, 0.1], flameGreenJitter: 0 },
  });
  emitters.fire({ x: 0, y: 0, z: 0, size: 1, sparks: 0, halo: 0, soot: 0 }, 'add', 'alpha');
  assert.deepEqual(spawned[0], [2.0, 0.5, 0.1]);
});

test('a mist site may carry its own colour and density', () => {
  const spawn = {},
    wisps = [],
    emitters = createParticleEmitters({ spawn, put: () => wisps.push({ ...spawn }), random: () => 0.5 });
  const ground = () => 0;
  emitters.mist({ x: 0, z: 0, r: 4, size: 2 }, ground, 1, 'alpha');
  emitters.mist({ x: 0, z: 0, r: 4, size: 2, tint: [0.05, 0.05, 0.06], thick: 3 }, ground, 1, 'alpha');
  const [pale, shade] = wisps;
  assert.ok(pale.r > 0.5 && shade.r < 0.05, 'the tinted wisp takes its own colour');
  assert.ok(Math.abs(shade.e1 - pale.e1 * 3) < 1e-9, 'and is as much denser as it asks');
});

test('the tongues of a fire on coals are rooted on their heap, and never climb away from it', () => {
  const spawn = {},
    site = fireOnCoals({ x: 5, y: 1, z: -3, wide: 0.8, sparks: 0, halo: 0, soot: 0 });
  let highest = 0;
  const { fire } = createParticleEmitters({
    spawn,
    random: mulberry32(4),
    put() {
      const away = Math.hypot(spawn.x - 5, spawn.z + 3);
      assert.ok(away < 0.4 && spawn.y <= 1 && spawn.y > 1 - site.heap, 'its root lies on the coals');
      assert.ok(spawn.vy * spawn.life < 0.2 && spawn.grav === 0, 'and stays there');
      highest = Math.max(highest, spawn.size);
    },
  });
  for (let i = 0; i < 200; i++) fire(site, 'add', 'alpha');
  assert.ok(highest > 0.3 && highest < 0.6);
});

test('particle noise is repeatable and varies with the seed', () => {
  const at = fill => {
    const out = new Uint8Array(4);
    fill(0.21, 0.47, out);
    return [...out];
  };
  const options = { size: 32, ridgeSeed: 198, cloudSeed: 184 };
  const first = at(particleNoise(options));
  assert.deepEqual(at(particleNoise(options)), first);
  assert.notDeepEqual(at(particleNoise({ ...options, ridgeSeed: 199 })), first);
});

test('silent pink noise remains finite and the listener follows world pose', () => {
  const context = {
    sampleRate: 64,
    createBuffer: (_channels, length) => {
      const samples = new Float32Array(length);
      return { getChannelData: () => samples };
    },
  };
  const samples = createNoiseLoop(context, { pink: true, seconds: 2, random: () => 0.5 }).getChannelData(0);
  assert.equal(samples.length, 128);
  assert.ok(samples.every(x => x === 0));
  const listener = Object.fromEntries(
    ['position', 'forward', 'up'].flatMap(key => ['X', 'Y', 'Z'].map(axis => [key + axis, { value: NaN }])),
  );
  placeListener(listener, new Matrix4().makeTranslation(2, 3, 4));
  assert.deepEqual([listener.positionX.value, listener.positionY.value, listener.positionZ.value], [2, 3, 4]);
  assert.equal(listener.forwardZ.value, -1);
  assert.equal(listener.upY.value, 1);

  let step = 0;
  const halfPeak = createNoiseLoop(context, {
    pink: true,
    seconds: 1,
    crossfade: 0,
    peak: 0.5,
    random: () => ((step++ * 37) % 100) / 100,
  }).getChannelData(0);
  assert.ok(Math.abs(Math.max(...halfPeak.map(Math.abs)) - 0.5) < 1e-6);
  const pannerCtx = {
    createPanner: () => ({ positionX: { value: 0 }, positionY: { value: 0 }, positionZ: { value: 0 } }),
  };
  const pan = createSpatialPanner(pannerCtx, 1, 2, 3, {
    referenceDistance: 14,
    panningModel: 'HRTF',
    distanceModel: 'linear',
    rolloffFactor: 0.8,
    maxDistance: 200,
  });
  assert.equal(pan.refDistance, 14);
  assert.equal(pan.panningModel, 'HRTF');
  assert.equal(pan.distanceModel, 'linear');
  assert.equal(pan.rolloffFactor, 0.8);
  assert.equal(pan.maxDistance, 200);
});

test('a particle system draws its pools in the orders a world gives, and a fire burns the brighter for how hot its site is', () => {
  const made = orders =>
    createParticleSystem({
      scene: new Scene(),
      elapsed: () => 0,
      pointScale: { value: 1 },
      noiseTexture: () => new Texture(),
      random: () => 0.5,
      layer: 1,
      ...orders,
    });
  const ordered = made({ alphaOrder: 11, additiveOrder: 12 });
  assert.equal(ordered.makeParticles(2, false).pts.renderOrder, 11, 'alpha-blended pools where the world draws them');
  assert.equal(ordered.makeParticles(2, true).pts.renderOrder, 12, 'additive pools where it draws those');
  assert.equal(ordered.makeParticles(2, true).pts.layers.mask, 2, 'both on the layer the world keeps for particles');
  const plain = made({});
  assert.deepEqual(
    [plain.makeParticles(2, false).pts.renderOrder, plain.makeParticles(2, true).pts.renderOrder],
    [0, 1],
    'with nothing given, alpha first and additive after',
  );
  // a fire's spawn is its palette's colour, as many times over as its site is hot
  const colors = { flame: [2.0, 0.5, 0.1], flameGreenJitter: 0, halo: [1.0, 0.6, 0.2] };
  const burned = hot => {
    const spawned = [];
    const system = made({});
    createParticleEmitters({
      spawn: system.spawn,
      put: () => spawned.push([system.spawn.r, system.spawn.g, system.spawn.b]),
      random: () => 0.5,
      colors,
    }).fire({ x: 0, y: 0, z: 0, size: 1.4, wood: true, sparks: 1, halo: 1, soot: 1, hot }, 'add', 'alpha');
    return spawned;
  };
  const banked = burned(1),
    blazing = burned(1.1);
  assert.deepEqual(banked[0], [2.0, 0.5, 0.1]);
  assert.equal(blazing.length, banked.length, 'as many sparks and as much soot');
  assert.ok(
    blazing[0].every((value, k) => Math.abs(value - banked[0][k] * 1.1) < 1e-9),
    'the flame of the hotter fire is 1.1 times its colour',
  );
  assert.ok(
    blazing.every((rgb, i) => rgb.every((value, k) => value >= banked[i][k] - 1e-9)),
    'and nothing it gives off is dimmer',
  );
});
