// Getting up and sitting down, against what was measured of people: when the hips leave the seat, how far the trunk leans, how
// long the whole takes, and that the feet stand while the body goes over them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { postureUnderWay } from '../motion/people/posture-change.js';
import { DT, LOOK, people, pipeline, play, world } from './figure-stage.js';

const person = people();
/** The body of someone who goes from one pose to another, frame by frame: hips, trunk (degrees from plumb), feet, hands. */
function change(from, to, seconds, at = {}) {
  const { motion, clock } = pipeline(),
    a = person(LOOK, { seed: 0.4, ...at }),
    frames = [];
  if (from === 'sit' || to === 'sit') a.seat = { y: 0.46 };
  a.pose = from;
  play(motion, [a], 3, clock);
  a.pose = to;
  for (let t = DT; t < seconds; t += DT) {
    play(motion, [a], DT, clock);
    const hips = world(a.legL),
      head = world(a.head);
    frames.push({
      t,
      hips: hips.y,
      ahead: hips.z,
      trunk: (Math.atan2(head.z - hips.z, head.y - hips.y) * 180) / Math.PI,
      feet: [world(a.footL), world(a.footR)],
      hand: world(a.handR),
    });
  }
  return frames;
}
const most = (frames, of) => frames.reduce((best, frame) => (of(frame) > of(best) ? frame : best)),
  fastest = (frames, of) => Math.max(...frames.slice(1).map((frame, i) => of(frame, frames[i]) / DT));

test('someone rising leans first, leaves the seat over their feet and stands before it', () => {
  const frames = change('sit', 'idle', 2.4),
    seat = frames[0].hips,
    up = frames.at(-1).hips,
    at = share => frames.find(({ hips }) => hips > seat + (up - seat) * share).t;
  const leaves = at(0.06),
    whole = at(0.95);
  assert.ok(whole > 1 && whole < 1.75, `up in ${whole} s (1.21, and 0.17 either way, measured to the end of the hips' rise)`);
  assert.ok(leaves / whole > 0.33 && leaves / whole < 0.55, `the hips leave the seat at ${leaves / whole} (0.43 measured)`);
  const lean = most(frames, ({ trunk }) => trunk);
  assert.ok(lean.trunk > 30 && lean.trunk < 48, `the trunk leans to ${lean.trunk} degrees (about 41 measured)`);
  assert.ok(Math.abs(lean.t - leaves) < 0.25, 'the furthest as the seat is left');
  for (const { t, hips, feet } of frames) {
    if (t < 0.8) continue;
    assert.ok(hips > frames.find(frame => frame.t >= t - 0.1).hips - 0.02, `the hips do not sink again (${t})`);
    assert.ok(Math.abs(feet[0].z - feet[1].z) < 0.12, 'the feet stand side by side');
  }
  const stood = frames.at(-1);
  assert.ok(stood.ahead > 0.2, `before the seat: ${stood.ahead}`);
  assert.ok(Math.abs((stood.feet[0].z + stood.feet[1].z) / 2 - stood.ahead) < 0.08, 'over the feet');
});

test('the feet are drawn in one after the other and then stand still under the rising body', () => {
  const frames = change('sit', 'idle', 1.5);
  for (const i of [0, 1]) {
    const set = frames.filter(({ t }) => t > 0.6);
    const slid = Math.max(...set.map(({ feet }) => Math.abs(feet[i].z - set[0].feet[i].z)));
    assert.ok(slid < 0.015, `foot ${i} slides ${slid}`);
  }
  const moving = i => frames.find(({ feet }, n) => n && Math.abs(feet[i].z - frames[0].feet[i].z) > 0.03).t;
  assert.ok(moving(1) > moving(0) + 0.05);
});

test('sitting down takes as long as people take, the trunk going forward as the hips go down, the hands to the lap', () => {
  const frames = change('idle', 'sit', 2.5),
    high = frames[0].hips,
    low = frames.at(-1).hips,
    down = frames.find(({ hips }) => hips < low + (high - low) * 0.05).t;
  assert.ok(down > 0.9 && down < 1.7, `down in ${down} s (1.43, and 0.23 either way, measured)`);
  const lean = most(frames, ({ trunk }) => trunk);
  assert.ok(lean.trunk > 20 && lean.trunk < 45 && lean.t > 0.35 && lean.t < 1, `${lean.trunk} degrees at ${lean.t}`);
  assert.ok(frames.at(-1).trunk < 8, 'and upright again on it');
  assert.ok(fastest(frames, (now, was) => Math.abs(now.hips - was.hips)) < 0.9, 'let down, not dropped');
});

test('hands on the lap stay on it as the trunk goes forward to rise', () => {
  const frames = change('sit', 'idle', 0.45),
    start = frames[0].hand;
  for (const { hand } of frames) assert.ok(hand.distanceTo(start) < 0.09, `${hand.distanceTo(start)}`);
});

test('someone rises from a knee and from the ground without the hips sinking again, and steps back to their place', () => {
  for (const from of ['kneel', 'rest']) {
    const frames = change(from, 'idle', 6);
    let best = 0;
    for (const { hips, t } of frames) {
      best = Math.max(best, hips);
      assert.ok(hips > best - 0.05, `${from} at ${t}: ${hips} after ${best}`);
    }
    assert.ok(Math.abs(frames.at(-1).ahead) < 0.09, `${from}: home at ${frames.at(-1).ahead}`);
    const quickest = fastest(frames, (now, was) => Math.hypot(now.hips - was.hips, now.ahead - was.ahead));
    assert.ok(quickest < 1.6, `${from}: ${quickest} m/s`);
  }
});

test('someone rises from their haunches over feet that stay where they stand, and only then steps back to their place', () => {
  const frames = change('crouch', 'idle', 6),
    rising = frames.filter(({ t }) => t < 1.8);
  for (const i of [0, 1]) {
    const slid = Math.max(...rising.map(({ feet }) => Math.abs(feet[i].z - frames[0].feet[i].z)));
    assert.ok(slid < 0.015, `foot ${i} slides ${slid}`);
  }
  let best = 0;
  for (const { hips, t } of rising) {
    best = Math.max(best, hips);
    assert.ok(hips > best - 0.03, `the hips do not sink again (${t}): ${hips} after ${best}`);
  }
  const up = rising.at(-1),
    lean = most(frames, ({ trunk }) => trunk);
  assert.ok(up.hips > 0.88 && Math.abs((up.feet[0].z + up.feet[1].z) / 2 - up.ahead) < 0.05, `over the feet: ${up.ahead}`);
  assert.ok(lean.trunk > 25 && lean.trunk < 45 && lean.t < 0.6, `${lean.trunk} degrees at ${lean.t}`);
  assert.ok(Math.abs(frames.at(-1).ahead) < 0.09, `home at ${frames.at(-1).ahead}`);
});

test('going down on the haunches, the feet step there one after the other and never slide', () => {
  const frames = change('idle', 'crouch', 2.5),
    sunk = frames.at(-1);
  assert.ok(sunk.hips < 0.5, `${sunk.hips}`);
  for (const i of [0, 1])
    frames.slice(1).forEach(({ feet, t }, n) => {
      const was = frames[n].feet[i];
      if (Math.abs(feet[i].z - was.z) / DT > 1) assert.ok(feet[i].y > 0.093, `foot ${i} slides at ${t}: ${feet[i].y}`);
    });
  const moves = i => frames.find(({ feet }) => Math.abs(feet[i].z - frames[0].feet[i].z) > 0.02).t;
  assert.ok(moves(1) > moves(0) + 0.15, 'the right one after the left');
});

test('the feet of someone sitting on the ground rest on it', () => {
  const { feet } = change('idle', 'rest', 4).at(-1);
  for (const foot of feet) assert.ok(foot.y > 0.03 && foot.y < 0.16, `${foot.y}`);
});

test('the forecast has whoever rises where the figure is, until they are back at their place', () => {
  for (const from of ['crouch', 'kneel', 'rest'])
    for (const { t, ahead } of change(from, 'idle', 9)) {
      if (t < 1.2) continue;
      const told = postureUnderWay(from, 'up', t).ahead;
      assert.ok(Math.abs(told - ahead) < 0.08, `${from}, ${t} s: ${told} for ${ahead}`);
    }
});
