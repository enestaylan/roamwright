import assert from 'node:assert/strict';
import test from 'node:test';
import { gatherKnots, haltPacers, idleStander, seatWaiters, seedAt } from '../motion/crowds/crowd-gather.js';
import { bindBody } from '../geometry/bodies/skeleton.js';
import { IDLE, habitAt, idleLife, idleSway, standsIdle, weightAt } from '../motion/people/crowd-idle.js';
import { followRoutine } from '../motion/crowds/crowd-routine.js';
import { pacer, stander } from '../motion/crowds/crowd-stander.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { mulberry32 } from '../math/numbers/random.js';

const loners = (n, seed = 3) => {
  const R = mulberry32(seed),
    folk = [];
  for (let i = 0; i < n; i++) folk.push(stander(R() * 60, R() * 40, R() * 6, R, { steady: false, role: R() < 0.6 ? 'talk' : 'wait' }));
  return folk;
};

test('knots: the same seed draws the same knots, and nobody is added or lost', () => {
  const a = loners(40),
    b = loners(40);
  gatherKnots(a, 11);
  gatherKnots(b, 11);
  assert.deepEqual(a, b);
  assert.equal(a.length, 40);
  const c = loners(40);
  gatherKnots(c, 12);
  assert.notDeepEqual(a, c);
});

test('knots: those in a knot stand at talking distance round its middle, facing it, and talk', () => {
  const folk = loners(60);
  const made = gatherKnots(folk, 5);
  assert.ok(made > 5, `made ${made} knots`);
  const talkers = folk.filter(g => g.role === 'talk');
  assert.ok(talkers.length >= made * 2);
  for (const g of talkers) {
    // the nearest other talker is within arm's reach of a conversation, not on top of them
    let near = Infinity;
    for (const o of talkers) if (o !== g) near = Math.min(near, Math.hypot(o.ax - g.ax, o.az - g.az));
    assert.ok(near > 0.45 && near < 2.2, `nearest partner ${near.toFixed(2)} m`);
    assert.equal(g.ax, g.bx);
    assert.equal(g.az, g.bz);
  }
  // nobody alone talks to the air
  for (const g of folk) if (g.role === 'wait') assert.ok(idleStander(g));
});

test('knots: one left alone faces their business; walkers and other roles are not taken', () => {
  const R = mulberry32(9),
    lone = stander(0, 0, 0, R, { steady: false, role: 'talk' }),
    walker = pacer([1, 1], [10, 1], { pace: 1.2, random: R, steady: false }),
    seller = stander(0.5, 0, 0, R, { steady: false, role: 'sell' });
  gatherKnots([lone, walker, seller], 1, { shape: { sizes: [1] }, businessAt: () => ({ x: 0, z: 5 }) });
  assert.equal(lone.role, 'wait');
  assert.ok(Math.abs(lone.yaw) < 0.2, `faces its business: ${lone.yaw}`);
  assert.equal(walker.role, undefined);
  assert.equal(seller.role, 'sell');
  assert.equal(seller.ax, 0.5);
});

test('knots: standers on a deck never join those on the street below', () => {
  const R = mulberry32(2),
    deck = stander(0, 0, 0, R, { steady: false, role: 'talk', ground: 4 }),
    street = stander(1, 0, 0, R, { steady: false, role: 'talk' });
  assert.equal(gatherKnots([deck, street], 3, { shape: { sizes: [0, 1] } }), 0);
  assert.equal(deck.ax, 0);
});

test('halts: a pacer stands at each end of its way, then walks back, and the clock runs on', () => {
  const g = new CrowdFigure({ ax: 0, az: 0, sp: 1, halt: 4, ph: 0 });
  Object.assign(g, { dx: 10, dz: 0, len: 10, pathYaw: Math.PI / 2 });
  const at = {};
  followRoutine(g, 5, at);
  assert.ok(Math.abs(at.x - 5) < 1e-9 && at.speed > 0.9);
  followRoutine(g, 12, at);
  assert.equal(at.x, 10);
  assert.equal(at.speed, 0);
  assert.equal(at.travel, 10);
  followRoutine(g, 16, at);
  assert.ok(Math.abs(at.x - 8) < 1e-9);
  assert.ok(Math.abs(at.yaw - Math.PI * 1.5) < 1e-9);
  followRoutine(g, 26, at);
  assert.equal(at.x, 0);
  assert.equal(at.speed, 0);
  followRoutine(g, 28 + 3, at);
  assert.ok(Math.abs(at.x - 3) < 1e-9 && Math.abs(at.travel - 23) < 1e-9);
  // without a halt a pacer walks as ever
  const plain = new CrowdFigure({ ax: 0, az: 0, sp: 1, ph: 0 });
  Object.assign(plain, { dx: 10, dz: 0, len: 10, pathYaw: 0 });
  followRoutine(plain, 13, at);
  assert.ok(Math.abs(at.x - 7) < 1e-9);
});

test('halts: a share of free pacers is given halts, seeded; steady ones and standers are left', () => {
  const R = mulberry32(4),
    folk = [];
  for (let i = 0; i < 200; i++) folk.push(pacer([0, 0], [10, 0], { pace: 1, random: R, steady: i % 4 === 0 }));
  folk.push(stander(0, 0, 0, R, { steady: false }));
  const n = haltPacers(folk, 8);
  assert.ok(n > 40 && n < 100, `${n} halted`);
  for (const g of folk) if (g.halt) assert.ok(!g.steady && g.sp > 0 && g.halt >= 2.5 && g.halt <= 11.5);
  const again = folk.map(g => ({ ...g, halt: undefined }));
  haltPacers(again, 8);
  assert.deepEqual(
    again.map(g => g.halt),
    folk.map(g => g.halt),
  );
});

test('seats: some who wait alone sit down with their backs to a wall near them, the rest stay on their feet', () => {
  const R = mulberry32(3),
    waiting = Array.from({ length: 40 }, (_, i) => stander(i * 3, R() * 6, 0, R, { steady: false, role: 'wait' })),
    talker = stander(1.5, 1, 0, R, { steady: false, role: 'talk' });
  const n = seatWaiters([...waiting, talker], 5, { isBlocked: (_x, z) => z < 0 });
  const seated = waiting.filter(g => g.role === 'ground');
  assert.ok(n > 4 && n < 20 && seated.length === n, `${n} sat down`);
  for (const g of seated) assert.ok(g.az > 0.15 && g.az < 0.75 && Math.cos(g.yaw) > 0.75, 'back to the wall, off it by a body');
  assert.equal(talker.role, 'talk');
  assert.equal(seatWaiters([stander(0, 9, 0, R, { steady: false, role: 'wait' })], 5, { isBlocked: () => false }), 0, 'no wall, no seat');
});

test('seedAt: the same place and salt give the same seed', () => {
  assert.equal(seedAt(12.5, -40, 2), seedAt(12.5, -40, 2));
  assert.notEqual(seedAt(12.5, -40, 2), seedAt(12.5, -40, 3));
});

test('idle: who stands at ease, their weight held and shifted, habits eased from one to the next', () => {
  assert.ok(standsIdle('talk', false) && standsIdle('wait', false) && standsIdle(undefined, true) && standsIdle('walk', true));
  assert.ok(!standsIdle(undefined, false) && !standsIdle('sell', true) && !standsIdle('ready', false));
  let held = 0,
    last = weightAt(0, 0.37);
  const sides = new Set();
  for (let t = 0.25; t <= 120; t += 0.25) {
    const w = weightAt(t, 0.37);
    assert.ok(w >= -1 && w <= 1);
    if (Math.abs(w - last) < 0.04) held++; // but for the few millimetres a stander always wanders
    last = w;
    sides.add(Math.sign(w));
  }
  assert.ok(held > 380, `held ${held} of 480 samples`);
  assert.ok(sides.has(1) && sides.has(-1));
  const into = [0, 0, 0];
  habitAt(10, 0.2, into);
  assert.ok(into[2] >= 0 && into[2] <= 1);
  assert.equal(idleSway(3, 0.5, 0), 0);
  assert.ok(Math.abs(idleSway(3, 0.5, 1)) <= IDLE.hipShift);
});

test('idle: life laid over a stance stays within reach, and is the same at the same clock', () => {
  const pose = (t, talking) => {
    const body = bindBody();
    idleLife(body, { ph: 0.731 }, { t, idle: 1, talking, handsFree: true });
    return JSON.stringify([body.arms, body.head]);
  };
  for (let t = 0; t < 60; t += 0.7) {
    assert.equal(pose(t, true), pose(t, true));
    const [arms, head] = JSON.parse(pose(t, true));
    for (const { upper, fore, hand } of arms)
      for (const k of [upper, fore, hand]) for (const a of ['x', 'y', 'z']) assert.ok(Math.abs(k.rotation[a]) < 2.2);
    assert.ok(Math.abs(head.rotation.y) <= IDLE.glanceReach + 1e-9);
  }
  // nothing changes while walking
  const still = bindBody();
  idleLife(still, { ph: 0.2 }, { t: 5, idle: 0, talking: true, handsFree: true });
  assert.deepEqual(JSON.stringify(still), JSON.stringify(bindBody()));
});
