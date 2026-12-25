import assert from 'node:assert/strict';
import test from 'node:test';
import { createHouseKit, createTownQuarter, distantRoofs, GeometryBuilder as GB, mulberry32, ordersOf, plotTaken } from '../index.js';
import { defaultUnitShapes } from '../geometry/builder/primitives.js';
import { createProps } from '../geometry/props/props.js';

function makePlan(extra = {}) {
  return {
    half: 90,
    depth: 130,
    quay: 2.5,
    quayHalf: 80,
    domed: 0.4,
    plaster: [0xdccfb4, 0xcfbe9e],
    domes: [0x2e6f7f, 0x3b7b8b],
    streets: { along: [90], across: [0] },
    keep: { u: 0, v: 105, w: 46, d: 38, h: 12, col: 0xc2a078 },
    ...extra,
  };
}

function makeKit(plan, houseKit) {
  return {
    p: plan,
    f: { x: 10, yaw: 0, water: 0, world: (u, v) => [u, -v] },
    sp: { decks: [] },
    open: [{ u: -40, v: 80, w: 20, d: 20 }],
    stone: new GB(),
    wood: new GB(),
    kit: houseKit.kitNew(),
    orders: [],
    solids: [],
    Y: () => 2.5,
    G: () => 2.5,
    solid(u, v, hx, hz, rot = 0) {
      this.solids.push({ u, v, hx, hz, rot });
    },
  };
}

test('plotTaken rejects streets, keep, hill, open grounds and steep slopes', () => {
  const houseKit = createHouseKit({ shapes: defaultUnitShapes() });
  const K = makeKit(makePlan({ hill: { u: 45, v: 95, r: 14 } }), houseKit);

  assert.equal(plotTaken(K, 20, 90, 10, 10), true, 'blocks along-street');
  assert.equal(plotTaken(K, 0, 75, 10, 10), true, 'blocks across-street');
  assert.equal(plotTaken(K, 0, 105, 10, 10), true, 'blocks keep footprint');
  assert.equal(plotTaken(K, 45, 95, 10, 10), true, 'blocks hill radius');
  assert.equal(plotTaken(K, -40, 80, 10, 10), true, 'blocks open civic ground');
  assert.equal(plotTaken(K, -20, 68, 8, 8), false, 'allows clear flat lot');

  K.Y = u => u * 0.5;
  assert.equal(plotTaken(K, -20, 68, 10, 10), true, 'blocks steep slope');
});

test('createTownQuarter builds cityHouses, cityKeep, streetPalms and cityWaterfront', () => {
  const shapes = defaultUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const props = createProps({ shapes, houseKit, vnoise: () => 0.5 });
  const calls = { boxes: 0, walls: 0, palms: 0, quays: 0, piers: 0, seawalls: 0, yards: 0, moles: 0, palaces: 0 };

  const quarterKit = createTownQuarter({
    shapes,
    seed: 17,
    addBox: () => {
      calls.boxes++;
    },
    genHouse: houseKit.genHouse,
    kitAt: houseKit.kitAt,
    courtWall: () => {
      calls.walls++;
    },
    forms: { ziggurat: () => calls.palaces++ },
    palmGrove: (K, R, spots) => {
      calls.palms += spots.length;
    },
    skipPalm: (K, u) => u > 60,
    waterfront: {
      quayside: () => {
        calls.quays++;
      },
      quayDeck: () => ({ x: 0, z: 0, hx: 10, hz: 5 }),
      pier: () => {
        calls.piers++;
        return { x: 0, z: 0, hx: 2, hz: 15 };
      },
      harbourGear: () => [{ x: 0, z: 0 }],
      seawall: () => {
        calls.seawalls++;
      },
      navalYard: () => {
        calls.yards++;
      },
      moleRun: () => {
        calls.moles++;
      },
      propBoat: props.propBoat,
    },
  });

  const K = makeKit(
    makePlan({
      wall: 0xcab898,
      seawall: true,
      yard: { from: 40, to: 70 },
      moleRuns: [
        {
          pts: [
            [0, 0],
            [0, -40],
          ],
          top: 3,
        },
      ],
    }),
    houseKit,
  );
  const town = {
    items: { box: [], cyl: [], dome: [], eaves: [], gable: [], pyr: [] },
    add(kind, x, y, z, sx, sy, sz, ry, col) {
      this.items[kind].push({ x, y, z, sx, sy, sz, ry, col });
      return this.items[kind].length;
    },
  };
  const quarter = {
    entries: [],
    add(spec, ids) {
      this.entries.push({ spec, ids });
    },
  };

  const rng = mulberry32(42);
  quarterKit.cityHouses(K, rng, town, quarter);
  quarterKit.cityKeep(K, rng);
  quarterKit.streetPalms(K, rng);
  quarterKit.cityWaterfront(K, rng);
  quarterKit.harbourMoles(K);

  assert.ok(quarter.entries.length > 10, 'populates quarter house specs');
  assert.equal(calls.boxes, quarter.entries.length, 'registers collision box per house');
  assert.equal(calls.walls, 1, 'cityKeep builds court wall');
  assert.ok(calls.palms > 9, 'streetPalms places avenue and keep-court palms');
  assert.equal(calls.quays, 1);
  assert.equal(calls.piers, 3);
  assert.equal(calls.seawalls, 1);
  assert.equal(calls.yards, 1);
  assert.equal(calls.moles, 1, 'harbourMoles builds configured moleRuns');
  assert.equal(K.sp.decks.length, 4, 'quay deck plus three piers');

  const roofs = distantRoofs(town, { shapes });
  assert.ok(roofs.position.length > 0, 'distantRoofs merges house silhouettes');
  assert.ok(roofs.index.length > 0, 'distantRoofs produces indexed geometry');

  const palaceK = makeKit(makePlan({ keep: { u: 0, v: 90, w: 60, d: 50, form: 'ziggurat' } }), houseKit);
  quarterKit.cityKeep(palaceK, rng);
  assert.equal(calls.palaces, 1, "cityKeep leaves a form of the world's own to its builder");
});

test('ordersOf partitions far and near orders and packs meshes', () => {
  const a = new GB();
  a.box(0, 0, 0, 2, 2, 2, [0.5, 0.5, 0.5]);
  const b = new GB();
  b.box(3, 0, 0, 1, 1, 1, [0.4, 0.4, 0.4]);
  const orders = [{ mesh: a, mat: 'stone' }, { mesh: b, mat: 'stone', seen: { x: 0, z: 0, range: 200 } }, { plants: [{ shape: 'crop' }] }];

  const both = ordersOf(orders, true, false);
  assert.equal(both.far.length, 2);
  assert.equal(both.close.length, 1);
  assert.ok(both.far[0].mesh.position.length > 0);
  assert.ok(both.close[0].mesh.position.length > 0);

  const farOnly = ordersOf(orders, false, false);
  assert.equal(farOnly.far.length, 2);
  assert.equal(farOnly.close.length, 0);

  const nearOnly = ordersOf(orders, true, true);
  assert.equal(nearOnly.far.length, 0);
  assert.equal(nearOnly.close.length, 1);
});
