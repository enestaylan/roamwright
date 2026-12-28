// What is laid on the ground or burns where it is held: beds of rock, level stones, a drift of the fallen, a hunters' camp, flames, loose cloth.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { fallenDrift } from '../geometry/land/fallen-drift.js';
import { groundBed, strewShards } from '../geometry/land/ground-bed.js';
import { rockSlide } from '../geometry/land/rock-slide.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { lid, lidHandle } from '../geometry/props/box-parts.js';
import { boilingPit, dryingRack, peggedHide } from '../geometry/props/hunters-camp.js';
import { pressedFruit } from '../geometry/props/pressed-fruit.js';
import { spitRoast } from '../geometry/props/spit-roast.js';
import { breachedWall } from '../geometry/towns/breached-wall.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createFireNet } from '../rendering/effects/fire-net.js';
import { createHeldFlames, tonguesOnCoals } from '../rendering/effects/held-flames.js';
import { keepOnGround, layOnGround } from '../rendering/land/laid-on-ground.js';
import { createLooseCloth } from '../rendering/props/loose-cloth.js';
import { createThrownThings } from '../rendering/props/thrown-things.js';

const slope = (x, z) => x * 0.2 + z * 0.1,
  shapes = createUnitShapes(),
  grey = () => [0.3, 0.3, 0.3];

test('a bed follows the ground wherever it is put, its rim under it, and is laid again only when it is moved', () => {
  const random = mulberry32(4),
    bed = groundBed({ rings: 4, sides: 12, reach: [3, 2], random, rise: () => 0.05, tint: grey }),
    shards = strewShards({ count: 30, reach: [3, 2], random, tint: grey });
  let asked = 0;
  const prop = layOnGround([bed, shards], { material: new THREE.MeshStandardMaterial(), groundAt: (x, z) => (asked++, slope(x, z)) }),
    { geometry } = prop.children[0],
    { position } = geometry.attributes,
    over = v => position.getY(v) + prop.position.y - slope(prop.position.x + position.getX(v), prop.position.z + position.getZ(v));
  for (const [x, z] of [
    [0, 0],
    [40, -12],
  ]) {
    prop.position.set(x, slope(x, z), z);
    prop.userData.tick();
    assert.ok(Math.abs(over(5) - 0.05) < 1e-4);
    assert.ok(Math.abs(over(1 + 3 * 12) + 0.12) < 1e-4, 'the last ring is sunk');
    assert.ok(over(bed.rise.length + 3) > 0.02, "a shard's ridge stands up");
  }
  assert.equal(position.count, bed.rise.length + shards.rise.length);
  assert.ok(Math.max(...geometry.index.array) < position.count);
  const before = asked;
  prop.userData.tick();
  assert.equal(asked, before);
});

test("a bed that fades takes the ground's own colour at its rim", () => {
  const bed = groundBed({ rings: 3, sides: 8, reach: [1, 1], random: mulberry32(1), rise: () => 0, tint: grey }),
    share = bed.rise.map((_, v) => (v > 16 ? 1 : 0)),
    colorAt = (x, z, out) => out.splice(0, 3, 0.6, 0.4, 0.2),
    prop = layOnGround([bed], { material: null, groundAt: slope, fade: { share, colorAt, gain: 0.5 } });
  prop.userData.tick();
  const { color } = prop.children[0].geometry.attributes;
  assert.ok(Math.abs(color.getX(0) - 0.3) < 1e-6);
  assert.deepEqual(
    [color.getX(20), color.getY(20), color.getZ(20)].map(v => +v.toFixed(3)),
    [0.3, 0.2, 0.1],
  );
});

test('stones kept on the ground stand on it each under itself', () => {
  const group = new THREE.Group(),
    stones = [new THREE.Group(), new THREE.Group()];
  stones[1].position.set(5, 0, 2);
  group.position.set(10, 1, 0);
  keepOnGround(group, stones, slope).userData.tick();
  assert.deepEqual(
    stones.map(({ position }) => +position.y.toFixed(6)),
    [1, 2.2],
  );
});

test('none of the fallen lies on ground too steep for a body', () => {
  const cliff = (x, z) => Math.max(0, -x - 6) * 2 + z * 0.01,
    lying = [...fallenDrift({ count: 40, x: [-9, -2], z: [-10, 10], groundAt: cliff, random: mulberry32(3) })];
  assert.equal(lying.length, 40);
  for (const { elements } of lying) {
    const [x, y, z] = elements.slice(12, 15);
    assert.ok(x > -6.7 && y >= cliff(x, z) - 1e-6, `${x} is off the cliff`);
  }
});

test("a hunters' camp stands on its ground", () => {
  for (const [build, tall] of [
    [dryingRack, 1.8],
    [peggedHide, 0.4],
    [boilingPit, 1],
  ]) {
    const builder = new GeometryBuilder();
    build(builder, { x: 30, z: -20, turn: 0.3, groundAt: slope, random: mulberry32(2), shapes });
    const { min, max } = new THREE.Box3().setFromObject(builder.mesh(new THREE.MeshStandardMaterial(), new THREE.Group(), false));
    assert.ok(max.x < 34 && min.x > 26 && min.y > slope(26, -24) - 0.5, build.name);
    assert.ok(max.y < slope(34, -16) + tall, build.name);
  }
});

test("a hunters' camp takes a world's own colours, one at a time", () => {
  const tonesOf = colours => {
    const builder = new GeometryBuilder();
    peggedHide(builder, { x: 0, z: 0, groundAt: () => 0, random: mulberry32(2), shapes, colours });
    const { color } = builder.mesh(new THREE.MeshStandardMaterial(), new THREE.Group(), false).geometry.attributes;
    return Array.from({ length: color.count }, (_, i) => [color.getX(i), color.getY(i), color.getZ(i)].map(v => v.toFixed(3)).join());
  };
  const usual = tonesOf(),
    grey = tonesOf({ hide: 0x808080 }),
    changed = usual.filter((tone, i) => tone !== grey[i]);
  assert.ok(changed.length > 0 && changed.length < usual.length); // the hide alone: its flesh side and the pegs keep theirs
});

test('held flames lick from their own roots, and those on coals are seated on the bed', () => {
  const tongues = tonguesOnCoals({ y: 1, wide: 0.6 }),
    { group, update } = createHeldFlames(tongues);
  const [lit] = group.children,
    tallest = i => Math.hypot(...lit.instanceMatrix.array.slice(i * 16 + 4, i * 16 + 7));
  assert.equal(group.children.length, 1, 'one draw');
  assert.equal(lit.count, 7);
  assert.ok(tongues.every(({ x, y, z }) => Math.hypot(x, z) < 0.3 && y <= 1 && y > 0.9));
  assert.ok(tongues[0].high > tongues[6].high, 'the tall ones in the middle');
  const before = tongues.map((_, i) => tallest(i));
  update(0.07);
  tongues.forEach(({ x, y, z, high }, i) => {
    assert.notEqual(tallest(i), before[i]);
    assert.ok(tallest(i) > high * 0.69 && tallest(i) < high * 1.31);
    assert.deepEqual([...lit.instanceMatrix.array.slice(i * 16 + 12, i * 16 + 15)], [...Float32Array.of(x, y, z)]);
  });
});

test('a net of fire is knotted from its foot to its head, as wide as its rings, and flickers in three draws', () => {
  const rings = [
      [0.05, 0.9],
      [0.9, 0.8],
      [1.8, 0.3],
    ],
    { group, update } = createFireNet(rings, { knots: 10, ripple: 0, thick: 0.03 }),
    box = new THREE.Box3().setFromObject(group.children[0]),
    drawn = [];
  group.traverse(node => node.isMesh && drawn.push(node));
  assert.equal(drawn.length, 3);
  assert.ok(drawn[0].geometry === drawn[1].geometry && drawn[2].material.forceSinglePass);
  assert.throws(() => createFireNet(rings, { every: 0 }), RangeError);
  assert.equal(drawn[0].count, 3 * 10 + 2 * 2 * 10, 'three hoops, and two threads up from each knot that has a ring over it');
  assert.equal(drawn[2].count, 10, 'a tongue at every other knot over the first ring');
  assert.ok(Math.abs(box.max.x - 0.9) < 0.03 && Math.abs(box.max.y - 1.8) < 0.03 && box.min.y > 0);
  // every thread is short: it runs to the knots beside it, and to no other
  const place = new THREE.Matrix4(),
    longest = Math.max(
      ...Array.from({ length: drawn[0].count }, (_, i) => (drawn[0].getMatrixAt(i, place), Math.hypot(...place.elements.slice(4, 7)))),
    );
  assert.ok(longest < 1.1, `${longest} m`);
  const before = drawn[0].material.opacity;
  update(0.2);
  assert.notEqual(drawn[0].material.opacity, before);
});

test('a loose cloth bellies out and ripples, with its cords when it has any', () => {
  const { group, update } = createLooseCloth({ wide: 3, high: 2, cords: { color: 0x4a3b28, material: new THREE.MeshBasicMaterial() } }),
    { position } = group.children[0].geometry.attributes,
    middle = Math.floor(position.count / 2),
    was = position.getZ(middle);
  assert.equal(group.children.length, 2);
  assert.ok(was > 0.4);
  update(0.1);
  assert.notEqual(position.getZ(middle), was);
  assert.equal(createLooseCloth({ wide: 3, high: 2 }).group.children.length, 1);
});

test('a slide keeps the way into its mouth clear, and one without a mouth has nothing before it', () => {
  const built = mouth => {
    const builder = new GeometryBuilder();
    rockSlide(builder, { z: 9, half: 7.5, deep: 5.5, high: 4.2, mouth, color: 0xa88a64, random: mulberry32(7), shapes });
    return new THREE.Box3().setFromObject(builder.mesh(new THREE.MeshStandardMaterial(), new THREE.Group(), false));
  };
  assert.ok(built({ wide: 1.7, high: 2.3, deep: 3.2 }).min.z < 3, 'thrown out before it');
  const plain = built(null);
  assert.ok(plain.min.z > 3 && plain.max.y > 2);
});

test('a spit, a heap of pressed fruit and a breach have the size they are given', () => {
  const boxOf = build => {
      const builder = new GeometryBuilder();
      build(builder);
      return new THREE.Box3().setFromObject(builder.mesh(new THREE.MeshStandardMaterial(), new THREE.Group(), false));
    },
    spit = boxOf(builder => spitRoast(builder, { x: 4, y: 2, wide: 3, high: 1.4, shapes })),
    fruit = boxOf(builder => pressedFruit(builder, { reach: [2, 1], random: mulberry32(1), shapes })),
    hole = floor => boxOf(builder => breachedWall(builder, { half: 2, rows: 4, random: mulberry32(1), floor }));
  assert.ok(Math.abs(spit.min.y - 2) < 0.05 && Math.abs(spit.max.x - spit.min.x - 3.5) < 0.1);
  assert.ok(fruit.max.x > 1.5 && fruit.max.x < 2.3 && fruit.max.y < 0.35);
  assert.ok(hole().max.z > 0.7 && hole(null).max.z < 0.5, 'joists stand out of it only where it has a floor');
});

test('things thrown leave the hand, bounce lower each time, and lie as told', () => {
  const thing = new THREE.Group(),
    { update } = createThrownThings([{ thing, x: 1, z: 2, yaw: 0.4 }], { hand: 0.8, lift: 0.01 }),
    highest = (from, to) => {
      let most = 0;
      for (let t = from; t < to; t += 0.01) {
        update(t);
        most = Math.max(most, thing.position.y);
      }
      return most;
    };
  update(0);
  assert.deepEqual(thing.position.toArray(), [0, 0.81, 0]);
  assert.ok(highest(0.37, 0.69) > highest(0.71, 0.91));
  update(5);
  assert.deepEqual([...thing.position.toArray(), thing.rotation.x, thing.rotation.y], [1, 0.01, 2, 0, 0.4]);
});

test('a lid opens about the hinge at its back, and its handle stands on it', () => {
  const { at } = lid(new GeometryBuilder(), { at: new THREE.Matrix4(), wide: 0.3, deep: 0.2, thick: 0.02 }).top,
    { grip } = lidHandle(new GeometryBuilder(), { at }),
    place = new THREE.Vector3().setFromMatrixPosition(grip.at);
  assert.ok(Math.abs(place.x) < 1e-6 && Math.abs(place.y - 0.066) < 1e-6 && Math.abs(place.z - 0.1) < 0.01, place.toArray().join());
});
