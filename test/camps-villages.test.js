import assert from 'node:assert/strict';
import test from 'node:test';
import { createStoodGroup } from '../rendering/props/stood-group.js';
import * as THREE from 'three';
import {
  CAMP_PART_DEFAULTS,
  HAMLET_DEFAULTS,
  RING_CAMP_DEFAULTS,
  buildArmyCamp,
  buildPicketLine,
  buildRingCamp,
  buildRoundHut,
  buildScatterCamp,
  buildWagonCamp,
  campFootprintStrip,
  campWalker,
  createCampGround,
  createCampPart,
  createHouseKit,
  createHouseKitMeshes,
  createUnitShapes,
  inCamp,
  isRoughGround,
  keepCampEra,
  layHamlet,
  mulberry32,
  routeCampLooks,
  stakeInstances,
  wayThrough,
} from '../index.js';

const shapes = createUnitShapes();

test('layHamlet and buildRoundHut place clustered dwellings, well, plots, pen and villagers deterministically', () => {
  assert.equal(Object.isFrozen(HAMLET_DEFAULTS), true);
  const W = wayThrough({ x: 100, z: 200 }, Math.PI / 2);
  assert.ok(Math.abs(W.across(100, 190) - 10) < 1e-9);
  assert.equal(
    isRoughGround((x, z) => x * 0.01 + z * 0.01, 0, 0, 10, 2),
    false,
  );
  assert.equal(
    isRoughGround(x => x * 0.3, 0, 0, 10, 2),
    true,
  );
  const houseKit = createHouseKit({ shapes });
  const runOnce = () => {
    const builder = houseKit.kitNew();
    const boxes = [];
    const plots = [];
    let threshing = 0;
    let penAt = null;
    const out = layHamlet({
      origin: { x: 40, z: -30 },
      way: 0.35,
      houses: 7,
      random: mulberry32(42),
      smallRandom: mulberry32(99),
      ground: (x, z) => 2 + Math.sin(x * 0.02) * 0.4 + Math.cos(z * 0.02) * 0.4,
      kit: { kitAt: houseKit.kitAt, builder },
      shapes,
      addBox: (...b) => boxes.push(b),
      onWell: (_r, x, z) => boxes.push(['well', x, z]),
      onPlot: (_r, x, z, ry, w, d) => plots.push({ x, z, ry, w, d }),
      onThreshingFloor: () => threshing++,
      onPen: (_r, x, z) => {
        penAt = [x, z];
      },
    });
    return { builder, boxes, plots, threshing, penAt, out };
  };
  const a = runOnce(),
    b = runOnce();
  assert.equal(a.out.homes.length, 7);
  assert.equal(a.out.folk.length, HAMLET_DEFAULTS.folkCount);
  assert.equal(a.out.henYards.length, 4);
  assert.ok(a.plots.length > 0 && a.threshing === 1 && Array.isArray(a.penAt));
  assert.ok(a.builder.stone.count > 0 && a.builder.wood.count > 0 && a.builder.roof.count > 0);
  assert.deepEqual(a.out.homes, b.out.homes);
  assert.deepEqual(a.out.folk, b.out.folk);
  const direct = houseKit.kitNew();
  buildRoundHut(direct, mulberry32(7), { shapes });
  assert.ok(direct.stone.count > 0 && direct.wood.count > 0 && direct.roof.count > 0);
});

test('ring camps, army camps, scatter camps, pickets, wagon forts and staged camp parts work end to end', async () => {
  assert.equal(Object.isFrozen(RING_CAMP_DEFAULTS), true);
  assert.equal(Object.isFrozen(CAMP_PART_DEFAULTS), true);
  const [ix, iz] = inCamp({ x: 10, z: 20, turn: Math.PI / 2 }, 3, 5);
  assert.ok(Math.abs(ix - 15) < 1e-6 && Math.abs(iz - 17) < 1e-6);
  const strip = campFootprintStrip({ x: 100, z: 200 }, { x: 10, z: -20, turn: 0 }, 40, 20);
  assert.equal(strip.w, 20);
  assert.equal(strip.pts.length, 2);
  const open = createCampGround({
    origin: { x0: 0, z0: 0 },
    waterDepth: x => (x > 50 ? 1 : -2),
    townMask: () => 0,
    fieldAt: (_x, z) => ({ k: z > 50 ? 0.8 : 0 }),
    roads: [
      {
        pts: [
          [0, -50],
          [0, -10],
        ],
        w: 4,
      },
    ],
    collidersOver: () => [{ x: -30, z: 0, r: 5 }],
  });
  assert.equal(open(10, 10, 2), true);
  assert.equal(open(60, 10, 2), false, 'rejects wet ground');
  assert.equal(open(10, 60, 2, false), false, 'rejects worked fields when onFields is false');
  assert.equal(open(10, 60, 2, true), true, 'allows worked fields when onFields is true');
  assert.equal(open(0, -30, 2), false, 'rejects roads');
  assert.equal(open(-30, 0, 2), false, 'rejects colliders');

  let ringTents = 0,
    ringWells = 0;
  const ring = buildRingCamp({
    origin: { x: 0, z: 0 },
    tents: 12,
    herd: 10,
    random: mulberry32(17),
    placeTent: () => ringTents++,
    onCookfire: () => {},
    onRack: () => {},
    onGoods: () => {},
    onHubTent: () => {},
    onWell: () => ringWells++,
    onTrough: () => {},
  });
  assert.equal(ringTents, 12);
  assert.equal(ringWells, 1);
  assert.equal(ring.horseSpots.length, RING_CAMP_DEFAULTS.horses);
  assert.equal(ring.herd.length, 10);
  assert.ok(ring.folk.length >= RING_CAMP_DEFAULTS.hubFolk + RING_CAMP_DEFAULTS.herders);

  const houseKit = createHouseKit({ shapes });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true });
  const kitMeshes = createHouseKitMeshes({
    materials: Object.fromEntries(['wall', 'stone', 'wood', 'roof', 'glass', 'cloth', 'trim', 'stain', 'rubble'].map(k => [k, mat])),
  });
  const spot = { x0: 10, z0: -10, Y: () => 2 };
  const space = { id: 'test-camp', group: new THREE.Group(), nearGroups: [], ticks: [] };
  const eye = new THREE.Vector3(10, 10, -10);
  const part = createCampPart({
    space,
    spot,
    kitNew: houseKit.kitNew,
    kitAt: houseKit.kitAt,
    kitStatic: kitMeshes.kitStatic,
    kitInstanced: kitMeshes.kitInstanced,
    farTintedMaterial: () => mat,
    farMeshMaterial: mat,
    getEye: () => eye,
    from: { chapter: 1 },
  });
  const simpleProp = (B, _r, col) => B.cloth.box(0, 0, 0, 2, 2, 3, Array.isArray(col) ? col : [0.6, 0.5, 0.4]);
  const cookfire = B => B.stone.box(0, 0, 0, 1, 0.4, 1, [0.4, 0.4, 0.4]);
  const router = routeCampLooks(cookfire, 3, 'tent', 'ridge');
  const horses = [];
  const army = await buildArmyCamp({
    camp: { x: 0, z: 0, turn: 0.2, width: 64, depth: 56 },
    spot,
    random: mulberry32(23),
    kit: part,
    placeKit: router,
    buildTent: simpleProp,
    buildCookfire: cookfire,
    quadrants: true,
    cornerStandards: true,
    onHub: (x, z, yaw) => part.put(x, z, yaw, simpleProp),
    onPavilion: (x, z, yaw) => part.put(x, z, yaw, simpleProp, 'round'),
    onStandard: (x, z, yaw) => part.put(x, z, yaw, simpleProp, null),
    onGateFire: (x, z) => part.fire(x, z, 0.5, 0.8),
    onWoodpile: (x, z) => part.put(x, z, 0, simpleProp),
    horseLines: [{ across: -40, along: -12, count: 6 }],
    onHorse: (x, z, yaw, i) => horses.push({ x, z, yaw, i }),
    onAftermath: (x, z) => part.many('after0', simpleProp, x, z, 0, 'lean'),
  });
  assert.equal(army.folk.length, 30, '4 gate sentries + 26 lane walkers');
  assert.equal(horses.length, 6);
  const openArmy = await buildArmyCamp({
    camp: { x: 80, z: 0, turn: 0, rows: 3, files: 4 },
    spot,
    random: mulberry32(29),
    kit: part,
    placeKit: router,
    buildTent: simpleProp,
    quadrants: false,
    onPavilion: (x, z, yaw) => part.put(x, z, yaw, simpleProp, 'round'),
    onStandard: (x, z, yaw) => part.put(x, z, yaw, simpleProp, null),
    onWoodpile: (x, z) => part.put(x, z, 0, simpleProp),
  });
  assert.equal(openArmy.folk.length, 32, '2 head sentries + 30 lane walkers');
  const scattered = await buildScatterCamp({
    grounds: [{ x: -80, z: 0, rx: 30, rz: 20, n: 18 }],
    random: mulberry32(31),
    aisle: { step: 20, gap: 3 },
    looks: 3,
    onShelter: (x, z, yaw, look) => part.many(`sh${look}`, simpleProp, x, z, yaw, 'lean'),
    onCookfire: (x, z, yaw) => part.many('cookfire', cookfire, x, z, yaw, null),
    makeWalker: (x, z, _p, r) => campWalker(r, x, z, { dx: 4, dz: 4, pace: 0.7 }),
    ruinEvery: 4,
    onRuin: () => {},
  });
  assert.ok(scattered.length > 0);
  const pickets = await buildPicketLine({
    zone: { x: 0, z: 90, width: 60, depth: 30 },
    random: mulberry32(37),
    onHearth: (x, z, yaw) => part.put(x, z, yaw, cookfire, null),
    onShelter: (x, z, yaw, look) => part.many(`pk${look}`, simpleProp, x, z, yaw, 'lean'),
    onStandard: (x, z, yaw) => part.put(x, z, yaw, simpleProp, null),
  });
  assert.ok(pickets.length > 11);
  const fortFolk = await buildWagonCamp({
    zone: { x: 0, z: -90, width: 48, depth: 36 },
    sides: 4,
    kit: part,
    spot,
    random: mulberry32(41),
    placeKit: routeCampLooks(null, 2, 'wagon', 'box'),
    buildWagon: simpleProp,
    onInnerTent: (x, z, yaw) => part.put(x, z, yaw, simpleProp, 'ridge'),
  });
  assert.equal(fortFolk.length, 8);
  const supplyFolk = await buildWagonCamp({
    zone: { x: 70, z: -90, width: 40, depth: 36, wagons: 8 },
    sides: 2,
    kit: part,
    spot,
    random: mulberry32(43),
    placeKit: routeCampLooks(null, 2, 'supply', 'box'),
    buildWagon: simpleProp,
    onCrate: (x, z, yaw) => part.put(x, z, yaw, simpleProp),
  });
  assert.equal(supplyFolk.length, 14);
  part.whenRaised(g => {
    stakeInstances(part, [[0, 0, 0], [0.5, 2, 0], 0.14, [0.4, 0.3, 0.2]], g, { material: mat });
  });
  const firesBefore = part.fires.length;
  part.fire(3, 4, 0.3, 0, undefined, { up: 2.5, light: 3 });
  const torch = part.fires[firesBefore];
  assert.equal(part.fires.length, firesBefore + 1, 'a fire with no smoke is one site');
  assert.ok(Math.abs(torch.y - (2 + 0.15 + 2.5)) < 1e-9, 'a raised fire burns at its height over the ground');
  assert.equal(torch.light, 3);
  assert.equal(torch.lift, undefined, 'a fire given no lift leaves its light at its kind’s height');
  assert.deepEqual([torch.x, torch.z], [13, -6]);
  part.fire(3, 4, 0.6, 0, undefined, { light: 2, lift: 2.4 });
  assert.equal(part.fires.at(-1).lift, 2.4, 'a fire lifts its light as it is asked');
  // a look whose far form is a simpler prop of its own: built once, stood in a unit box, one far mesh for the looks that share it
  const tall = (B, _r) => B.stone.box(0, 0, 0, 1, 6, 1, [0.8, 0.78, 0.7]),
    stub = (B, _r) => B.stone.box(0, 0, 0, 3, 2, 3, [0.8, 0.78, 0.7]);
  part.many('tallA', tall, 300, 0, 0, stub);
  part.many('tallB', tall, 310, 0, 0, stub);
  // one copy stretched by its own size, the others as their look is
  part.many('wide', stub, 320, 0, 0, 'box');
  part.many('wide', stub, 330, 0, 0, 'box', [2, 1.5, 1]);
  part.finish(0, 0, 200);
  const fxSites = [];
  let shown = true,
    told;
  const apply = await keepCampEra({
    space,
    parts: [part],
    fxSites,
    isShown: (_, { book }) => shown && book === 2,
    follow(again) {
      told = again;
      return { book: 2 };
    },
    getEye: () => eye,
    breathe: async () => {},
  });
  shown = false;
  told();
  assert.equal(part.group.visible, false, 'who follows the era is given what looks again');
  shown = true;
  told();
  assert.equal(part.built, true);
  assert.equal(part.group.visible, true);
  assert.ok(fxSites.length > 0 && space.nearGroups.length === 1 && space.ticks.length === 1);
  const farStubs = [];
  part.group.traverse(m => {
    if (m.name !== 'far forms' || !m.geometry) return;
    m.geometry.computeBoundingBox();
    const { min, max } = m.geometry.boundingBox;
    if (Math.abs(max.y - min.y - 1) < 1e-6 && Math.abs(max.x - min.x - 1) < 1e-6 && m.instanceMatrix.count === 2) farStubs.push(m);
  });
  assert.equal(farStubs.length, 1, 'the two looks share one far mesh of their far prop, in a unit box');
  const tint = new THREE.Color();
  farStubs[0].getColorAt(0, tint);
  assert.deepEqual(
    tint.toArray().map(v => +v.toFixed(3)),
    [1, 1, 1],
    "a look of its far prop's own colour is not tinted",
  );
  const wide = [];
  part.group.traverse(m => {
    if (m.name === 'wide') wide.push(m);
  });
  assert.ok(wide.length > 0, 'the stretched look stands');
  const plain = new THREE.Matrix4(),
    stretched = new THREE.Matrix4(),
    across = new THREE.Vector3(),
    up = new THREE.Vector3(),
    along = new THREE.Vector3();
  // the window keeps its own copy of the matrices: the look's mesh holds them as they were set
  wide[0].getMatrixAt(0, plain);
  wide[0].getMatrixAt(1, stretched);
  stretched.extractBasis(across, up, along);
  assert.deepEqual(
    [across.length(), up.length(), along.length()].map(v => +v.toFixed(6)),
    [2, 1.5, 1],
    'a copy stands at its own size',
  );
  plain.extractBasis(across, up, along);
  assert.deepEqual(
    [across.length(), up.length(), along.length()].map(v => +v.toFixed(6)),
    [1, 1, 1],
  );
  space.ticks[0]();
  shown = false;
  apply();
  assert.equal(part.group.visible, false);
  assert.equal(fxSites.length, 0);

  // cullRaised registers a near-gated child group for whenRaised meshes beyond finish's range (or an explicit metre range).
  const culledEye = new THREE.Vector3(2500, 10, 0);
  const culledSpace = { id: 'test-cull', group: new THREE.Group(), nearGroups: [], ticks: [] };
  const culled = createCampPart({
    space: culledSpace,
    spot: { x0: 0, z0: 0, Y: () => 0 },
    kitNew: houseKit.kitNew,
    kitAt: houseKit.kitAt,
    kitStatic: kitMeshes.kitStatic,
    kitInstanced: kitMeshes.kitInstanced,
    farTintedMaterial: () => mat,
    farMeshMaterial: mat,
    getEye: () => culledEye,
    defaults: { cullRaised: 900 },
  });
  culled.whenRaised(g => {
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));
  });
  culled.finish(10, 20, 600);
  await culled.raise(async () => {});
  assert.equal(culledSpace.nearGroups.length, 1);
  assert.equal(culledSpace.nearGroups[0].range, 900);
  assert.equal(culledSpace.nearGroups[0].group.visible, false, 'starts hidden when eye is beyond range');
  assert.equal(culledSpace.nearGroups[0].group.children.length, 1);

  mat.dispose();
});

test('a camp part stands things from rows of data on its own ground, in its own frame', async () => {
  const houseKit = createHouseKit({ shapes }),
    mat = new THREE.MeshBasicMaterial(),
    kitMeshes = createHouseKitMeshes({ materials: { stone: mat, rubble: mat, wood: mat }, kitNew: houseKit.kitNew }),
    space = { id: 'stand', group: new THREE.Group(), nearGroups: [], ticks: [] },
    part = createCampPart({
      ...{ space, spot: { x0: 100, z0: -50, Y: () => 7 }, getEye: () => new THREE.Vector3() },
      ...{ kitNew: houseKit.kitNew, kitAt: houseKit.kitAt, kitStatic: kitMeshes.kitStatic, kitInstanced: kitMeshes.kitInstanced },
      ...{ farTintedMaterial: () => mat, farMeshMaterial: mat },
    });
  part.stand([{ kind: 'cairn', x: 4, z: 6 }]);
  await part.raise(async () => {});
  const box = new THREE.Box3().setFromObject(part.group),
    middle = box.getCenter(new THREE.Vector3());
  assert.ok(Math.hypot(middle.x - 104, middle.z + 44) < 0.6, 'it stands at its place of the frame');
  assert.ok(Math.abs(box.min.y - 7) < 0.4 && box.max.y > 7.3, 'and on the ground there');
});

test('things and houses from rows stand in one group that is hung nowhere yet, a few made between two frames', async () => {
  const calls = [],
    set = {
      Y: () => 0,
      build: make => make({}, () => 0.5),
      block() {},
      finishPaced: async (breathe, group, enter) => calls.push(['finished', group.name, enter]),
    },
    group = await createStoodGroup(
      set,
      {
        name: 'the camp',
        buildings: [{ kind: 'tower' }, { kind: 'gable' }],
        raiseHouses: (_, [{ kind }]) => calls.push(kind),
        more: into => calls.push(into.name),
      },
      async () => calls.push('frame'),
    );
  assert.deepEqual(calls, ['tower', 'frame', 'gable', 'frame', 'the camp', ['finished', 'the camp', false]]);
  assert.equal(group.parent, null);
});
