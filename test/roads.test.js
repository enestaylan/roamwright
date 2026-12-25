import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ROAD_RIBBON, roadRibbon } from '../geometry/towns/road-ribbon.js';
import { bridgeSpanPath, bridgeSpanPaths, planBridgeFrame, planRoadBridges } from '../geometry/towns/road-bridges.js';
import { ARCADE_BRIDGE_DEFAULTS, buildArcadeBridge } from '../geometry/towns/arcade-bridge.js';
import {
  ARCH_BRIDGE_DEFAULTS,
  SEGMENTAL_BRIDGE_DEFAULTS,
  buildArchBridge,
  buildSegmentalBridge,
  buildStoneBridge,
} from '../geometry/towns/bridge-masonry.js';
import { GB } from '../geometry/builder/builder.js';
import { layRoads } from '../rendering/land/road-ribbons.js';
import { DEFAULT_TRAFFIC_OXEN, createRoadTrafficRenderer } from '../rendering/vehicles/road-traffic.js';
import { ROAD_TRAFFIC, createRoadTraffic } from '../motion/towns/road-traffic.js';
import { spacedCurve } from '../math/plane/curve.js';
import { mulberry32 } from '../math/numbers/random.js';

const flat = () => 2,
  sand = () => ({ r: 0.4, g: 0.3, b: 0.2 }),
  grass = () => ({ r: 0.2, g: 0.35, b: 0.15 }),
  readers = { ground: flat, soil: sand, verge: grass };

test('a road is a ribbon with columns along its travelled way that follows the ground and fades out at its ends', () => {
  const road = {
      pts: [
        [0, 0],
        [60, 0],
        [120, 0],
      ],
      w: 6,
      fadeStart: 10,
      fadeEnd: 30,
      crown: 0.2,
    },
    ribbon = roadRibbon(road, readers),
    n = spacedCurve(road.pts, ROAD_RIBBON.spacing).length,
    m = ROAD_RIBBON.across.length + 2;
  assert.equal(ribbon.position.length, n * m * 3, 'on plain ground a row every spacing');
  assert.equal(ribbon.color.length, n * m * 4);
  assert.equal(ribbon.road.length, n * m * 4);
  assert.equal(ribbon.verge.length, n * m * 3);
  assert.ok(ribbon.normal.every(v => v === 0 || v === 1));
  assert.equal(ribbon.index.length, (n - 1) * (m - 1) * 6, 'two triangles to a cell, wound to face up');
  const hw = road.w * 0.5,
    half = hw + ROAD_RIBBON.verge,
    offsets = [-half, ...ROAD_RIBBON.across.map(s => s * hw), half];
  for (let j = 0; j < m; j++) {
    assert.ok(Math.abs(ribbon.road[j * 4] - offsets[j]) < 1e-6, 'the offset across: the edges, then the travelled way');
    assert.ok(Math.abs(ribbon.position[j * 3 + 1] - (flat() + ROAD_RIBBON.over)) < 1e-6, 'on the ground');
    assert.equal(ribbon.road[j * 4 + 2], road.w * 0.5);
    assert.equal(ribbon.road[j * 4 + 3], Math.fround(road.crown), 'the crown, kept as a 32-bit float');
    assert.deepEqual([...ribbon.color.slice(j * 4, j * 4 + 3)], [0.4, 0.3, 0.2].map(Math.fround), 'the soil');
    assert.deepEqual([...ribbon.verge.slice(j * 3, j * 3 + 3)], [0.2, 0.35, 0.15].map(Math.fround), 'the verge');
  }
  // the ends fade out and the middle is whole
  const middle = m >> 1,
    cover = i => ribbon.color[(i * m + middle) * 4 + 3];
  assert.equal(cover(0), 0);
  assert.equal(cover(n - 1), 0);
  assert.equal(cover(n >> 1), 1);
  assert.ok(cover(2) > 0 && cover(2) < 1);
  // a laid surface keeps a narrower verge and wears away along its edge
  const paved = roadRibbon({ ...road, surface: {}, fadeStart: 0, fadeEnd: 0 }, readers);
  assert.equal(paved.road[0], Math.fround(-(road.w * 0.5 + ROAD_RIBBON.surfaceVerge)));
  assert.equal(paved.color[3], 0, 'no soil at the edge of a laid surface');
  assert.equal(paved.color[(2 * m + middle) * 4 + 3], 1);
  // the ground is followed: a dip in the middle of the road is drawn
  let dips = 0;
  roadRibbon(road, { ...readers, ground: (x, z) => (dips++, x < 0 ? 9 : 2) });
  assert.ok(dips >= n * m);
});

// The height of a ribbon's triangles straight under (x, z), or null off it.
function ribbonHeightAt(ribbon, x, z) {
  const p = ribbon.position,
    ix = ribbon.index;
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3];
    const d = (p[b + 2] - p[c + 2]) * (p[a] - p[c]) + (p[c] - p[b]) * (p[a + 2] - p[c + 2]);
    if (!d) continue;
    const l1 = ((p[b + 2] - p[c + 2]) * (x - p[c]) + (p[c] - p[b]) * (z - p[c + 2])) / d,
      l2 = ((p[c + 2] - p[a + 2]) * (x - p[c]) + (p[a] - p[c]) * (z - p[c + 2])) / d,
      l3 = 1 - l1 - l2;
    if (l1 >= -1e-6 && l2 >= -1e-6 && l3 >= -1e-6) return l1 * p[a + 1] + l2 * p[b + 1] + l3 * p[c + 1];
  }
  return null;
}

test('a figure standing on a road has its soles on the drawn road, where the ground bends under it as well', () => {
  // a track winding down a chute: the ground falls along it, hollows across it and ripples underfoot
  const chute = (x, z) => 40 - 0.12 * x + 0.035 * z * z + 0.6 * Math.sin(x / 7) * Math.cos(z / 5) + 0.25 * Math.sin(x / 2.3 + z);
  const road = {
      pts: [
        [0, -6],
        [30, 2],
        [60, -3],
        [90, 4],
      ],
      w: 3,
    },
    ribbon = roadRibbon(road, { ...readers, ground: chute }),
    line = spacedCurve(road.pts, 0.5),
    rand = mulberry32(7);
  let worst = 0,
    stood = 0;
  for (const [i, p] of line.entries()) {
    if (i === 0 || i === line.length - 1) continue;
    // a figure anywhere on the travelled way, its soles on the ground it stands on (as every figure stands)
    const q = line[i + 1],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]),
      off = (rand() * 2 - 1) * road.w * 0.5,
      x = p[0] - ((q[1] - p[1]) / l) * off,
      z = p[1] + ((q[0] - p[0]) / l) * off,
      drawn = ribbonHeightAt(ribbon, x, z);
    if (drawn === null) continue;
    stood++;
    worst = Math.max(worst, Math.abs(drawn - chute(x, z)));
  }
  assert.ok(stood > 150, 'figures stood all along the road');
  assert.ok(worst <= 0.02, `soles within 2 cm of the drawn road (worst ${worst.toFixed(3)} m)`);
  // rows are laid closer only where the ground bends: plain ground keeps a row every spacing
  const plain = roadRibbon(road, readers),
    m = ROAD_RIBBON.across.length + 2;
  assert.equal(plain.position.length / 3 / m, spacedCurve(road.pts, ROAD_RIBBON.spacing).length);
  assert.ok(ribbon.position.length > plain.position.length);
});

test('roads are laid as meshes under a parent, each with the earth or its own surface', () => {
  const parent = new THREE.Group(),
    earth = new THREE.MeshStandardMaterial({ name: 'earth' }),
    paved = new THREE.MeshStandardMaterial({ name: 'paved' }),
    made = [];
  const roads = [
    {
      pts: [
        [0, 0],
        [40, 0],
      ],
      w: 5,
    },
    {
      pts: [
        [0, 10],
        [40, 10],
      ],
      w: 6,
      surface: paved,
    },
  ];
  const meshes = layRoads({ roads, parent, ...readers, material: () => (made.push(1), earth) });
  assert.equal(made.length, 1, 'the earth is made once a laying');
  assert.equal(meshes.length, 2);
  assert.equal(parent.children.length, 2);
  assert.ok(meshes.every(m => m.receiveShadow && m.renderOrder === 2 && !m.matrixAutoUpdate));
  assert.equal(meshes[0].material, earth);
  assert.equal(meshes[1].material, paved);
  assert.deepEqual(Object.keys(meshes[0].geometry.attributes), ['position', 'normal', 'color', 'road', 'verge']);
  assert.equal(meshes[0].geometry.attributes.color.itemSize, 4);
  assert.equal(meshes[0].geometry.attributes.road.itemSize, 4);
  assert.ok(meshes[0].geometry.index.array.length > 0);
});

test('a convoy climbs a road up a hillside, and passes under only a short level deck', () => {
  const traffic = createRoadTraffic(),
    line = [
      [0, 0],
      [0, 300],
    ],
    // a hillside rising 0.5 m a metre (0.75 m a sample, steeper than any one step a road takes) from z 100 to 160
    hill = (x, z) => 2 + Math.min(30, Math.max(0, z - 100) * 0.5),
    climbed = traffic.road(line, hill);
  assert.ok(
    climbed.y.every((y, i) => Math.abs(y - hill(...climbed.way.pts[i])) < 1e-4),
    'the road keeps to the ground up the hill, so its beasts are not buried in it',
  );
  // a walkway 2 m over the road for 80 m: longer than any deck a road passes under, so it is the land, and is climbed
  const long = (x, z) => (z > 100 && z < 180 ? 4 : 2),
    walked = traffic.road(line, long);
  assert.ok(walked.y.some((y, i) => walked.way.pts[i][1] > 120 && walked.way.pts[i][1] < 160 && Math.abs(y - 4) < 1e-6));
  // the same walkway 20 m long is a deck standing over the road, and is passed under
  const short = (x, z) => (z > 100 && z < 120 ? 4 : 2),
    under = traffic.road(line, short);
  assert.ok(under.y.every(y => Math.abs(y - 2) < 1e-6));
  assert.ok(ROAD_TRAFFIC.deckSpan > 20 && ROAD_TRAFFIC.deckSpan < 80);
});

test('a convoy follows its road, keeps back from the one ahead, rests at the end and turns back out of sight', () => {
  const traffic = createRoadTraffic(),
    // a road along z with a bridge whose deck stands 1 m over the ground for a stretch (passed under), and a deck 0.3 m up (followed)
    road = traffic.road(
      [
        [0, 0],
        [0, 400],
      ],
      (x, z) => (z > 100 && z < 140 ? 3 : z > 200 && z < 240 ? 2.3 : 2),
    );
  assert.ok(road.y.length > 200);
  assert.ok(
    road.y.every((y, i) => i === 0 || y - road.y[i - 1] <= ROAD_TRAFFIC.stepRise),
    'no step steeper than a road',
  );
  assert.ok(
    road.y.some((y, i) => road.way.pts[i][1] > 210 && Math.abs(y - 2.3) < 1e-6),
    'a deck that rises as a road does is followed',
  );
  const R = mulberry32(4),
    a = traffic.setOut(road, 0.9, { order: 0, count: 2, random: R }),
    b = traffic.setOut(road, 0.9, { order: 1, count: 2, random: R });
  for (const c of [a, b]) {
    c.front = 10;
    c.back = -20;
  }
  assert.ok(b.s > a.s, 'the second of the road’s convoys sets out further along');
  assert.ok(a.s > ROAD_TRAFFIC.trim && a.s < road.way.length - ROAD_TRAFFIC.trim);
  assert.ok(Math.abs(a.s - ROAD_TRAFFIC.trim) < (road.way.length - 2 * ROAD_TRAFFIC.trim) * 0.8);
  assert.ok(a.rank >= 0 && a.rank < 1 && a.travel >= 0 && a.travel < 100 && [1, -1].includes(a.dir));
  // a walker and a rider
  const walker = traffic.traveller('walker', 0.9, mulberry32(1)),
    rider = traffic.traveller('rider', 0.9, mulberry32(1));
  assert.equal(walker.walkSpeed, 0.9);
  assert.equal(walker.mounted, false);
  assert.equal(walker.home, undefined);
  assert.equal(rider.mounted, true);
  assert.equal(rider.lift, ROAD_TRAFFIC.saddle);
  assert.equal(rider.role, 'ride');
  assert.equal(rider.home, ROAD_TRAFFIC.unseen, 'a rider is not drawn before there is a horse');
  // where a member stands: before the mark and to its right, on the road's surface
  const c = { ...a, s: 50, dir: 1 },
    p = traffic.placeOn(c, -5, 2);
  assert.ok(Math.abs(p.z - 45) < 0.1 && Math.abs(p.x + 2) < 0.01 && p.y === 2, '5 m behind the mark and 2 m to its right (-x, facing +z)');
  assert.ok(Math.abs(p.yaw) < 0.01, 'facing along the road');
  const back = traffic.placeOn({ ...c, dir: -1 }, -5, 2);
  assert.ok(Math.abs(back.z - 55) < 0.1 && Math.abs(Math.abs(back.yaw) - Math.PI) < 0.01, 'the other way, facing back');
  // going on: it eases into its pace, and the one behind keeps back from the one ahead
  const ahead = { ...a, s: 100, dir: 1, v: 0.5, front: 10, back: -20 },
    behind = { ...b, s: 40, dir: 1, v: 0, front: 10, back: -20 },
    convoys = [ahead, behind];
  // the head of the one behind lies `gap` metres short of the tail of the one ahead
  const gap = ahead.s + ahead.back - (behind.s + behind.front);
  assert.ok(
    Math.abs(traffic.keepingBack(behind, convoys) - Math.max(0, 0.5 + (gap - ROAD_TRAFFIC.keepBack) * ROAD_TRAFFIC.closing)) < 1e-9,
  );
  assert.equal(traffic.keepingBack({ ...behind, s: 75 }, convoys), Infinity, 'nobody ahead within reach');
  assert.equal(traffic.keepingBack({ ...behind, dir: -1 }, convoys), Infinity, 'nobody ahead going the other way');
  // at an even hour: both reach their pace and keep their distance
  for (let step = 0; step < 600; step++) for (const v of convoys) traffic.goOn(v, 0.1, convoys, true);
  assert.ok(Math.abs(ahead.v - 0.9) < 1e-6 && Math.abs(behind.v - 0.9) < 1e-6, 'at their pace');
  assert.ok(behind.s + behind.front + ROAD_TRAFFIC.keepBack - 1 <= ahead.s + ahead.back, 'the one behind keeps clear of the one ahead');
  // out of the hour it stops, and at the road's end, far from any eye, it rests and turns back
  const lone = { ...a, s: road.way.length - ROAD_TRAFFIC.trim - 0.5, dir: 1, v: 0.9, rest: 0, near: false };
  for (let step = 0; step < 20 && lone.rest <= 0; step++) traffic.goOn(lone, 0.1, [lone], true);
  assert.ok(lone.rest > 0 && lone.v < 0.9, 'it reaches the end and begins to rest there');
  for (let step = 0; step < 2000; step++) traffic.goOn(lone, 0.1, [lone], true);
  assert.equal(lone.dir, -1, 'it turned back where nobody saw it');
  const seen = { ...lone, s: road.way.length - ROAD_TRAFFIC.trim - 0.5, dir: 1, v: 0.9, rest: 0, near: true };
  for (let step = 0; step < 2000; step++) traffic.goOn(seen, 0.1, [seen], true);
  assert.equal(seen.dir, 1, 'it waits to turn back while it is seen');
  assert.ok(seen.rest > 0);
  const idle = { ...a, s: 200, v: 0.9 };
  for (let step = 0; step < 100; step++) traffic.goOn(idle, 0.1, [idle], false);
  assert.equal(idle.v, 0, 'off the road out of the hour');
});

test('planRoadBridges finds outflow and named stream crossings and emits aligned bridge frames and decks', () => {
  const eastWest = spacedCurve(
      [
        [-60, 0],
        [60, 0],
      ],
      1.5,
    ),
    northSouth = spacedCurve(
      [
        [0, -40],
        [0, 40],
      ],
      1.5,
    ),
    stream = spacedCurve(
      [
        [30, -30],
        [30, 30],
      ],
      1.5,
    ),
    unnamed = spacedCurve(
      [
        [-30, -30],
        [-30, 30],
      ],
      1.5,
    ),
    decks = [],
    planned = planRoadBridges({
      roads: [{ fine: eastWest, w: 5 }],
      rivers: [
        { kind: 'outflow', fine: northSouth, w: 20 },
        { kind: 'stream', name: 'Brook', fine: stream, w: 6 },
        { kind: 'stream', fine: unnamed, w: 4 },
      ],
      ground: x => 2 + Math.max(0, x) * 0.01,
      decks,
    });
  assert.ok(planned.bridge);
  assert.ok(Math.abs(planned.bridge.x) < 1.6 && Math.abs(planned.bridge.z) < 0.1);
  assert.equal(planned.bridge.len, 46);
  assert.ok(Math.abs(planned.bridge.dx - 1) < 1e-6 && Math.abs(planned.bridge.dz) < 1e-6);
  assert.equal(planned.bridges.length, 1, 'only named streams within threshold get bridges');
  assert.ok(Math.abs(planned.bridges[0].x - 30) < 1.6);
  assert.equal(planned.bridges[0].len, 16);
  assert.equal(decks.length, 2);
  const direct = planBridgeFrame(eastWest, 10, 20, { halfWidth: 3, ground: () => 4 });
  assert.equal(direct.y, 4.12);
});

test('planRoadBridges accepts explicit fixed stone bridges and samples bridge span paths', () => {
  const decks = [];
  const planned = planRoadBridges({
    roads: [],
    rivers: [],
    ground: x => 3 + Math.abs(x) * 0.05,
    decks,
    fixed: [
      { x: 10, z: -20, len: 24, halfWidth: 2.7, rot: Math.PI / 2, surface: 'stone', kind: 'stone' },
      { x: -15, z: 5, len: 18, halfWidth: 3.1, rot: 0, y: 6.5, kind: 'stone' },
    ],
  });
  assert.equal(planned.bridge, null);
  assert.equal(planned.bridges.length, 2);
  assert.equal(decks.length, 2);
  assert.equal(decks[0].surface, 'stone');
  assert.equal(planned.bridges[1].y, 6.5);

  const single = bridgeSpanPath(planned.bridges[1], { segments: 2, margin: 1, lift: 0.2 });
  assert.equal(single.length, 3);
  assert.deepEqual(single[0], [-25, 6.7, 5]);
  assert.deepEqual(single[1], [-15, 6.7, 5]);
  assert.deepEqual(single[2], [-5, 6.7, 5]);

  const allPaths = bridgeSpanPaths(planned, { segments: 4 });
  assert.equal(allPaths.length, 2);
  assert.equal(allPaths[0].path.length, 5);
  assert.ok(Math.abs(allPaths[0].path[0][2] - -8) < 1e-6);
  assert.ok(Math.abs(allPaths[0].path[4][2] - -32) < 1e-6);
});

test('buildArchBridge and buildSegmentalBridge emit arched stone masonry, ground tags and parapet colliders', () => {
  const gorge = x => (Math.abs(x) < 12 ? 1.5 : 8.5 + (Math.abs(x) - 12) * 0.05);
  const archFrame = { x: 0, z: 0, y: 12, len: 46, rot: 0, dx: 1, dz: 0, px: 0, pz: 1 };
  const archColliders = [];
  const archBuilder = buildArchBridge(new GB(), archFrame, {
    ground: gorge,
    random: mulberry32(19),
    addCollider: (x, z, hx, hz, rot) => archColliders.push([x, z, hx, hz, rot]),
  });
  const archParts = archBuilder.parts(false);
  assert.equal(ARCH_BRIDGE_DEFAULTS.archRadius, 11.6);
  assert.ok(archParts.position.length > 3000, 'arch bridge should emit columns, deck, voussoirs, parapets, pillars and wing walls');
  assert.ok(archParts.aTag && archParts.aTag.length === archParts.position.length / 3, 'ground-height tags should match vertex count');
  assert.equal(archColliders.length, 2, 'one parapet collider per side');

  const streamFrame = {
    x: 30,
    z: 0,
    y: 6.5,
    len: 16,
    w: 2.9,
    river: 6,
    rot: 0.25,
    dx: Math.cos(0.25),
    dz: -Math.sin(0.25),
    px: Math.sin(0.25),
    pz: Math.cos(0.25),
  };
  const streamColliders = [];
  const streamBuilder = buildSegmentalBridge(new GB(), streamFrame, {
    ground: () => 2.2,
    random: mulberry32(29),
    addCollider: (x, z, hx, hz, rot) => streamColliders.push([x, z, hx, hz, rot]),
  });
  const streamParts = streamBuilder.parts(false);
  assert.equal(SEGMENTAL_BRIDGE_DEFAULTS.rise, 2.3);
  assert.ok(streamParts.position.length > 1500, 'segmental bridge should emit arch, deck, voussoirs, parapets, wings and end posts');
  assert.ok(streamParts.aTag && streamParts.aTag.length === streamParts.position.length / 3);
  assert.equal(streamColliders.length, 2);

  // buildStoneBridge dispatches to segmental when frame.river is present, and arch otherwise.
  const autoStream = buildStoneBridge(new GB(), streamFrame, { ground: () => 2.2, random: mulberry32(29) });
  assert.deepEqual(autoStream.parts(false).position, streamParts.position);
  const autoArch = buildStoneBridge(new GB(), archFrame, { ground: gorge, random: mulberry32(19) });
  assert.deepEqual(autoArch.parts(false).position, archParts.position);
});

test('createRoadTrafficRenderer registers crowds, lazily raises beasts/vehicles, warms shaders, and ticks convoys', async () => {
  assert.equal(DEFAULT_TRAFFIC_OXEN.length, 5);

  const roads = [
    {
      id: 'highway',
      pts: [
        [0, 0],
        [0, 500],
      ],
    },
  ];
  const specs = {
    caravan: {
      body: 'merchants',
      pace: 0.9,
      members: [
        ['rider', 8, 1],
        ['wagon', 0, 1.1],
        ['cart', -10, 1.0],
        ['walker', 3.5, 2.1],
      ],
    },
  };
  const group = new THREE.Group();
  const camera = new THREE.PerspectiveCamera();
  const crowds = [];
  const named = [];
  const drawnCalls = { horse: 0, ox: 0, cart: 0, wagon: 0, warmed: 0 };
  const clocks = []; // the seconds the horses and the oxen are told at the start of each frame

  const system = createRoadTrafficRenderer({
    entries: [['highway', 'caravan']],
    specs,
    roads,
    ground: () => 2,
    group,
    spaceId: 'valley',
    camera,
    random: mulberry32(55),
    addCrowd: (list, tones, cx, cz, near, kind, beasts, spaceId) => {
      const rec = { list, tones, spaceId };
      crowds.push(rec);
      return rec;
    },
    nameBody: (crowd, id) => named.push([crowd.spaceId, id]),
    warmShaders: () => {
      drawnCalls.warmed++;
      return Promise.resolve();
    },
    loadAssets: async () => ({
      orderBeasts: () => Promise.resolve(),
      makeMounts: () => ({
        begin: now => clocks.push(now),
        horse() {
          drawnCalls.horse++;
        },
        end() {},
      }),
      makeHerd: () => ({
        begin: now => clocks.push(now),
        beast() {
          drawnCalls.ox++;
        },
        end() {},
      }),
      makeVehicles: (parent, _n, kind) => {
        parent.add(new THREE.Group());
        return {
          beasts: Array.from({ length: kind === 'cart' ? 1 : 2 }, (_, i) => ({ x: i - 0.5, z: 3 })),
          begin() {},
          follow(placeAt) {
            assert.ok(placeAt(2).x !== placeAt(-2).x || placeAt(2).z !== placeAt(-2).z, 'the vehicle is told its way');
            drawnCalls[kind]++;
          },
          end() {},
        };
      },
    }),
  });

  assert.ok(system && system.convoys.length === 1);
  assert.deepEqual(named, [['valley', 'merchants']]);
  // Far away: does not raise assets.
  camera.position.set(5000, 10, 5000);
  system.tick(0.25);
  await new Promise(setImmediate);
  assert.equal(group.children.length, 0);

  // Move camera near convoy: raises assets and reveals rider.
  const rider = crowds[0].list.find(f => f.mounted);
  assert.equal(rider.home, ROAD_TRAFFIC.unseen);
  camera.position.set(rider.ax, 5, rider.az);
  system.tick(0.25);
  for (let i = 0; i < 4; i++) await new Promise(setImmediate);
  assert.equal(group.children.length, 1);
  assert.equal(rider.home, undefined);
  assert.equal(rider.out, -1);

  // First tick after raise triggers warmShaders; second tick draws carts, wagons, 3 oxen and rider horse.
  system.tick(0.5);
  for (let i = 0; i < 4; i++) await new Promise(setImmediate);
  assert.equal(drawnCalls.warmed, 1);
  system.tick(0.5);
  assert.equal(drawnCalls.cart, 1);
  assert.equal(drawnCalls.wagon, 1);
  assert.equal(drawnCalls.ox, 3, 'one ox for the cart plus two oxen for the wagon');
  assert.ok(drawnCalls.horse >= 1);
  assert.deepEqual(clocks, [0.5, 0.5, 1, 1], 'the horses and the oxen are told the time that has gone by, so that their strides go on');

  system.dispose();
  assert.equal(group.children.length, 0);
});

test('createRoadTrafficRenderer draws only what its loader can build, and needs no loader at all', async () => {
  const roads = [
      {
        id: 'lane',
        pts: [
          [-200, 0],
          [200, 0],
        ],
      },
    ],
    specs = {
      train: {
        pace: 0.9,
        members: [
          ['rider', 4, 1],
          ['cart', 0, 1],
          ['walker', 3, 2],
        ],
      },
    };
  for (const [said, extra] of [
    ['a loader with no builders', { loadAssets: () => ({}) }],
    ['no loader at all', {}],
  ]) {
    const group = new THREE.Group(),
      camera = new THREE.PerspectiveCamera(),
      crowds = [];
    const system = createRoadTrafficRenderer({
      entries: [['lane', 'train']],
      specs,
      roads,
      ground: () => 0,
      group,
      camera,
      random: mulberry32(55),
      addCrowd: (list, tones, cx, cz, near, kind, beasts, spaceId) => {
        const record = { list, tones, spaceId };
        crowds.push(record);
        return record;
      },
      ...extra,
    });
    system.convoys[0].s = 200;
    camera.position.set(0, 5, 0);
    for (let i = 0; i < 4; i++) {
      system.tick(0.25);
      for (let k = 0; k < 6; k++) await Promise.resolve();
    }
    assert.equal(group.children.length, 1, `${said}: the convoy's group is still raised`);
    const people = crowds[0].list;
    assert.equal(people.find(f => f.mounted).out, -1, `${said}: the rider is shown once raised`);
    assert.ok(
      people.every(f => Number.isFinite(f.ax) && Number.isFinite(f.az)),
      `${said}: the people are placed on the road`,
    );
    system.dispose();
    assert.equal(group.children.length, 0);
  }
});

test('buildArcadeBridge spans a broad river with equal arches on piers, its deck level and its piers founded below the bed', () => {
  const bed = x => (Math.abs(x) < 50 ? -3 : -3 + (Math.abs(x) - 50) * 0.4);
  const colliders = [];
  const { builder, arches } = buildArcadeBridge(
    new GB(),
    { x: 0, z: 0, y: 6, len: 120, w: 4, rot: 0, dx: 1, dz: 0, px: 0, pz: 1 },
    {
      ground: bed,
      spans: 7,
      random: mulberry32(5),
      addCollider: (...box) => colliders.push(box),
    },
  );
  assert.equal(arches.length, 7);
  const span = arches[0].span;
  assert.ok(Math.abs(span - (120 - ARCADE_BRIDGE_DEFAULTS.pierWidth * 8) / 7) < 1e-9, 'the arches share the length less the piers');
  for (let k = 1; k < arches.length; k++)
    assert.ok(Math.abs(arches[k].u - arches[k - 1].u - span - ARCADE_BRIDGE_DEFAULTS.pierWidth) < 1e-9);
  assert.ok(Math.abs(arches[3].u) < 1e-9, 'an odd count puts an arch at the middle');
  assert.ok(arches.every(a => a.springing < 6 - ARCADE_BRIDGE_DEFAULTS.deckThickness - ARCADE_BRIDGE_DEFAULTS.rise));
  const parts = builder.parts(false),
    pos = parts.position;
  let low = Infinity,
    high = -Infinity;
  for (let i = 1; i < pos.length; i += 3) {
    low = Math.min(low, pos[i]);
    high = Math.max(high, pos[i]);
  }
  assert.ok(low <= -3 - ARCADE_BRIDGE_DEFAULTS.footDepth + 1e-6, 'piers reach below the bed');
  assert.ok(Math.abs(high - (6 + ARCADE_BRIDGE_DEFAULTS.parapetHeight + ARCADE_BRIDGE_DEFAULTS.copingHeight)) < 0.05, 'the coping tops it');
  assert.ok(parts.aTag && parts.aTag.length === pos.length / 3, 'ground-height tags should match vertex count');
  assert.equal(colliders.length, 2, 'one parapet collider a side');
  assert.throws(() => buildArcadeBridge(new GB(), { x: 0, z: 0, y: 6, len: 20 }, { spans: 6 }), RangeError);
});

test('a ditch along a road gets columns of its own, and plain ground none', () => {
  const tone = () => ({ r: 1, g: 1, b: 1 }),
    road = {
      pts: [
        [0, 0],
        [0, 40],
      ],
      w: 4,
    },
    columnsOver = ground => {
      const { position } = roadRibbon(road, { ground, soil: tone, verge: tone });
      return new Set(Array.from({ length: position.length / 3 }, (_, i) => position[3 * i].toFixed(3))).size;
    },
    ditch = x => (x > 3 && x < 4.5 ? -0.8 : 0);
  assert.equal(
    columnsOver(() => 0),
    9,
  );
  assert.ok(columnsOver(ditch) > 9);
  const { position, index } = roadRibbon(road, { ground: ditch, soil: tone, verge: tone });
  assert.equal(index.length / 6, (position.length / 3 / columnsOver(ditch) - 1) * (columnsOver(ditch) - 1));
});
