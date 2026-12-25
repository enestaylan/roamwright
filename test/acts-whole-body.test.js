// Doing things with the whole body: which part goes first, which leg bears, and what the feet do meanwhile.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { FIGURE_ACTS, startAct } from '../motion/people/figure-acts.js';
import { swingBody } from '../motion/fights/melee-cuts.js';
import { fightFx } from '../motion/fights/melee-state.js';
import { DT, LOOK, people, pipeline, play, world } from './figure-stage.js';

const person = people(),
  chestYaw = a => a.root.rotation.y + a.chest.rotation.y;

const up = new Vector3(),
  leansBy = bone => (up.set(0, 1, 0).transformDirection(bone.matrixWorld), Math.atan2(up.z, up.y));

/** An act done once by someone of this seed, frame by frame: where the hands and feet are, how the hips and the chest are turned. */
function done(name, { seed = 0.3, more = 0.8 } = {}) {
  const { motion, clock } = pipeline(),
    a = person(LOOK, { x: 0, z: 0, seed });
  play(motion, [a], 3, clock);
  startAct(a, name);
  const act = a.act.A,
    frames = [];
  for (let t = 0; t < act.seconds + more; t += DT) {
    play(motion, [a], DT, clock);
    frames.push({
      t,
      hand: world(a.handR, new Vector3()),
      left: world(a.handL, new Vector3()),
      hips: world(a.pelvis, new Vector3()),
      turn: a.root.rotation.y,
      chest: chestYaw(a),
      bent: leansBy(a.chest),
      feet: a.feet.slice(0, 2),
      air: a.feet.slice(4, 6),
      weight: -a.feet[24], // 1 on the right leg
      soles: [world(a.footL, new Vector3()), world(a.footR, new Vector3())],
    });
  }
  return { act, frames, at: share => frames[Math.round((share * act.seconds) / DT)] };
}
/** When a value changes fastest between two times, by its own sign. */
function fastest(frames, value, from, to, sign = 1) {
  let most = 0,
    at = NaN;
  for (let i = 1; i < frames.length; i++) {
    if (frames[i].t < from || frames[i].t > to) continue;
    const speed = sign * (value(frames[i]) - value(frames[i - 1]));
    if (speed > most) [most, at] = [speed, frames[i].t];
  }
  return at;
}

test('a stroke comes round from the hips: they turn fastest first, then the chest, and the hand goes fastest last', () => {
  for (const [name, hand, sign] of [
    ['throw', 'hand', 1],
    ['punch', 'hand', 1],
    ['backhand', 'left', -1],
    ['leftPalm', 'left', -1],
  ]) {
    const { frames, act } = done(name),
      from = act.moments.at(-3).at(-1) * act.seconds - 0.05, // from the wind-up on
      to = act.moments.at(-1).at(-1) * act.seconds,
      hips = fastest(frames, f => f.turn, from, to, sign),
      chest = fastest(frames, f => f.chest, from, to, sign),
      reach = fastest(frames, f => f[hand].z, from, to);
    assert.ok(hips < chest, `${name}: hips ${hips.toFixed(2)}, chest ${chest.toFixed(2)}`);
    assert.ok(chest <= reach + DT, `${name}: chest ${chest.toFixed(2)}, hand ${reach.toFixed(2)}`);
  }
});

test('a throw is gathered over the back leg, a foot steps out and bears before the thing goes, and comes home', () => {
  for (const seed of [0.12, 0.3, 0.77]) {
    const { frames, at } = done('throw', { seed });
    assert.ok(at(0.36).weight > 0.5, `seed ${seed}: over the right leg as the arm goes back (${at(0.36).weight.toFixed(2)})`);
    const release = at(0.5);
    assert.ok(release.feet[0] - release.feet[1] > 0.22, `seed ${seed}: the left foot is out ahead at the release`);
    assert.ok(release.air[0] < 0.03, `seed ${seed}: and down`);
    assert.ok(at(0.62).weight < at(0.36).weight - 0.6, `seed ${seed}: the weight goes after the thing`);
    assert.ok(at(0.62).hips.z > at(0.3).hips.z + 0.25, `seed ${seed}: and the body with it`);
    assert.ok(Math.abs(frames.at(-1).feet[0] - frames[0].feet[0]) < 0.05, `seed ${seed}: the foot comes home`);
  }
});

test('no foot slides while anything is done: it stays where it stands, or is lifted', () => {
  for (const name of ['throw', 'push', 'punch', 'shieldDrive', 'lift', 'pickUp', 'kick', 'draw', 'reachDown', 'pullCord']) {
    const { frames } = done(name);
    let slid = 0;
    for (let i = 1; i < frames.length; i++)
      for (const side of [0, 1])
        if (frames[i].air[side] < 0.004 && frames[i - 1].air[side] < 0.004)
          slid = Math.max(slid, Math.abs(frames[i].feet[side] - frames[i - 1].feet[side]));
    assert.ok(slid < 0.002, `${name}: ${(slid * 1000).toFixed(1)} mm in a frame`);
  }
});

test('a load comes up with the knees first and the back after them', () => {
  for (const name of ['lift', 'pickUp']) {
    const { act, frames } = done(name),
      down = frames.reduce((low, f) => (f.hips.y < low.hips.y ? f : low)),
      up = frames[Math.round((act.seconds * 0.99) / DT)],
      // the frame where the hips are half way up
      half = frames.find(f => f.t > down.t && f.hips.y > (down.hips.y + up.hips.y) / 2),
      back = (down.bent - half.bent) / (down.bent - up.bent);
    assert.ok(down.bent > 0.35, `${name}: the back bends too (${down.bent.toFixed(2)})`);
    assert.ok(down.hand.y < 0.42, `${name}: the hand is down by the ground (${down.hand.y.toFixed(2)} m)`);
    assert.ok(back < 0.45, `${name}: with the hips half way up the back is ${(back * 100).toFixed(0)}% straight`);
  }
});

test('whoever kicks stands on the other leg first', () => {
  const { at } = done('kick');
  assert.ok(at(0.25).weight < -0.6, 'on the left');
  assert.ok(at(0.25).hips.x > at(0).hips.x, 'the hips go over it');
});

test('an act sets off from rest and goes through its stroke without a stop', () => {
  for (const name of Object.keys(FIGURE_ACTS)) {
    // (a weapon's kick, `loose`, comes from outside: nobody gathers speed for it)
    if (FIGURE_ACTS[name].blow || name === 'loose' || name.endsWith('Slung') || name.endsWith('Bow')) continue;
    const { frames, act } = done(name, { more: 0 }),
      goes = side => frames.slice(1).map((frame, i) => frame[side].distanceTo(frames[i][side]) / DT),
      first = Math.round((act.moments[0].at(-1) * act.seconds) / DT);
    for (const speeds of [goes('hand'), goes('left')]) {
      // a hand that gathers speed has a small part of it in its second frame; one that is thrown has most
      const most = Math.max(...speeds.slice(0, first));
      assert.ok(speeds[0] < 0.4 * most + 0.15, `${name}: ${speeds[0].toFixed(2)} of ${most.toFixed(2)} m/s in its second frame`);
      assert.ok(most < 8, `${name}: ${most.toFixed(2)} m/s on the way to its first moment`);
    }
  }
  const { frames, act } = done('throw'),
    [, cocked, , through] = act.moments.map(m => m.at(-1) * act.seconds),
    speeds = frames.slice(1).map((f, i) => ({ t: f.t + DT, v: f.hand.distanceTo(frames[i].hand) / DT })),
    stroke = speeds.filter(s => s.t > cocked + 0.06 && s.t < through - 0.06);
  assert.ok(Math.min(...stroke.map(s => s.v)) > 2, 'the hand never stops between the shoulder and the hip');
});

test('a cut is gathered over the back leg, led by the hips and thrown onto the front one', () => {
  const actor = {},
    X = fightFx(actor);
  for (const left of [false, true]) {
    const side = left ? -1 : 1;
    swingBody(X, 'diagonal', 0.28, false, false, left);
    assert.ok(X.weight * side > 0.6 && X.w > 0.99);
    swingBody(X, 'diagonal', 0.4, false, false, left);
    assert.ok(X.lead * side > 0.1, 'the hips are ahead of the shoulders');
    swingBody(X, 'diagonal', 0.5, false, false, left);
    assert.ok(X.weight * side < -0.6);
  }
});
