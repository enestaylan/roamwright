import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHouseKit, createUnitShapes, GeometryBuilder } from '../index.js';
import { blockReach, KEEP } from '../runtime/towns/settlement-reach.js';
import { createQuarterStream } from '../rendering/towns/settlement-quarter.js';
import { createTowns } from '../rendering/towns/settlement-town.js';
import { createSettlementSwitch } from '../rendering/towns/settlement-switch.js';
import { APPROACH_PRESETS, createSettlementApproach } from '../rendering/towns/settlement-approach.js';
import { colliderNotes, createRegionPass, listNote } from '../runtime/workers/region-pass.js';
import { createRegionPasses } from '../runtime/workers/region-pass-lay.js';
import { createWallRuns } from '../geometry/towns/wall-runs.js';
import { layVillage } from '../geometry/towns/village-layout.js';
import { mulberry32 } from '../math/numbers/random.js';
import { C, TRS } from '../geometry/builder/primitives.js';
import { litShare } from '../math/light/lit-share.js';
import { lampTexels } from '../math/light/lamp-texels.js';
import { lampWashArrays } from '../geometry/towns/lamp-wash.js';

const shapes = createUnitShapes();
const KINDS = ['wall', 'stone', 'wood', 'roof', 'glass', 'cloth', 'trim', 'stain', 'rubble'];

test('a block holds its shell within the far reach, its small parts within the near, and lets go beyond keeping them', () => {
  const { SMALL, ALL, SHELL, within, wanted, beyond } = blockReach(KINDS);
  assert.equal(SMALL, (1 << 5) | (1 << 6));
  assert.equal(SHELL | SMALL, ALL);
  const quarter = { shellD: 400, smallD: 160, nearD: 160, lean: false };
  assert.equal(within(quarter, { d: 100, rank: 100 }), ALL);
  assert.equal(within(quarter, { d: 300, rank: 300 }), SHELL);
  assert.equal(within(quarter, { d: 500, rank: 500 }), 0);
  assert.equal(wanted(quarter, { d: 100, rank: 100, held: SHELL }), SMALL);
  assert.equal(beyond(quarter, { d: 300, rank: 160 + KEEP + 1 }), SMALL);
  assert.equal(beyond(quarter, { d: 400 + KEEP + 0.3 * 240 + 1, rank: 0 }), ALL);
  // a lean quarter builds a lean shell's whole kit again near, and a full shell lean again once well beyond keeping its small parts
  const lean = { ...quarter, lean: true };
  assert.equal(wanted(lean, { d: 100, rank: 100, held: SHELL, lean: true }), ALL);
  assert.equal(wanted(lean, { d: 300, rank: 160 + KEEP + 1, held: SHELL, lean: false }), SHELL);
});

// A batch that keeps what it is handed and hands it to the card at once.
class Batch extends THREE.Object3D {
  constructor(material, vertices, indices, fit, quadFaces = false) {
    super();
    this.material = material;
    this.quadFaces = quadFaces;
    this.pieces = new Map();
    this.next = 0;
  }
  tend() {}
  materialView(material) {
    return new THREE.Mesh(undefined, material);
  }
  upload(geometry) {
    return { id: -1, geometry };
  }
  stepUpload(ticket) {
    ticket.id = this.next++;
    this.pieces.set(ticket.id, ticket.geometry);
    return 1;
  }
  show() {}
  setView() {}
  remove(id) {
    this.pieces.delete(id);
  }
  needsPack() {
    return false;
  }
  pack() {}
  empty() {}
}

test('a quarter builds the blocks near the viewer in detail, hides the far houses under them, and lets them go when left', () => {
  const houseKit = createHouseKit({ shapes });
  const materials = Object.fromEntries(KINDS.map(kind => [kind, new THREE.MeshStandardMaterial()]));
  const camera = new THREE.PerspectiveCamera();
  let millis = 0;
  const hidden = new Set();
  const town = { hide: (ids, on) => ids.forEach(id => (on ? hidden.add(id) : hidden.delete(id))) };
  const { Quarter, updateQuarters, quarters } = createQuarterStream({
    houseKit,
    materials,
    arriving: { value: 1 },
    fading: material => material,
    PieceBatch: Batch,
    camera,
    ground: () => 0,
    reach: { near: 100, far: null },
    handOver: { anyFrameDrawn: () => true, countHanded: () => {}, frameFull: () => false, shareLeft: () => Infinity },
    now: () => millis,
  });
  const quarter = new Quarter(town, new THREE.Group());
  assert.deepEqual(quarters, [quarter]);
  for (let i = 0; i < 6; i++)
    quarter.add(
      {
        x: i * 40 + 5,
        y: 0,
        z: 5,
        w: 8,
        d: 8,
        h: 7,
        rot: 0,
        form: 'gable',
        style: 'any',
        col: [0.6, 0.5, 0.4],
        rc: [0.4, 0.2, 0.1],
        seed: i,
        rise: 3,
      },
      [i],
    );
  camera.position.set(0, 2, 0);
  for (let frame = 0; frame < 30; frame++, millis += 100) updateQuarters();
  const held = quarter.list.map(c => c.held);
  assert.ok(held[0] && held[1], 'the blocks within 100 m are built');
  assert.equal(held[3], 0, 'a block 140 m off is not');
  assert.ok(quarter.tris > 0);
  assert.ok(hidden.has(0) && !hidden.has(5), 'the far houses give way to the built blocks once they have dissolved in');
  camera.position.set(2000, 2, 0);
  for (let frame = 0; frame < 30; frame++, millis += 100) updateQuarters();
  assert.deepEqual(
    quarter.list.map(c => c.held),
    [0, 0, 0, 0, 0, 0],
  );
  assert.equal(quarter.tris, 0);
  assert.equal(hidden.size, 0, 'the far houses come back');
});

test('quad faces upload fewer vertices without changing a block’s triangle or residency charge', async () => {
  const houseKit = createHouseKit({ shapes });
  const materials = Object.fromEntries(KINDS.map(kind => [kind, new THREE.MeshStandardMaterial()]));
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2, 0);
  async function build(quadFaces, withPool) {
    let millis = 0;
    const pool = withPool
      ? {
          pooled: () => true,
          ready() {},
          run: async (job, { specs, frames, build }) => houseKit.housesFromSpecs(specs, frames, build),
        }
      : null;
    const { Quarter, updateQuarters } = createQuarterStream({
      houseKit,
      materials,
      arriving: { value: 1 },
      fading: material => material,
      PieceBatch: Batch,
      camera,
      ground: () => 0,
      reach: { near: 100, far: null },
      handOver: { anyFrameDrawn: () => true, countHanded: () => {}, frameFull: () => false, shareLeft: () => Infinity },
      pool,
      now: () => millis,
    });
    const quarter = new Quarter({ hide: () => {} }, new THREE.Group(), { quadFaces });
    quarter.add(
      {
        x: 5,
        y: 0,
        z: 5,
        w: 8,
        d: 8,
        h: 7,
        rot: 0,
        form: 'gable',
        style: 'any',
        col: [0.6, 0.5, 0.4],
        rc: [0.4, 0.2, 0.1],
        seed: 1,
        rise: 3,
      },
      [0],
    );
    for (let frame = 0; frame < 5; frame++, millis += 100) {
      updateQuarters();
      await Promise.resolve();
    }
    const charges = quarter.list[0].pieces.map(([batch, id, kind, tris, bytes]) => ({
      kind,
      tris,
      bytes,
      vertices: batch.pieces.get(id).attributes.position.count,
    }));
    return { quarter, charges };
  }
  const ordinary = await build(false, false);
  const packed = await build(true, false);
  const fromWorker = await build(true, true);
  const account = charges => charges.map(({ kind, tris, bytes }) => ({ kind, tris, bytes }));
  assert.deepEqual(account(packed.charges), account(ordinary.charges));
  assert.deepEqual(account(fromWorker.charges), account(ordinary.charges));
  assert.deepEqual(fromWorker.charges, packed.charges);
  assert.ok(packed.charges.every(piece => piece.vertices % 4 === 0));
  const vertices = charges => charges.reduce((sum, piece) => sum + piece.vertices, 0);
  assert.ok(vertices(packed.charges) < vertices(ordinary.charges));
  assert.ok(!ordinary.quarter.batches.wall.quadFaces && packed.quarter.batches.wall.quadFaces);
});

test('a town instances its parts, hides one under a block, and stands far as one mesh', () => {
  const material = new THREE.MeshStandardMaterial();
  const { Town, towns } = createTowns({ shapes, farMaterial: () => material, gableMaterial: () => material });
  const town = new Town(material, material);
  assert.deepEqual(towns, [town]);
  const ids = [
    town.add('box', 0, 0, 0, 6, 5, 6, 0, [0.6, 0.5, 0.4]),
    ...town.gableRoof(0, 5, 0, 6, 2, 6, 0, [0.4, 0.2, 0.1], [0.6, 0.5, 0.4], 0.8),
  ];
  town.add('box', 20, 0, 0, 6, 5, 6, 0, [0.6, 0.5, 0.4]);
  const parent = new THREE.Group();
  town.build(parent);
  town.buildFar(parent);
  const boxes = town.meshes.find(m => m.geometry.attributes.position.count === shapes.box.attributes.position.count);
  assert.equal(boxes.count, 2);
  town.hide(ids, true);
  assert.equal(boxes.count, 1);
  town.hide(ids, false);
  assert.equal(boxes.count, 2);
  town.setFar(true);
  assert.ok(town.far.visible && town.meshes.every(m => !m.visible));
});

test('a settlement keeps its far version while its near detail is pending, and switches with a margin', () => {
  const camera = new THREE.PerspectiveCamera();
  const town = { isFar: false, setFar: far => (town.isFar = far) };
  const near = new THREE.Object3D();
  const s = { x: 0, z: 0, range: 500, town, near: [near], pending: true };
  const sw = createSettlementSwitch({ camera, ground: () => 0, settlements: [s] });
  let watched = 0;
  sw.watch(() => watched++);
  sw.update();
  assert.ok(town.isFar && !near.visible && watched === 1);
  s.pending = false;
  sw.update();
  assert.ok(!town.isFar && near.visible);
  camera.position.x = 520; // within the margin: kept near
  sw.update();
  assert.ok(!town.isFar);
  camera.position.x = 560;
  sw.update();
  assert.ok(town.isFar);
});

test('near detail is built as the visitor comes, waited for where they are set down, and resolved by the world', async () => {
  const camera = new THREE.PerspectiveCamera();
  const approach = createSettlementApproach({
    camera,
    ground: () => 0,
    standing: land => land === 'here',
    resolveArrival: (path, land) => (path === 'place/inn' ? { x: 1, z: 2, land } : null),
  });
  const parent = new THREE.Group();
  const s = { id: 'town', x: 0, z: 0, range: 100, near: [] };
  let built = 0;
  approach.buildOnApproach(s, 'here', parent, holder => {
    built++;
    holder.add(new THREE.Mesh());
  });
  assert.equal(s.pending, true);
  camera.position.set(5000, 0, 0);
  approach.approachTick();
  assert.equal(built, 0);
  await approach.nearDetailAt('here', 10, 10);
  assert.deepEqual([built, s.pending, s.near.length, parent.children.length], [1, false, 1, 1]);
  approach.expectArrival(() => null, 'place/inn');
  assert.deepEqual(approach.arrivalExpected('here'), { x: 1, z: 2, land: 'here' });
  assert.ok(approach.inReach(s, 350, 0) && !approach.inReach(s, 450, 0));
});

test('start-up behind the loading screen builds the near detail the preset would ask for at the spot, a journey only what is in reach', async () => {
  const camera = new THREE.PerspectiveCamera();
  const approach = createSettlementApproach({
    camera,
    ground: () => 0,
    standing: land => land === 'here',
    preset: () => APPROACH_PRESETS.far,
  });
  const built = [];
  for (const [id, x] of [
    ['close', 0],
    ['beyond reach', 700],
    ['far off', 3000],
  ])
    approach.buildOnApproach({ id, x, z: 0, range: 100, near: [] }, 'here', new THREE.Group(), holder => {
      built.push(id);
      holder.add(new THREE.Mesh());
    });
  camera.position.set(9000, 0, 0);
  approach.approachTick();
  await approach.nearDetailAt('here', 0, 0);
  assert.deepEqual(built, ['close'], 'a journey waits for what a visitor set down sees');
  await approach.nearDetailAt('here', 0, 0, true);
  assert.deepEqual(built, ['close', 'beyond reach'], 'start-up also builds what the far preset asks for first (900 m past the range)');
});

test("a place's pass hands back as plain data what its builders added to shared lists, and the page lays it", async () => {
  const sites = ['old'],
    marks = {};
  const { Town } = createTowns({ shapes, farMaterial: () => null, gableMaterial: () => null });
  const beginPass = createRegionPass({
    notes: { sites: listNote(() => sites), marks: listNote(land => (marks[land] ??= [])) },
    town: () => new Town(),
  });
  const pass = beginPass('vale');
  sites.push('new');
  marks.vale.push({ x: 1 });
  pass.quarter.add({ x: 1 }, [['box', 0]]);
  pass.town.add('box', 0, 0, 0, 1, 1, 1, 0, [1, 1, 1]);
  pass.space.grid.get('a').push('collider');
  pass.space.grid.get('b').push('collider');
  const plan = pass.done({ extra: 7 });
  assert.deepEqual(sites, ['old']);
  assert.deepEqual([plan.sites, plan.marks, plan.colliders, plan.houses.length, plan.extra], [['new'], [{ x: 1 }], ['collider'], 1, 7]);
  assert.deepEqual(structuredClone(plan).town.box.length, 1);
  assert.deepEqual(colliderNotes('x').list, []);

  const laid = [],
    colliders = [];
  const { regionPass, layPass } = createRegionPasses({
    pool: { prepareOnce: () => {}, runOrHere: (job, input, here) => here() },
    passes: async job => input => ({ job, input }),
    ground: { name: 'ground', input: () => ({}) },
    addCollider: (space, c) => colliders.push([space, c]),
    lay: { sites: items => laid.push(...items) },
    space: 'land',
  });
  assert.deepEqual(await regionPass('vale', { n: 1 }), { job: 'vale', input: { n: 1 } });
  const added = [];
  const town = {};
  layPass(plan, town, { add: (spec, ids) => added.push([spec, ids]) });
  assert.deepEqual([town.items.box.length, added.length, colliders, laid], [1, 1, [['land', 'collider']], ['new']]);
});

test('a wall run is sunk under the lowest ground at its ends and topped over the highest, and a rectangle leaves its gate', () => {
  const ground = x => x * 0.1;
  const boxes = [];
  const { wallRun, wallRect, wallMarks } = createWallRuns({ ground, addBox: (sp, ...box) => boxes.push(box) });
  const gb = new GeometryBuilder();
  const top = wallRun(gb, { id: 'vale' }, 0, 0, 20, 0, 4, 1, [0.5, 0.5, 0.5]);
  assert.equal(top, 2 + 4);
  assert.equal(gb.tv, 0);
  assert.equal(wallMarks.vale.length, 1);
  const runs = wallRect(new GeometryBuilder(), { id: 'vale' }, 0, 0, 10, 8, 3, [0.5, 0.5, 0.5], 's', 4);
  assert.equal(runs.length, 5, 'four sides, the gated one in two');
  const [ax, , bx] = runs[2];
  assert.equal(Math.abs(bx - ax), 10 - 2, 'the gate is 4 m wide in the south side');
  assert.equal(boxes.length, 6);
});

test('a village strings its houses along its road, each facing it, clear of each other, with yards and hooks', () => {
  const road = { w: 6, fine: Array.from({ length: 61 }, (_, i) => [i * 3 - 90, 0]) };
  const quarter = [],
    hooks = [];
  const kit = createHouseKit({ shapes });
  const { Town } = createTowns({ shapes, farMaterial: () => null, gableMaterial: () => null });
  const make = () => {
    const town = new Town();
    const out = layVillage({
      centre: { x: 0, z: 0, r: 60, houses: 12 },
      roads: [road],
      random: mulberry32(1),
      crossRandom: mulberry32(2),
      yardRandom: mulberry32(3),
      ground: () => 10,
      roadDistance: (x, z) => Math.abs(z),
      riverDistance: () => 99,
      waterLevel: 0,
      town,
      quarter: { add: (spec, ids) => quarter.push([spec, ids]) },
      space: {},
      addBox: () => {},
      kit,
      builder: kit.kitNew(),
      shapes,
      transform: TRS,
      color: C,
      noise: () => 0.5,
      dress: () => ({ style: 'any', col: [0.7, 0.6, 0.5], rc: [0.4, 0.2, 0.1], rise: 2 }),
      woodpile: () => {},
      landmarks: v => hooks.push(['landmarks', v.homes.length]),
      shore: v => hooks.push(['shore', v.homes.length]),
      shade: { random: mulberry32(4), plant: () => {} },
    });
    return out;
  };
  const { homes } = make();
  assert.ok(homes.length > 4 && homes.length <= 12);
  for (const h of homes) {
    assert.ok(Math.abs(h.z) > 3, 'off the road');
    assert.ok(Math.abs(Math.cos(h.rot)) > 0.9, 'facing it');
  }
  for (const a of homes) for (const b of homes) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 3);
  assert.deepEqual(hooks, [
    ['landmarks', 0],
    ['shore', homes.length],
  ]);
  const first = quarter.map(([spec]) => spec);
  quarter.length = 0;
  make();
  assert.deepEqual(
    quarter.map(([spec]) => spec),
    first,
    'the same streams lay the same village',
  );
});

test('the share of windows lit, a lamp map of texels and the fans of lamp light on walls', () => {
  assert.equal(litShare(0, 0.5), 0);
  assert.equal(litShare(1, 21 / 24), 1, 'all lit in the evening');
  assert.ok(Math.abs(litShare(1, 2 / 24) - 0.45) < 1e-9, 'fewer in the dead of night');
  assert.ok(litShare(1, 5.9 / 24) > litShare(1, 2 / 24), 'some again before dawn');
  const map = lampTexels([0, 0, 30, 0], { texel: 1, reach: 8 });
  assert.deepEqual([map.width, map.height, map.rect[0], map.rect[1]], [46, 16, -8, -8]);
  assert.ok(map.data[7 * 46 + 7] > 200 && map.data[0] === 0);
  const { position, color } = lampWashArrays([0, 2, 0, 1, 0, 3, 1, 0.5, 1], [1, 0.5, 0.25]);
  assert.equal(position.length, 20 * 3 * 3 * 3);
  assert.deepEqual([...color.slice(0, 3)], [1, 0.5, 0.25]);
});

test('Quarter accepts a materialOf option overriding per-kind materials without subclassing', () => {
  const houseKit = createHouseKit({ shapes });
  const materials = Object.fromEntries(KINDS.map(kind => [kind, new THREE.MeshStandardMaterial({ name: kind })]));
  const customStone = new THREE.MeshStandardMaterial({ name: 'mud-brick' });
  const { Quarter } = createQuarterStream({
    houseKit,
    materials,
    arriving: { value: 1 },
    fading: material => material,
    PieceBatch: Batch,
    camera: new THREE.PerspectiveCamera(),
    ground: () => 0,
    reach: { near: 100, far: null },
    handOver: { anyFrameDrawn: () => true, countHanded: () => {}, frameFull: () => false, shareLeft: () => Infinity },
  });
  const q = new Quarter({ hide: () => {} }, new THREE.Group(), { materialOf: kind => (kind === 'stone' ? customStone : materials[kind]) });
  assert.equal(q.batches.stone.material, customStone);
  assert.equal(q.batches.wall.material, materials.wall);
});

test('Quarter paces compaction via tendPack and avoids evict-rebuild thrash under a tight far-reach budget', () => {
  const houseKit = createHouseKit({ shapes });
  const materials = Object.fromEntries(KINDS.map(kind => [kind, new THREE.MeshStandardMaterial()]));
  const camera = new THREE.PerspectiveCamera();
  let millis = 0,
    handed = 0,
    tendPackCalls = 0,
    syncPackCalls = 0;
  class PacedBatch extends Batch {
    needsPack(use = 0.8) {
      return use <= 0.8 && this.pieces.size > 0;
    }
    tendPack(bytes) {
      tendPackCalls++;
      return Math.min(bytes, 500);
    }
    pack() {
      syncPackCalls++;
      return true;
    }
  }
  const { Quarter, updateQuarters } = createQuarterStream({
    houseKit,
    materials,
    arriving: { value: 1 },
    fading: material => material,
    PieceBatch: PacedBatch,
    camera,
    ground: () => 0,
    reach: { near: 100, far: { reach: 200, rise: 0, most: 400, bytes: 120e3 } },
    handOver: {
      anyFrameDrawn: () => true,
      countHanded: b => (handed += b),
      frameFull: () => handed >= 4e6,
      shareLeft: () => Math.max(0, 4e6 - handed),
    },
    now: () => millis,
  });
  const quarter = new Quarter({ hide: () => {} }, new THREE.Group(), { lean: true });
  for (let i = 0; i < 8; i++)
    quarter.add(
      {
        x: i * 45,
        y: 0,
        z: 0,
        w: 8,
        d: 8,
        h: 7,
        rot: 0,
        form: 'gable',
        style: 'any',
        col: [0.6, 0.5, 0.4],
        rc: [0.4, 0.2, 0.1],
        seed: i + 1,
        rise: 3,
      },
      [i],
    );
  // Fly across the blocks: paced compaction is used instead of synchronous pack(), and blocks do not thrash.
  let builds = 0;
  const origBegin = quarter.begin.bind(quarter);
  quarter.begin = (...args) => {
    builds++;
    return origBegin(...args);
  };
  for (let frame = 0; frame < 40; frame++, millis += 100) {
    handed = 0;
    camera.position.set(frame * 4, 2, 0);
    updateQuarters();
  }
  assert.equal(syncPackCalls, 0, 'live frames use tendPack rather than synchronous pack()');
  assert.ok(tendPackCalls > 0, 'tendPack ran within the shared upload budget');
  assert.ok(builds <= 16, `expected bounded block builds without thrashing, got ${builds}`);
});

test('Quarter skips starting far-shell builds strictly behind a moving viewer', () => {
  const houseKit = createHouseKit({ shapes });
  const materials = Object.fromEntries(KINDS.map(kind => [kind, new THREE.MeshStandardMaterial()]));
  const camera = new THREE.PerspectiveCamera();
  let millis = 0;
  const { Quarter, updateQuarters } = createQuarterStream({
    houseKit,
    materials,
    arriving: { value: 1 },
    fading: material => material,
    PieceBatch: Batch,
    camera,
    ground: () => 0,
    reach: { near: 100, far: { reach: 350, rise: 0, most: 400, bytes: 50e6 } },
    handOver: { anyFrameDrawn: () => true, countHanded: () => {}, frameFull: () => false, shareLeft: () => Infinity },
    now: () => millis,
  });
  const quarter = new Quarter({ hide: () => {} }, new THREE.Group(), { lean: true });
  const spec = (x, seed) => ({
    x,
    y: 0,
    z: 0,
    w: 8,
    d: 8,
    h: 7,
    rot: 0,
    form: 'gable',
    style: 'any',
    col: [0.6, 0.5, 0.4],
    rc: [0.4, 0.2, 0.1],
    seed,
    rise: 3,
  });
  // Establish +x camera motion before adding the blocks (mirrors flying past a budget-evicted block).
  camera.position.set(80, 2, 0);
  millis += 100;
  updateQuarters();
  camera.position.set(100, 2, 0);
  millis += 100;
  updateQuarters();
  // One far block strictly behind (+x travel from x=100..220), one ahead at x=360.
  quarter.add(spec(-80, 1), [0]);
  quarter.add(spec(360, 2), [1]);
  for (let frame = 0; frame < 6; frame++) {
    camera.position.set(100 + (frame + 1) * 20, 2, 0);
    millis += 100;
    updateQuarters();
  }
  const behind = quarter.list.find(c => c.x < 0);
  const ahead = quarter.list.find(c => c.x > 300);
  assert.equal(behind.held, 0, 'far block strictly behind the moving camera is not started');
  assert.ok(ahead.held !== 0 || ahead.building, 'far block ahead of the moving camera is built');
});

test('Quarter defers sending a block until batches have room via prepareRoom', () => {
  const houseKit = createHouseKit({ shapes });
  const materials = Object.fromEntries(KINDS.map(kind => [kind, new THREE.MeshStandardMaterial()]));
  const camera = new THREE.PerspectiveCamera();
  let prepareCalls = 0,
    uploadWhileBlocked = 0,
    roomReady = false;
  class GatedBatch extends Batch {
    canFit() {
      return roomReady;
    }
    prepareRoom() {
      prepareCalls++;
      this.ahead = true;
      return false;
    }
    tend() {
      if (this.ahead) {
        this.ahead = false;
        roomReady = true;
        return 1e6;
      }
      return 0;
    }
    upload(geometry) {
      if (!roomReady) uploadWhileBlocked++;
      return super.upload(geometry);
    }
  }
  let millis = 0;
  const { Quarter, updateQuarters } = createQuarterStream({
    houseKit,
    materials,
    arriving: { value: 1 },
    fading: material => material,
    PieceBatch: GatedBatch,
    camera,
    ground: () => 0,
    reach: { near: 100 },
    handOver: { anyFrameDrawn: () => true, countHanded: () => {}, frameFull: () => false, shareLeft: () => 4e6 },
    now: () => millis,
  });
  const quarter = new Quarter({ hide: () => {} }, new THREE.Group());
  quarter.add(
    {
      x: 10,
      y: 0,
      z: 0,
      w: 8,
      d: 8,
      h: 7,
      rot: 0,
      form: 'gable',
      style: 'any',
      col: [0.6, 0.5, 0.4],
      rc: [0.4, 0.2, 0.1],
      seed: 1,
      rise: 3,
    },
    [0],
  );
  camera.position.set(0, 2, 0);
  millis += 100;
  updateQuarters();
  assert.ok(prepareCalls > 0, 'blocked batch requests paced room via prepareRoom');
  assert.equal(uploadWhileBlocked, 0, 'upload() is not called while a batch lacks room');
  assert.equal(quarter.list[0].held, 0, 'block waits for paced growth to finish');
  millis += 100;
  updateQuarters();
  assert.notEqual(quarter.list[0].held, 0, 'block installs once tend() finishes growing the batch');
});
