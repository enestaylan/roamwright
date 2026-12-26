import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, createFigurePose, figureActor, geometryOf, isFalling } from '../index.js';
import { JOINT, JOINTS } from '../motion/people/body-segments.js';
import { readPoints } from '../motion/people/figure-fall-bones.js';

const DT = 1 / 60,
  LOOK = { garb: 'tunic', cloak: 0x222222, h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' };
const { buildBody } = createFigureBuilder(),
  { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial() }),
  bodies = [1, 0].map(near => {
    const body = buildBody(LOOK, 7, near);
    return { ...body, geo: geometryOf(body.parts) };
  });

// Somebody in a pose, and a run of frames that keeps what no body does: the fastest part, the deepest one, and how far a hand or a
// foot slides while the way has it on the ground.
function person(pose, { seed = 0.3, ground = () => 0, yaw = 0 } = {}) {
  const figures = createFigurePose({ ground, random: () => 0.5 }),
    a = figureActor(assembleFigure(LOOK, 'human', bodies[0], bodies[1]), { look: LOOK, seed });
  new THREE.Scene().add(a.group);
  a.pose = pose;
  a.yaw = yaw;
  a.fall = pose === 'prone' ? -1 : 1;
  figures.takePose(a);
  let t = 0;
  const run = seconds => {
    const seen = { fastest: 0, lowest: 9, phases: new Set() },
      was = readPoints(a, new Float64Array(3 * JOINTS)),
      now = new Float64Array(3 * JOINTS);
    for (const end = t + seconds; t < end - 1e-9; ) {
      t += DT;
      figures.travel(a, DT);
      figures.poseActor(a, 0, DT, t);
      readPoints(a, now);
      seen.phases.add(a.falls?.phase);
      for (let j = 0; j < now.length; j += 3) {
        seen.fastest = Math.max(seen.fastest, Math.hypot(now[j] - was[j], now[j + 1] - was[j + 1], now[j + 2] - was[j + 2]) / DT);
        seen.lowest = Math.min(seen.lowest, now[j + 1] - ground(now[j], now[j + 2]));
      }
      was.set(now);
    }
    seen.points = now;
    return seen;
  };
  run(0.5);
  return { figures, a, run };
}
const height = (points, name) => points[3 * JOINT[name] + 1];

for (const [from, to, up] of [
  ['lie', 'idle', 1.5],
  ['prone', 'idle', 1.5],
  ['lie', 'kneel', 1],
  ['prone', 'kneel', 1],
  ['prone', 'crouch', 0.8],
  ['lie', 'rest', 0.6],
])
  test(`from ${from} to ${to} and back: no part jumps or goes into the ground, and it ends in the pose`, () => {
    for (const seed of [0.2, 0.7]) {
      const { a, run } = person(from, { seed, yaw: seed * 4 });
      a.pose = to;
      const rises = run(0.2);
      assert.ok(rises.phases.has('rises') && a.rising, 'it takes its time, and its walk waits');
      assert.ok(height(rises.points, 'head') < 0.5, 'and is not up at once');
      const on = run(4);
      assert.equal(a.falls, null);
      assert.ok(height(on.points, 'head') > up, `the head ${height(on.points, 'head')} m up`);
      a.pose = from;
      const lies = run(4.5);
      assert.ok(lies.phases.has('lowers'));
      assert.equal(a.falls, null);
      assert.ok(height(lies.points, 'head') < 0.3 && height(lies.points, 'hipL') < 0.25);
      const fastest = Math.max(rises.fastest, on.fastest, lies.fastest),
        lowest = Math.min(rises.lowest, on.lowest, lies.lowest);
      assert.ok(fastest < 10, `${seed}: ${fastest} m/s`);
      assert.ok(lowest > -0.1, `${seed}: ${lowest} m`); // the toes of a kneeling pose are a little in it already
    }
  });

test('hands and feet that carry the body stay where they were set down', () => {
  const { a, run } = person('prone');
  a.pose = 'idle';
  run(0.75);
  const hand = 3 * JOINT.handL,
    first = run(DT).points.slice(hand, hand + 3),
    later = run(0.3).points.slice(hand, hand + 3);
  assert.ok(first[1] < 0.06, `the hand ${first[1]} m up`);
  assert.ok(Math.hypot(later[0] - first[0], later[2] - first[2]) < 0.02, 'and it does not slide');
});

test('on a slope nothing goes into the ground', () => {
  const ground = (x, z) => 0.18 * x + 0.1 * z,
    { a, run } = person('prone', { ground });
  a.pose = 'idle';
  const { lowest, fastest } = run(4);
  assert.ok(lowest > -0.08, `${lowest} m`);
  assert.ok(fastest < 10, `${fastest} m/s`);
});

test('after a fall one stands up where one lay; and who gets up can fall anew', () => {
  const { figures, a, run } = person('idle');
  figures.fall(a, { start: 'struck', way: [0, -1], outcome: 'lie' });
  const lay = run(4).points.slice(3 * JOINT.hipL, 3 * JOINT.hipL + 3);
  a.pose = 'idle';
  run(1);
  assert.equal(isFalling(a), false);
  assert.ok(Math.hypot(a.x - lay[0], a.z - lay[2]) < 0.7);
  assert.ok(figures.fall(a, { start: 'struck', way: [0, -1], outcome: 'lie' }));
  assert.equal(isFalling(a), true);
});

test('who is set down in a lying pose lies there at once', () => {
  const { a, run } = person('idle');
  a.low = null; // as a place gives it (cast-actors.js standStill)
  run(0.1);
  a.pose = 'lie';
  const { points } = run(DT);
  assert.ok(height(points, 'head') < 0.4);
});

test('who lay and is set down on their feet stands there at once, and gets up like anybody once laid down there', () => {
  const { a, run } = person('prone');
  a.low = null;
  a.pose = 'idle';
  assert.ok(height(run(DT).points, 'head') > 1.3);
  a.pose = 'lie';
  a.low = null;
  run(DT);
  a.pose = 'idle';
  assert.ok(height(run(2 * DT).points, 'head') < 0.5);
});
