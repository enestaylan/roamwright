import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { HERBS } from '../geometry/plants/herb-kinds.js';
import { HERB_DRIFTS, createDrifts, herbGeometry } from '../geometry/plants/plant-herb.js';
import { LIMBER_STEPS, LOOSE_MOST, broadened, limberOf } from '../geometry/plants/plant-parts.js';
import { shrubGeometry } from '../geometry/plants/plant-shrub.js';
import { TUFT_SHAPE, tuftGeometry } from '../geometry/plants/plant-tuft.js';
import { succulentGeometry } from '../geometry/plants/plant-succulent.js';
import { tussockGeometry } from '../geometry/plants/plant-tussock.js';
import { SHRUBS } from '../geometry/plants/shrub-kinds.js';
import { SUCCULENTS } from '../geometry/plants/succulent-kinds.js';
import { createNoise } from '../math/numbers/noise.js';
import { mulberry32 } from '../math/numbers/random.js';

const triangles = geometry => (geometry ? geometry.index.count / 3 : 0),
  bytes = geometry => Object.values(geometry.attributes).map(attribute => Buffer.from(attribute.array.buffer).toString('base64')),
  JOINED = 0.012, // metres within which two parts are of one plant
  TUFTS = ['grass', 'turf', 'bunch', 'corn', 'stubble', 'litter'],
  // every plant by a name, near first and then farther off
  ALL = [
    ...TUFTS.map(plant => [plant, seed => [0, 1, 2].map(detail => tuftGeometry({ plant, detail, seed }))]),
    ...Object.entries(HERBS).map(([name, spec]) => [name, seed => [0, 1, 2].map(detail => herbGeometry(spec, { detail, seed }))]),
    ...Object.entries(SHRUBS).map(([name, spec]) => [name, seed => [false, true].map(far => shrubGeometry(spec, { seed, far }))]),
    ...Object.entries(SUCCULENTS).map(([name, spec]) => [
      name,
      seed => [{}, { far: true }, { distant: true }].map(form => succulentGeometry(spec, { seed, ...form })),
    ]),
    ['tussock', seed => [false, true].map(far => tussockGeometry(mulberry32(seed), far))],
  ];

// The parts of a plant that hang together: its triangles joined by their corners, each part a list of its corners' numbers.
function partsOf(geometry) {
  const { position } = geometry.attributes,
    root = Array.from({ length: position.count }, (_, i) => i),
    find = i => {
      while (root[i] !== i) i = root[i] = root[root[i]];
      return i;
    };
  for (let i = 0; i < geometry.index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => find(geometry.index.getX(i + k)));
    root[b] = a;
    root[find(c)] = a;
  }
  const parts = new Map();
  for (let i = 0; i < position.count; i++) {
    const at = find(i);
    if (!parts.has(at)) parts.set(at, []);
    parts.get(at).push(i);
  }
  return [...parts.values()];
}

test('every plant is sound: whole numbers, unit normals, light and tint within their shares, and the same for a seed', () => {
  for (const [name, grow] of ALL) {
    const made = grow(3);
    made.forEach((geometry, ring) => {
      if (!geometry) return;
      const { position, normal, aPlant } = geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        for (const attribute of [position, normal, aPlant])
          for (let k = 0; k < attribute.itemSize; k++)
            assert.ok(Number.isFinite(attribute.array[i * attribute.itemSize + k]), `${name} ${ring}`);
        assert.ok(Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < 1e-4, `${name} ${ring}: a normal`);
      }
      assert.deepEqual(bytes(geometry), bytes(grow(3)[ring]), `${name} ${ring}: the same from the same seed`);
    });
    assert.notDeepEqual(bytes(made[0]), bytes(grow(4)[0]), `${name}: another from another seed`);
  }
});

test('a plant stands on the ground: its foot is at or under it, and nothing of a shrub hangs lower than its roots', () => {
  for (const [name, grow] of ALL)
    for (const [ring, geometry] of grow(5).entries()) {
      if (!geometry) continue;
      const { min } = geometry.boundingBox;
      // of a flower in the farthest ring only its head and leaves are drawn, its thin stalk not made out there
      if (!(HERBS[name] && ring === 2)) assert.ok(min.y <= 0.02, `${name} floats ${min.y} m over the ground`);
      assert.ok(min.y > -0.3, `${name} reaches ${min.y} m down`);
    }
  for (const [name, spec] of Object.entries(SHRUBS))
    assert.ok(shrubGeometry(spec).boundingBox.min.y < -0.03, `${name}: its stems go into the ground`);
});

test('every leaf, stalk, joint and spine of a flower or a succulent is joined to the plant or stands in the ground', () => {
  const face = new THREE.Triangle(),
    corner = new THREE.Vector3(),
    met = new THREE.Vector3();
  for (const [name, geometry] of [
    ...Object.entries(HERBS).map(([name, spec]) => [name, herbGeometry(spec, { detail: 0, seed: 7 })]),
    ...Object.entries(SUCCULENTS).map(([name, spec]) => [name, succulentGeometry(spec, { seed: 7 })]),
  ]) {
    const { position } = geometry.attributes,
      index = geometry.index.array,
      partOf = new Int32Array(position.count),
      parts = partsOf(geometry);
    parts.forEach((part, p) => part.forEach(i => (partOf[i] = p)));
    parts.forEach((part, p) => {
      if (part.some(i => position.getY(i) < 0.02)) return;
      // the nearest face of any other part
      let near = Infinity;
      for (let t = 0; t < index.length && near >= JOINED; t += 3) {
        if (partOf[index[t]] === p) continue;
        face.setFromAttributeAndIndices(position, index[t], index[t + 1], index[t + 2]);
        if (corner.fromBufferAttribute(position, part[0]).distanceToSquared(face.a) > 9) continue; // too far off for a face of any size
        for (const i of part)
          near = Math.min(near, face.closestPointToPoint(corner.fromBufferAttribute(position, i), met).distanceTo(corner));
      }
      assert.ok(near < JOINED, `${name}: a part hangs ${near.toFixed(3)} m from the plant`);
    });
  }
});

test('leaves are of the size their kind has, and a shrub keeps within its crown', () => {
  for (const [name, spec] of Object.entries(SHRUBS)) {
    const { boundingBox } = shrubGeometry(spec, { seed: 2 }),
      [wide, tall, deep] = spec.crown,
      over = spec.leaf[0] + (spec.cords ? spec.cords.long + spec.cords.shoot : spec.twig);
    assert.ok(boundingBox.max.y > tall * 0.7 && boundingBox.max.y < tall * 1.3 + over, `${name}: ${boundingBox.max.y} m high`);
    assert.ok(boundingBox.max.x < wide * 1.6 + over && boundingBox.max.z < deep * 1.6 + over, `${name} spreads too far`);
  }
  for (const [name, spec] of Object.entries(HERBS)) {
    const { max } = herbGeometry(spec, { detail: 0, seed: 2 }).boundingBox;
    assert.ok(max.y < spec.high[1] * 1.3 + 0.06, `${name}: ${max.y} m high`);
  }
  assert.ok(tuftGeometry({}).boundingBox.max.y <= TUFT_SHAPE.tallest * 1.6);
});

test('young tree of heaven has divided leaves on upright shoots and holds its spread at a distance', () => {
  const spec = HERBS.ailanthusShoot,
    [near, far, distant] = [0, 1, 2].map(detail => herbGeometry(spec, { detail, seed: 11 })),
    span = plant => plant.boundingBox.getSize(new THREE.Vector3());
  assert.ok(partsOf(near).length >= spec.stalks * spec.up.count * spec.up.parts);
  assert.ok(span(near).y > 0.9 && span(near).x > 0.8);
  // a leaflet is three times as long as broad, and a hand long at the most; a leaf stays a feather in the middle ring
  assert.ok(spec.up.width * 2 * 2.3 < 0.24 && spec.up.length > 10 * spec.up.width);
  assert.ok(partsOf(far).length > 5 && triangles(far) > 5 * triangles(distant) && triangles(far) < 1000);
  for (const plant of [far, distant]) {
    assert.ok(span(plant).x > 0.5 && span(plant).y > 0.7);
    assert.ok(triangles(plant) < triangles(near));
  }
});

test('a plant costs less the farther off it is seen', () => {
  for (const [name, grow] of ALL) {
    // far off a flower's cell holds a clump of plants: each of them costs less
    const counts = grow(1).map((geometry, ring) => triangles(geometry) / (HERBS[name]?.clump[ring] || 1));
    for (let ring = 1; ring < counts.length; ring++) assert.ok(counts[ring] <= counts[ring - 1], `${name}: ${counts}`);
  }
  for (const [name, spec] of Object.entries(SHRUBS)) {
    assert.ok(triangles(shrubGeometry(spec)) < 11000, `${name} near`);
    assert.ok(triangles(shrubGeometry(spec, { far: true })) < 1900, `${name} far off`);
  }
});

test('a plant drawn by a material of another kind is broadened to leaves with real width', () => {
  const tussock = tussockGeometry(mulberry32(2), true),
    plain = broadened(tussock, { coloured: true });
  assert.equal(plain.index, null);
  assert.equal(plain.attributes.position.count, tussock.index.count);
  assert.equal(plain.attributes.color.itemSize, 3);
  assert.deepEqual(Object.keys(plain.attributes).sort(), ['color', 'normal', 'position']);
});

test('flowers grow in drifts of their kind, thick at the heart, and take no more of the ground than their share', () => {
  const { driftOf, pick } = createDrifts({ vnoise: createNoise(13).vnoise }),
    kinds = Object.keys(HERB_DRIFTS),
    seen = new Set();
  assert.equal(pick(null, 10, 20, 0.1), null);
  assert.equal(pick([], 10, 20, 0.1), null);
  for (let x = -200; x <= 200; x += 11)
    for (let z = -200; z <= 200; z += 13) {
      for (const kind of kinds) {
        const share = driftOf(kind, x, z);
        assert.ok(share >= 0 && share <= HERB_DRIFTS[kind].share + 1e-12);
      }
      const kind = pick(kinds, x, z, 0.05);
      if (kind) seen.add(kind);
    }
  assert.ok(seen.has('poppy') && seen.size >= 5, [...seen].join());
  for (const kind of kinds) assert.ok(HERBS[kind], `${kind} grows somewhere and has a form`);
});

test('a succulent keeps its form: its leaves in the golden spiral, its size, and little to draw far off', () => {
  for (const [name, spec] of Object.entries(SUCCULENTS)) {
    const [near, far, distant] = [{}, { far: true }, { distant: true }].map(form => succulentGeometry(spec, { seed: 3, ...form })),
      [wide, tall] = spec.crown;
    assert.ok(near.boundingBox.max.y > tall * 0.55 && near.boundingBox.max.y < tall * 1.2, `${name}: ${near.boundingBox.max.y} m high`);
    assert.ok(near.boundingBox.max.x < wide * 1.35, `${name} spreads too far`);
    // the far one stands as high, so that nothing jumps where one gives way to the other
    assert.ok(Math.abs(far.boundingBox.max.y - near.boundingBox.max.y) < Math.max(tall * 0.15, 0.04), `${name}: its far height`);
    assert.ok(triangles(near) < 5000 && triangles(far) < 320 && triangles(distant) < 200, `${name}: ${triangles(near)}, ${triangles(far)}`);
  }
  // no side of a rosette is left bare, near or far
  for (const form of [{}, { far: true }]) {
    const { position } = succulentGeometry(SUCCULENTS.agave, form).attributes,
      sides = new Set();
    for (let i = 0; i < position.count; i++)
      if (Math.hypot(position.getX(i), position.getZ(i)) > 0.6)
        sides.add(Math.floor((Math.atan2(position.getX(i), position.getZ(i)) / Math.PI + 1) * 3.999));
    assert.equal(sides.size, 8);
  }
});

// How limber a plant is and how far each of its vertices swings by itself, as `aPlant.w` holds them.
const bendOf = geometry => {
  const { array } = geometry.attributes.aPlant,
    loose = [];
  for (let i = 3; i < array.length; i += 4) loose.push((Math.abs(array[i]) % 1) * LOOSE_MOST);
  return { limber: (Math.floor(Math.abs(array[3])) - 1) / LIMBER_STEPS, loose };
};

test('each plant bends as one from its root, by its height and girth, and only its leaves swing by themselves', () => {
  for (const [name, grow] of ALL) {
    const { array } = grow(5)[0].attributes.aPlant,
      steps = new Set();
    for (let i = 3; i < array.length; i += 4) steps.add(Math.floor(Math.abs(array[i])));
    assert.equal(steps.size, 1, `${name} is of one limberness`);
  }
  const limber = name => bendOf(herbGeometry(HERBS[name])).limber;
  assert.ok(limber('harebell') > 1.5 * limber('thistle'), 'a wire of a stalk gives more than a thick one');
  assert.ok(bendOf(shrubGeometry(SHRUBS.broom)).limber > 1.5 * bendOf(shrubGeometry(SHRUBS.gorse)).limber);
  assert.ok(limberOf(0.4, 0.0008) === 1 && limberOf(0.5, 0.01) < 0.15);
  const { loose } = bendOf(tuftGeometry({})),
    { position } = tuftGeometry({}).attributes;
  loose.forEach((swing, i) => position.getY(i) < 1e-6 && assert.equal(swing, 0, 'a blade is held at its foot'));
  assert.ok(Math.max(...loose) > 0.05);
});

test('short grass stands: no leaf of turf lies longer than it is tall', () => {
  const turf = tuftGeometry({ plant: 'turf' }),
    { position } = turf.attributes,
    tall = 0.16 / TUFT_SHAPE.tallest, // as a stand scales it, metres
    wide = 0.62;
  for (const part of partsOf(turf)) {
    const [foot, tip] = [Math.min, Math.max].map(most => part.find(i => position.getY(i) === most(...part.map(k => position.getY(k))))),
      run = Math.hypot(position.getX(tip) - position.getX(foot), position.getZ(tip) - position.getZ(foot)) * wide,
      rise = position.getY(tip) * tall;
    assert.ok(run < rise * 1.05, `a leaf ${run} m out and ${rise} m up`);
  }
});

test('the stems of a creeping herb come up apart, and are not all in flower at once', () => {
  const { position, color } = herbGeometry(HERBS.willowherb, { seed: 7 }).attributes,
    feet = [];
  for (let i = 0; i < position.count; i++)
    if (position.getY(i) === 0 && !feet.some(([x, z]) => Math.hypot(x - position.getX(i), z - position.getZ(i)) < 0.02))
      feet.push([position.getX(i), position.getZ(i)]);
  assert.equal(feet.length, HERBS.willowherb.stalks);
  const apart = Math.max(...feet.map(([x, z]) => Math.hypot(x - feet[0][0], z - feet[0][1])));
  assert.ok(apart > HERBS.willowherb.creeps * 0.5, `${apart} m`);
  // where each stem's flowers begin and end differs from stem to stem
  const bright = [];
  for (let i = 0; i < position.count; i++)
    if (color.getX(i) > color.getY(i) * 1.35 && color.getZ(i) > color.getY(i) * 1.2) bright.push(position.getY(i));
  assert.ok(Math.max(...bright) - Math.min(...bright) > 0.35);
});

test('a juniper that spreads is far broader than high, and the more `level` its branches, the lower its crown', () => {
  const [upright, level] = [0, 1].map(share => {
    const spec = { ...SHRUBS.spreadingJuniper, cords: { ...SHRUBS.spreadingJuniper.cords, level: share } },
      { position } = shrubGeometry(spec, { seed: 3 }).attributes;
    return new THREE.Box3().setFromBufferAttribute(position);
  });
  assert.ok(level.max.y < upright.max.y);
  assert.ok(level.max.x - level.min.x > 2 * (level.max.y - level.min.y));
});

test('no bush is a dome: its crown stands out farther one way than another', () => {
  for (const name of ['bush', 'bramble', 'heather', 'gorse']) {
    const { position } = shrubGeometry(SHRUBS[name], { distant: true }).attributes,
      out = new Array(12).fill(0);
    for (let i = 0; i < position.count; i++) {
      const at = Math.floor(((Math.atan2(position.getX(i), position.getZ(i)) + Math.PI) / (2 * Math.PI)) * 12) % 12;
      out[at] = Math.max(out[at], Math.hypot(position.getX(i), position.getZ(i)));
    }
    assert.ok(Math.max(...out) > 1.2 * Math.min(...out), `${name}: ${out.map(v => v.toFixed(2))}`);
  }
});
