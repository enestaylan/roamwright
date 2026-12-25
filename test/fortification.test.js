import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  CITY_WALL,
  addBattlement,
  addMerlonRow,
  addPortcullis,
  addRadialMerlons,
  addRampDeck,
  addRoundTower,
  buildFlaggedWallWalk,
  buildGateApron,
  buildGateCauseway,
  buildKeepCitadel,
  buildKeepTowers,
  buildPolylineWall,
  buildPortalGateway,
  buildRingFortification,
  createCityFortification,
  createGreatWalls,
  createHouseKit,
  createNoise,
  createSeawall,
  createSpaces,
  createTerraceFrame,
  createTerraceGates,
  createTerraceWall,
  createUnitShapes,
  createWallRuns,
  GeometryBuilder,
  greatGateMouth,
  mulberry32,
  planTerrace,
  portalGatewayLights,
  TERRACE_DEFAULTS,
  wallAt,
  wallGateFrames,
} from '../index.js';
import { townFrame } from '../geometry/towns/land-town-ground.js';
import { PLANT_NAMES } from '../geometry/plants/plant-models.js';
import { C, TRS } from '../geometry/builder/primitives.js';
import { dim } from '../math/numbers/color.js';

const shapes = createUnitShapes();
const houseKit = createHouseKit({ shapes });

test('shared fortification parts emit finite geometry, decks and gate frames', () => {
  const gb = new GeometryBuilder();
  addRadialMerlons(gb, { x: 0, y: 5, z: 0, radius: 3, count: 10, width: 1.1, height: 0.9, depth: 0.5, color: [0.6, 0.55, 0.5] });
  addMerlonRow(gb, 12, { y: 4, z: 2, color: [0.6, 0.55, 0.5] });
  addRoundTower(gb, { x: 15, y: 0, z: -8, diameter: 6, height: 10, color: [0.6, 0.55, 0.5], cylinder: shapes.cyl16, loops: 4 });
  addBattlement(gb, { u0: -10, v0: 0, u1: 10, v1: 0, y: 8, color: [0.6, 0.55, 0.5] });
  addPortcullis(gb, { at: (s, o) => [s, o], along: 0, out: 1, angle: 0, y: 0, width: 6, height: 5, grille: 3.5 });
  const parts = gb.parts(false);
  assert.ok(parts.position.length > 0);
  assert.ok(parts.position.every(Number.isFinite));

  const decks = [];
  addRampDeck(decks, (u, v) => [u, -v], { u0: 0, v0: 0, u1: 0, v1: 10, y0: 0, y1: 4, width: 3 });
  assert.equal(decks.length, 1);
  assert.ok(Math.abs(decks[0].k - 0.4) < 1e-6);

  const wall = [
    [0, 0],
    [100, 0],
    [100, 100],
  ];
  const frames = wallGateFrames(wall, [
    { id: 'north', x: 50, z: 2 },
    { id: 'east', x: 98, z: 40 },
  ]);
  assert.equal(frames[0].leg, 0);
  assert.equal(frames[0].x, 50);
  assert.equal(frames[0].z, 0);
  assert.equal(frames[1].leg, 1);
  assert.equal(frames[1].x, 100);
  assert.equal(frames[1].z, 40);
});

test('city fortification builds round, square, inland, great-wall, court-wall and quay-gate circuits', () => {
  const ground = (x, z) => 2 + Math.sin(x * 0.02) * Math.cos(z * 0.02);
  const { addBox } = createSpaces({ ground });
  const marks = {};
  const markWall = (sp, x, z, hx, hz, rot) => (marks[sp.id] ??= []).push({ x, z, hx, hz, rot });
  const great = createGreatWalls({ markWall });
  const fort = createCityFortification({
    ground,
    addBox,
    markWall,
    shapes,
    archOpening: houseKit.archOpening,
    archRing: houseKit.archRing,
    facePut: houseKit.facePut,
    kitNew: houseKit.kitNew,
    greatWalls: great.greatWalls,
    greatGateMouth: great.greatGateMouth,
  });

  for (const [id, extra] of [
    ['round-port', { round: true }],
    ['low-enclosure', { lowWall: 2, inland: true }],
    ['square-inland', { round: false, inland: true }],
    ['great-capital', { wallWalk: true }],
    ['great-inland', { wallWalk: true, inland: true }],
  ]) {
    const plan = {
      yaw: 0.2,
      half: 80,
      depth: 140,
      wall: 0xb0a088,
      gates: [
        { side: 'back', u: 0, great: !!extra.wallWalk },
        { side: 'left', v: 70 },
        { side: 'right', v: 70 },
        ...(extra.inland ? [{ side: 'front', u: 0, ajar: true }] : []),
      ],
      ...extra,
    };
    const frame = townFrame({ id, plan, x: 0, z: 0, water: 0 });
    const decks = [];
    const space = { id, decks, grid: new Map(), ground };
    const K = fort.cityKit(space, frame);
    fort.cityWalls(K, mulberry32(42));
    fort.courtWall(K, 0, 70, 44, 36, 8, C(plan.wall), 3);
    fort.quayGate(K, 0, 12, ground(...frame.world(0, 12)));
    assert.ok(K.stone.count > 1000, id);
    assert.ok(K.wood.count > 0, id);
    assert.ok(K.doors.length >= plan.gates.length + 2, id);
    // a plan keeping watch fires has one on every tower's top, over its shaft
    const watched = fort.cityKit(
      { id: `${id}-watched`, decks: [], grid: new Map(), ground },
      townFrame({ id, plan: { ...plan, towerFires: true }, x: 0, z: 0, water: 0 }),
    );
    fort.cityWalls(watched, mulberry32(42));
    const raised = watched.doors.flatMap(d => d.fires).filter(f => f.length === 3);
    if (!extra.wallWalk) assert.ok(raised.length >= 4, `${id}: watch fires on the towers`);
    assert.ok(
      raised.every(([u, v, y]) => y > watched.Y(u, v) + (extra.lowWall ? extra.lowWall + 2 : CITY_WALL.height + 4)),
      `${id}: each on its tower's top`,
    );
    assert.ok(
      K.doors.flatMap(d => d.fires).every(f => f.length === 2),
      `${id}: none without the plan's word`,
    );
    assert.ok((marks[id]?.length ?? 0) > 0, id);
    if (extra.wallWalk) assert.ok(decks.length > 10, 'great walls register walkable decks');
    // a court may have its gate in another side: its lamps and fires stand outside that side
    const doors = K.doors.length;
    fort.courtWall(K, 0, 70, 44, 36, 8, C(plan.wall), 3, 2);
    const gate = K.doors[doors];
    assert.ok(gate.lamps.every(([, v]) => v > 70 + 18) && gate.fires.every(([, v]) => v > 70 + 18), 'the gate faces +v');
    assert.ok(
      gate.lamps.every(([u]) => Math.abs(u) < 6),
      'in the middle of the side',
    );
  }
  // a low-walled town may build a gate's leaves and towers apart, so that a scene can bring them down
  {
    const plan = { yaw: 0, half: 60, depth: 90, wall: 0xb0a088, lowWall: 2, inland: true, gates: [{ side: 'right', v: 45 }] };
    const K = fort.cityKit({ id: 'apart', decks: [], grid: new Map(), ground }, townFrame({ id: 'apart', plan, x: 0, z: 0, water: 0 }));
    const parts = {};
    K.gatePart = (gate, part) =>
      gate.side === 'right' ? (parts[part] = { stone: new GeometryBuilder(), wood: new GeometryBuilder() }) : null;
    const stone = K.stone.count;
    fort.cityWalls(K, mulberry32(7));
    assert.deepEqual(Object.keys(parts).sort(), ['-1', '1', 'leaves']);
    assert.ok(parts.leaves.wood.count > 0 && parts.leaves.stone.count === 0, 'the leaves in their own wood');
    for (const side of [-1, 1]) assert.ok(parts[side].stone.count > 0 && parts[side].wood.count === 0, 'each tower in its own stone');
    assert.ok(K.stone.count > stone, 'the walls themselves in the kit');
  }
  // a walled town may split a gate's leaves/towers and chosen curtain bays (with faced masonry and colliders) apart from the rest
  {
    const plan = {
      yaw: 0,
      half: 60,
      depth: 90,
      wall: 0xb08a6c,
      round: true,
      squareTowers: true,
      facing: { core: 0xb4ab98 },
      inland: true,
      gates: [{ side: 'front', u: 0, ajar: true }],
    };
    const K = fort.cityKit({ id: 'split', decks: [], grid: new Map(), ground }, townFrame({ id: 'split', plan, x: 0, z: 0, water: 0 }));
    const gateParts = {},
      breach = { stone: new GeometryBuilder(), grey: new GeometryBuilder(), solids: [] };
    K.gatePart = (gate, part) => (gate.side === 'front' && part === 'leaves' ? (gateParts[part] = { wood: new GeometryBuilder() }) : null);
    K.curtainPart = bay =>
      Math.abs(bay.vm) < 1 && bay.um > 15 && bay.um < 40
        ? {
            stone: breach.stone,
            grey: breach.grey,
            solid: (...args) => breach.solids.push(args),
          }
        : null;
    fort.cityWalls(K, mulberry32(9));
    assert.ok(gateParts.leaves.wood.count > 0, 'front gate leaves built apart');
    assert.ok(breach.stone.count > 0 && breach.grey.count > 0, 'breach curtain keeps both brick body and core trim');
    assert.ok(breach.solids.length >= 2, 'breach colliders redirected apart from the permanent wall');
  }
  // an inland town's great walls close on all four sides, its front with its own gate; a port's leave the quay open
  const greatFront = inland => {
    const plan = {
      yaw: 0,
      half: 80,
      depth: 140,
      wall: 0xb0a088,
      wallWalk: true,
      inland,
      gates: [{ side: 'back', u: 0, great: true }, ...(inland ? [{ side: 'front', u: 0, great: true }] : [])],
    };
    const decks = [];
    const K = fort.cityKit(
      { id: `front-${inland}`, decks, grid: new Map(), ground },
      townFrame({ id: 'front', plan, x: 0, z: 0, water: 0 }),
    );
    fort.cityWalls(K, mulberry32(42));
    return { stone: K.stone.count, gates: K.doors.length };
  };
  const port = greatFront(false),
    inland = greatFront(true);
  assert.ok(inland.stone > port.stone * 1.2, 'the inland town has its front wall');
  assert.equal(inland.gates, port.gates + 1, 'and its gate');
  // a port walled to an outline: a leg marked `open` (its water face) has no wall, and the leg after it starts with a tower
  const walled = open => {
    const plan = {
      yaw: 0,
      half: 80,
      depth: 140,
      wall: 0xb0a088,
      round: true,
      gates: [{ side: 'back', u: 0, at: [0, 140], out: [0, 1] }],
      outline: [
        { a: [-80, 6], b: [-80, 140] },
        { a: [-80, 140], b: [60, 140], gate: 'back' },
        { a: [60, 140], b: [80, 100] },
        { a: [80, 100], b: [80, 6] },
        { a: [80, 6], b: [-80, 6], open },
      ],
    };
    const K = fort.cityKit(
      { id: `outline-${open}`, decks: [], grid: new Map(), ground },
      townFrame({ id: 'o', plan, x: 0, z: 0, water: 0 }),
    );
    fort.cityWalls(K, mulberry32(42));
    return K;
  };
  const shut = walled(false),
    open = walled(true);
  assert.ok(open.stone.count > 1000 && open.stone.count < shut.stone.count, 'the open water face is left unwalled');
  assert.equal(open.doors.length, 1, 'its gate is in its back leg');
  assert.deepEqual(greatGateMouth({ great: true }), { open: 3.75, front: 7.35, head: 6.1 });
  assert.deepEqual(greatGateMouth({ great: false }), { open: 3, front: 5.6, head: 5 });
  // Hanging gate lanterns keep >=4.2 m rider clearance under lower lintel gates while arched gates keep full drop.
  for (const [opts, lo, hi] of [
    [{ inland: true }, 1.2, 1.5],
    [{ round: true, inland: true }, 3.5, 3.7],
  ]) {
    const plan = { yaw: 0, half: 60, depth: 100, wall: 0x807e73, gates: [{ side: 'front', u: 0 }], ...opts };
    const K = fort.cityKit({ id: 'clear', decks: [], grid: new Map(), ground }, townFrame({ id: 'c', plan, x: 0, z: 0, water: 0 }));
    fort.cityWalls(K, mulberry32(42));
    const [u, v, y, chain] = K.doors[0].lamps[0];
    assert.ok(y - K.Y(u, v) >= 4.2 - 1e-6 && chain >= lo && chain <= hi);
  }
});

test('portal gateway, fortress keep, ring wall, polyline wall and terrace gates emit valid geometry', () => {
  // Portal gateway (open and shut)
  const portalKit = houseKit.kitNew();
  buildPortalGateway(portalKit, 20, {
    color: C(0xb47852),
    plaster: C(0xd7c8aa),
    tile: C(0x3a6f82),
    timber: C(0x4a3626),
    archRing: houseKit.archRing,
    box: shapes.box,
    shut: false,
  });
  buildPortalGateway(portalKit, 0, {
    color: C(0xb47852),
    plaster: C(0xd7c8aa),
    tile: C(0x3a6f82),
    timber: C(0x4a3626),
    archRing: houseKit.archRing,
    box: shapes.box,
    shut: true,
  });
  assert.ok(portalKit.stone.count > 0 && portalKit.wood.count > 0 && portalKit.wall.count > 0);
  const lights = portalGatewayLights(10, 30, 2, 20);
  assert.equal(lights.lamps.length, 3);

  // Fortress keep
  const keepRng = mulberry32(99);
  const keep = {
    walkY: 70,
    stone: new GeometryBuilder(),
    flags: new GeometryBuilder(),
    wood: new GeometryBuilder(),
    iron: new GeometryBuilder(),
    rng: keepRng,
    masonry: (k = 1) => dim(C(0x595b5e, 0.1, keepRng), k),
  };
  buildFlaggedWallWalk(keep, { shapes });
  buildKeepCitadel(keep, { shapes });
  buildKeepTowers(
    keep,
    [
      { x: -37, z: -8, radius: 8.5, y0: 40, y1: 106, roof: true },
      { x: 38, z: -6, radius: 6.5, y0: 40, y1: 89, roof: false },
    ],
    { shapes },
  );
  assert.ok(keep.stone.count > 1000 && keep.flags.count > 0 && keep.wood.count > 0 && keep.iron.count > 0);

  // Circular ring wall with intact and ruined towers
  const ringRng = mulberry32(13);
  const ringCell = houseKit.kitNew();
  const ringSite = {
    city: { x: 0, z: 0 },
    rng: ringRng,
    ground: () => 5,
    space: { id: 'ring', grid: new Map() },
    wallRadius: 120,
    cell: ringCell,
    use: () => ringCell,
    between: (a, b) => a + ringRng() * (b - a),
    charcoal: () => C(0x1a1512, 0.2, ringRng),
    wallDamage: angle => (Math.abs(angle) < 0.25 ? 0.6 : 0),
    stoneCol: d => dim(C(0x6c655b, 0.06, ringRng), 1 - 0.58 * d),
  };
  buildRingFortification(ringSite, {
    towers: [
      [0, 0.55, false],
      [90, 1, true],
      [180, 1, false],
    ],
    shapes,
    rubbleStone: new THREE.IcosahedronGeometry(0.5, 0),
  });
  assert.ok(ringCell.stone.count > 1000 && ringCell.cloth.count > 0 && ringCell.roof.count > 0);

  // Polyline wall with gatehouse and stream culvert
  const polyStone = new GeometryBuilder();
  const polyWood = new GeometryBuilder();
  const polyGround = () => 3;
  const { wallRun, markWall } = createWallRuns({ ground: polyGround });
  const polyWall = [
    [-80, -40],
    [80, -40],
    [80, 60],
  ];
  const polyResult = buildPolylineWall({
    wall: polyWall,
    rawGates: [{ id: 'south', x: 0, z: -40 }],
    streams: [
      {
        kind: 'stream',
        pts: [
          [40, -10],
          [40, -40],
        ],
      },
    ],
    ground: polyGround,
    rng: mulberry32(7),
    stone: polyStone,
    wood: polyWood,
    wallRun,
    markWall,
    shapes,
  });
  assert.equal(polyResult.gates.length, 1);
  assert.ok(polyStone.count > 500 && polyWood.count > 0);

  // Terrace wall landings, ramp/stair flights, and gatehouse
  const wallAt = (F, lx, lz) => [F.x + lx * F.c + lz * F.s, F.z - lx * F.s + lz * F.c];
  const wallBox = (kit, F, lx, y, lz, sx, sy, sz, col, rx = 0) => {
    const [x, z] = wallAt(F, lx, lz);
    kit.box(x, y, z, sx, sy, sz, col, F.ry, rx);
  };
  const wallAdd = (kit, geo, F, lx, y, lz, sx, sy, sz, col, rx = 0, rz = 0) => {
    const [x, z] = wallAt(F, lx, lz);
    kit.add(geo, col, TRS(x, y, z, sx, sy, sz, F.ry, rx, rz));
  };
  const terraceDecks = [];
  const terrace = createTerraceGates({
    wallAt,
    wallBox,
    wallAdd,
    wallDeck: (F, lx, lz, hx, hz, y, k) => terraceDecks.push({ lx, lz, hx, hz, y, k }),
    shapes,
  });
  const SB = houseKit.kitNew();
  const gb = new GeometryBuilder();
  const F = { x: 0, z: 0, d: 0, ry: 0, c: 1, s: 0 };
  const items = [
    {
      kind: 'gate',
      zc: 0,
      half: 3.2,
      F,
      yT: 6,
      sides: [
        { dir: 1, type: 'ramp', len: 18 },
        { dir: -1, type: 'stair', len: 10 },
      ],
    },
  ];
  terrace.buildLandings(
    items,
    () => ({ depth: 5, towerWidth: 3.4, towerHeight: 11, crenellated: true, closing: 'gatehouse' }),
    { Y: () => 0, SB, gb, sp: { id: 'terrace', grid: new Map() }, lamp: () => {} },
    { stone: C(0xa09888), cope: C(0xb8b0a0), plinth: C(0x807868), roof: C(0x707c88) },
    mulberry32(5),
  );
  assert.ok(SB.stone.count > 500 && SB.cloth.count > 0 && gb.count > 0);
  assert.equal(terraceDecks.length, 3);
});

test('terrace plan/wall body, harbour seawall and gate approaches emit valid geometry and decks', () => {
  // Terrace wall planning + body
  const ground = (x, z) => (x > 2 ? 7 : 1) + 0.1 * Math.sin(z * 0.05);
  const terraceDecks = [];
  const tierBand = (_i, z) => [Math.sin(z * 0.01) * 0.4, Math.sin(z * 0.01) * 0.4 + 4];
  const tierLine = (_i, z) => Math.sin(z * 0.01) * 0.4 + 2;
  const frame = createTerraceFrame({ tierBand, decks: terraceDecks });
  assert.deepEqual(wallAt({ x: 10, z: 20, c: 1, s: 0 }, -2, 3), [8, 23]);
  const planned = planTerrace({
    index: 0,
    frame,
    tierLine,
    centerZ: 0,
    inside: (_x, z) => Math.abs(z) < 70,
    ground,
    gatePlaces: [0],
    keep: [],
  });
  assert.ok(planned.z0 <= -69 && planned.z1 >= 69);
  assert.ok(planned.items.some(item => item.kind === 'gate'));
  assert.ok(planned.items.some(item => item.kind === 'stair'));
  const terraceWall = createTerraceWall({ frame, shapes }),
    grown = [];
  const SB = houseKit.kitNew();
  const gb = new GeometryBuilder();
  const lamps = [];
  const rng = mulberry32(101);
  const look = terraceWall.tierLook(planned, { stoneHex: 0xa69a82, roofHex: 0xc67051 });
  terraceWall.buildWallBody(
    planned,
    {
      Y: ground,
      eAt: () => 0.5,
      SB,
      gb,
      sp: { id: 'terrace', grid: new Map() },
      lamp: (x, z) => lamps.push([x, z]),
      plant: name => grown.push(name),
    },
    look,
    rng,
    (a, b) => a + rng() * (b - a),
    { towerWidth: 3, southEndTower: true },
  );
  assert.ok(SB.stone.count > 1000 && gb.count > 0 && lamps.length > 0 && terraceDecks.length > 0);
  assert.ok(
    grown.includes('trailer') && grown.every(name => PLANT_NAMES.includes(name)),
    'weeds stand at its foot and creeper hangs from it',
  );
  assert.ok(TERRACE_DEFAULTS.passageHalf > 0);

  // Harbour seawall with curving moles and beacon lights
  const seaGround = (_x, z) => (z < -120 ? 3 : -4);
  const seaDecks = [];
  const seaFort = createCityFortification({ ground: seaGround, shapes });
  const seaFrame = townFrame({
    id: 'harbour',
    plan: { yaw: 0, half: 100, depth: 120, wall: 0xb8aa90, seawall: { centre: 40, moles: [[110, 4.5, 0]] }, gates: [] },
    x: 0,
    z: 0,
    water: 0,
  });
  const K = seaFort.cityKit({ id: 'harbour', decks: seaDecks, grid: new Map(), ground: seaGround }, seaFrame);
  const { seawall } = createSeawall({ shapes });
  seawall(K, mulberry32(202), 0);
  assert.ok(K.stone.count > 1000 && K.rock.count > 0 && seaDecks.length > 0);
  // a straight mole out along a line of points, as the plan's `runs`, with a beacon at its head
  const runFrame = townFrame({
    id: 'mole',
    plan: {
      yaw: 0,
      half: 100,
      depth: 120,
      wall: 0xb8aa90,
      seawall: {
        runs: [
          {
            pts: [
              [-90, 0],
              [-100, -80],
              [-10, -110],
            ],
            top: 4,
          },
        ],
      },
      gates: [],
    },
    x: 0,
    z: 0,
    water: 0,
  });
  const runDecks = [];
  const RK = seaFort.cityKit({ id: 'mole', decks: runDecks, grid: new Map(), ground: seaGround }, runFrame);
  seawall(RK, mulberry32(203), 0);
  assert.ok(RK.stone.count > 500 && RK.rock.count > 0);
  assert.ok(runDecks.length >= 18, 'a walkable deck along each panel of both legs');
  assert.ok(runDecks.every(d => Math.abs(d.y - 4) < 1e-9));

  // Gate causeway and fanned cobbled apron
  const causewayStone = new GeometryBuilder();
  const causewayCloth = new GeometryBuilder();
  const causewayDecks = [];
  const road = Array.from({ length: 30 }, (_, i) => [0, -60 + i * 2]);
  const spine = buildGateCauseway({
    road,
    ground: () => 4,
    stone: causewayStone,
    cloth: causewayCloth,
    decks: causewayDecks,
    shapes,
  });
  assert.ok(spine.length > 5 && causewayStone.count > 100 && causewayCloth.count > 0 && causewayDecks.length > 0);

  const apronStone = new GeometryBuilder();
  const apronLamps = [];
  const placed = [];
  const noopProp = B => B.wood.box(0, 0, 0, 1, 1, 1, [0.5, 0.4, 0.3]);
  buildGateApron({
    gate: { x: 0, z: 0, nx: 0, nz: -1, approachLamps: [8, 16] },
    ground: () => 4,
    stone: apronStone,
    lamp: (x, z) => apronLamps.push([x, z]),
    placeProp: (x, y, z, ry, fn, r) => {
      const kit = houseKit.kitNew();
      fn(kit, r);
      placed.push([x, y, z, ry]);
    },
    props: { brazier: noopProp, bench: noopProp, cart: noopProp, goods: noopProp, crates: noopProp, leanTo: noopProp },
  });
  assert.ok(apronStone.count > 200 && apronLamps.length === 4 && placed.length === 13);
});

test('CITY_WALL exposes frozen city-wall and court-wall dimensions', () => {
  assert.ok(Object.isFrozen(CITY_WALL));
  assert.equal(CITY_WALL.height, 8.4);
  assert.equal(CITY_WALL.thickness, 3);
  assert.equal(CITY_WALL.tower, 8.5);
  assert.equal(CITY_WALL.gate, 8);
  assert.equal(CITY_WALL.gateHead, 5.6);
  assert.equal(CITY_WALL.gatehouseThickness, 3.6);
  assert.equal(CITY_WALL.gatehouseFace, 1.8);
  assert.equal(CITY_WALL.courtThickness, 1.6);
});
