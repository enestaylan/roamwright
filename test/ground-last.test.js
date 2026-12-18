import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder.js';
import { craterDip } from '../geometry/crater-profile.js';
import {
  GROUND_PATCH_DEFAULTS,
  GROUND_PATCH_KINDS,
  buildDrapePebbleGeometry,
  createGroundPatchData,
  drapeGroundPatch,
  shoreBandPatch,
} from '../geometry/ground-drape.js';
import { DEFAULT_DRIFT_SCALE, DEFAULT_FLOWER_DRIFTS, FLOWER_KINDS, createFlowerDrift } from '../geometry/plant-tuft.js';
import { HALL_OLD_STONE_TONE, HALL_STONE_TONE, HALL_WALL_THICKNESS, createStoneHalls } from '../geometry/room-halls.js';
import { createRubbleStone } from '../geometry/ruins-rubble.js';
import { TREE_GROVE, planTreeGrove } from '../geometry/scatter-instances.js';
import { createNoise } from '../math/noise.js';
import { createHash, mulberry32 } from '../math/random.js';
import { GROUND_DRAPE_FRAGMENT, createGroundDrape, createGroundDrapeMaterial } from '../rendering/ground-drape.js';
import { scatterTreeGrove } from '../rendering/scatter-instances.js';
import { createSetFrame } from '../runtime/lazy-sets.js';

test('createStoneHalls builds coursed walls, doorways, flags, ceilings, barrel vaults, octagons and corbel roofs', () => {
  const halls = createStoneHalls({ hash: createHash(19) });
  assert.equal(HALL_WALL_THICKNESS, 0.8);
  assert.equal(typeof HALL_STONE_TONE, 'number');
  assert.equal(typeof HALL_OLD_STONE_TONE, 'number');

  const K = { B: { stone: new GB() }, solid: [], O: { x: 100, z: -50 } };
  halls.wall(K, [-8, -4], [8, -4], 0, 3.6, [{ at: 8, w: 1.8, h: 2.3 }]);
  assert.equal(K.solid.length, 2, 'doorway splits wall collider into two segments');
  assert.ok(K.B.stone.p.length > 0);

  // Calling wall without K.solid or K.O does not throw.
  const bare = { B: { stone: new GB() } };
  halls.wall(bare, [0, 0], [4, 0], 0, 2.5);
  assert.ok(bare.B.stone.p.length > 0);

  let skipped = 0;
  halls.flags(K, -8, 8, -4, 4, 0, 1, HALL_STONE_TONE, (x, z) => {
    const hole = Math.hypot(x, z) < 1.5;
    if (hole) skipped++;
    return hole;
  });
  assert.ok(skipped > 0, 'skip predicate omits flags inside cutout');

  const cBefore = K.B.stone.p.length;
  halls.slabCeiling(K, -8, 8, -4, 4, 3.6);
  halls.slabCeiling(K, -2, 2, -6, 6, 3.4);
  assert.ok(K.B.stone.p.length > cBefore);

  const vBefore = K.B.stone.p.length;
  halls.barrelVault(K, -8, 8, -4, 4, 3.2, 2.0);
  assert.ok(K.B.stone.p.length > vBefore);

  const oBefore = K.solid.length;
  halls.octagonWalls(K, { x: -24, z: 0 }, 6, -4, 4.0, { 0: { w: 2.0, h: 2.5 } });
  assert.equal(K.solid.length - oBefore, 9, '7 solid sides + 2 segments around 1 doorway');

  const rBefore = K.B.stone.p.length;
  halls.corbelRoof(K, { x: -24, z: 0 }, 6, 0);
  assert.ok(K.B.stone.p.length > rBefore);
});

test('planTreeGrove and scatterTreeGrove tile trees into two-LOD stands with colliders and clean disposal', () => {
  const plan = planTreeGrove({
    origin: { x: 200, z: -100 },
    ground: (x, z) => 3 + 0.02 * x - 0.01 * z,
    random: mulberry32(42),
    x: 0,
    z: 0,
    rx: 120,
    rz: 120,
    count: 60,
    clear: (px, pz) => Math.hypot(px, pz) < 25,
  });
  assert.ok(plan.total > 30 && plan.total < 60, 'clear predicate skips central clearing');
  assert.equal(plan.solids.length, plan.total);
  assert.ok(plan.squares.length >= 4, 'grove spans multiple grid tiles');
  for (const s of plan.solids) {
    assert.ok(Math.hypot(s.x - 200, s.z + 100) >= 25 - 1e-6);
    assert.ok(s.r > 0);
  }

  const group = new THREE.Group();
  const solid = [];
  const grove = scatterTreeGrove({
    parent: group,
    seed: 11,
    random: mulberry32(11),
    x: 0,
    z: 0,
    rx: 90,
    rz: 90,
    count: 24,
    solid,
  });
  assert.equal(group.children.length, grove.lods.length);
  assert.ok(grove.lods.length >= 2);
  assert.equal(solid.length, grove.total);
  for (const lod of grove.lods) {
    assert.equal(lod.levels.length, 2);
    assert.equal(lod.levels[0].distance, 0);
    assert.equal(lod.levels[1].distance, TREE_GROVE.nearDistance);
    assert.equal(lod.levels[0].object.count, lod.levels[1].object.count);
  }
  grove.dispose();
  assert.equal(group.children.length, 0);
});

test('ground-drape builds all patch kinds, scatters pebbles, yields asynchronously and compiles shader cleanly', async () => {
  const noise = createNoise(7);
  const at = { x0: 10, z0: -20, Y: (x, z) => 2 + 0.3 * Math.sin(x * 0.05) + 0.2 * Math.cos(z * 0.05) };
  const data = createGroundPatchData();
  let breaths = 0;
  const rng = mulberry32(101);
  await drapeGroundPatch(data, at, rng, 0, 0, 22, 6, [0.4, 0.34, 0.26], {
    kind: 'trodden',
    fbm: noise.fbm,
    breathe: async () => {
      breaths++;
    },
  });
  await drapeGroundPatch(data, at, rng, 18, 12, 10, 9, [0.58, 0.52, 0.4], { kind: 'cracked', fbm: noise.fbm });
  await drapeGroundPatch(data, at, rng, -12, 8, 4, 4, [0.22, 0.05, 0.04], { kind: 'stain', fbm: noise.fbm });
  await drapeGroundPatch(data, at, rng, -16, -18, 12, 10, [0.16, 0.13, 0.09], { kind: 'litter', fbm: noise.fbm });
  assert.ok(breaths >= 1);
  assert.equal(GROUND_PATCH_KINDS.litter, 3);
  assert.ok(GROUND_PATCH_DEFAULTS.bitsMost > 0);
  assert.ok(data.pos.length > 0 && data.index.length > 0);
  assert.equal(data.colours.length / 4, data.pos.length / 3);
  assert.equal(data.looks.length / 4, data.pos.length / 3);
  assert.ok(data.bits.length > 0 && data.bits.length % 8 === 0);

  const pebble = buildDrapePebbleGeometry(noise.fbm);
  assert.ok(pebble.attributes.position.count > 0);
  assert.ok(pebble.attributes.normal.count === pebble.attributes.position.count);
  assert.ok(pebble.attributes.color.count === pebble.attributes.position.count);

  // a lean lit switch adopts the patches' material once, when it is first made
  const adopted = [],
    leanKit = createGroundDrape({ fbm: noise.fbm, leanLit: { adopt: m => (adopted.push(m), m) } });
  assert.equal(leanKit.patchSurface(), leanKit.patchSurface());
  assert.deepEqual(adopted, [leanKit.patchSurface()]);

  const drapeKit = createGroundDrape({ fbm: noise.fbm });
  const patches = drapeKit.groundPatches();
  await drapeKit.drape(patches, at, mulberry32(102), 0, 0, 14, 10, [0.4, 0.35, 0.28], 0.04, 0.12, 'trodden');
  const parent = new THREE.Group();
  patches.mesh(parent);
  assert.equal(parent.children.length, 2);
  assert.equal(parent.children[0].renderOrder, 2);
  assert.equal(parent.children[1].renderOrder, 3);
  // the patches are transparent and write no depth; the stones are solid (no transparent program of their own) and every
  // gathering's stones share one material
  assert.equal(parent.children[0].material.transparent, true);
  assert.equal(parent.children[0].material.depthWrite, false);
  assert.equal(parent.children[1].material.transparent, false);
  assert.equal(patches.mesh(new THREE.Group()).bits.material, parent.children[1].material);

  // a trodden patch with no prints is written as lying out past its packed middle, its kind code and the shader as ever
  const printed = createGroundPatchData(),
    bare = createGroundPatchData();
  await drapeGroundPatch(printed, at, mulberry32(5), 0, 0, 6, 5, [0.4, 0.34, 0.26], { fbm: noise.fbm });
  await drapeGroundPatch(bare, at, mulberry32(5), 0, 0, 6, 5, [0.4, 0.34, 0.26], { fbm: noise.fbm, shape: { prints: 0 } });
  assert.equal(printed.looks[0], 0);
  assert.equal(printed.looks[1], 0);
  assert.ok(bare.looks.every((v, i) => (i % 4 === 0 ? v === 0 : i % 4 !== 1 || v >= 0.8)));
  assert.deepEqual(bare.pos, printed.pos);
  assert.deepEqual(bare.colours, printed.colours);
  const stained = createGroundPatchData();
  await drapeGroundPatch(stained, at, mulberry32(5), 0, 0, 4, 4, [0.2, 0.1, 0.1], { kind: 'stain', fbm: noise.fbm, shape: { prints: 0 } });
  assert.equal(stained.looks[0], GROUND_PATCH_KINDS.stain);
  assert.equal(stained.looks[1], 0);

  // a wide ground's drape in coarser steps: fewer rings and rim vertices, the same patch
  const fine = drapeKit.groundPatches(),
    coarse = drapeKit.groundPatches();
  await drapeKit.drape(fine, at, mulberry32(103), 0, 0, 120, 80, [0.4, 0.35, 0.28], 0.04, 0.12, 'stain');
  await drapeKit.drapeShaped({ ringStep: 7, segmentStep: 10 })(
    coarse,
    at,
    mulberry32(103),
    0,
    0,
    120,
    80,
    [0.4, 0.35, 0.28],
    0.04,
    0.12,
    'stain',
  );
  assert.equal(fine.pos.length / 3, 1 + 35 * 151);
  assert.equal(coarse.pos.length / 3, 1 + 18 * 76);
  assert.equal(patches.mesh(new THREE.Group()).bits.count, patches.bits.length / 8);

  const mat = createGroundDrapeMaterial();
  const sh = {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}',
    fragmentShader:
      '#include <common>\nvoid main() {\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n#include <emissivemap_fragment>\n}',
  };
  mat.onBeforeCompile(sh);
  assert.ok(sh.vertexShader.includes('attribute vec4 aLook;'));
  assert.ok(sh.fragmentShader.includes(GROUND_DRAPE_FRAGMENT));
  assert.ok(sh.uniforms.uGrain.value.isTexture);
  assert.equal(mat.customProgramCacheKey(), 'ground-patch');
});

test('createSetFrame anchors ground sampling, colliders, kit builds and optional rock finalisation', () => {
  const meshed = [];
  const rocks = [];
  const solids = [];
  const space = { id: 'courtyard', group: { name: 'main-group' }, ground: (x, z) => 5 + x * 0.1 - z * 0.05 };
  const frame = createSetFrame({
    space,
    origin: { x: 40, z: -20 },
    baseSeed: 1000,
    seed: 9,
    createKit: () => ({ stone: [] }),
    createRock: () => ({ ox: 0, oz: 0, p: [1, 2, 3] }),
    placeKit: (kit, x, y, z, yaw, plain, parts, rng) => {
      kit.stone.push([x, y, z, yaw, plain, rng()]);
      parts(kit, rng);
    },
    meshKit: (kit, group) => meshed.push([group.name, kit.stone.length]),
    meshRock: (rock, group) => rocks.push([group.name, rock.ox, rock.oz]),
    addSolids: (sp, list) => solids.push([sp.id, list.length]),
  });
  assert.equal(frame.Y(10, 0), space.ground(50, -20));
  frame.block({ x: 3, z: -2, hx: 1, hz: 1 });
  assert.deepEqual(frame.solid[0], { x: 43, z: -22, hx: 1, hz: 1 });
  frame.build((kit, rng) => kit.stone.push(rng()));
  frame.finish();
  frame.finish({ name: 'other' }, false);
  assert.deepEqual(meshed, [
    ['main-group', 2],
    ['other', 2],
  ]);
  assert.deepEqual(rocks, [
    ['main-group', 40, -20],
    ['other', 40, -20],
  ]);
  assert.deepEqual(solids, [['courtyard', 1]]);
});

test('createRubbleStone and zero-three craterDip produce valid geometry and impact profile', () => {
  const src = readFileSync(new URL('../geometry/crater-profile.js', import.meta.url), 'utf8');
  assert.ok(!src.includes("from 'three'"), 'crater-profile.js must stay free of Three.js for worker bundles');

  const stone = createRubbleStone({ hash: createHash(31) });
  const pos = stone.attributes.position.array;
  assert.ok(pos.length > 0);
  for (let i = 0; i < pos.length; i++) assert.ok(Number.isFinite(pos[i]));
  assert.equal(stone.attributes.normal.count, stone.attributes.position.count);

  const noise = createNoise(5);
  const crater = { x: 10, z: -20, r: 8, deep: 2.0 };
  const center = craterDip(crater, 0, 0, noise.vnoise);
  const rim = craterDip(crater, crater.r * 1.05, 0, noise.vnoise);
  const far = craterDip(crater, crater.r * 4, 0, noise.vnoise);
  assert.ok(center < -1.8, `expected deep crater centre, got ${center}`);
  assert.ok(rim > 0.2, `expected raised crater lip, got ${rim}`);
  assert.ok(Math.abs(far) < 1e-4, `expected negligible displacement far from crater, got ${far}`);
});

test('createFlowerDrift samples species drift density and encodes aFlower attributes without allocating', () => {
  assert.equal(DEFAULT_DRIFT_SCALE, 1 / 30);
  assert.ok(DEFAULT_FLOWER_DRIFTS.poppy.share > 0);
  const noise = createNoise(13);
  const { driftOf, pickFlower } = createFlowerDrift({ vnoise: noise.vnoise });
  assert.equal(driftOf('unknown_flower', 10, 20), 0);
  assert.equal(pickFlower(null, 10, 20, 0.1), 0);
  assert.equal(pickFlower([], 10, 20, 0.1), 0);

  const allKinds = Object.keys(DEFAULT_FLOWER_DRIFTS);
  const seen = new Set();
  for (let x = -200; x <= 200; x += 11) {
    for (let z = -200; z <= 200; z += 13) {
      for (const k of allKinds) {
        const d = driftOf(k, x, z);
        assert.ok(d >= 0 && d <= DEFAULT_FLOWER_DRIFTS[k].share + 1e-12);
      }
      const code = pickFlower(allKinds, x, z, 0.05);
      if (code > 0) {
        const kindIdx = Math.floor(code / 4);
        const heads = code % 4;
        assert.ok(heads >= 1 && heads <= 3);
        seen.add(kindIdx);
      }
    }
  }
  assert.ok(seen.has(FLOWER_KINDS.poppy) && seen.size >= 4, 'multiple wildflower species appear across drifts');
});

test('createGroundDrape.groundPatches().meshPaced yields and produces identical geometry and bit instances to mesh', async () => {
  const { groundPatches, drape } = createGroundDrape();
  const at = { x0: 0, z0: 0, Y: (x, z) => 0.01 * (x + z) };
  const a = groundPatches();
  const b = groundPatches();
  await drape(a, at, mulberry32(42), 0, 0, 40, 30, [0.5, 0.4, 0.3], 0.04, 0.12, 'trodden');
  let drapeBreaths = 0;
  await drape(b, at, mulberry32(42), 0, 0, 40, 30, [0.5, 0.4, 0.3], 0.04, 0.12, 'trodden', async () => {
    drapeBreaths++;
  });
  assert.ok(drapeBreaths > 0, 'drape yields across rings and bit scatter');
  assert.deepEqual(b.pos, a.pos);
  assert.deepEqual(b.bits, a.bits);
  const g1 = new THREE.Group();
  const g2 = new THREE.Group();
  const m1 = a.mesh(g1);
  let meshBreaths = 0;
  const m2 = await b.meshPaced(g2, async () => {
    meshBreaths++;
  });
  assert.ok(meshBreaths >= 2, 'meshPaced yields between mesh and bit instances');
  assert.equal(m2.bits.count, m1.bits.count);
  assert.deepEqual([...m2.bits.instanceMatrix.array], [...m1.bits.instanceMatrix.array]);
  assert.deepEqual([...m2.bits.instanceColor.array], [...m1.bits.instanceColor.array]);
});

test('a shore band soaks the ground along a waterline, whole at the water and thinning up the band, laid over the level', () => {
  // a shore rising east: 7 m at the first column, 0.2 m a column; the water stands at 8 m
  const grid = { x0: 40, z0: -10, cols: 11, rows: 5, step: 2, level: 8 },
    heights = Float32Array.from({ length: 55 }, (_, k) => 7 + 0.2 * (k % 11));
  const patches = createGroundPatchData(),
    laid = shoreBandPatch(patches, { ...grid, level: 8 }, heights, { col: [0.1, 0.08, 0.06] });
  assert.equal(laid, 2 * 4 * 4, 'the four columns of cells the band crosses, on every row');
  assert.equal(patches.pos.length / 3, 5 * 5, 'a point laid once, the five columns the band touches');
  // the vertex laid at column i, row j
  const at = (i, j) => patches.pos.findIndex((v, k) => k % 3 === 0 && v === 40 + i * 2 && patches.pos[k + 2] === -10 + j * 2) / 3;
  for (const k of [at(4, 0), at(5, 3)]) {
    assert.equal(patches.colours[k * 4 + 3], 1, 'whole at the waterline and under it');
    assert.equal(patches.looks[k * 4], GROUND_PATCH_KINDS.stain);
    assert.equal(patches.looks[k * 4 + 1], 0, 'glossiest there');
  }
  assert.ok(Math.abs(patches.pos[at(5, 0) * 3 + 1] - 0.03) < 1e-9, 'at the level, a lift over it');
  assert.ok(Math.abs(patches.pos[at(4, 2) * 3 + 1] - (-0.2 + 0.03)) < 1e-6, 'heights written over the level');
  assert.equal(patches.colours[at(6, 1) * 4 + 3], 1, 'whole up to 0.45 of the rise');
  assert.ok(Math.abs(patches.colours[at(7, 1) * 4 + 3] - 0.301) < 0.002, 'then thinning out');
  assert.equal(patches.colours[at(8, 1) * 4 + 3], 0, 'nothing at the rise');
  assert.deepEqual(patches.colours.slice(0, 3), [0.1, 0.08, 0.06], 'the colour it was given');
  const [a, b, c] = patches.index;
  assert.equal(a, at(4, 0), 'the cell under its first triangle is the band’s first');
  const pa = patches.pos.slice(a * 3, a * 3 + 3),
    pb = patches.pos.slice(b * 3, b * 3 + 3),
    pc = patches.pos.slice(c * 3, c * 3 + 3);
  const u = pb.map((v, k) => v - pa[k]),
    v = pc.map((v, k) => v - pa[k]);
  assert.ok(u[2] * v[0] - u[0] * v[2] > 0, 'wound to face up');
  assert.equal(patches.bits.length, 0, 'nothing loose on it');
  assert.equal(
    shoreBandPatch(
      createGroundPatchData(),
      grid,
      Float32Array.from({ length: 55 }, () => 2),
    ),
    0,
    'no shore where nothing crosses the level',
  );
});
