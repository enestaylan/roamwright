import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { GB } from '../geometry/builder/builder.js';
import { BEEHIVE_STORE, buildBeehiveStore, buildBeehiveStoreRow } from '../geometry/towns/beehive-store.js';
import { buildLogPalisade, planVillagePalisade } from '../geometry/towns/fort-palisade.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { tellLandHouses } from '../geometry/towns/land-houses.js';
import { buildLonghouseHearth } from '../geometry/towns/longhouse-hearth.js';
import { C, createUnitShapes } from '../geometry/builder/primitives.js';
import { layHamlet } from '../geometry/towns/village-layout.js';

tellLandHouses(['longhouse']);

function assertFiniteBuilder(gb, label) {
  const parts = gb.parts(false);
  assert.ok(parts.position.length > 0, `${label} emitted geometry`);
  assert.ok(parts.position.every(Number.isFinite), `${label} positions finite`);
  assert.ok(parts.normal.every(Number.isFinite), `${label} normals finite`);
}

test('house kit longhouse builds shingle and bark roofs, bays, eaves hangings and custom slots', () => {
  const shapes = createUnitShapes();
  const { kitNew, genHouse } = createHouseKit({
    shapes,
    styles: {
      timber: {
        material: 'wood',
        storey: 3.1,
        timber: 0.9,
        jetty: 0,
        shutters: 0.4,
        shops: 0,
        balconies: 0,
        windowW: 0.7,
        windowH: 0.95,
        frame: 0x3b2c1e,
        door: 0x2c2016,
        trim: 0x857a6c,
      },
    },
  });

  const kitShingle = kitNew();
  const slots = [];
  genHouse(kitShingle, {
    x: 0,
    y: 0,
    z: 0,
    w: 9,
    d: 20,
    h: 3.2,
    rise: 3.6,
    rot: 0,
    style: 'timber',
    form: 'longhouse',
    bays: 6,
    eaves: 1.4,
    roof: 'shingle',
    hangings: { bones: true, shields: true, arch: true, custom: (_k, slot) => slots.push(slot) },
    hearth: true,
    col: C(0x6d5844),
    rc: C(0x52453b),
    seed: 101,
  });

  assert.equal(slots.length, 12, 'six bays on both sides invoke the under-eaves hanging slot');
  assertFiniteBuilder(kitShingle.wood, 'longhouse wood');
  assertFiniteBuilder(kitShingle.stone, 'longhouse stone');
  assertFiniteBuilder(kitShingle.roof, 'longhouse roof');

  const kitBark = kitNew();
  genHouse(kitBark, {
    x: 15,
    y: 0,
    z: 0,
    w: 8,
    d: 16,
    h: 3.0,
    rise: 3.0,
    rot: 0.4,
    style: 'timber',
    form: 'longhouse',
    roof: 'bark',
    hangings: 'bones',
    col: C(0x5d4c3c),
    rc: C(0x3f3329),
    seed: 102,
  });
  assertFiniteBuilder(kitBark.roof, 'bark roof');
  assert.notEqual(kitBark.wood.count, kitShingle.wood.count);
});

test('a high stone base leaves the door clear and the gable stays beneath the shingles', () => {
  const { kitNew, genHouse } = createHouseKit({
    shapes: createUnitShapes(),
    styles: { stone: { material: 'stone', frame: 0x453123, door: 0x473b32, trim: 0x998875 } },
  });
  const kit = kitNew();
  genHouse(kit, {
    form: 'longhouse',
    style: 'stone',
    w: 12,
    d: 22,
    h: 4,
    rise: 6,
    stoneBase: 1.4,
    x: 0,
    y: 0,
    z: 0,
    rot: 0,
    seed: 32,
    col: C(0x887760),
    rc: C(0x625344),
  });
  const p = kit.stone.parts(false).position;
  let peak = false;
  for (let i = 0; i < p.length; i += 3) {
    const x = Math.abs(p[i]),
      y = p[i + 1],
      z = p[i + 2];
    if (x > 5 && y < 2) assert.ok(z <= 11, 'plinth flush with doorway');
    if (y > 4) assert.ok(y <= 10 - x + 0.001, 'no projecting gable corners');
    if (y === 10 && z === 11) peak = true;
  }
  assert.ok(peak);
});

test('buildLonghouseHearth builds a central room hearthstone and registers a fire site', () => {
  const sites = [];
  const room = {
    B: { stone: new GB(), wood: new GB(), metal: new GB(), cloth: new GB() },
    addSite: site => sites.push(site),
  };
  const { bounds, fireSite } = buildLonghouseHearth(room, { x: 2, y: 0.1, z: -1, width: 2.2, length: 3.4, space: 'hall' });
  assert.equal(bounds.width, 2.2);
  assert.equal(sites.length, 1);
  assert.equal(fireSite.type, 'fire');
  assert.equal(fireSite.space, 'hall');
  assertFiniteBuilder(room.B.stone, 'hearth stone');
  assertFiniteBuilder(room.B.wood, 'hearth logs');
  assertFiniteBuilder(room.B.metal, 'hearth iron');
});

test('the corbelled shell faces outwards from plinth to cap', () => {
  const brick = new GB();
  buildBeehiveStore({ brick, stone: new GB() }, { door: false, yaw: 0.39 });
  const { position, normal } = brick.parts(false);
  assert.ok(position.length > 0);
  for (let i = 0; i < position.length; i += 3) {
    assert.ok(position[i] * normal[i] + position[i + 2] * normal[i + 2] > 0);
  }
});

test('beehive store builds single chambers and segmented rows seated on sloped ground', () => {
  const brick = new GB();
  const stone = new GB();
  const wood = new GB();
  const groundAt = (x, z) => 2 + x * 0.04 - z * 0.02;

  const single = buildBeehiveStore({ brick, stone, wood }, { x: 0, z: 0, groundAt });
  assert.ok(single.topY > groundAt(0, 0) + BEEHIVE_STORE.height);

  const row = buildBeehiveStoreRow({ brick, stone, wood }, { x: 12, z: 8, yaw: 0.35, count: 6, groundAt });
  assert.equal(row.chambers.length, 6);
  assert.ok(row.length > row.width);
  assertFiniteBuilder(brick, 'beehive brick');
  assertFiniteBuilder(stone, 'beehive plinth');
  assertFiniteBuilder(wood, 'beehive doors');
});

test('log palisade composes with village-layout and builds a roofed gate tunnel and wall-walk', () => {
  const ground = (x, z) => 0.5 * Math.sin(x * 0.03) + 0.3 * Math.cos(z * 0.03);
  const hamlet = layHamlet({
    origin: { x: 0, z: 0, y: 0 },
    way: 0.25,
    houses: 6,
    ground,
    random: mulberry32(55),
  });
  const plan = planVillagePalisade({
    center: [0, 0],
    homes: hamlet.homes,
    margin: 8,
    sides: 12,
    gateAngles: [0.25, 0.25 + Math.PI],
    gateTunnel: true,
  });

  // Every village house sits strictly inside the planned palisade radius
  for (const h of hamlet.homes) {
    assert.ok(Math.hypot(h.x, h.z) < plan.radius - 4, 'palisade clears village houses');
  }

  const gb = new GB();
  const built = buildLogPalisade(gb, {
    points: plan.points,
    gates: plan.gates,
    groundAt: ground,
    walkway: true,
    seed: 77,
  });

  assert.ok(built.postCount > 150, 'palisade builds a dense ring of vertical logs');
  assert.equal(built.gates.length, 2, 'two gate tunnels built');
  assert.ok(built.decks.length >= 2, 'gate tunnel floors and walkway decks returned');
  assert.ok(built.solids.length > 0);
  assertFiniteBuilder(gb, 'log palisade');
});
