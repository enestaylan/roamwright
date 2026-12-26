import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ERRAND_DEFAULTS,
  assignErrand,
  assignGateTravellers,
  assignHarbourPorters,
  giveSettlementErrands,
  staffGateTravellers,
} from 'roamwright/motion/crowds/crowd-errands.js';
import { followRoutine, keptOffStage, routeNear, walkRound } from 'roamwright/motion/crowds/crowd-routine.js';
import { pacer, stander } from 'roamwright/motion/crowds/crowd-stander.js';
import { gateFrame } from 'roamwright/geometry/towns/land-town-ground.js';

test('a retraced route visits both ends, holds at its stops, and wraps', () => {
  const points = [
    { x: 0, z: 0, w: 2 },
    { x: 3, z: 0 },
    { x: 3, z: 4, w: 3, role: 'rest', yaw: 1 },
  ];
  const g = walkRound(points, 1, { retrace: true });
  assert.deepEqual(
    g.legs.map(l => [l.x0, l.z0, l.t0]),
    [
      [0, 0, 0],
      [3, 0, 3],
      [3, 4, 10],
      [3, 0, 14],
    ],
  );
  assert.deepEqual([g.T, g.distance], [19, 14]);
  for (const offset of [0, 19, 19000]) {
    const at = {};
    followRoutine(g, offset + 8, at);
    assert.deepEqual([at.x, at.z, at.focus, at.yaw, at.speed], [3, 4, 'rest', 1, 0]);
    followRoutine(g, offset + 12, at);
    assert.deepEqual([at.x, at.z, at.speed], [3, 2, 1]);
  }
});

test('an obstructed segment or endpoint rejects the entire trip without consuming the seed', () => {
  const points = [
    { x: 1, z: 1 },
    { x: 1, z: 6 },
  ];
  for (const obstacle of [1, 3.5, 6]) {
    assert.equal(walkRound(points, 1, { clearAt: (x, z) => z !== obstacle, rng: assert.fail }), null);
  }
  const route = walkRound(points, 1, { rng: () => 0.25, size: 2, spread: 4 });
  assert.deepEqual([route.ph, route.s], [2.5, 3]);
  assert.equal(walkRound([points[0]], 1).legs, null);
});

test('settlement errands assign paired gate travellers and waterfront harbour porters', () => {
  assert.equal(Object.isFrozen(ERRAND_DEFAULTS), true);
  const frame = { world: (u, v) => [u, v], u: x => x, v: (_x, z) => z };
  const makeFolk = () =>
    Array.from({ length: 24 }, (_, i) => ({
      ax: (i - 12) * 4,
      az: (i % 4) * 10,
      bx: (i - 12) * 4 + 6,
      bz: (i % 4) * 10,
      sp: i % 3 === 0 ? 0 : 1,
      s: 1.02,
      ph: i * 1.1,
      home: 0.5,
      role: 'walk',
    }));
  const folk = makeFolk();
  const plan = { half: 40, depth: 80 };
  giveSettlementErrands({
    frame,
    gates: [
      { side: 'back', u: 0, ajar: true },
      { side: 'left', v: 10 },
    ],
    landingGate: [8, 36],
    storeGoods: [
      { u: -24, v: 20, shop: true },
      { u: 24, v: 20, shop: true },
    ],
    apronGoods: [
      { u: -20, v: 42, cargo: true },
      { u: 20, v: 42, cargo: true },
    ],
    folk,
    isBlocked: () => false,
    gateFrame: gate => gateFrame(plan, gate),
  });
  const carriers = folk.filter(g => g.role === 'carry');
  const gateWaiters = folk.filter(g => g.legs?.length === 3);
  assert.equal(carriers.length, 2, 'served both ends of the waterfront');
  assert.equal(gateWaiters.length, 2, 'staffed both the open wall gate and landing gate');
  // Store-to-store fallback when apron has no cargo, and blocked gate refusal.
  const storeFolk = makeFolk();
  assignHarbourPorters({
    frame,
    storeGoods: [
      { u: -20, v: 20, shop: true },
      { u: 20, v: 20, shop: true },
    ],
    apronGoods: [],
    folk: storeFolk,
    isBlocked: () => false,
  });
  assert.equal(storeFolk.filter(g => g.role === 'carry').length, 1);
  // an apron holding only nets and gear: its porters carry from those to the stores
  const gearFolk = makeFolk();
  assignHarbourPorters({
    frame,
    storeGoods: [{ u: -20, v: 20, shop: true }],
    apronGoods: [{ u: 0, v: -10, cargo: false }],
    folk: gearFolk,
    isBlocked: () => false,
  });
  const [porter] = gearFolk.filter(g => g.role === 'carry');
  assert.ok(porter, 'a porter walks from the gear to the store');
  assert.equal(
    staffGateTravellers(frame, makeFolk(), () => false, { u: 0, v: 0, out: [0, -1] }),
    false,
  );
  const direct = assignErrand(
    makeFolk(),
    walkRound(
      [
        { x: 0, z: 0 },
        { x: 4, z: 0 },
      ],
      1,
    ),
    'walk',
    1.5,
    0.9,
  );
  assert.equal(direct.ph, 1.5);
  assert.equal(direct.home, 0.9);
  const noGate = makeFolk();
  assignGateTravellers({
    frame,
    gates: [{ side: 'back', u: 0, ajar: true }],
    folk: noGate,
    clearAt: () => true,
    gateFrame: g => gateFrame(plan, g),
  });
  assert.equal(
    noGate.some(g => g.legs),
    false,
  );
});

test('routeNear: a stage keeps off whoever paces across it, stands on it or walks a leg through it', () => {
  const rng = () => 0.5;
  assert.equal(routeNear(pacer([-50, 0], [50, 0], { pace: 1.2, random: rng }), 0, 5, 6), true, 'the line passes 5 m from the stage');
  assert.equal(routeNear(pacer([-50, 0], [50, 0], { pace: 1.2, random: rng }), 0, 9, 6), false);
  assert.equal(routeNear(pacer([10, 0], [50, 0], { pace: 1.2, random: rng }), 0, 0, 6), false, 'the line ends short of the stage');
  assert.equal(routeNear(stander(3, 3, 0, rng), 0, 0, 6), true);
  assert.equal(routeNear(stander(30, 3, 0, rng), 0, 0, 6), false);
  const loop = walkRound(
    [
      { x: -40, z: 20 },
      { x: 40, z: 20 },
      { x: 40, z: -2 },
    ],
    1.3,
  );
  assert.equal(routeNear(loop, 0, 0, 6), false, 'neither leg comes within 6 m');
  assert.equal(routeNear(loop, 36, 0, 6), true, 'the second leg passes the stage');
  const walker = pacer([-50, 0], [50, 0], { pace: 1.2, random: rng }),
    stage = { x: 0, z: 5, r: 6 };
  assert.equal(keptOffStage(walker, stage), true);
  assert.equal(walker.clearing, stage, 'the answer is kept for that stage');
  assert.equal(keptOffStage(walker, { x: 0, z: 9, r: 6 }), false, 'a new stage is asked afresh');
});
