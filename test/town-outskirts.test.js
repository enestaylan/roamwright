import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createHouseKit,
  createPlantList,
  createTownCemetery,
  createTownFields,
  createTownOutskirts,
  GeometryBuilder as GB,
  mulberry32,
  TOWN_OUTSKIRTS_DEFAULTS,
} from '../index.js';
import { defaultUnitShapes } from '../geometry/builder/primitives.js';
import { createProps } from '../geometry/props/props.js';

function makeOutskirts(extra = {}) {
  const shapes = defaultUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const props = createProps({ shapes, houseKit, vnoise: () => 0.5 });
  const { cemetery } = createTownCemetery({ shapes });
  const fields = createTownFields({ shapes, kitTilled: houseKit.kitTilled });
  const calls = { courtWalls: 0, palms: 0, houses: 0, forts: 0 };

  const outskirts = createTownOutskirts({
    shapes,
    houseKit,
    props,
    courtWall: () => {
      calls.courtWalls++;
    },
    cemetery,
    fields,
    penFlock: (sp, x, z) => ({ animals: [[x, sp.ground(x, z), z, 0, 1, 0, false]] }),
    palmGrove: (K, R, spots) => {
      calls.palms += spots.length;
    },
    placeHouse: () => {
      calls.houses++;
    },
    townFort: () => {
      calls.forts++;
    },
    seed: 17,
    createPlantList: () => createPlantList({ frame: houseKit.kitFrame }),
    outskirtsData: {
      kinds: {
        caravan: { w: 40, d: 44 },
        pens: { w: 30, d: 30 },
        well: { w: 12, d: 12 },
        midden: { w: 14, d: 14 },
        graves: { w: 28, d: 24 },
      },
      at: {
        port: [
          [
            ['caravan', 38, 12],
            ['pens', 68, -22],
            ['well', 22, -16],
            ['midden', 42, -32],
            ['graves', 86, 18],
          ],
          [['midden', 30, 0]],
        ],
      },
    },
    ...extra,
  });

  return { outskirts, houseKit, calls };
}

function makeKit(houseKit, { groundFn = () => 3 } = {}) {
  return {
    p: {
      half: 120,
      depth: 130,
      wall: 0xc8b698,
      gates: [
        { side: 'back', u: 0, outside: 'camp', fields: 1 },
        { side: 'left', v: 60, outside: 'shacks' },
      ],
      compound: { u: -155, v: 60, w: 110, d: 88 },
      forts: [{ u: 160, v: 80, w: 46, d: 40 }],
    },
    f: { id: 'port', x: 100, yaw: 0, water: 0, world: (u, v) => [u, -v] },
    sp: { ground: groundFn },
    stone: new GB(),
    grey: new GB(),
    wood: new GB(),
    rock: new GB(),
    kit: houseKit.kitNew(),
    doors: [],
    solids: [],
    orders: [],
    Y: (u, v) => groundFn(u, -v),
    G: (u, v) => groundFn(u, -v),
    solid(u, v, hx, hz, rot = 0) {
      this.solids.push({ u, v, hx, hz, rot });
    },
  };
}

test('createTownOutskirts builds camps, shacks, fields, garrison compound and all gate grounds', () => {
  const { outskirts, houseKit, calls } = makeOutskirts();
  const K = makeKit(houseKit);
  outskirts.buildOutskirts(K, mulberry32(42), false);

  assert.equal(calls.courtWalls, 1, 'garrison compound builds its court wall');
  assert.equal(calls.houses, 22, 'gateShacks places 22 road shacks');
  assert.equal(calls.forts, 1, 'outlyingForts builds configured forts on fit ground');
  assert.ok(calls.palms > 0, 'gateFields collects palms');
  assert.equal(K.doors.length, 1, 'garrison compound registers door lamps and standard braziers');
  assert.equal(K.left.length, 0, 'flat dry ground accepts all configured grounds');
  assert.equal(K.flocks.length, 1, 'pens ground populates flocks when penFlock is provided');
  assert.ok(K.perches.length >= 3 && K.perches.every(p => p.y >= 3 && Number.isFinite(p.yaw)), 'a midden notes where its birds stand');
  const bare = makeKit(houseKit);
  bare.left = [];
  bare.flocks = [];
  outskirts.gateGrounds(bare, mulberry32(42), { at: [60, 0], out: [1, 0] }, 0);
  assert.ok(bare.perches.length >= 3, 'a pass that kept no list of perches gets one');
  assert.ok(K.gateFar.parts().position.length > 0, 'distant gate-ground silhouettes populate gateFar');
  assert.ok(K.kit.cloth.parts().position.length > 0, 'tents, stalls, awnings and midden add cloth geometry');
  assert.ok(K.kit.wood.parts().position.length > 0, 'wagons, carts, troughs and thorn pens add wood geometry');
  assert.ok(K.orders.length >= 2, 'fields and graves push plant and cemetery orders');
  assert.equal(TOWN_OUTSKIRTS_DEFAULTS.shoreClear, 0.65);
});

test('createTownOutskirts records unfit wet or steep grounds in K.left and skips gateFar on detailOnly', () => {
  const { outskirts, houseKit } = makeOutskirts();
  const wetK = makeKit(houseKit, { groundFn: () => 0.2 });
  outskirts.buildOutskirts(wetK, mulberry32(7), true);
  assert.equal(wetK.gateFar, undefined, 'detailOnly skips distant gateFar pass');
  assert.equal(wetK.left.length, 7, 'all six low-lying grounds plus the wet fort are noted in K.left');
  assert.equal(wetK.flocks.length, 0, 'detailOnly skips flock creation');
});

test('picketLine and midden emit finite geometry directly into a house-kit bucket', () => {
  const { outskirts, houseKit } = makeOutskirts();
  const B = houseKit.kitNew();
  outskirts.picketLine(B, mulberry32(5), 24);
  outskirts.midden(B, mulberry32(5));
  for (const pos of [B.wood.parts().position, B.cloth.parts().position, B.stone.parts().position]) {
    assert.ok(pos.length > 0);
    for (let i = 0; i < pos.length; i++) assert.ok(Number.isFinite(pos[i]));
  }
});
