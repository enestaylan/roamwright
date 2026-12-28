// How people stand, speak and listen, against what was measured of people and by the rules the films are judged by.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { Quaternion, Vector3 } from 'three';
import { FIGURE_ACTS } from '../motion/people/figure-acts.js';
import { nodAt } from '../motion/people/listener-nod.js';
import { nextSpeechStress, sampleSpeechCadence } from '../motion/people/speech-cadence.js';
import { drawOf, wander } from '../motion/bodies/wander.js';
import { DT, LOOK, people, pipeline, play, world } from './figure-stage.js';

const tool = createRequire(import.meta.url),
  { createMovementJudge } = tool('roamwright/tools/movement-check.cjs'),
  { createStandJudge } = tool('roamwright/tools/movement-stand.cjs');
const JOINTS = ['pelvis', 'chest', 'head', ...['arm', 'fore', 'hand', 'leg', 'shin', 'foot', 'toes'].flatMap(name => [name + 'L', name + 'R'])], // prettier-ignore
  FLAT = { toesL: 0, toesR: 0, footL: 0, footR: 0 };
const person = people(),
  at = object => object.matrixWorld.elements.slice(12, 15);

/** What the judge of the films finds in people who do `poses` side by side for some seconds. */
function judged(poses, seconds, options = {}) {
  const { motion, clock } = pipeline(),
    judge = createMovementJudge({}, [createStandJudge()]),
    cast = poses.map((pose, i) => person(LOOK, { seed: 0.13 + 0.29 * i, x: i * 1.4, ...options }));
  play(motion, cast, 3, clock);
  cast.forEach((a, i) => (a.pose = poses[i]));
  for (let n = 0; n < seconds * 30; n++) {
    play(motion, cast, 2 * DT, clock);
    const bodies = cast.map((a, i) => {
      a.group.updateWorldMatrix(true, true);
      const joints = { root: at(a.root) };
      for (const name of JOINTS) joints[name] = at(a[name]);
      const e = a.head.matrixWorld.elements;
      joints.gaze = joints.head.map((v, k) => v + 0.1 * e[8 + k]);
      return {
        id: `${poses[i]} ${i}`,
        tall: 300,
        joints,
        ground: FLAT,
        face: null,
        faceTall: 0,
        loose: true,
        upright: true,
        living: true,
        with: [],
      };
    });
    judge.frame({ t: n / 30, dt: 1 / 30, cut: false, people: cast.length, caption: null, bodies });
  }
  return judge.faults();
}

test('people who stand and talk side by side have none of the faults of a puppet', () => {
  assert.deepEqual(judged(['idle', 'idle', 'talk', 'talk'], 60), []);
});

test('a wander stays between -1 and 1, goes smoothly, about nothing, and has no beat', () => {
  const values = [];
  for (let t = 0; t < 600; t += 0.1) values.push(wander(t, 0.37, 3));
  assert.ok(Math.max(...values.map(Math.abs)) <= 1);
  assert.ok(Math.max(...values.slice(1).map((v, i) => Math.abs(v - values[i]))) < 0.12);
  assert.ok(Math.abs(values.reduce((sum, v) => sum + v) / values.length) < 0.12);
  const turns = values.flatMap((v, i) => (i > 1 && (v - values[i - 1]) * (values[i - 1] - values[i - 2]) < 0 ? [i] : [])),
    spans = turns.slice(1).map((turn, i) => turn - turns[i]),
    mean = spans.reduce((sum, v) => sum + v) / spans.length;
  assert.ok(Math.sqrt(spans.reduce((sum, v) => sum + (v - mean) ** 2, 0) / spans.length) / mean > 0.25);
  assert.equal(drawOf(4, 0.2), drawOf(4, 0.2));
  assert.equal(wander(12.3, 0.4, 3), wander(12.3, 0.4, 3));
});

test('a listener nods some twelve times a minute, seventy thousandths of a radian from top to bottom', () => {
  let nods = 0,
    within = false,
    high = 0,
    low = 0;
  const ranges = [];
  for (let t = 0; t < 1200; t += 0.02) {
    const down = nodAt(t, 0.6);
    if (down !== 0 && !within) nods++;
    if (down === 0 && within) {
      ranges.push(high - low);
      high = low = 0;
    }
    within = down !== 0;
    high = Math.max(high, down);
    low = Math.min(low, down);
  }
  assert.ok(nods / 20 > 10 && nods / 20 < 13, `${nods / 20} a minute (11.9 measured)`);
  const mean = ranges.reduce((sum, v) => sum + v) / ranges.length;
  assert.ok(mean > 0.05 && mean < 0.09, `${mean} radians (0.07 measured)`);
  assert.ok(Math.abs(nodAt(10.01, 0.6) - nodAt(10, 0.6)) < 0.01);
});

test('the next stressed syllable is where the mouth opens to it, with known words and without', () => {
  for (const words of [null, 'Father, see how the moon moves over the water tonight.']) {
    const peak = nextSpeechStress(1, 0.4, words, 6);
    assert.ok(peak >= 1 && peak < 7);
    assert.ok(sampleSpeechCadence(peak, 0.4, words, {}).browStress > sampleSpeechCadence(peak + 0.12, 0.4, words, {}).browStress);
    assert.ok(Number.isNaN(nextSpeechStress(peak + 0.01, 0.4, words, 0.01)));
  }
});

test('a hand that speaks comes down on the stressed word, and is up again only after a breath', () => {
  const { motion, clock } = pipeline(),
    a = person(LOOK, { seed: 0.4 });
  play(motion, [a], 2, clock);
  a.pose = 'talk';
  play(motion, [a], DT, clock);
  const began = a.talkOrigin,
    strokes = new Set();
  for (let n = 0; n < 40 / DT; n++) {
    play(motion, [a], DT, clock);
    const { stroke } = a.gesDraw.speech;
    if (!Number.isNaN(stroke)) strokes.add(stroke);
  }
  const all = [...strokes];
  assert.ok(began > 0 && all.length > 8 && all.length < 34, `${all.length} gestures in 40 s`);
  for (const [i, stroke] of all.entries()) {
    const peak = nextSpeechStress(stroke - 0.02, a.seed, null, 0.3);
    assert.ok(!(Math.abs(peak - stroke) > 0.15), `stroke at ${stroke}, the word at ${peak}`);
    if (i) assert.ok(stroke - all[i - 1] > 0.8, 'no closer together than people make them (0.87 s measured)');
  }
});

test('two hands that speak together keep apart, and out of a clasp it is the upper one that speaks', () => {
  const PALM = -0.09, // metres down a hand its middle is
    middle = hand => world(hand).add(new Vector3(0, PALM, 0).applyQuaternion(hand.getWorldQuaternion(new Quaternion())));
  let [both, lifted] = [0, 0];
  for (const seed of [0.05, 0.12, 0.4, 0.77]) {
    const { motion, clock } = pipeline(),
      a = person(LOOK, { seed });
    let clasped = false;
    a.pose = 'talk';
    for (let t = 0; t < 24; t += 0.1) {
      play(motion, [a], 0.1, clock, 0.05);
      const { upL, upR, right } = a.gesDraw.speech;
      if (upL > 0.95 && upR > 0.95) {
        both++;
        const off = middle(a.handL).distanceTo(middle(a.handR));
        assert.ok(off > 0.07, `${off} m between them, ${t} s into what ${seed} says`);
      } else if (upL < 0.05 && upR < 0.05 && middle(a.handL).distanceTo(middle(a.handR)) < 0.12) clasped = true;
      else if (clasped && Math.max(upL, upR) > 0.05 && Math.min(upL, upR) === 0) {
        lifted++;
        assert.equal(right, 1, 'the right hand lies on the left');
      }
    }
  }
  assert.ok(both > 60 && lifted > 20, `both were up in ${both} moments only, one out of a clasp in ${lifted}`);
});

test('the hands of a seated speaker are lifted from the lap and never go through it', () => {
  const { motion, clock } = pipeline(),
    a = person(LOOK, { seed: 0.1 }),
    height = () => Math.min(world(a.handL).y, world(a.handR).y);
  a.seat = { y: 0.46 };
  a.pose = 'sit';
  play(motion, [a], 3, clock);
  const lap = height();
  a.pose = 'sittalk';
  let high = 0;
  for (let n = 0; n < 20 / DT; n++) {
    play(motion, [a], DT, clock);
    assert.ok(height() > lap - 0.02, `${height()} m, the lap at ${lap}`);
    high = Math.max(high, world(a.handL).y, world(a.handR).y);
  }
  assert.ok(high > lap + 0.1);
});

test('the eyes go first, then the head, then the chest', () => {
  const { motion, clock } = pipeline(),
    a = person(LOOK, { seed: 0.4 });
  a.watch = { x: 0, y: 1.6, z: 9 };
  play(motion, [a], 4, clock);
  a.watch = { x: 7, y: 1.6, z: 7 };
  const from = { head: a.headYaw, chest: a.chestTwist },
    reached = {};
  for (let t = DT; t < 3; t += DT) {
    play(motion, [a], DT, clock);
    if (Math.abs(a.headYaw - from.head) > 0.1) reached.head ??= t;
    if (Math.abs(a.chestTwist - from.chest) > 0.1 * 0.35) reached.chest ??= t;
    if (a.face?.eye && Math.abs(a.eyeYaw) > 0.1) reached.eye ??= t;
  }
  assert.ok(reached.head > 0.08 && reached.chest > reached.head + 0.05, JSON.stringify(reached));
  if (reached.eye) assert.ok(reached.eye < reached.head);
});

test('who leans toward what they look at does not stand up from it in one frame as they step off, nor lean in one as they stop', () => {
  const { motion, clock } = pipeline(),
    a = person(LOOK, { seed: 0.4 }),
    tilt = () => a.group.rotation.x;
  a.pose = 'lean';
  a.watch = { x: 7, y: 1.6, z: 7 };
  play(motion, [a], 4, clock);
  let most = 0;
  const turns = seconds => {
    for (let t = 0; t < seconds; t += DT) {
      const was = tilt();
      play(motion, [a], DT, clock);
      most = Math.max(most, Math.abs(tilt() - was));
    }
  };
  const heeds = a.heedLean;
  assert.ok(heeds > 0.01, `leans ${heeds}`);
  a.move = motion.newMove(a, a.x, a.z - 0.3, 0.6, undefined, { back: true });
  turns(0.2);
  assert.ok(a.heedLean < heeds, 'it lets go');
  assert.ok(most < 0.012, `${most} radians in one frame`);
});

test('the hips of one who stands are over one leg, then over the other', () => {
  const { motion, clock } = pipeline(),
    a = person(LOOK, { seed: 0.7 }),
    aside = [];
  play(motion, [a], 3, clock);
  for (let t = 0; t < 120; t += 0.5) {
    play(motion, [a], 0.5, clock);
    aside.push((world(a.legL).x + world(a.legR).x - world(a.footL).x - world(a.footR).x) / 2);
  }
  assert.ok(Math.max(...aside) > 0.01 && Math.min(...aside) < -0.01, `${Math.min(...aside)} to ${Math.max(...aside)} m`);
  assert.ok(aside.filter(v => Math.abs(v) > 0.006).length > aside.length * 0.6);
});

test('a hand gathers its speed as an act begins, unless a blow is struck', () => {
  // these three begin with the hand up at the string or at the guard, not hanging as here
  const raised = new Set(['looseBow', 'sheathe', 'sheatheBack']);
  for (const name of Object.keys(FIGURE_ACTS)) {
    if (FIGURE_ACTS[name].blow || raised.has(name)) continue;
    const { motion, clock } = pipeline(),
      a = person(LOOK, { seed: 0.4 }),
      hands = () => [a.handL, a.handR].map(hand => world(hand).sub(world(a.root)).clone());
    play(motion, [a], 2, clock);
    let was = hands(),
      pace = [0, 0];
    motion.startAct(a, name);
    for (let n = 0; n < 15; n++) {
      play(motion, [a], 2 * DT, clock);
      const now = hands(),
        goes = now.map((p, k) => p.distanceTo(was[k]) / (2 * DT));
      goes.forEach((v, k) => assert.ok(pace[k] > 0.15 || v < 1.6, `${name}: from rest to ${v.toFixed(2)} m/s in a frame`));
      was = now;
      pace = goes;
    }
  }
});
