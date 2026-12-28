import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  ASHLAR_COURSE,
  GeometryBuilder,
  addFlame,
  addLightPool,
  addStillPool,
  addWallLantern,
  buildAshlarWall,
  buildBreachFan,
  buildColumnDrum,
  buildCraterBowl,
  buildFallenBoulder,
  buildFlagstones,
  buildMesaCliff,
  buildRubbleMound,
  buildRuinWall,
  coursedWall,
  createNoise,
  createShapeBatches,
  mulberry32,
  raiseMoundRuins,
  registerMoundRuins,
} from '../index.js';
import { TRS } from '../geometry/builder/primitives.js';
import { burningIn } from '../geometry/props/craft.js';
import { buildThing } from '../geometry/props/thing-kinds.js';

test('buildMesaCliff builds stepped buttressed cliff walls and dust ledges', () => {
  const { vnoise } = createNoise(7);
  const ground = (x, z) => (Math.hypot(x, z) < 22 ? 18 : 2);
  const b1 = buildMesaCliff({ x: 0, z: 0, r: 26 }, ground, { noise: vnoise });
  const b2 = buildMesaCliff({ x: 0, z: 0, r: 26 }, ground, { noise: vnoise });
  assert.ok(b1.count > 10000);
  assert.deepEqual(b1.parts(false).position, b2.parts(false).position);
});

test('coursedWall and buildRuinWall emit running-bond masonry, tumbled blocks and colliders', () => {
  const b = new GeometryBuilder();
  const solid = [];
  buildRuinWall(b, mulberry32(42), {
    ax: -8,
    az: 0,
    bx: 8,
    bz: 2,
    tall: 3,
    ground: (x, z) => 0.05 * x - 0.03 * z,
    originX: 10,
    originZ: -5,
    solid,
  });
  assert.ok(b.count > 1000);
  assert.ok(solid.length > 0);
  assert.ok(solid.every(s => Number.isFinite(s.x) && Number.isFinite(s.hx)));

  const wall = new GeometryBuilder();
  coursedWall(wall, mulberry32(11), { ax: 0, az: 0, bx: 6, bz: 0, heightAt: () => 2.2 });
  assert.ok(wall.count > 500);
});

test('an ashlar wall stands on the line it is drawn on, whichever way that runs, from either end', () => {
  const laid = (x0, z0, x1, z1, gap = null) => {
    const boxes = [];
    buildAshlarWall({ box: (...box) => boxes.push(box) }, mulberry32(5), { x0, z0, x1, z1, height: 2, thickness: 0.6, gap });
    return boxes;
  };
  for (const [x0, z0, x1, z1] of [
    [0, 0, 6, 2],
    [6, 2, 0, 0],
    [1, 5, -2, -4],
    [-3, 4, 3, -4],
  ]) {
    const long = Math.hypot(x1 - x0, z1 - z0),
      way = [(x1 - x0) / long, (z1 - z0) / long],
      reach = [];
    for (const [x, , z, sx, , , , turn] of laid(x0, z0, x1, z1)) {
      const along = (x - x0) * way[0] + (z - z0) * way[1];
      assert.ok(Math.abs((x - x0) * way[1] - (z - z0) * way[0]) < 1e-9, 'a block is on the line');
      assert.ok(Math.abs(Math.abs(Math.cos(turn) * way[0] - Math.sin(turn) * way[1]) - 1) < 1e-9, 'and lies along it');
      reach.push(along - sx / 2, along + sx / 2);
    }
    assert.ok(Math.abs(Math.min(...reach)) < 1e-9 && Math.abs(Math.max(...reach) - long) < 1e-9, 'from the one end to the other');
  }
  const doorway = laid(0, 0, 6, 2, [2, 4, 1.5]).filter(box => box[1] < 1);
  assert.ok(
    doorway.every(([x, , z]) => Math.abs(Math.hypot(x, z) - 3) > 0.9),
    'its doorway is measured along it',
  );
});

test('ashlar, flagstones, column drums and architectural fittings build deterministic geometry', () => {
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: () => {
      const canvas = { width: 0, height: 0 };
      canvas.getContext = () => ({
        createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: () => {},
      });
      return canvas;
    },
  };
  try {
    const kit = { stone: new GeometryBuilder(), wall: new GeometryBuilder(), trim: new GeometryBuilder(), cloth: new GeometryBuilder() };
    const rng = mulberry32(99);
    buildAshlarWall(kit.stone, rng, { x0: -5, z0: 0, x1: 5, z1: 0, height: 3, ragged: 0.3, gap: [4, 6, 2] });
    buildFlagstones(kit.stone, { x0: -3, z0: -3, x1: 3, z1: 3, size: 1 });
    buildColumnDrum(kit.wall, rng, { x: 0, y: 0, z: 2, radius: 0.4, length: 2.2, lying: true, yaw: 0.3 });
    buildColumnDrum(kit.wall, rng, { x: 2, y: 0, z: -2, radius: 0.35, length: 1.8, lying: false, yaw: 0 });
    assert.ok(kit.stone.count > 1000);
    assert.ok(kit.wall.count > 5000);
    assert.equal(ASHLAR_COURSE, 0.42);

    const group = new THREE.Group();
    const sites = [];
    const lantern = addWallLantern(kit, { group, x: -5, y: 3, z: 0, out: 0.2, ground: 0, onSite: (...args) => sites.push(args) });
    assert.equal(sites.length, 1);
    assert.ok(lantern.horn.isMesh && lantern.pool.isMesh);

    const water = addStillPool(group, { x: 0, y: 0.05, z: 0, width: 3, depth: 2 });
    assert.ok(water.isMesh);
    assert.equal(group.children.length, 3);
    const next = addLightPool(group, { x: 1, y: 0, z: 2, radius: 4 });
    const otherWater = addStillPool(group, { width: 7, depth: 4 });
    assert.equal(otherWater.geometry, water.geometry);
    assert.notEqual(addStillPool(group, { radius: 2 }).geometry, water.geometry);
    assert.equal(next.geometry, lantern.pool.geometry);
    assert.equal(next.material, lantern.pool.material);
    assert.notEqual(addLightPool(group, { x: 1, y: 0, z: 2, radius: 4, fogFades: true }).material, next.material);
    assert.notEqual(addLightPool(group, { x: 1, y: 0, z: 2, radius: 4, texture: new THREE.Texture() }).material, next.material);
  } finally {
    globalThis.document = prevDoc;
  }
});

// The stones of a wall as they were laid, `{ x, y, w }`: a stone's face stands 12 mm within its bed and joints, the dark core behind it does not.
const JOINT = 0.012,
  stonesOf = (boxes, course) =>
    boxes
      .filter(({ y }) => Math.abs(y - JOINT - Math.round((y - JOINT) / course) * course) < 1e-8)
      .map(({ x, y, w }) => ({ x, y: y - JOINT, w: w + 2 * JOINT }));

test('ragged ashlar keeps every upper stone supported over at least half its span', () => {
  const boxes = [];
  const stone = {
    box(...args) {
      const [x, y, , w] = args;
      boxes.push({ x, y, w });
    },
  };
  const course = 0.5;
  buildAshlarWall(stone, mulberry32(123), { x0: 0, z0: 0, x1: 14, z1: 0, height: 6, ragged: 0.95, seed: 9, course });
  const laid = stonesOf(boxes, course);
  let upper = 0;
  for (const block of laid) {
    if (block.y < 1e-8) continue;
    const below = laid.filter(other => Math.abs(other.y - (block.y - course)) < 1e-8);
    const a = block.x - block.w / 2;
    const b = block.x + block.w / 2;
    let supported = 0;
    for (const lower of below) {
      supported += Math.max(0, Math.min(b, lower.x + lower.w / 2) - Math.max(a, lower.x - lower.w / 2));
    }
    assert.ok(supported * 2 + 1e-8 >= block.w, `stone at ${block.x}, ${block.y} has only ${supported} of ${block.w} supported`);
    upper++;
  }
  assert.ok(laid.length > 20 && upper > 0, 'the fixture includes several supported upper courses');
});

test('an opening in an ashlar wall keeps its lintel and the full wall above it', () => {
  const boxes = [],
    stone = { box: (x, y, z, w) => boxes.push({ x, y, w }) };
  const course = 0.5;
  buildAshlarWall(stone, mulberry32(7), { x0: 0, z0: 0, x1: 10, z1: 0, height: 6, seed: 3, course, gap: [4, 6, 2] });
  const laid = stonesOf(boxes, course);
  // Over the doorway's middle, every course from its head to the wall's top is laid.
  for (let v = 2; v < 6; v += course) {
    const over = laid.some(c => Math.abs(c.y - v) < 1e-8 && c.x - c.w / 2 < 5 && c.x + c.w / 2 > 5);
    assert.ok(over, `the course at ${v} m spans the doorway`);
  }
  assert.ok(!boxes.some(c => c.y < 1.99 && c.x - c.w / 2 < 5 && c.x + c.w / 2 > 5), 'the doorway itself stays open');
});

test('rubble mounds, crater bowls, fallen boulders and breach fans build geometry and callbacks', () => {
  const builders = {
    rock: new GeometryBuilder(),
    stone: new GeometryBuilder(),
    wood: new GeometryBuilder(),
    wall: new GeometryBuilder(),
    earth: new GeometryBuilder(),
    basalt: new GeometryBuilder(),
  };
  const rng = mulberry32(55);
  const embers = { pos: [], dat: [] };
  const colliders = [];
  const scars = [];

  buildRubbleMound({ builders, random: rng, x: 5, z: 5, radius: 3, height: 1.2, emberHeat: 0.6, embers });
  assert.ok(embers.pos.length > 0 && embers.dat.length === embers.pos.length);

  buildCraterBowl({ builders, random: rng, x: -10, z: 8, crater: { x: -10, z: 8, r: 7, deep: 1.5 } });
  assert.ok(builders.earth.count > 1000);

  buildFallenBoulder({
    builders,
    random: rng,
    x: 15,
    z: -10,
    size: 3.2,
    crater: { x: 15, z: -10, r: 7.4, deep: 1.3 },
    onCollider: (...a) => colliders.push(a),
    onScar: (...a) => scars.push(a),
  });
  assert.ok(builders.basalt.count > 100);
  assert.equal(colliders.length, 1);
  assert.equal(scars.length, 1);

  buildBreachFan({
    builders,
    random: rng,
    centre: { x: 0, z: 0 },
    wallRadius: 60,
    deg: 25,
    half: 8,
    heightMax: 3.5,
    cutHalf: 2,
    onCollider: (...a) => colliders.push(a),
    onScar: (...a) => scars.push(a),
  });
  assert.ok(builders.stone.count > 500);
  assert.equal(scars.length, 2);
});

test('registerMoundRuins, raiseMoundRuins and createShapeBatches manage LOD streaming and instancing', async () => {
  const parent = new THREE.Group();
  const nearGroups = [];
  let warmed = 0;
  let handed = 0;
  registerMoundRuins([{ x: 40, z: -20, r: 30, h: 8 }], {
    nearGroups,
    raise: (mound, seed, far) =>
      raiseMoundRuins({
        parent,
        mound,
        seed,
        far,
        build: async () => ({
          walls: { position: new Float32Array(9), index: new Uint16Array([0, 1, 2]) },
          sherds: far ? null : { position: new Float32Array(9) },
        }),
        buildWallMesh: () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)),
        buildSherdMesh: (_s, holder) => holder.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1))),
        warmShaders: async () => {
          warmed++;
        },
        anyFrameDrawn: () => true,
        handToCard: async made => {
          handed += made.length;
        },
      }),
  });
  assert.equal(nearGroups.length, 2);
  const nearG = nearGroups[0].raise();
  const farG = nearGroups[1].raise();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(nearG.children.length, 2);
  assert.equal(farG.children.length, 1);
  assert.ok(nearG.children.every(m => m.visible));
  assert.equal(warmed, 2);
  assert.equal(handed, 3);

  const shapes = [new THREE.BoxGeometry(1, 1, 1), new THREE.OctahedronGeometry(0.5)];
  const batches = createShapeBatches(shapes, 4);
  batches.put(TRS(0, 0, 0), [0.8, 0.7, 0.6]);
  batches.put(TRS(2, 0, 0), [0.7, 0.6, 0.5]);
  batches.put(TRS(4, 0, 0), [0.9, 0.8, 0.7]);
  const out = new THREE.Group();
  const meshes = batches.addTo(out, new THREE.MeshStandardMaterial(), { castShadow: true });
  assert.equal(meshes.length, 2);
  assert.equal(meshes[0].count, 2);
  assert.equal(meshes[1].count, 1);
  assert.equal(meshes[0].castShadow, true);
  assert.equal(out.children.length, 2);
  for (const s of shapes) s.dispose();
});

test('a fire on coals is tongues rooted on its bed, and one site the size of it', () => {
  const group = new THREE.Group(),
    joints = buildThing(new GeometryBuilder(), 'fireplace', { breast: { wide: 2.3 } }),
    [{ place, bed }] = burningIn(joints),
    [x, y, z] = place,
    { core, site, update } = addFlame(group, { origin: { x: 10, z: 20 }, x, y, z, bed });
  assert.equal(core.parent, group);
  const [tongues] = core.children, // all in one draw
    one = new THREE.Matrix4(),
    seat = new THREE.Vector3(),
    tall = () => (tongues.getMatrixAt(0, one), seat.setFromMatrixColumn(one, 1).length());
  assert.ok(tongues.count > 2);
  for (let i = 0; i < tongues.count; i++) {
    tongues.getMatrixAt(i, one);
    seat.setFromMatrixPosition(one);
    assert.ok(Math.hypot(seat.x - 10 - x, seat.z - 20 - z) < bed.wide / 2, 'over its coals');
    assert.ok(seat.y <= y - bed.under + 1e-6 && seat.y > y - bed.under - bed.heap - 0.05, 'and rooted on them');
  }
  assert.equal(site.bed, bed.wide);
  const high = tall();
  update(0.2);
  assert.notEqual(tall(), high, 'they lick');
});

test('flame cores share a material per colour and brightness and keep custom mesh factories', () => {
  const group = new THREE.Group();
  const shape = new THREE.SphereGeometry(1);
  const shapes = { sph: shape };
  const first = addFlame(group, { shapes });
  const second = addFlame(group, { shapes, x: 3 });
  assert.notEqual(first.core, second.core);
  assert.equal(first.core.material, second.core.material);
  assert.notEqual(first.core.material, addFlame(group, { shapes, boost: 2 }).core.material);
  const custom = new THREE.Mesh(shape, new THREE.MeshBasicMaterial());
  assert.equal(addFlame(group, { shapes, makeGlowMesh: () => custom }).core, custom);
  assert.equal(second.core.position.x, 3);
});
