import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { STREAM_BANKS, planStreamBanks } from '../geometry/land/stream-banks.js';
import { STREAM_BANK_COLOURS, meshStreamBanks } from '../rendering/water/stream-banks.js';
import { SPRING_HEAD, planSprings } from '../geometry/land/stream-springs.js';
import { meshSprings } from '../rendering/water/stream-springs.js';
import { SHORE_REEDS, planShoreReeds } from '../geometry/plants/shore-reeds.js';
import { createNoise } from '../math/numbers/noise.js';
import { mulberry32 } from '../math/numbers/random.js';

// A valley running along z: the ground rises away from the stream at x = 0, the water at `level`.
const valley = level => (x, z) => level - 2 + Math.abs(x) * 0.25;
// A river's line down the valley, with its bed falling `fall` metres over its length, or none (an outflow).
function river(fall, level, width = 6) {
  const fine = Array.from({ length: 60 }, (_, i) => [Math.sin(i * 0.3) * 2, i * 3]),
    n = fine.length;
  const bed = fall ? Float32Array.from({ length: n }, (_, i) => level + fall * (1 - i / (n - 1))) : undefined,
    water = bed ? bed.map(h => h + 0.4) : undefined;
  return { fine, bed, level: water, w: width };
}

test('a torrent carries boulders in its water and at its edges, a quiet reach stones along its margins', () => {
  const level = 10,
    torrent = river(12, level),
    quiet = river(0.3, level),
    plan = planStreamBanks({ rivers: [torrent, quiet], waterLevel: 0, ground: valley(level), random: mulberry32(3) });
  assert.equal(plan.length, 2);
  const count = ({ stones }) => stones.length / 9;
  assert.ok(count(plan[0]) > 30, 'boulders down the torrent');
  assert.ok(count(plan[1]) > 0 && count(plan[1]) < count(plan[0]), 'a few stones along the quiet reach');
  assert.equal(plan[0].logs.length, 0, 'no driftwood in the mountains');
  for (const { stones } of plan)
    for (let i = 0; i < stones.length; i += 9) {
      const [x, y, z, size, turn, tilt, wet, shade, tall] = stones.slice(i, i + 9);
      assert.ok(
        STREAM_BANKS.margin.small <= size && size <= STREAM_BANKS.boulders.large + 1e-9,
        'a margin stone at the least, a boulder at the most',
      );
      assert.ok(y - valley(level)(x, z) <= size * STREAM_BANKS.afloat + 1e-9 && y - valley(level)(x, z) >= -size);
      assert.ok(wet === 0.5 || wet === 1 || wet === 0.7 || wet === 0.75);
      assert.ok(shade >= 0.8 && shade <= 1.2 && tall >= 0.6 && tall <= 0.9);
      assert.ok(Math.abs(x) < 14 && z > -10 && z < 190, 'near the line, along it');
    }
  // the plan reads only its stream: the same seed plans the same stones
  const again = planStreamBanks({ rivers: [torrent, quiet], waterLevel: 0, ground: valley(level), random: mulberry32(3) });
  assert.deepEqual(again, plan);
  // a river without a line has nothing, and one whose last reach lies under the water's level lays no stone there
  const none = planStreamBanks({ rivers: [{}], waterLevel: 0, ground: valley(level), random: mulberry32(3) });
  assert.deepEqual(none, [{ stones: [], logs: [] }]);
});

test('an outflow lays shingle bars on the bends of its line, with driftwood stranded on them', () => {
  const outflow = { fine: Array.from({ length: 600 }, (_, i) => [Math.sin(i * 0.12) * 40, i * 2]), w: 20 },
    plan = planStreamBanks({ rivers: [outflow], waterLevel: 10, ground: valley(10), random: mulberry32(5) }),
    { stones, logs } = plan[0];
  assert.ok(stones.length / 9 > 400, 'shingle down the outflow');
  assert.ok(logs.length / 7 >= 1, 'driftwood on the bars');
  for (let i = 0; i < logs.length; i += 7) {
    const [x, y, z, length, turn, thick, shade] = logs.slice(i, i + 7);
    assert.ok(y === 10.1 && length >= 2.6 && length <= 5.2 && thick >= 0.12 && thick <= 0.22 && shade >= 0.85 && shade <= 1.15);
    assert.ok(Math.abs(x) < 60, 'on a bar beside the line');
  }
});

test('the banks are drawn as copies of one rock and one trunk, tinted from dry to wet', () => {
  const rock = new THREE.IcosahedronGeometry(0.5, 0),
    cylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
    parent = new THREE.Group(),
    material = new THREE.MeshStandardMaterial(),
    plan = [
      { stones: [1, 2, 3, 0.5, 0.4, 0.2, 0.25, 0.9, 0.7, -1, 2, 4, 0.3, 1, -0.1, 1, 1.1, 0.9], logs: [5, 10.1, 6, 4, 0.3, 0.15, 0.95] },
      { stones: [], logs: [] },
    ];
  meshStreamBanks({ plans: plan, stone: { geometry: rock, material }, log: { geometry: cylinder, material }, parent });
  assert.equal(parent.children.length, 2, 'nothing for the river with nothing');
  const [mesh, wood] = parent.children;
  assert.equal(mesh.count, 2);
  assert.equal(wood.count, 1);
  assert.ok(
    mesh !== wood && mesh.geometry !== wood.geometry && mesh.geometry.attributes.position === rock.attributes.position,
    'each its own view over the rock',
  );
  assert.ok(mesh.castShadow && mesh.receiveShadow && !mesh.matrixAutoUpdate && mesh.boundingSphere);
  const { wet, dry, driftwood } = STREAM_BANK_COLOURS;
  const expected = (a, b, t, k) => Math.fround((a + (b - a) * t) * k);
  assert.deepEqual(
    [0, 1, 2].map(c => mesh.instanceColor.array[c]),
    [0, 1, 2].map(c => expected(dry[c], wet[c], 0.25, 0.9)),
  );
  assert.deepEqual(
    [0, 1, 2].map(c => wood.instanceColor.array[c]),
    [0, 1, 2].map(c => Math.fround(driftwood[c] * 0.95)),
  );
  // a stone stands 1.25 times as long as it is across and 0.7 to 0.9 times as tall
  const scale = new THREE.Vector3().setFromMatrixScale(new THREE.Matrix4().fromArray(mesh.instanceMatrix.array, 16));
  assert.ok(Math.abs(scale.x - 0.3 * 1.25) < 1e-6 && Math.abs(scale.y - 0.3 * 0.9) < 1e-6 && Math.abs(scale.z - 0.3) < 1e-6);
});

test('reeds stand where the shore is low and gentle, and along a slow reach in beds', () => {
  // the ground rises from the water at x = 0; the shore is sheltered and shallow only for x < 30
  const waterLevel = 0,
    ground = (x, z) => x * 0.1,
    shore = (x, z, slope, out) => out.fill(x < 30 ? 1 : 0),
    line = Array.from({ length: 120 }, (_, p) => [0, p * 2]);
  const beds = planShoreReeds({
    lattice: { from: [-60, -40], to: [60, 40], step: 2.2 },
    waterLevel,
    ground,
    slope: () => 0,
    road: () => 99,
    clear: () => true,
    shore,
    reach: { line },
    noise: (x, z, seed) => (x + z + seed) % 1,
    random: mulberry32(9),
  });
  const clumps = [...beds.values()].flat();
  assert.ok(clumps.length > 100, 'clumps over the shore and along the reach');
  for (const [x, y, z, size, turn, shade] of clumps) {
    assert.ok(
      (ground(x, z) >= waterLevel + SHORE_REEDS.depth[0] - 1e-9 && ground(x, z) <= waterLevel + SHORE_REEDS.depth[1] + 1e-9) ||
        Math.abs(x) < 1,
      "at the water's edge",
    );
    assert.ok(y === ground(x, z) - 0.05);
    assert.ok(SHORE_REEDS.size[0] <= size && size <= SHORE_REEDS.size[1] && shade >= 0.77 && shade <= 1.12);
  }
  // the cells are the lattice's, 16 points to a side
  for (const key of beds.keys()) assert.match(key, /^-?\d+:-?\d+$/);
  // kept off by the caller: a town leaves nothing
  const town = planShoreReeds({
    lattice: { from: [-60, -40], to: [60, 40], step: 2.2 },
    waterLevel,
    ground,
    slope: () => 0,
    road: () => 0,
    clear: () => false,
    shore,
    reach: { line },
    noise: () => 0.5,
    random: mulberry32(9),
  });
  assert.equal([...town.values()].flat().length, 0);
});

test('springs plan cleft rocks on steep hillsides, boulder rings on gentle ground, and soaked ground sheets', () => {
  const { vnoise } = createNoise(13);
  const stream = {
    fine: Array.from({ length: 30 }, (_, i) => [0, i * 2.5]),
    level: Float32Array.from({ length: 30 }, (_, i) => 20 - i * 0.2),
    w: 6,
  };
  const outflow = { fine: stream.fine, w: 12 }; // no `level`: skipped by planSprings
  const steepGround = (x, z) => (z < 0 ? -z * 0.6 : 0);
  const gentleGround = () => 10;

  const steepPlans = planSprings({ rivers: [stream, outflow], ground: steepGround, noise: vnoise, random: mulberry32(7) });
  assert.equal(steepPlans.length, 1, 'rivers without level are skipped');
  assert.equal(steepPlans[0].frame.steep, true);
  // 5 cleft slabs + 6 flanking boulders + 9 pool stones + 54 strewn stones = 74 rocks
  assert.equal(steepPlans[0].rocks.length / 13, 74);

  const gentlePlans = planSprings({ rivers: [stream], ground: gentleGround, noise: vnoise, random: mulberry32(7) });
  assert.equal(gentlePlans[0].frame.steep, false);
  // 9 inner ring + 6 outer rank + 9 pool stones + 54 strewn stones = 78 rocks
  assert.equal(gentlePlans[0].rocks.length / 13, 78);

  const { position, normal, color, index } = gentlePlans[0].wetGround;
  const cols = Math.round((SPRING_HEAD.wet.half * 2) / SPRING_HEAD.wet.step) + 1;
  assert.equal(position.length % (cols * 3), 0);
  assert.equal(normal.length, position.length);
  assert.equal(color.length, (position.length / 3) * 4);
  assert.ok(index.length > 0 && index.length % 6 === 0);
  // Every vertex lifts by SPRING_HEAD.wet.lift over gentleGround (10 m).
  for (let i = 1; i < position.length; i += 3) assert.ok(Math.abs(position[i] - (10 + SPRING_HEAD.wet.lift)) < 1e-5);

  const parent = new THREE.Group();
  const { wetMeshes, rockMeshes } = meshSprings({ plans: [...steepPlans, ...gentlePlans], parent });
  assert.equal(wetMeshes.length, 2);
  assert.equal(rockMeshes.length, 2);
  assert.equal(parent.children.length, 4);
  assert.equal(wetMeshes[0].renderOrder, 3);
  assert.equal(wetMeshes[0].receiveShadow, true);
  assert.equal(wetMeshes[0].matrixAutoUpdate, false);
  assert.equal(wetMeshes[0].geometry.attributes.color.itemSize, 4);
  assert.ok(rockMeshes[0].geometry.attributes.position.count > 0);
});
