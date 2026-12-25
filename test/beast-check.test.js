// The check on animals (tools/beast-check.cjs) over the engine's own: as they go now they have no fault, and each wrong gait is named.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { Vector3 } from 'three';
import { beast, soleOf } from './beast-lab.js';

const { createBeastJudge } = createRequire(import.meta.url)('../tools/beast-check.cjs'),
  DT = 1 / 30,
  v = new Vector3(),
  hash = (a, b) => {
    const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
    return x - Math.floor(x);
  },
  placeOf = bone => v.setFromMatrixPosition(bone.matrixWorld).toArray();

// Seconds of one animal at a speed against its leg's length, `wrong` changing what the judge is shown of it, frame by frame.
function judged(kind, u, { seconds = 8, wrong = seen => seen, turn = 0, phase = 0, warm = 2, starts = 0, ground = null } = {}) {
  const b = beast(kind),
    { rig } = b,
    judge = createBeastJudge(),
    speed = u * Math.sqrt(9.81 * rig.leg),
    level = ground ?? (() => 0);
  rig.ph = phase;
  for (let i = 0; i < (seconds + warm) / DT; i++) {
    b.step(DT, starts ? speed * Math.min(1, Math.max(0, i * DT - 0.5) / starts) : speed, turn, ground);
    if (i * DT < warm) continue;
    const legs = rig.legs.map((leg, k) => ({
      places: [0, 1, 2, 3].map(n => placeOf(rig.bones[leg.bone + n])).concat([soleOf(rig, k).toArray()]),
      ground: 0,
    }));
    for (const leg of legs) leg.ground = level(leg.places[4][0], leg.places[4][2]);
    const seen = { id: kind, tall: 400, leg: rig.leg, root: placeOf(rig.bones[0]), legs, loose: true, living: true };
    judge.frame({ t: i * DT, dt: DT, cut: false, beasts: [wrong(seen, i)] });
  }
  return judge.faults().map(fault => `${fault.kind}: ${fault.measure}`);
}

test('animals as they go now have no fault at a walk, a trot, a canter or a gallop', () => {
  for (const kind of ['horse', 'cow', 'goat', 'camel', 'wolf', 'cat', 'bear', 'boar'])
    for (const u of [0.15, 0.45, 0.9, 1.6, 2.6]) assert.deepEqual(judged(kind, u, { seconds: u < 0.2 ? 14 : 8 }), [], `${kind} at ${u}`);
  assert.deepEqual(judged('horse', 0, {}), []);
  assert.deepEqual(judged('horse', 1.6, { turn: 0.5 }), []);
});

test('a slide, a jump, legs that do not bend, feet out of order and feet off the ground are named', () => {
  const kinds = faults => [...new Set(faults.map(fault => fault.split(':')[0]))];
  const moved = (seen, by) => ({ ...seen, legs: seen.legs.map((leg, k) => ({ ...leg, places: leg.places.map((p, n) => by(p, k, n)) })) });
  // its feet go on a little with the body as they stand
  assert.ok(kinds(judged('horse', 0.45, { wrong: (seen, i) => moved(seen, p => [p[0], p[1], p[2] + 0.4 * i * DT]) })).includes('SLIDE'));
  assert.ok(kinds(judged('horse', 0.45, { wrong: (seen, i) => (i > 120 ? moved(seen, ([x, y, z], k, n) => [x, y, k || n !== 1 ? z : z + 1]) : seen) })).includes('JUMP')); // prettier-ignore
  assert.deepEqual(kinds(judged('horse', 0.45, { wrong: seen => moved(seen, ([x, y, z]) => [x, y + 0.4, z]) })), ['FLOAT']);
  // carried along standing as it was built
  let first;
  const stuck = judged('horse', 0.45, {
    seconds: 14,
    wrong: seen => {
      first ??= seen;
      const by = seen.root[2] - first.root[2];
      return { ...moved(first, ([x, y, z]) => [x, y, z + by]), root: seen.root };
    },
  });
  assert.ok(kinds(stuck).includes('SLIDE') && kinds(stuck).includes('STIFF'), stuck.join('; '));
  // the left hind leg goes as the right one does: a hop on both together at a walk
  const hop = judged('horse', 0.45, { wrong: seen => ({ ...seen, legs: [seen.legs[0], seen.legs[1], seen.legs[3], seen.legs[3]] }) });
  assert.ok(
    hop.some(fault => fault.startsWith('GAIT') && fault.includes('order')),
    hop.join('; '),
  );
});

test('an animal that sets off at once, whatever its feet were at, neither skims the ground with one nor throws it', () => {
  for (const kind of ['horse', 'cow', 'wolf'])
    for (const phase of [0, 0.2, 0.4, 0.6, 0.8])
      for (const u of [0.45, 0.9, 1.13]) {
        const faults = judged(kind, u, { phase, warm: 0, starts: 0.35, seconds: 3 });
        assert.deepEqual(faults.filter(fault => /^(SLIDE|JUMP)/.test(fault)), [], `${kind} to ${u} from phase ${phase}`); // prettier-ignore
      }
});

test('a foot carried over a trench or up a bank hangs or is lifted, and is not thrown there', () => {
  // under its left feet only: its body goes over level ground
  const trench = (x, z) => (x > 0.02 && z > 6 && z < 7.4 ? -1.7 : 0),
    bank = (x, z) => (x > 0.02 && z > 6 ? 0.5 : 0);
  for (const [name, ground] of Object.entries({ trench, bank }))
    for (const u of [0.45, 0.9, 2.2]) {
      const faults = judged('horse', u, { ground, warm: 0.5, seconds: 6 });
      assert.deepEqual(faults.filter(fault => fault.startsWith('JUMP')), [], `the ${name} at ${u}`); // prettier-ignore
    }
});

test('a horse set down elsewhere and sent off while the camera is away, posed one frame in four, is in step when it is seen', () => {
  for (let phase = 0; phase < 1; phase += 0.1) {
    const b = beast('horse'),
      { rig } = b,
      speed = 1.13 * Math.sqrt(9.81 * rig.leg);
    rig.ph = phase;
    for (let i = 0; i < 60; i++) b.step(DT, 0.4 * speed);
    b.at.x += 60;
    for (let i = 0; i < 4; i++) b.step(4 * DT, speed * Math.min(1, (i + 1) / 3));
    let far = [0, 0, 0, 0],
      was = null;
    for (let i = 0; i < 60; i++) {
      b.step(DT, speed);
      const soles = [0, 1, 2, 3].map(k => soleOf(rig, k));
      if (was) far = far.map((by, k) => (soles[k].y > 0.02 * rig.leg ? 0 : by + soles[k].distanceTo(was[k]) / rig.leg));
      was = soles;
      assert.ok(
        Math.max(...far) < 0.45,
        `from phase ${phase.toFixed(1)}: a low foot goes ${Math.max(...far).toFixed(2)} legs at ${(i * DT).toFixed(2)} s`,
      );
    }
  }
});

// The slides of one animal of a size, a pace and a phase drawn by its seed, whose pace is `paceAt(t, turning, speed)`, put down elsewhere as it turns to it or not.
function slidesOf(kind, fps, uneven, seed, { moved: away, paceAt }) {
  const b = beast(kind, hash(seed, 1)),
    { rig } = b,
    judge = createBeastJudge(),
    speed = (0.3 + 1.6 * hash(seed, 2)) * Math.sqrt(9.81 * rig.leg),
    turning = 1.5 + hash(seed, 4);
  rig.ph = hash(seed, 3);
  for (let i = 0, t = 0; t < turning + 3.5; i++) {
    const dt = (uneven ? 0.5 + 1.6 * hash(i, seed) : 1) / fps,
      cut = away && t < turning && t + dt >= turning;
    t += dt;
    if (cut) b.at.x += 30;
    b.step(dt, speed * paceAt(t, turning));
    const legs = rig.legs.map((leg, k) => ({
      places: [0, 1, 2, 3].map(n => placeOf(rig.bones[leg.bone + n])).concat([soleOf(rig, k).toArray()]),
      ground: 0,
    }));
    judge.frame({ t, dt, cut, beasts: [{ id: kind, tall: 400, leg: rig.leg, root: placeOf(rig.bones[0]), legs, loose: true, living: true }] }); // prettier-ignore
  }
  return judge.faults().filter(fault => fault.kind === 'SLIDE');
}

test('an animal set down elsewhere that sets off as it lands there holds every foot it stands on, whatever the frames', () => {
  // the starts that slid, of 648 tried at random: a foot came down before its beat and was drawn along until it
  for (const [kind, fps, uneven, seed] of [
    ['horse', 30, 1, 21],
    ['horse', 30, 1, 37],
    ['horse', 30, 1, 47],
    ['cow', 30, 1, 5],
    ['wolf', 30, 0, 4],
    ['wolf', 30, 1, 11],
    ['wolf', 60, 0, 16],
    ['wolf', 60, 1, 4],
  ]) {
    const starts = [0.2, 0.6, 1.5][seed % 3],
      paceAt = (t, turning) => (t < turning ? (seed % 2) * 0.7 : Math.min(1, (t - turning) / starts));
    assert.deepEqual(slidesOf(kind, fps, uneven, seed, { moved: true, paceAt }), [], `${kind} at ${fps} frames, start ${seed}`);
  }
});

test('a horse that pulls up sets its last foot down and does not draw it along the ground', () => {
  // the stops that slid, of 648 tried at random: the foot carried hung just over the ground, waiting for a beat that never came
  for (const [fps, uneven, seed] of [
    [30, 0, 19],
    [30, 0, 26],
    [30, 0, 46],
    [60, 0, 37],
    [60, 0, 40],
    [60, 1, 46],
  ]) {
    const stops = [0.35, 0.8, 1.6][seed % 3],
      paceAt = (t, turning) => Math.min(1, Math.max(0, 1 - (t - turning) / stops));
    assert.deepEqual(slidesOf('horse', fps, uneven, seed, { moved: false, paceAt }), [], `at ${fps} frames, stop ${seed}`);
  }
});
