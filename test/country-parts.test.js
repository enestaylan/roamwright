/**
 * What stands and lies in open country: old trunks with a face cut in them, what is strewn over a pass, crystals, shells, the bones of beasts, a tanner's
 * pit, a fence that follows its ground, and the vessels that sail before a shore.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder/builder.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { planScatterInstances } from '../geometry/land/scatter-instances.js';
import { beakedSkull, fingerBones } from '../geometry/props/beast-bones.js';
import { grownColumn } from '../geometry/props/crystal-parts.js';
import { cutFace, furrowedTrunk } from '../geometry/props/old-trunk-parts.js';
import { standOnGround } from '../geometry/props/on-ground.js';
import { createHarbourProps } from '../geometry/props/prop-harbour.js';
import { standing } from '../geometry/props/craft.js';
import { mossCushions } from '../geometry/props/moss-part.js';
import { silkNest } from '../geometry/props/silk-nest-part.js';
import { puddle } from '../geometry/props/puddle-parts.js';
import { stone, stones } from '../geometry/props/rock-parts.js';
import { fanShell } from '../geometry/props/shell-parts.js';
import { strewThings } from '../geometry/props/strewn-things.js';
import { buildLogPalisade } from '../geometry/towns/fort-palisade.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { soakingPit } from '../geometry/towns/pit-parts.js';
import { railFence } from '../geometry/towns/woodwork-parts.js';
import { mulberry32 } from '../math/numbers/random.js';
import { course } from '../math/plane/ways.js';
import { createMooredFleet } from '../rendering/ships/moored-fleet.js';
import { drawPlanned } from '../rendering/batches/scatter-instances.js';
import { veilDrift } from '../rendering/effects/veil-drift.js';

const shapes = createUnitShapes(),
  { propNetRack } = createHarbourProps({ shapes }),
  houses = createHouseKit({ shapes });
const builders = (...names) => Object.fromEntries(names.map(name => [name, new GB()]));
const boxOf = builder => new THREE.Box3().setFromArray(builder.p);
const sound = builder => assert.ok(builder.p.length > 0 && builder.p.every(Number.isFinite) && builder.n.every(Number.isFinite));
// How much of what a builder holds looks upwards, -1 to 1, by the winding of its faces.
function upward({ p }) {
  const turns = [];
  for (let i = 0; i < p.length; i += 9) turns.push((p[i + 5] - p[i + 2]) * (p[i + 6] - p[i]) - (p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]));
  const wide = turns.filter(turn => Math.abs(turn) > 1e-9);
  return wide.reduce((sum, turn) => sum + Math.sign(turn), 0) / wide.length;
}

test('an old trunk is as high as it is told, and its face stands on its bark', () => {
  const into = builders('wood', 'rock', 'cloth'),
    { face, top, roots } = furrowedTrunk(into, { high: 7, thick: 2, sunk: 0.5, roots: 5 }),
    { min, max } = boxOf(into.wood);
  assert.ok(max.y > 6.5 && max.y < 8 && min.y < -0.3, `${min.y} to ${max.y}`);
  assert.ok(face && top && roots.length === 5);
  const before = into.wood.p.length;
  cutFace(into, { at: face.at, wide: 1, high: 1 });
  assert.ok(into.wood.p.length > before);
  const eyesAndNose = into.wood.p.length;
  cutFace(into, { at: face.at, wide: 1, high: 1, mouth: 0.5 });
  assert.ok(into.wood.p.length - eyesAndNose > eyesAndNose - before, 'a mouth is a cut more');
  sound(into.wood);
  furrowedTrunk(into, { high: 5, stuff: 'rock' });
  sound(into.rock);
});

test('things are strewn where they may stand, on the ground, and the large ones bar the way', () => {
  const kit = houses.kitNew(),
    solids = [],
    groundAt = (x, z) => 0.1 * x + 0.02 * z,
    row = { kind: 'boulder', x: 5, z: 2, wide: 60, deep: 30, count: 40, least: 0.5, most: 4, few: 1, bars: 1.5, stout: 0.4, seed: 3 };
  const land = { groundAt, keeps: x => Math.abs(x) > 3, block: solid => solids.push(solid) };
  const stand = strewThings(kit, [row], land);
  assert.ok(stand.length > 20 && stand.length < 40);
  for (const { x, y, z, size } of stand) {
    assert.ok(Math.abs(x) > 3 && Math.abs(x - 5) <= 30 && Math.abs(z - 2) <= 15);
    assert.ok(Math.abs(y - groundAt(x, z)) < 1e-9);
    assert.ok(size >= 0.5 && size <= 4);
  }
  assert.equal(solids.length, stand.filter(({ size }) => size >= 1.5).length);
  assert.deepEqual(strewThings(houses.kitNew(), [row], land), stand, 'the same each time');
  const shore = strewThings(
    houses.kitNew(),
    [
      {
        kind: 'scrub',
        word: 'long',
        line: [
          [0, 0],
          [100, 0],
        ],
        wide: 4,
        deep: 4,
        count: 12,
        least: 0.4,
        most: 0.8,
      },
    ],
    { groundAt },
  );
  assert.equal(shore.length, 12);
  assert.ok(shore.every(({ z }) => Math.abs(z) <= 2) && shore.some(({ x }) => x > 60) && shore.some(({ x }) => x < 40));
});

test('stones laid with a slope stand on a cliff too', () => {
  const kit = houses.kitNew(),
    cliff = { groundAt: x => (x > 0 ? 40 : 0) },
    stand = strewThings(kit, [{ kind: 'rock', count: 20, wide: 6, least: 0.5, most: 2, lies: 1, seed: 5 }], cliff);
  assert.ok(stand.length === 20 && stand.some(({ x, size }) => Math.abs(x) < size / 2), 'some of them at its brink');
  const half = strewThings(houses.kitNew(), [{ kind: 'rock', count: 20, wide: 6, lies: 1, seed: 5 }], { groundAt: x => (x > 0 ? NaN : 0) });
  assert.ok(half.length > 0 && half.length < 20 && half.every(({ x }) => x < 0), 'none where there is no ground');
});

test('a stone takes moss on its upper side alone, and shingle lies flat', () => {
  const bare = builders('rock'),
    mossed = builders('rock');
  stone(bare, { wide: 2, stone: 0x808080, mottled: 0, seed: 4 });
  stone(mossed, { wide: 2, stone: 0x808080, mottled: 0, moss: 0x00ff00, mossy: 0.5, seed: 4 });
  const green = ({ c }, i) => c[i * 3 + 1] - c[i * 3];
  const taken = [0, 0]; // the corners that look up and have taken it, and those that look down
  for (let i = 0; i < mossed.rock.p.length / 3; i++)
    if (green(mossed.rock, i) - green(bare.rock, i) > 0.1) taken[mossed.rock.n[i * 3 + 1] > 0 ? 0 : 1]++;
  assert.ok(taken[0] > 30 && taken[1] < taken[0] / 20, taken.join(' up, down '));
  const none = builders('rock');
  stone(none, { wide: 2, stone: 0x808080, mottled: 0, moss: 0x00ff00, mossy: 0, seed: 4 });
  assert.deepEqual([...none.rock.c], [...bare.rock.c]);
  const high = [1, 0.4].map(tall => {
    const into = builders('rock');
    stones(into, { count: 1, least: 1, most: 1, tall, seed: 2 });
    const { min, max } = boxOf(into.rock);
    return max.y - min.y;
  });
  assert.ok(high[1] < high[0] * 0.75);
});

test('stones may lie on the ground their site knows, a fence has balls on its posts, and silk hangs where a bough forks', () => {
  const into = { ...builders('rock', 'stone'), groundAt: x => x / 2 };
  stones(into, { at: standing(40, 0, 0), wide: 6, count: 20, least: 0.3, most: 0.5, groundAt: true });
  assert.ok(boxOf(into.rock).min.y > 17 && boxOf(into.rock).max.y < 23);
  const [plain, balls] = [0, 0.4].map(knob => {
    const kit = houses.kitNew();
    railFence(houses.site(kit, { seed: 5 }), { long: 12, knob });
    return boxOf(kit.wood).max.y;
  });
  assert.ok(balls > plain + 0.15);
  const [bag, none] = [1, 0].map(odds => {
    const tree = builders('cloth');
    silkNest(tree, { long: 1, wide: 0.6, odds });
    return tree.cloth;
  });
  const size = boxOf(bag).getSize(new THREE.Vector3());
  assert.ok(size.z > 0.4 && size.z > size.x && none.count === 0);
});

test('crystals, shells, puddles and the bones of beasts are sound, and lie as they should', () => {
  const into = builders('cloth', 'glass', 'wall', 'wood');
  grownColumn(into, { high: 9, thick: 1, skin: 'glass', skinTone: [0.2, 0, 0], swellStuff: 'wall', swellTone: [0.5, 0, 0] });
  for (const name of ['cloth', 'glass', 'wall']) sound(into[name]);
  assert.ok(boxOf(into.cloth).max.y > 8.9);
  const shell = builders('cloth');
  fanShell(shell, { wide: 0.2 });
  const across = boxOf(shell.cloth).getSize(new THREE.Vector3());
  assert.ok(across.x > 0.12 && across.x < 0.26 && across.y < 0.12);
  const wet = builders('cloth');
  puddle(wet, { wide: 3, deep: 2, high: 0.02 });
  assert.ok(upward(wet.cloth) > 0.99);
  const pool = boxOf(wet.cloth);
  assert.ok(pool.max.y <= 0.021 && pool.min.y >= -1e-9 && pool.max.x < 2.2);
  const rolling = builders('cloth');
  puddle(rolling, { at: standing(20, 2, 0), wide: 3, deep: 2, high: 0.02, rings: 5, groundAt: x => x / 10 });
  const over = boxOf(rolling.cloth);
  assert.ok(over.max.y - over.min.y > 0.2 && over.min.y > 1.8, 'it follows the ground it lies on');
  const bones = new GB();
  beakedSkull(bones, shapes, { x: 0, y: 0, z: 0, yaw: 0.4, long: 1, tone: [0.5, 0.5, 0.4], dark: [0.1, 0.1, 0.1], groundAt: () => 0 });
  fingerBones(bones, shapes, { x: 3, z: 0, yaw: 0, long: 2, tone: [0.5, 0.5, 0.4], groundAt: () => 1 });
  sound(bones);
});

test('a yard has its pit, and a fence follows the ground it crosses', () => {
  const kit = houses.kitNew(),
    { top, solids } = soakingPit(houses.site(kit, { seed: 2 }), { high: 0.5, full: 0.2 });
  assert.ok(Math.abs(top.at.elements[13] - 0.3) < 1e-6 && solids.length === 1);
  const level = houses.kitNew(),
    sloped = houses.kitNew(),
    onSlope = kit => Object.assign(houses.site(kit, { seed: 1 }), { groundAt: x => 0.2 * x });
  railFence(onSlope(level), { long: 12, onGround: true });
  railFence(onSlope(sloped), { long: 12, onGround: true, follows: true });
  const rise = kit => boxOf(kit.wood).getSize(new THREE.Vector3()).y;
  assert.ok(rise(sloped) > rise(level) + 1, `${rise(sloped)} beside ${rise(level)}`);
});

test('a palisade is one plain wall a run from far off, and a net rack takes its weights', () => {
  const far = new GB(),
    near = new GB(),
    { solids } = buildLogPalisade(near, {
      shapes,
      far,
      points: [
        [0, 0],
        [20, 0],
        [20, 15],
      ],
      height: 4,
    });
  assert.equal(far.p.length / 9, solids.length * 12);
  assert.ok(boxOf(far).max.y >= 4 && near.p.length > far.p.length * 5);
  const rack = weights => {
    const B = houses.kitNew();
    propNetRack(B, mulberry32(4), { weights });
    return Object.values(B).reduce((sum, builder) => sum + (builder?.p?.length ?? 0), 0);
  };
  assert.notEqual(rack(0), rack(12));
});

test('a veil drifts about its place, along its line', () => {
  const thing = new THREE.Object3D();
  thing.position.set(4, 1, -2);
  const drift = veilDrift(thing, { angle: 0, far: 0.5, lift: 0.1 });
  let far = 0;
  for (let i = 0; i < 2000; i++) {
    drift(1 / 30);
    assert.ok(Math.abs(thing.position.x - 4) < 1e-9 && Math.abs(thing.position.y - 1) <= 0.1);
    far = Math.max(far, Math.abs(thing.position.z + 2));
  }
  assert.ok(far > 0.35 && far <= 0.5);
});

test('what a worker has planned is drawn in one mesh, each with its colour', () => {
  const { count, matrices } = planScatterInstances({ attempts: 40, maxPerBucket: 40, sample: i => [i, 2 * i], random: mulberry32(2) })
      .buckets[0],
    colours = new Float32Array(count * 3).fill(0.25),
    mesh = drawPlanned({ count, matrices, colours }, shapes.sph, new THREE.MeshBasicMaterial());
  assert.equal(mesh.count, count);
  assert.equal(mesh.instanceMatrix.array[12], matrices[12]);
  assert.equal(mesh.instanceColor.array[5], 0.25);
  assert.ok(mesh.boundingSphere.radius > 20);
});

test('a vessel with a course sails it among those that lie moored', async () => {
  const wood = { position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), index: new Uint32Array([0, 1, 2]) },
    way = course([
      [100, 0],
      [0, 100],
      [-100, 0],
      [0, -100],
    ]),
    sails = { x: 0, y: 0, z: 0, ry: 0, k: 1, len: 12, underway: true, course: { way, speed: 2, from: 0 } },
    land = new THREE.Group();
  const fleet = createMooredFleet({
    kit: { fleetShipParts: () => ({ wood }) },
    moorings: {
      moored: new Map([
        ['boat', { spec: { hull: 0x808080, deckTone: 0x808080, sail: null }, berths: [sails, { x: 5, y: 0, z: 0, ry: 0, k: 1, len: 12 }] }],
      ]),
    },
    materials: { wood: new THREE.MeshBasicMaterial(), glass: new THREE.MeshBasicMaterial() },
    near: 1e4,
  });
  await fleet.raise(land, () => 0.5);
  const placeAt = time => {
    fleet.update(time, 0, 0, false);
    const matrix = new THREE.Matrix4();
    land.children[0].getMatrixAt(0, matrix);
    return new THREE.Vector3().setFromMatrixPosition(matrix);
  };
  const [a, b] = [placeAt(0), placeAt(5)];
  assert.ok(Math.abs(a.x - 100) < 1 && Math.abs(a.distanceTo(b) - 10) < 0.6, `${a.distanceTo(b)} m in five seconds`);
  assert.ok(placeAt(way.length / 2).distanceTo(a) < 1, 'and comes round again');
  assert.equal(fleet.nearest(land, 95, 5).len, 12);
});

test('a kind of open country stands by its name', () => {
  const kit = houses.kitNew();
  standOnGround(kit, 'scrub', { long: 0.8 });
  sound(kit.wood);
});

test('cushions of moss lie in a mat or round a rim, low, on the ground', () => {
  const into = { cloth: new GB() },
    groundAt = x => 0.2 * x;
  mossCushions(into, { wide: 4, count: 8, ring: true, least: 0.5, most: 0.8, tall: 0.25, groundAt });
  const { position } = into.cloth.parts();
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = position.subarray(i, i + 3);
    assert.ok(Math.hypot(x, z) > 1.1 && Math.hypot(x, z) < 3.1, 'none in the middle of what they lie round');
    assert.ok(y - groundAt(x) < 0.25 && y - groundAt(x) > -0.06);
  }
});

test('a strewn stone told to lies with the slope, its front down the hill', () => {
  const kit = houses.kitNew(),
    row = { kind: 'boulder', wide: 20, count: 12, least: 1, most: 3, turned: 0, seed: 5 },
    land = { groundAt: x => 0.6 * x };
  for (const { yaw } of strewThings(kit, [{ ...row, lies: 1 }], land))
    assert.ok(Math.abs(yaw + Math.PI / 2) < 1e-6, 'towards -x, where the ground falls');
  const flat = strewThings(houses.kitNew(), [row], { groundAt: () => 0 }),
    level = strewThings(houses.kitNew(), [{ ...row, lies: 1 }], land);
  assert.deepEqual(
    level.map(({ x, z, size }) => [x, z, size]),
    flat.map(({ x, z, size }) => [x, z, size]),
    'each where it was',
  );
});
