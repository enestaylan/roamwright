import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder/builder.js';
import { buildHillRuin, HILL_RUIN } from '../geometry/towns/ruins-hill.js';
import { buildMoundRuins, buildMoundWalls, createMoundRuins, MOUND_RUINS } from '../geometry/towns/ruins-mound.js';
import { buildRubbleHeap, scatterRubble } from '../geometry/towns/ruins-rubble.js';
import { beddedOutcrop } from '../geometry/land/bedded-outcrop.js';
import { createRockShapes, flatQuad, jointed } from '../geometry/land/strata-rocks.js';
import { wornStone } from '../geometry/land/worn-stone.js';
import {
  avenueBoleRadius,
  buildAvenueCedar,
  buildFarRoadPaving,
  buildRoadArch,
  buildRoadMilestones,
  buildRoadPaving,
  planRoadAvenue,
  roadLine,
} from '../geometry/towns/paved-road.js';
import { createPavedGroundMaterial, PAVED_GROUND_LIMITS } from '../rendering/land/paved-ground.js';
import { layPavedRoad } from '../rendering/towns/paved-road.js';
import { createNoise } from '../math/numbers/noise.js';
import { mulberry32 } from '../math/numbers/random.js';

const { vnoise } = createNoise(42);
const rollingGround = (x, z) => 2.5 + 0.8 * Math.sin(x * 0.03) * Math.cos(z * 0.03);

test('buildHillRuin populates stone, rock, scree, hollows and colliders while respecting clearings', () => {
  const solids = [];
  const kit = {
    hill: { u: 0, v: 60, r: 50, clear: [[0, 60, 12]] },
    stone: new GB(),
    rock: new GB(),
    orders: [],
    Y: (u, v) => rollingGround(u, -v),
    G: (u, v) => rollingGround(u, -v),
    solid: (u, v, hx, hz) => solids.push([u, v, hx, hz]),
  };
  buildHillRuin(kit, mulberry32(19));
  assert.ok(kit.stone.count > 0, 'stone masonry emitted');
  assert.ok(kit.rock.count > 0, 'rock boulders emitted');
  assert.equal(kit.orders.length, 3, 'scree + hollow ground + hollow water orders');
  assert.equal(kit.orders[0].seen.range, 50 + HILL_RUIN.screeSeen);
  assert.ok(solids.length > 0, 'colliders recorded for walls, towers and sinkholes');

  const clearSolids = [];
  buildHillRuin(
    {
      hill: { u: 0, v: 60, r: 50, clear: [[0, 60, 18]] },
      stone: new GB(),
      rock: new GB(),
      orders: [],
      Y: (u, v) => rollingGround(u, -v),
      G: (u, v) => rollingGround(u, -v),
      solid: (u, v) => clearSolids.push([u, v]),
    },
    mulberry32(19),
    { shape: { rooms: 0 } },
  );
  assert.ok(clearSolids.length > 0, 'towers and sinkholes emit colliders');
  for (const [u, v] of clearSolids) {
    assert.ok(Math.hypot(u - 0, v - 60) >= 18, 'tower and sinkhole spots stay outside clearing');
  }
});

test('mound ruins produce deterministic near and far meshes and honor cache isolation', () => {
  const mound = { x: 40, z: -30, r: 90, h: 16 };
  const ground = (x, z) => {
    const d = Math.hypot(x - mound.x, z - mound.z);
    return d < mound.r ? mound.h * Math.max(0, 1 - (d / mound.r) ** 3) : 0;
  };
  const nearA = buildMoundRuins(mound, 5101, false, ground, { noise: vnoise });
  const nearB = buildMoundRuins(mound, 5101, false, ground, { noise: vnoise });
  const far = buildMoundRuins(mound, 5101, true, ground, { noise: vnoise });
  assert.deepEqual(nearA.walls.position, nearB.walls.position);
  assert.deepEqual(nearA.sherds.position, nearB.sherds.position);
  assert.ok(nearA.walls.position.length > far.walls.position.length, 'far walls have fewer vertices than near');
  assert.equal(far.sherds, null, 'far LOD omits sherds');

  const factory = createMoundRuins({ noise: vnoise, ground });
  const viaFactory = factory.moundRuins(mound, 5101, false);
  assert.deepEqual(viaFactory.walls.position, nearA.walls.position);
  assert.ok(MOUND_RUINS.profile.length > MOUND_RUINS.farProfile.length);
  const flatWalls = buildMoundWalls(mound, 9, false, () => 0, { noise: vnoise });
  assert.ok(flatWalls.index.length > 0);
});

test('rubble heaps and scatters emit non-empty grounded geometry and respect dressed share', () => {
  const bHeap = new GB();
  buildRubbleHeap(bHeap, mulberry32(7), { x: 2, z: -3, radius: 4, count: 16, ground: rollingGround });
  assert.ok(bHeap.count > 0);

  const bScree = new GB();
  const bDressed = new GB();
  scatterRubble(bScree, mulberry32(11), { x: 0, z: 0, radius: 5, count: 12, ground: rollingGround, dressed: 0 });
  scatterRubble(bDressed, mulberry32(11), { x: 0, z: 0, radius: 5, count: 12, ground: rollingGround, dressed: 1 });
  assert.ok(bScree.count > 0 && bDressed.count > 0);
  assert.notEqual(bScree.count, bDressed.count, 'dressed=1 emits boxes (36 verts) instead of rock lumps');
});

test('strata rocks and bedded outcrops build near and far geometries with grey tintable vertex colours', () => {
  assert.equal(jointed(0, 4), 0);
  assert.equal(jointed(0.5, 4), 0.5);
  const quadB = new GB();
  flatQuad(quadB, [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0.5, 0.5, 0.5], [1, 1, 1]);
  assert.equal(quadB.count, 18);

  const lib = createRockShapes();
  assert.equal(lib.stones.length, 4);
  assert.equal(lib.farStones.length, 4);
  assert.ok(lib.stones[0].attributes.position.count > lib.farStones[0].attributes.position.count);
  assert.ok(lib.stones[0].attributes.color.array.every(shade => shade > 0.6 && shade < 1.4));

  const nearOutcrops = lib.outcropShapes();
  const farOutcrops = lib.farOutcropShapes();
  assert.equal(nearOutcrops.length, 3);
  assert.equal(farOutcrops.length, 3);
  assert.ok(nearOutcrops[0].attributes.position.count > farOutcrops[0].attributes.position.count);

  const singleStone = wornStone(1, 7, { square: 2.5, long: 1, high: 0.7, deep: 0.8, wander: 0.12 });
  assert.ok(singleStone.attributes.position.count > 0);
  const singleOutcrop = beddedOutcrop(11);
  assert.ok(singleOutcrop.attributes.position.count > 0);
});

test('paved road builders, arch, milestones, avenue cedar and LOD handover work cleanly', () => {
  const pts = [
    [0, 0],
    [0, 120],
    [20, 260],
    [35, 380],
  ];
  const line = roadLine(rollingGround, pts);
  assert.ok(line.length > 350);
  const mid = line.P(line.length / 2);
  assert.ok(Math.abs(Math.hypot(mid.dx, mid.dz) - 1) < 0.05);

  const paving = new GB();
  buildRoadPaving(paving, mulberry32(3), line, 10);
  assert.ok(paving.count > 0);

  const far = buildFarRoadPaving(line, 10);
  assert.ok(far.count > 0);

  const works = new GB();
  const archColliders = [];
  buildRoadMilestones(works, mulberry32(4), line, 10);
  buildRoadArch(works, mulberry32(5), line, 10, { addCollider: (...c) => archColliders.push(c) });
  assert.ok(works.count > 0);
  assert.equal(archColliders.length, 2, 'two arch pier colliders registered');

  const nearCedar = buildAvenueCedar(mulberry32(99), false);
  const farCedar = buildAvenueCedar(mulberry32(99), true);
  assert.ok(nearCedar.attributes.position.count > farCedar.attributes.position.count);

  const trees = planRoadAvenue(line, rollingGround, 9, 24);
  assert.ok(trees.length >= 16);
  const r0 = avenueBoleRadius({ tall: 1, girth: 1 }, 0);
  const rTop = avenueBoleRadius({ tall: 1, girth: 1 }, 12);
  assert.ok(r0 > rTop && rTop > 0, 'cedar bole tapers upward');

  const parent = new THREE.Group();
  const camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 2000);
  const built = layPavedRoad({
    road: { pts, w: 10, trees: 28 },
    ground: rollingGround,
    parent,
    random: mulberry32(13),
    arch: true,
    camera,
  });
  assert.ok(parent.children.length >= 5, 'paving, far paving, works, far avenue and near stretches added');
  assert.equal(typeof built.hand, 'function');
  camera.position.set(built.trees[0].x + 2, built.trees[0].y + 2, built.trees[0].z + 2);
  camera.updateMatrixWorld(true);
  built.hand(0.016);
  const nearStretches = parent.children.filter(m => m.isInstancedMesh).slice(1);
  assert.ok(
    nearStretches.some(m => m.visible),
    'nearby avenue stretch becomes visible',
  );
});

test('createPavedGroundMaterial binds uniforms, cache keys and valid GLSL injections', () => {
  const mat = createPavedGroundMaterial({
    origin: { x: 100, z: -50 },
    rings: [{ x: 0, z: 0, r: 20, ring: 1.5 }],
    strips: [{ x0: -6, z0: 20, x1: 6, z1: 80, len: 1.2, course: 1, along: 'z', wear: 2 }],
    cobble: 0.18,
    earth: 0.2,
    wet: 0.8,
    pools: [[2, 4, 5, 3]],
  });
  assert.equal(mat.customProgramCacheKey(), 'paved-ground');
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  };
  mat.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uRing.value.length, PAVED_GROUND_LIMITS.rings);
  assert.equal(shader.uniforms.uStripA.value.length, PAVED_GROUND_LIMITS.strips);
  assert.equal(shader.uniforms.uPools.value.length, PAVED_GROUND_LIMITS.pools);
  assert.equal(shader.uniforms.uFill.value.z, 0.8);
  assert.ok(shader.vertexShader.includes('varying vec3 vWP;'));
  assert.ok(shader.fragmentShader.includes('uniform vec2 uPaveO;'));
  assert.ok(shader.fragmentShader.includes('pvWet'));

  const customCap = createPavedGroundMaterial({ limits: { rings: 3, strips: 2, pools: 4 } });
  assert.equal(customCap.customProgramCacheKey(), 'paved-ground:3:2:4');
  // stones as they were found are a program of their own, and are drawn by their neighbours
  const drawn = [true, false].map(rough => {
    const paving = createPavedGroundMaterial({ cobble: 0.27, rough }),
      own = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    paving.onBeforeCompile(own);
    return [paving.customProgramCacheKey(), own.fragmentShader.includes('strewn(')];
  });
  assert.deepEqual(drawn, [
    ['paved-ground:rough', true],
    ['paved-ground', false],
  ]);
});
