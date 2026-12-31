import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import * as THREE from 'three';
import {
  addFenceRing,
  buildFenceRing,
  createCityFortification,
  createHouseKit,
  createNoise,
  createParticleNoiseTexture,
  createParticleSystem,
  createUnitShapes,
  DEFAULT_FENCE_STYLE,
  GeometryBuilder,
  mulberry32,
  planScatterInstances,
  scatterInstances,
  scatterTrees,
  scatterTussocks,
} from '../index.js';
import { createHash as createSeedHash } from '../math/numbers/random.js';
import { townFrame } from '../geometry/towns/town-frame.js';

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

const groundAt = (x, z) => 0.4 * Math.sin(x * 0.08) * Math.cos(z * 0.07) + 0.01 * x;

test('createCityFortification accepts houseKit option and reproduces recorded wall hashes', () => {
  const noise = createNoise(42);
  const shapes = createUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const fort = createCityFortification({ ground: groundAt, addBox: () => {}, shapes, houseKit });

  const greatFrame = townFrame({
    x: 0,
    z: 0,
    plan: {
      yaw: 0,
      half: 60,
      depth: 90,
      wall: 0xc0b49c,
      round: false,
      wallWalk: true,
      inland: false,
      gates: [{ side: 'back', u: 0, great: true }],
    },
    water: -1.5,
  });
  const greatKit = fort.cityKit({ id: 't', decks: [], grid: new Map(), ground: groundAt }, greatFrame);
  fort.cityWalls(greatKit, mulberry32(11));
  assert.equal(greatKit.stone.count, 91476);
  assert.equal(digest(greatKit.stone.parts()), 'f3062d6a7b0b144eefc172a4');
  assert.equal(digest(greatKit.wood.parts()), 'bd2df3430b240bd9c3ed2d35');

  const roundFrame = townFrame({
    x: 0,
    z: 0,
    plan: {
      yaw: 0,
      half: 60,
      depth: 90,
      wall: 0xc0966b,
      round: true,
      wallWalk: false,
      inland: true,
      gates: [
        { side: 'back', u: 0 },
        { side: 'front', u: 0, ajar: true },
      ],
    },
    water: -1.5,
  });
  const roundKit = fort.cityKit({ id: 't', decks: [], grid: new Map(), ground: groundAt }, roundFrame);
  fort.cityWalls(roundKit, mulberry32(11));
  fort.quayGate(roundKit, 0, 5, groundAt(...roundFrame.world(0, 5)));
  assert.equal(roundKit.stone.count, 80388);
  assert.equal(digest(roundKit.stone.parts()), '9d300254c9a439ee95005f9a');
  assert.equal(digest(roundKit.wood.parts()), 'c339be42211e33bd4aa8cc9c');

  // Explicit hooks still override houseKit methods when both are provided.
  let customKitNewCalled = 0;
  const customFort = createCityFortification({
    ground: groundAt,
    shapes,
    houseKit,
    kitNew: () => {
      customKitNewCalled++;
      return houseKit.kitNew();
    },
  });
  customFort.cityKit({ id: 'override', decks: [], grid: new Map(), ground: groundAt }, greatFrame);
  assert.equal(customKitNewCalled, 1);
});

test('planScatterInstances computes grounded transforms matching THREE.Object3D and respects stopWhenFull', () => {
  const rngA = mulberry32(19);
  const plan = planScatterInstances({
    attempts: 24,
    maxPerBucket: 6,
    buckets: 2,
    groundAt,
    random: rngA,
    scaleRange: [0.9, 0.5],
    sink: 0.15,
    sample: i => [i * 2 - 12, (i % 5) * 3 - 6],
  });
  assert.equal(plan.total, 12);
  assert.deepEqual(
    plan.buckets.map(b => b.count),
    [6, 6],
  );

  // Verify every matrix against THREE.Object3D.updateMatrix() for the same PRNG sequence.
  const rngB = mulberry32(19);
  const dummy = new THREE.Object3D();
  const seen = [0, 0];
  for (let i = 0; i < 24; i++) {
    const bucket = i % 2;
    if (seen[bucket] >= 6) continue;
    const x = i * 2 - 12;
    const z = (i % 5) * 3 - 6;
    dummy.position.set(x, groundAt(x, z) - 0.15, z);
    dummy.rotation.set(0, rngB() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.9 + rngB() * 0.5);
    dummy.updateMatrix();
    const offset = seen[bucket] * 16;
    const actual = plan.buckets[bucket].matrices;
    for (let k = 0; k < 16; k++) {
      assert.ok(Math.abs(actual[offset + k] - dummy.matrix.elements[k]) < 1e-6, `element ${k} drift`);
    }
    seen[bucket]++;
  }

  // stopWhenFull stops invoking sample() as soon as every bucket reaches capacity.
  let sampled = 0;
  const early = planScatterInstances({
    attempts: 40,
    maxPerBucket: 5,
    buckets: 1,
    stopWhenFull: true,
    sample: () => {
      sampled++;
      return [sampled, 0];
    },
  });
  assert.equal(early.total, 5);
  assert.equal(sampled, 5);

  assert.throws(() => planScatterInstances({ buckets: 0 }), RangeError);
  assert.throws(() => planScatterInstances({ attempts: -1 }), RangeError);
});

test('scatterTrees and scatterTussocks reproduce recorded placements, geometries and PRNG order', () => {
  const seed = 42;
  const noise = createNoise(seed);
  const hash = createSeedHash(seed);
  const rng = mulberry32(seed);
  const parent = new THREE.Group();

  const trees = scatterTrees({
    parent,
    noise,
    hash,
    seed,
    random: rng,
    groundAt,
    attempts: 90,
    maxPerSpecies: 20,
    species: ['broadleaf', 'conifer', 'cedar'],
    scaleRange: [0.85, 0.7],
    sink: 0.12,
    sample: () => {
      const x = (rng() - 0.5) * 100;
      const z = (rng() - 0.5) * 100;
      return Math.hypot(x, z) < 12 ? null : [x, z];
    },
  });
  assert.equal(trees.total, 60);
  assert.deepEqual(
    trees.meshes.map(m => m.count),
    [20, 20, 20],
  );
  assert.deepEqual(
    trees.meshes.map(m => digest(m.instanceMatrix.array)),
    ['1803ecf801349471e59a66d9', '11d29267ed19880f8f3af70c', 'f7fd7c46b177f5cc2b980745'],
  );
  // the leafy kinds recorded anew when their crowns became leaf cards, and again when the cards came in sprays of smaller
  // leaves; the conifer and the cedar again when their needles became plates of needle sprays (geometry/needle-sprays.js)
  // Recorded again when a card came to show a whole bough: the broadleaf's crown took smaller, closer cards, and the conifer and
  // the cedar changed in their leaf codes alone (the atlas has four more tiles). Placements and the random stream are as they were
  // Recorded again when trees came to be grown (geometry/plants/tree-grow.js); placements and the random stream are as they were
  // Recorded again when a leafy tree's vertices came to hold its lighter wood too (foliage.js); its own triangles are as they were
  // Recorded again when boughs as thick as an arm got more sides
  assert.deepEqual(
    trees.meshes.map(m => digest(m.geometry)),
    ['f75f48fd30e48e94ce7600a7', 'b838e869f352eba8b6e1308c', 'cf20ec67267838ef4f9bbe62'],
  );
  assert.equal(rng().toFixed(8), '0.75025058');

  const tussocks = scatterTussocks({
    parent,
    seed: seed * 13,
    random: rng,
    groundAt,
    count: 35,
    attempts: 70,
    scaleRange: [0.8, 0.55],
    material: trees.material,
    sample: () => {
      const x = (rng() - 0.5) * 80;
      const z = (rng() - 0.5) * 80;
      return Math.hypot(x, z) < 10 ? null : [x, z];
    },
  });
  assert.equal(tussocks.count, 35);
  assert.equal(tussocks.mesh.count, 35);
  assert.equal(digest(tussocks.mesh.instanceMatrix.array), '8601ad70e993c7386b9ee50e');
  // recorded again when a tussock became blades out of several crowns, with soil, dead leaves and young grass at its foot; its
  // placements and the random stream are as they were; and again when its seed stalks bore open heads
  assert.equal(digest(tussocks.mesh.geometry), '83b91a92f5c5789a49159481');
  assert.equal(rng().toFixed(8), '0.44596475');
  assert.equal(parent.children.length, 4);

  tussocks.dispose();
  trees.dispose();
  assert.equal(parent.children.length, 0);

  // Generic defaults work with empty options, and scatterInstances validates geometries.
  const defaultTrees = scatterTrees({ attempts: 6, maxPerSpecies: 2, species: ['acacia'] });
  assert.equal(defaultTrees.total, 2);
  defaultTrees.dispose();
  const defaultTussocks = scatterTussocks({ count: 4, attempts: 4 });
  assert.equal(defaultTussocks.count, 4);
  defaultTussocks.dispose();
  assert.throws(() => scatterTrees({ species: ['palm'] }), RangeError);
  assert.throws(() => scatterInstances({ geometries: [] }), RangeError);
});

test('scatterInstances colours each placed instance from where it stands, and none without colorAt', () => {
  const geometries = [new THREE.BoxGeometry(), new THREE.SphereGeometry(0.5, 6, 4)];
  const seen = [];
  const sample = attempt => [attempt * 2, -attempt];
  const tinted = scatterInstances({
    geometries,
    attempts: 6,
    maxPerBucket: 3,
    sample,
    groundAt: x => x * 0.5,
    colorAt: (color, x, y, z, index, bucket) => {
      seen.push([x, y, z, index, bucket]);
      color.setRGB(x / 10, 0.5, bucket);
    },
  });
  assert.equal(tinted.total, 6);
  assert.deepEqual(
    seen.map(([x, y, z, index, bucket]) => [Math.round(x), Math.round(y * 10) / 10, Math.round(z) + 0, index, bucket]),
    [
      [0, 0, 0, 0, 0],
      [4, 2, -2, 1, 0],
      [8, 4, -4, 2, 0],
      [2, 1, -1, 0, 1],
      [6, 3, -3, 1, 1],
      [10, 5, -5, 2, 1],
    ],
  );
  const color = new THREE.Color();
  tinted.meshes[1].getColorAt(2, color);
  assert.deepEqual(color.toArray(), [1, 0.5, 1]);
  assert.equal(tinted.meshes[0].instanceColor.count, 3);
  tinted.dispose();
  const plain = scatterInstances({ geometries, attempts: 2, sample });
  assert.ok(plain.meshes.every(mesh => mesh.instanceColor === null));
  plain.dispose();
});

test('addFenceRing and buildFenceRing reproduce recorded vertex count, bounds and geometry hash', () => {
  const parent = new THREE.Group();
  const mesh = buildFenceRing({
    parent,
    groundAt,
    cx: 4,
    cz: -3,
    radius: 16.5,
    posts: 28,
    random: mulberry32(99),
    postHeight: DEFAULT_FENCE_STYLE.postHeight,
    railHeights: DEFAULT_FENCE_STYLE.railHeights,
  });

  assert.equal(parent.children.length, 1);
  assert.equal(mesh.geometry.attributes.position.count, 3024);
  mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox;
  assert.deepEqual(
    min.toArray().map(n => +n.toFixed(4)),
    [-12.575, -0.5542, -19.575],
  );
  assert.deepEqual(
    max.toArray().map(n => +n.toFixed(4)),
    [20.575, 1.7802, 13.575],
  );
  assert.equal(digest(mesh.geometry), '856f245e25962c5ab4087f56');

  // Worker-safe addFenceRing produces identical geometry when built standalone.
  const workerBuilder = addFenceRing(new GeometryBuilder(), {
    groundAt,
    cx: 4,
    cz: -3,
    radius: 16.5,
    posts: 28,
    random: mulberry32(99),
  });
  const builtGeo = workerBuilder.build();
  assert.equal(digest(builtGeo), '856f245e25962c5ab4087f56');
  builtGeo.dispose();
  mesh.geometry.dispose();
  mesh.material.dispose();

  assert.throws(() => addFenceRing(new GeometryBuilder(), { posts: 2 }), RangeError);
  assert.throws(() => addFenceRing(new GeometryBuilder(), { radius: 0 }), RangeError);
});

test('createParticleNoiseTexture reproduces recorded byte hash and createParticleSystem builds one by default', () => {
  const noise = createNoise(42);
  const texture = createParticleNoiseTexture({ noise, size: 128 });
  assert.ok(texture instanceof THREE.DataTexture);
  assert.equal(texture.image.width, 128);
  assert.equal(texture.image.height, 128);
  assert.equal(texture.wrapS, THREE.RepeatWrapping);
  assert.equal(texture.wrapT, THREE.RepeatWrapping);
  assert.equal(texture.magFilter, THREE.LinearFilter);
  assert.equal(texture.minFilter, THREE.LinearMipmapLinearFilter);
  assert.equal(texture.generateMipmaps, true);
  assert.equal(digest(texture.image.data), '8d310b7fc0770e6f61be5f78');
  assert.throws(() => createParticleNoiseTexture({ size: 0 }), RangeError);

  const scene = new THREE.Group();
  const depth = { uDepth: { value: null }, uDepthPx: { value: new THREE.Vector2(1, 1) }, uSoft: { value: 0 } };
  const autoParticles = createParticleSystem({
    scene,
    pointScale: { value: 500 },
    sceneDepth: depth,
    elapsed: () => 0,
    noise,
    noiseSize: 128,
  });
  assert.equal(autoParticles.fxU.uNoise.value, null);
  autoParticles.makeParticles(16, false);
  assert.ok(autoParticles.fxU.uNoise.value instanceof THREE.DataTexture);
  assert.equal(digest(autoParticles.fxU.uNoise.value.image.data), '8d310b7fc0770e6f61be5f78');
  autoParticles.fxU.uNoise.value.dispose();

  const directParticles = createParticleSystem({
    scene,
    pointScale: { value: 500 },
    sceneDepth: depth,
    elapsed: () => 0,
    noiseTexture: texture,
  });
  directParticles.makeParticles(8, true);
  assert.equal(directParticles.fxU.uNoise.value, texture);
  texture.dispose();
});
