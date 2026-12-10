import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import * as THREE from 'three';
import { gardenBoundary } from '../geometry/garden-boundary.js';
import { createHouseKit } from '../geometry/house-kit.js';
import { KIT_KEYS } from '../geometry/house-kit-frame.js';
import { createGardenPlantShapes, createPlantList, GARDEN_PLANT_LOBES, GARDEN_PLANT_SEEN } from '../geometry/plant-garden.js';
import { createUnitShapes } from '../geometry/primitives.js';
import { alongRim, createTownGarden } from '../geometry/town-garden.js';
import { mulberry32 } from '../math/random.js';
import { createGardenPlants } from '../rendering/plant-garden.js';

test('alongRim traces all four sides of a rectangle continuously', () => {
  const rect = [2, 12, -4, 2]; // w=10, d=6, perimeter=32
  assert.deepEqual(alongRim(rect, 0), [2, -4]);
  assert.deepEqual(alongRim(rect, 5), [7, -4]);
  assert.deepEqual(alongRim(rect, 10), [12, -4]);
  assert.deepEqual(alongRim(rect, 13), [12, -1]);
  assert.deepEqual(alongRim(rect, 16), [12, 2]);
  assert.deepEqual(alongRim(rect, 21), [7, 2]);
  assert.deepEqual(alongRim(rect, 26), [2, 2]);
  assert.deepEqual(alongRim(rect, 29), [2, -1]);
});

test('createGardenPlantShapes and createGardenPlants build cached instanced foliage cells', () => {
  const shapes = createGardenPlantShapes();
  const plants = createGardenPlants();
  for (const kind of Object.keys(GARDEN_PLANT_LOBES)) {
    const g1 = shapes.plantShape(kind);
    const g2 = shapes.plantShape(kind);
    assert.equal(g1, g2);
    assert.ok(shapes.geometries.has(g1));
    assert.ok(g1.attributes.position.count > 0);
    assert.ok(g1.attributes.aLeaf.count === g1.attributes.position.count);

    const cell = {
      matrices: new Float32Array(new THREE.Matrix4().makeTranslation(3, 0, -2).elements),
      colours: new Float32Array([0.3, 0.5, 0.25]),
    };
    const group = plants.plantsMesh({ shape: kind, cells: [cell] });
    assert.equal(group.children.length, 1);
    const mesh = group.children[0];
    assert.equal(mesh.count, 1);
    assert.equal(mesh.castShadow, true);
    assert.equal(mesh.receiveShadow, true);
    assert.equal(mesh.matrixAutoUpdate, false);
    assert.ok(plants.geometries.has(mesh.geometry));
    assert.ok(mesh.boundingSphere && mesh.boundingSphere.radius > 0);
  }
  assert.throws(() => shapes.plantShape('unknown'), /Unknown garden plant shape/);
});

test('createTownGarden builds walls, pavilion, beds, water planes, palms, colliders and plant orders', () => {
  const shapes = createUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const garden = createTownGarden({
    shapes,
    archRing: houseKit.archRing,
    facePut: houseKit.facePut,
    kitPush: houseKit.kitPush,
    kitPop: houseKit.kitPop,
    kitAt: houseKit.kitAt,
  });
  const kit = houseKit.kitNew();
  const decks = [];
  const solids = [];
  const orders = [];
  const glows = [];
  const K = {
    kit,
    sp: { decks },
    f: { yaw: 0, world: (u, v) => [u, -v] },
    Y: () => 2.0,
    orders,
    solid: (...args) => solids.push(args),
    glow: (...args) => glows.push(args),
  };
  const palms = [];
  const plan = { town: { kept: [{ id: 'g', u: 0, v: 40, w: 66, d: 30, garden: true }] } };
  garden.townGardens(K, mulberry32(42), plan, palms);

  assert.ok(kit.wall.count > 0);
  assert.ok(kit.stone.count > 0);
  assert.ok(kit.wood.count > 0);
  assert.ok(kit.roof.count > 0);
  assert.ok(kit.cloth.count > 0);
  assert.equal(decks.length, 1);
  assert.equal(glows.length, 3); // two rills and central pool
  assert.ok(palms.length >= 12);
  assert.equal(solids.length, 6); // 5 wall segments + pavilion
  const plantOrders = orders.filter(o => o.plants);
  assert.deepEqual(plantOrders.map(o => o.plants.shape).sort(), ['bloom', 'hedge', 'shrub']);
  for (const o of plantOrders) {
    assert.ok(o.plants.cells.length > 0);
    assert.ok(Number.isFinite(o.seen.range) && o.seen.range > 0);
  }
});

test('no perimeter tree of a garden stands on its gate walk, at any width', () => {
  const shapes = createUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const garden = createTownGarden({ shapes, ...houseKit });
  const walkClear = 3 / 2 + 1; // half the walk and a metre: a trunk nearer stood in the walk's rill (w 46 had one before the fix)
  for (const d of [30, 36])
    for (let w = 24; w <= 92; w += 0.5) {
      const K = {
        kit: houseKit.kitNew(),
        sp: { decks: [] },
        f: { yaw: 0, world: (u, v) => [u, -v] },
        Y: () => 2.0,
        orders: [],
        solid: () => {},
        glow: () => {},
      };
      const palms = [];
      garden.townGardens(K, mulberry32(7), { town: { kept: [{ id: 'g', u: 0, v: 40, w, d, garden: true }] } }, palms);
      assert.ok(palms.length > 0, `w ${w} has trees`);
      // The garden stands at u 0, so a tree's distance from the walk's line is its |u|.
      for (const [u] of palms) assert.ok(Math.abs(u) >= walkClear, `w ${w}, d ${d}: a tree ${Math.abs(u).toFixed(2)} m from the walk`);
    }
});

test('createPlantList transforms by frame, applies optional colour drift and partitions orders with reach', () => {
  const frame = new THREE.Matrix4().makeTranslation(10, 2, -5);
  const driftCalls = [];
  const plant = createPlantList({
    frame,
    colourDrift: (wx, wz, share, out, strength) => {
      driftCalls.push({ wx, wz, share, strength });
      out[0] = 0.8;
      out[1] = 1.1;
      out[2] = 0.9;
    },
  });
  plant('shrub', [0.2, 0.4, 0.1], new THREE.Matrix4().makeTranslation(3, 0, 4));
  plant('bloom', [0.8, 0.3, 0.2], new THREE.Matrix4().makeTranslation(-1, 0, 2));
  const orders = plant.orders();
  assert.deepEqual(
    orders.map(o => o.plants.shape),
    ['shrub', 'bloom'],
  );
  assert.equal(driftCalls.length, 2);
  assert.equal(driftCalls[0].wx, 13);
  assert.equal(driftCalls[0].wz, -1);
  assert.equal(driftCalls[0].strength, 0.85);
  assert.equal(driftCalls[1].strength, 0.12);
  const shrubCell = orders[0].plants.cells[0];
  assert.ok(Math.abs(shrubCell.colours[0] - 0.16) < 1e-6);
  assert.ok(Math.abs(shrubCell.colours[1] - 0.44) < 1e-6);
  assert.equal(orders[0].seen.x, 13);
  assert.equal(orders[0].seen.z, -1);
  assert.equal(orders[0].seen.range, GARDEN_PLANT_SEEN.shrub);
});

test("createTownGarden's pavilion takes a tiled pyramid in place of its drum, dome and brass finial when the palette asks", () => {
  const shapes = createUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const floats = geometry => (geometry.index ? geometry.toNonIndexed() : geometry).attributes.position.array.length;
  const build = palette => {
    const garden = createTownGarden({ shapes, ...houseKit, palette });
    const kit = houseKit.kitNew();
    const rng = mulberry32(7);
    garden.pavilion(kit, rng, 0, [0.6, 0.6, 0.55], [0.7, 0.7, 0.65], [0.5, 0.3, 0.2], [0.3, 0.2, 0.1]);
    return { kit, draws: rng() };
  };
  const domed = build(undefined);
  const pitched = build({ pavilionRoof: 'pyramid' });
  assert.equal(domed.kit.roof.count, floats(shapes.dome16));
  assert.equal(pitched.kit.roof.count, floats(shapes.pyr));
  assert.equal(domed.kit.wood.count, pitched.kit.wood.count); // the posts and the beam are the same
  assert.equal(domed.kit.stone.count - pitched.kit.stone.count, floats(shapes.cyl16)); // no drum
  assert.equal(domed.draws, pitched.draws); // and no number drawn more or fewer
  const ys = pitched.kit.roof.p.filter((_, i) => i % 3 === 1);
  assert.ok(Math.max(...ys) > 7.5 && Math.max(...ys) < 8.2); // its peak 3.4 m above the 4.2 m posts and the eaves
  assert.ok(Math.min(...ys) > 4.6 && Math.min(...ys) < 4.8);
});

// Builds kept garden plots on flat ground at height 2 and returns what they gave, with the next number of the town's stream.
function buildGardens(kept, seed = 11) {
  const shapes = createUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const garden = createTownGarden({ shapes, ...houseKit });
  const kit = houseKit.kitNew();
  const out = { kit, solids: [], glows: [], orders: [], palms: [] };
  const K = {
    kit,
    sp: { decks: [] },
    f: { yaw: 0.3, world: (u, v) => [u, -v] },
    Y: () => 2,
    orders: out.orders,
    solid: (...args) => out.solids.push(args),
    glow: (...args) => out.glows.push(args),
  };
  const rng = mulberry32(seed);
  garden.townGardens(K, rng, { town: { kept } }, out.palms);
  out.next = rng();
  return out;
}
const plantHeights = (orders, shape) =>
  orders
    .filter(o => o.plants?.shape === shape)
    .flatMap(o => o.plants.cells.flatMap(c => Array.from(c.matrices.filter((_, i) => i % 16 === 13))));

test('a garden that asks for neither a raised nor a dry look is built byte for byte as before those looks', () => {
  const hash = createHash('sha256');
  for (const w of [38, 46, 66]) {
    const { kit, solids, glows, orders, palms } = buildGardens([{ u: 0, v: 40, w, d: 32, garden: true }]);
    for (const k of KIT_KEYS) {
      hash.update(kit[k].positions.subarray(0, kit[k].count));
      hash.update(kit[k].colours.subarray(0, kit[k].count));
    }
    const cells = orders.map(o => [o.plants.shape, o.plants.cells.map(c => [Array.from(c.matrices), Array.from(c.colours)])]);
    hash.update(JSON.stringify([solids, glows, palms, cells]));
  }
  // Recorded on the garden as it stood before `raised` and `dry` were added.
  assert.equal(hash.digest('hex'), 'b7f7de6a39a8ac5b9d66533afa8fb6a7aaf26aba0130a67daa53ea52e6a6543f');
});

test('a raised garden lifts its beds onto terraces, its trees with them, and adds the terraces and the stair as colliders', () => {
  const plot = { u: 0, v: 40, w: 52, d: 32, garden: true };
  const plain = buildGardens([plot]);
  const raised = buildGardens([{ ...plot, raised: { rise: 1, steps: 2 } }]);
  assert.equal(raised.next, plain.next); // the town's stream is drawn as far either way
  const ground = 2;
  assert.ok(Math.min(...plantHeights(plain.orders, 'shrub')) < ground);
  const shrubs = plantHeights(raised.orders, 'shrub');
  assert.ok(Math.min(...shrubs) > ground + 1 - 0.1); // nothing grows below the gate row's terrace
  assert.ok(Math.max(...shrubs) > ground + 2); // the far row stands two rises up
  assert.ok(raised.palms.length > 0);
  for (const palm of raised.palms) assert.ok([ground + 1, ground + 2].includes(palm[3]), `a tree at height ${palm[3]}`);
  assert.ok(raised.solids.length > plain.solids.length + 4); // a collider per terrace and one for the stair
  assert.equal(raised.glows.length, plain.glows.length); // its water still runs
  assert.ok(raised.kit.stone.count > plain.kit.stone.count);
  const defaults = buildGardens([{ ...plot, raised: true }]);
  assert.ok(Math.max(...plantHeights(defaults.orders, 'shrub')) > ground + 2.2); // 1.1 m rises, two of them
});

test('a dry garden has no water, no flowers and no living tree, and draws the town stream as far as a living one', () => {
  const plot = { u: 0, v: 40, w: 52, d: 32, garden: true };
  const living = buildGardens([plot]);
  for (const look of [{ dry: true }, { dry: true, raised: true }]) {
    const dead = buildGardens([{ ...plot, ...look }]);
    assert.equal(dead.next, living.next);
    assert.equal(dead.glows.length, 0);
    assert.equal(dead.palms.length, 0);
    assert.deepEqual(dead.orders.map(o => o.plants.shape).sort(), ['hedge', 'shrub']);
    assert.ok(plantHeights(dead.orders, 'hedge').length < plantHeights(living.orders, 'hedge').length); // gaps where it died back
    assert.ok(dead.kit.wood.count > living.kit.wood.count); // the bare trees' limbs
    assert.equal(dead.kit.stain.count, 0); // no raked earth
  }
});

test('a blind garden passage keeps its walking width, closes its far end and grows its palms off the town stream', () => {
  const passage = { u: 6, v: 31, width: 1.8, length: 21, gardenWidth: 6, palmsPerSide: 4, crownScale: 0.8 };
  function build(near = true) {
    const kit = createHouseKit({ shapes: createUnitShapes() });
    const garden = createTownGarden({ ...kit });
    const solids = [],
      palms = [];
    const K = {
      kit: kit.kitNew(),
      sp: { decks: [] },
      f: { yaw: 0, world: (u, v) => [u, -v] },
      Y: (u, v) => 1 + v / 60,
      orders: [],
      solid: (...args) => solids.push(args),
    };
    const rng = () => assert.fail('the passage took a draw from the town');
    garden.townGardens(K, rng, { town: { kept: [] } }, palms, passage, near);
    assert.equal(palms.length, 0);
    const order = K.orders.find(order => order.pinnate);
    return { solids, palms: order.palms, kit: K.kit };
  }
  const { solids, palms, kit } = build();
  const blocked = (u, v) => solids.some(([x, z, hx, hz]) => Math.abs(u - x) <= hx && Math.abs(v - z) <= hz);
  for (let v = passage.v; v < passage.v + passage.length - 0.4; v += 0.25)
    for (const offset of [-0.9, 0, 0.9]) assert.equal(blocked(passage.u + offset, v), false);
  assert.ok(blocked(passage.u, passage.v + passage.length));
  assert.equal(palms.length, 8 * 16);
  for (let i = 0; i < palms.length; i += 16) {
    const u = palms[i + 12],
      y = palms[i + 13],
      v = -palms[i + 14],
      scaleY = palms[i + 5];
    assert.ok(Math.abs(u - passage.u) > passage.width / 2 + 0.8);
    assert.ok(v > passage.v && v < passage.v + passage.length);
    assert.ok(y >= 1 + v / 60 && scaleY > 0.77 && scaleY < 0.83);
  }
  const far = build(false);
  assert.deepEqual(far.palms, palms);
  assert.equal(far.kit.wall.count, 0);
  assert.ok(kit.stone.count > 0 && kit.stain.count > 0);
  const repeat = build();
  assert.deepEqual(repeat.palms, palms);
  assert.deepEqual(repeat.kit.wood.parts().position, kit.wood.parts().position);
});

test('chipped render, its broken edges and the stone bed partition one wall face', () => {
  const kit = createHouseKit({ shapes: createUnitShapes() }).kitNew();
  gardenBoundary(kit, { length: 22, height: 3.2, drop: 0.4, plaster: [1, 1, 1], stone: [0.6, 0.5, 0.4], rng: mulberry32(47) });
  let area = 0,
    rims = 0,
    bedTriangles = 0;
  for (const builder of [kit.wall, kit.stone]) {
    const p = builder.positions;
    for (let i = 0; i < builder.count; i += 9) {
      if (builder === kit.stone) {
        const depths = [p[i + 2], p[i + 5], p[i + 8]];
        const atBed = depths.filter(z => Math.abs(z - 0.282) < 1e-6).length;
        if (!atBed) continue; // coping
        if (atBed < 3) {
          assert.ok(depths.every(z => Math.abs(z - 0.282) < 1e-6 || Math.abs(z - 0.3) < 1e-6));
          rims++;
          continue;
        }
        bedTriangles++;
      }
      if (builder.normals[i + 2] <= 0) continue; // the back and ends have no street-facing area
      const projected = ((p[i + 3] - p[i]) * (p[i + 7] - p[i + 1]) - (p[i + 4] - p[i + 1]) * (p[i + 6] - p[i])) / 2;
      assert.ok(projected > 0, 'a triangle faces away from the street');
      area += projected;
    }
  }
  assert.ok(Math.abs(area - 22 * 4.2) < 1e-4);
  assert.ok(rims > 0 && bedTriangles > 0);
  assert.equal(kit.stain.count, 0);
});
