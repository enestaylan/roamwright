import { createQuayMasonry } from '../geometry/towns/quay-masonry.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Mesh, Raycaster, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { CRANE_EDGE, HARBOUR_WATERFRONT, bollardsAlong, craneX, quayDeck } from '../geometry/towns/harbour-front.js';
import { createHarbourKit } from '../geometry/towns/harbour-kit.js';
import { buildGangway } from '../geometry/towns/harbour-gangway.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { mulberry32 } from '../math/numbers/random.js';
import { deckTop } from '../motion/solids/spaces.js';

test('createHarbourKit builds waterfront stores, landing furniture, naval yard and seawall moles', () => {
  const shapes = createUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const moored = [];
  const placedHouses = [];
  const gates = [];
  const propsCalled = { crates: 0, goods: 0, netRack: 0, standard: 0, tollBooth: 0 };

  const harbour = createHarbourKit({
    shapes,
    kitAt: houseKit.kitAt,
    placeHouse: (K, rng, u, v, spec) => placedHouses.push({ u, v, spec }),
    quayGate: (K, u, v, y) => gates.push([u, v, y]),
    moor: (spec, x, sea, z, yaw, len) => moored.push({ spec, x, sea, z, yaw, len }),
    props: {
      crates: () => {
        propsCalled.crates++;
      },
      goods: () => {
        propsCalled.goods++;
      },
      netRack: () => {
        propsCalled.netRack++;
      },
      standard: () => {
        propsCalled.standard++;
      },
      tollBooth: () => {
        propsCalled.tollBooth++;
      },
    },
  });

  const solids = [];
  const decks = [];
  const K = {
    kit: houseKit.kitNew(),
    stone: new GB(),
    wood: new GB(),
    rock: new GB(),
    sp: { decks },
    f: { yaw: 0, world: (u, v) => [u, -v] },
    Y: () => 1.5,
    G: (u, v) => (v > 20 ? 3 : -2),
    solid: (...args) => solids.push(args),
    p: {
      quay: 2.6,
      quayHalf: 180,
      wall: 0xd8cbaa,
      yard: { from: 40, to: 180 },
      seawall: { centre: 120, moles: [[210, 5.5, 0]] },
    },
  };

  const plan = {
    town: {
      stores: [
        { u0: -120, u1: -20, v: 40, d: 13, district: 'stores' },
        { u0: -16, u1: 12, v: 36, d: 12, district: 'warehouse', house: { n: 3, shop: false } },
        { u0: 20, u1: 90, v: 40, d: 13, district: 'pitched', roofs: [0x8a5440, 0x5f6266] },
      ],
      landing: {
        gate: [0, 44],
        booth: [-7.5, 39],
        standards: [[-5, 36]],
        dryingNets: [[20, 26]],
        stoneLoads: [[-20, 28]],
        palms: [[10, 34]],
      },
    },
  };

  const rng = mulberry32(42);
  const palms = [];
  harbour.harbourStores(K, rng, plan);
  harbour.harbourLanding(K, rng, plan, palms);
  harbour.seawall(K, rng, 0);
  harbour.navalYard(K, rng, 0);

  assert.ok(placedHouses.length >= 5);
  assert.ok(placedHouses.some(house => house.spec.district === 'stores'));
  assert.ok(placedHouses.some(house => house.spec.district === 'warehouse'));
  const gabled = placedHouses.filter(house => house.spec.district === 'pitched');
  assert.ok(gabled.length >= 3);
  for (const { spec } of gabled) {
    assert.equal(spec.form, 'gable');
    assert.equal(spec.pitched, true);
    assert.equal(spec.frontage, undefined);
    assert.ok(spec.rise > 0 && spec.rise <= 5.2);
    assert.ok(Array.isArray(spec.rc) || typeof spec.rc === 'object');
    assert.equal(spec.loadingBay, true);
    assert.equal(spec.shop, false);
  }
  assert.ok(placedHouses.filter(house => house.spec.district === 'stores').every(house => house.spec.frontage === 'loft'));
  assert.ok(plan.storeGoods.length > 0);
  assert.equal(gates.length, 1);
  assert.equal(propsCalled.tollBooth, 1);
  assert.equal(propsCalled.netRack, 1);
  assert.ok(propsCalled.standard >= 4);
  assert.ok(propsCalled.crates + propsCalled.goods > 4);
  assert.equal(palms.length, 1);
  assert.equal(palms[0][3], 2.6);
  assert.ok(moored.length >= 4); // berths + 2 anchorage warships
  assert.ok(K.wood.count > 0); // gangways + spar ricks
  assert.ok(K.stone.count > 0); // seawall + mole lights + yard wall
  assert.ok(K.rock.count > 0); // sea armour rubble
  assert.ok(decks.length > 0); // seawall walkable deck
  assert.ok(solids.length >= 7);
});

test('createHarbourKit builds quayside masonry, quay deck, timber piers and working harbour gear', () => {
  const shapes = createUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const moored = [];
  const counts = { crane: 0, crates: 0, goods: 0, netRack: 0 };
  const harbour = createHarbourKit({
    shapes,
    kitAt: houseKit.kitAt,
    moor: (spec, x, sea, z, yaw, len, _rng, fishing) => moored.push({ spec, x, sea, z, yaw, len, fishing }),
    props: {
      crane: () => {
        counts.crane++;
      },
      crates: () => {
        counts.crates++;
      },
      goods: () => {
        counts.goods++;
      },
      netRack: () => {
        counts.netRack++;
      },
    },
  });

  assert.equal(harbour.CRANE_EDGE, CRANE_EDGE);
  // A crane snaps midway between bollards spaced by bollardStep starting bollardFrom from each end.
  const snapped = craneX(0, 100);
  const offset = (snapped + 100 - HARBOUR_WATERFRONT.bollardFrom) / HARBOUR_WATERFRONT.bollardStep;
  assert.ok(Math.abs(offset - Math.round(offset - 0.5) - 0.5) < 1e-9);

  const stone = new GB();
  const wood = new GB();
  const frame = { yaw: 0, world: (u, v) => [u, -v] };
  harbour.quayside(stone, mulberry32(7), 120, 2.6, 0xd8cbaa, -55);
  assert.ok(stone.count > 0);

  const qDeck = quayDeck(frame, 120, 2.6);
  assert.equal(qDeck.surface, 'stone');
  assert.equal(qDeck.hx, 120);
  assert.equal(qDeck.y, 2.6);

  const pDeck = harbour.pier(wood, mulberry32(11), frame, -40, 36, 2.6);
  assert.ok(wood.count > 0);
  assert.equal(pDeck.hx, HARBOUR_WATERFRONT.pierWidth / 2);
  assert.ok(Math.abs(pDeck.y - (2.6 - 0.07)) < 1e-9);

  const kit = houseKit.kitNew();
  const goods = harbour.harbourGear(kit, mulberry32(19), frame, -120, 100, 2.6, 0, {
    half: 120,
    spare: x => Math.abs(x + 40) < 7,
    stairX: -55,
    anchorage: [40, 60],
  });
  assert.ok(counts.crane >= 1);
  assert.ok(counts.goods + counts.crates + counts.netRack === goods.length && goods.length > 5);
  assert.ok(
    moored.some(m => Array.isArray(m.fishing)),
    'alongside fishing boats receive an exit heading',
  );
  assert.ok(moored.filter(m => m.fishing === null).length === 6, 'six vessels ride at anchor offshore');
  assert.ok(
    moored.every(m => (m.fishing ? m.len >= 8 && m.len < 14 : m.len >= 11 && m.len < 19)),
    "the default boats are a sea harbour's",
  );

  // a quay run set forward of the line along part of the front, its ends faced; a pier turned off straight out from it
  const runStone = new GB();
  harbour.quayside(runStone, mulberry32(7), 30, 2.6, 0xd8cbaa, null, { at: [50, -10], apron: 20, ends: [10, 0] });
  const plain = new GB();
  harbour.quayside(plain, mulberry32(7), 30, 2.6, 0xd8cbaa, null);
  assert.ok(runStone.count > plain.count, 'the faced end adds its wall');
  const runDeck = harbour.quayDeck(frame, 30, 2.6, 20, [50, -10]);
  assert.deepEqual([runDeck.x, runDeck.z, runDeck.hz], [50, -(-10 + 20 / 2 - 1.1), 20 / 2 + 1.1]);
  const turned = harbour.pier(new GB(), mulberry32(11), frame, 50, 36, 2.6, { v: -10, angle: 0.4 });
  assert.ok(Math.abs(Math.atan2(turned.s, turned.c) - 0.4) < 1e-9, 'its deck turned with it');
  assert.ok(turned.x > 50 && turned.z > 10, 'out over the water from its root, off to the side it turns to');

  // a crowded quay's boats lie close and more ride at anchor; its gear stands back from an edge set forward
  moored.length = 0;
  const near = harbour.harbourGear(houseKit.kitNew(), mulberry32(19), frame, -120, 100, 2.6, 0, {
    half: 120,
    stairX: -55,
    alongside: [8, 4],
    riders: 10,
    edge: -10,
  });
  assert.equal(moored.filter(m => m.fishing === null).length, 10);
  assert.ok(moored.filter(m => m.fishing).length > 12, 'alongside boats every 8 to 12 metres');
  assert.ok(
    near.every(g => g.v > -10),
    'the cargo stands on the quay, inland of its edge',
  );

  // a lake's harbour: its boats as small as the plan asks
  moored.length = 0;
  harbour.harbourGear(houseKit.kitNew(), mulberry32(19), frame, -120, 100, 2.6, 0, {
    half: 120,
    stairX: -55,
    fishing: [5, 2],
    riding: [6, 3],
  });
  assert.ok(moored.length > 6);
  assert.ok(moored.every(m => (m.fishing ? m.len >= 5 && m.len < 7 : m.len >= 6 && m.len < 9)));
  assert.equal(HARBOUR_WATERFRONT.pileStep, 4.5);

  // an island in the anchorage: the riders keep off it, each drawn as before and only those inside moved to its rim
  const ridersOf = keepOff => {
    moored.length = 0;
    harbour.harbourGear(houseKit.kitNew(), mulberry32(19), frame, -120, 100, 2.6, 0, { half: 120, stairX: -55, riders: 40, keepOff });
    return moored.filter(m => m.fishing === null);
  };
  const free = ridersOf([]),
    kept = ridersOf([[0, 120, 50]]);
  assert.ok(
    free.some(m => Math.hypot(m.x, m.z - 120) < 50),
    'some riders would lie on the island',
  );
  assert.ok(
    kept.every(m => Math.hypot(m.x, m.z - 120) > 50 - 1e-6),
    'none does',
  );
  kept.forEach((m, k) => {
    if (Math.hypot(free[k].x, free[k].z - 120) >= 50)
      assert.deepEqual([m.x, m.z, m.yaw, m.len], [free[k].x, free[k].z, free[k].yaw, free[k].len]);
  });
});

test('the stem, both projecting shoulders and a split parapet meet their floors in a turned harbour', () => {
  const gb = new GB();
  const yaw = 0.67;
  gb.M = new Matrix4().makeRotationY(yaw).setPosition(27, 0, -41);
  const frame = {
    yaw,
    world(u, v) {
      const p = new Vector3(u, 0, -v).applyMatrix4(gb.M);
      return [p.x, p.z];
    },
  };
  const rng = mulberry32(7);
  const harbour = createHarbourKit();
  const masonry = createQuayMasonry();
  const stone = 0xab9c85,
    top = 2;
  harbour.quayside(gb, rng, 40, top, stone, 2, { opening: [-2, 6] });
  const decks = [harbour.quayDeck(frame, 40, top)];
  decks.push(
    ...masonry.quayHead(gb, rng, frame, {
      at: [2, -2.1],
      reach: 12,
      stemWidth: 8,
      headWidth: 24,
      fenderReach: 1.2,
      sea: 0.5,
      headDepth: 6,
      foot: -5,
      top,
      stone,
    }),
  );
  const parapet = { at: [-15, 1.6], length: 14, width: 1.2, base: top, height: 0.7, stone };
  decks.push(masonry.quayParapet(gb, rng, frame, { ...parapet, spikeStep: 2 }));
  decks.push(masonry.quayParapet(gb, rng, frame, { ...parapet, at: [-30, 1.6], length: 8 }));
  const mesh = new Mesh(gb.build());
  function heights(u, z) {
    const [x, wz] = frame.world(u, -z);
    const ray = new Raycaster(new Vector3(x, 10, wz), new Vector3(0, -1, 0));
    return [deckTop(decks, x, wz), ray.intersectObject(mesh)[0]?.point.y ?? -Infinity];
  }
  for (const [x, z] of [
    [2, -0.6],
    [2, 0.1],
    [2, 2.08],
    [2, 2.12],
    [2, 14.08],
    [2, 14.12],
    [-9.8, 14.3],
    [13.8, 19.9],
  ]) {
    const [floor, drawn] = heights(x, z);
    assert.equal(floor, top);
    assert.ok(Math.abs(drawn - floor) < 0.051, `continuous walk at (${x}, ${z}), mesh ${drawn}`);
  }
  for (const [x, z] of [
    [-9, 13.8],
    [13, 13.8],
    [5, 20.3],
  ])
    assert.deepEqual(heights(x, z), [-Infinity, -Infinity]);
  // Sitting room behind the row of spikes; an unspiked run and a four-metre-wide landing between the two walls.
  for (const [x, z, h] of [
    [-21, -1.9, 2.7],
    [-30.1, -1.12, 2.7],
    [-24, -1.6, 2],
  ]) {
    const [floor, drawn] = heights(x, z);
    assert.equal(floor, h);
    assert.ok(Math.abs(drawn - floor) < 0.011);
  }
  // A spike juts from the masonry's sea face (1.06 m out from the wall's middle) below the coping, rising 0.44 rad: 0.3 m
  // out, the top of its bar is that far up the slope from its root, 0.32 m under the coping's top.
  const [, bar] = heights(-21, -0.76);
  assert.ok(Math.abs(bar - (top + 0.38 + 0.3 * Math.tan(0.44) + 0.035 / Math.cos(0.44))) < 0.002, `spike bar at ${bar}`);
  assert.ok(bar < top + 0.7);
  const [firstTread, firstStone] = heights(-10.22, 17.1);
  assert.ok(Math.abs(firstTread - (top - 0.19)) < 0.001 && Math.abs(firstStone - firstTread) < 0.001);
  const [pileFloor, pileCap] = heights(2, 21.03);
  assert.equal(pileFloor, -Infinity);
  assert.ok(Math.abs(pileCap - (top + 0.12)) < 0.001);
  assert.ok(decks.every(deck => deck.surface === 'stone'));
});

test('a parapet drives no spike where a bollard stands before its sea face', () => {
  assert.deepEqual(bollardsAlong(40), [-30, -22, -14, -6, 2, 10, 18, 26]);
  const gb = new GB();
  const frame = { yaw: 0, world: (u, v) => [u, -v] };
  const masonry = createQuayMasonry();
  const top = 2;
  // Spikes at -3, -1, 1 and 3 along; a bollard at -1.2 takes the place of the second.
  masonry.quayParapet(gb, mulberry32(3), frame, {
    at: [0, 1.6],
    length: 8,
    width: 1.2,
    base: top,
    height: 0.7,
    stone: 0xab9c85,
    spikeStep: 2,
    keepClear: [-1.2],
  });
  const mesh = new Mesh(gb.build());
  const drawn = u => new Raycaster(new Vector3(u, 10, -0.76), new Vector3(0, -1, 0)).intersectObject(mesh)[0]?.point.y;
  assert.equal(drawn(-1), undefined);
  for (const u of [-3, 1, 3]) assert.ok(Math.abs(drawn(u) - (top + 0.38 + 0.3 * Math.tan(0.44) + 0.035 / Math.cos(0.44))) < 0.002);
});

test('a boarding ramp follows the boards up over the rail and down to the ship in a rotated berth', () => {
  const wood = new GB();
  const yaw = 0.75;
  wood.M = new Matrix4().makeRotationY(yaw).setPosition(16, 0, 4);
  const frame = {
    world: (u, v) => {
      const point = new Vector3(u, 0, -v).applyMatrix4(wood.M);
      return [point.x, point.z];
    },
  };
  const decks = [];
  buildGangway(wood, frame, decks, {
    x: 2,
    width: 2.1,
    profile: [
      [0, 2],
      [8, 4],
      [11, 3],
    ],
    boards: [0.4, 0.3, 0.2],
    rail: [0.2, 0.2, 0.2],
  });
  const mesh = new Mesh(wood.build());
  for (const [z, expected] of [
    [0.1, 2.025],
    [4, 3],
    [7.99, 3.9975],
    [8.01, 4 - 0.01 / 3],
    [9.5, 3.5],
    [10.9, 3 + 0.1 / 3],
  ]) {
    const [x, wz] = frame.world(2, -z);
    const ray = new Raycaster(new Vector3(x, 10, wz), new Vector3(0, -1, 0));
    assert.ok(Math.abs(deckTop(decks, x, wz) - expected) < 0.001);
    assert.ok(Math.abs(ray.intersectObject(mesh)[0].point.y - expected) < 0.001);
  }
  assert.equal(deckTop(decks, ...frame.world(3.1, -3)), -Infinity);
});

test('the two gangway slopes support their exact shared endpoint away from the world origin', () => {
  const frame = { world: (u, v) => [u, -312.3 - v] };
  const decks = [];
  buildGangway(new GB(), frame, decks, {
    x: 0,
    width: 2,
    profile: [
      [2.7, 1.9],
      [3, 2],
      [7.3, 1],
    ],
    boards: [0.4, 0.3, 0.2],
    rail: [0.2, 0.2, 0.2],
  });
  assert.ok(Math.abs(deckTop(decks, ...frame.world(0, -3)) - 2) < 1e-10);
  assert.equal(deckTop(decks, ...frame.world(0, -7.30001)), -Infinity);
});
