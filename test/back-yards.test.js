import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, PerspectiveCamera } from 'three';
import { createHouseKit, createUnitShapes } from '../index.js';
import { planBackYards, standYards } from '../geometry/towns/back-yards.js';
import { planCloseRows } from '../geometry/towns/close-rows.js';
import { houseYard, YARD_LIKELY } from '../geometry/towns/house-yard.js';
import { worldJobs } from '../rendering/world/world-jobs.js';
import { WORLD_TREES, standWorldTrees } from '../rendering/world/world-trees.js';
import { TREE_KINDS } from '../geometry/plants/tree-kinds.js';
import { createWorldGarden } from '../rendering/world/world-garden.js';
import { rectangleCorners, rectanglesOverlap } from '../math/plane/rectangles.js';

test('a world takes every registered tree by name, once each', () => {
  assert.equal(new Set(WORLD_TREES).size, WORLD_TREES.length);
  for (const name of Object.keys(TREE_KINDS)) assert.ok(WORLD_TREES.includes(name), name);
});

const lanes = [{ line: [[-60, 0], [60, 8]], width: 3 }, { line: [[-60, 34], [60, 30]], width: 4 }], // prettier-ignore
  houses = createHouseKit({ shapes: createUnitShapes() }),
  cornersOf = ({ x, z, wide, deep, turn }) => rectangleCorners(x, z, wide, deep, turn);

// Builds one, and tells how many triangles it took and what plants it asked for.
function built(own) {
  const kit = houses.kitNew(),
    planted = [],
    made = houseYard(houses.site({ ...kit, plant: name => planted.push(name) }, { seed: 3 }), { wide: 9, deep: 8, seed: 5, ...own });
  let triangles = 0;
  for (const builder of Object.values(kit)) triangles += (builder?.count || 0) / 3;
  return { ...made, planted, triangles };
}

test('yards lie behind the houses and on the empty plots, off the lanes and out of one another', () => {
  const plots = planCloseRows({ lanes, empty: 0.2, keepEmpty: true, seed: 7 }),
    yards = planBackYards({ plots, lanes, keepOff: [{ x: 0, z: 15, reach: 6 }] }),
    stand = plots.filter(plot => !plot.isEmpty).map(cornersOf);
  assert.ok(plots.length > stand.length, 'the empty plots are told');
  assert.ok(yards.length > stand.length / 2, `${yards.length} yards of ${stand.length} houses`);
  assert.ok(yards.some(({ plot }) => plot.isEmpty) && yards.some(({ plot }) => !plot.isEmpty));
  yards.forEach((yard, i) => {
    const corners = cornersOf(yard);
    assert.ok(yard.deep >= 3 - 1e-9 && yard.deep <= Math.max(11, yard.plot.deep));
    assert.ok(!stand.some(other => rectanglesOverlap(corners, other)), 'a yard lies in a house');
    assert.ok(!yards.slice(i + 1).some(other => rectanglesOverlap(corners, cornersOf(other))), 'two yards overlap');
    assert.ok(Math.hypot(yard.x, yard.z - 15) > 6);
  });
  assert.equal(planBackYards({ plots, lanes, within: () => false }).length, 0);
});

test('a yard holds what it is told, in clearly different forms, or what chance gives', () => {
  const garden = built({ bound: 'boards', holds: ['bed', 'bed', 'tree'] }),
    court = built({ bound: 'none', holds: ['well', 'washing', 'store'], path: 0 }),
    vine = built({ holds: ['vine'] });
  assert.equal(garden.trees.length, 1);
  assert.ok(garden.planted.length > 10 && garden.planted.every(name => ['cabbage', 'onion', 'bean', 'gourd'].includes(name)));
  assert.equal(court.planted.length, 0);
  assert.equal(court.solids.length, 1, 'only the well stops one where there is no wall');
  assert.ok(vine.planted.includes('grapevine'));
  assert.ok(vine.solids.length > court.solids.length);
  assert.throws(() => built({ holds: ['fountain'] }), /there is no "fountain"/);
  for (const name of Object.keys(YARD_LIKELY)) assert.ok(built({ bound: 'none', path: 0, holds: [name], detail: 1 }), name);
  assert.deepEqual(built({ seed: 11 }).triangles, built({ seed: 11 }).triangles);
  assert.notEqual(built({ seed: 11 }).triangles, built({ seed: 12 }).triangles);
});

test('from afar a yard is plainer, and a plot by itself is walled to its lane with a way in', () => {
  const holds = ['bed', 'store', 'wood', 'hens'];
  assert.ok(built({ holds, detail: 1 }).triangles < built({ holds }).triangles * 0.6);
  assert.ok(built({ holds, front: true }).solids.length > built({ holds }).solids.length);
});

test('the yards of a town are built where they lie, each by its own words, and their plants stand in the world', () => {
  const plots = planCloseRows({ lanes, empty: 0.2, keepEmpty: true, seed: 7 }),
    yards = planBackYards({ plots, lanes }),
    kit = houses.kitNew(),
    parent = new Group(),
    garden = createWorldGarden({ parent, frame: houses.kitFrame, seed: 2 }),
    site = () => houses.site({ ...kit, groundAt: () => 3, plant: garden.plant }, { seed: 1 }),
    { solids, trees } = standYards(yards, site, { groundAt: () => 3, words: () => ({ holds: ['tree', 'bed'], detail: 1 }), seed: 4 });
  assert.equal(trees.length, yards.filter(({ wide, deep }) => wide > 0 && deep > 0).length);
  assert.ok(solids.length >= yards.length * 3, 'walls stop one');
  for (const { x, z, size } of trees) {
    assert.ok(yards.some(yard => Math.hypot(yard.x - x, yard.z - z) < Math.hypot(yard.wide, yard.deep) / 2));
    assert.ok(size >= 0.55 && size <= 0.9);
  }
  assert.equal(garden.plant.orders().length, 1);
  const group = garden.stand();
  garden.update(2);
  assert.ok(parent.children.includes(group) && group.children.length > 0);
});

test('a tree stands in its own place, besides those that chance strews', () => {
  const at = [{ x: 4, z: -9, size: 0.6 }, { x: 40, z: 12 }], // prettier-ignore
    among = { parent: new Group(), camera: new PerspectiveCamera(), groundAt: () => 0, kinds: ['olive'], size: 200, seed: 3 };
  assert.deepEqual(standWorldTrees({ ...among, count: 0, at }).places, [{ x: 4, z: -9 }, { x: 40, z: 12 }]); // prettier-ignore
  assert.throws(() => standWorldTrees({ ...among, count: 0, at: [{ x: 4, z: -9, kind: 'palm' }] }), /"palm"/);
  const { places } = standWorldTrees({ ...among, count: 12, at });
  assert.ok(places.length > 2 && places.length <= 14);
});

test('a court can grow a lighter variety without changing the species or the other trees', async () => {
  const parent = new Group(),
    growth = { ash: { form: 1, greens: [0x889942], wood: 0xbaba9c } },
    stand = { parent, camera: new PerspectiveCamera(), groundAt: () => 0, count: 0, kinds: ['ash'], at: [{ x: 1, z: 3 }] },
    trees = standWorldTrees({ ...stand, growth, canopy: { light: { through: 0.2 } } });
  assert.equal(await trees.ready, 1);
  const tree = parent.children.find(mesh => mesh.geometry.attributes.aBark);
  assert.match(tree.material.customProgramCacheKey(), /trees:/);
  assert.match(tree.material.customProgramCacheKey(), /"through":0.2/);
  const grow = worldJobs()['grown tree'],
    input = { name: 'ash', seed: 0, ...growth.ash },
    { near, far } = grow(input);
  assert.ok(
    parent.children.some(
      mesh =>
        mesh.geometry.attributes.color?.array.length === near.color.length &&
        mesh.geometry.attributes.color.array.every((v, i) => v === near.color[i]),
    ),
  );
  const normal = grow({ name: 'ash', form: 1, greens: growth.ash.greens });
  for (const [model, other] of [
    [near, normal.near],
    [far, normal.far],
  ]) {
    assert.deepEqual(model.position, other.position);
    assert.notDeepEqual(model.color, other.color);
  }
  assert.throws(() => standWorldTrees({ ...stand, growth: { pine: {} } }), /"pine"/);
});

test('a registered tree and its distant picture grow in one worker job for the whole stand', async () => {
  const asked = [],
    jobs = worldJobs(),
    workers = {
      pooled: () => true,
      run: async (job, input) => {
        asked.push([job, input]);
        return jobs[job](input);
      },
    },
    trees = standWorldTrees({
      parent: new Group(),
      camera: new PerspectiveCamera(),
      groundAt: () => 0,
      kinds: ['ash'],
      at: [
        { x: 1, z: 2 },
        { x: -1, z: 2 },
      ],
      count: 0,
      seed: 12,
      workers,
    });
  assert.equal(await trees.ready, 2);
  const [grown, ...others] = asked;
  assert.deepEqual(grown, ['grown tree', { name: 'ash', seed: 12 }]);
  // (its picture is put into the sheet by a worker too, once)
  assert.deepEqual(
    others.map(([job, { rows }]) => [job, rows.length]),
    [['tree sheet', 1]],
  );
});
