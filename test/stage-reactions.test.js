import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from '../math/numbers/random.js';
import { createBodyAttention, BODY_ATTENTION } from '../motion/people/body-attention.js';
import { createFigureGaze } from '../motion/people/figure-gaze.js';
import { createFigureLocomotion } from '../motion/walking/figure-locomotion.js';
import { STAGE_EVENTS, createStageReactions } from '../motion/people/stage-reactions.js';

const FRAME = 1 / 60;
const person = (x, z, yaw, seed = 0.5) => ({
  kind: 'human',
  x,
  y: 0,
  z,
  px: x,
  pz: z,
  yaw,
  seed,
  height: 1.8,
  pose: 'idle',
  inScene: true,
  active: true,
  space: 'land',
  fixY: null,
  move: null,
  turn: NaN,
  spin: 0,
  speed: 0,
  fwd: 0,
  side: 0,
  slope: 0,
  feet: null,
  hip: NaN,
});
const ringRound = count =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    return person(5 * Math.sin(angle), 5 * Math.cos(angle), angle + Math.PI, i / count);
  });

/** The second at which each of a ring of onlookers first minds something, or NaN. */
function firstMinded(reactions, cast, ring, from, seconds) {
  const first = ring.map(() => NaN);
  for (let t = from; t < from + seconds; t += FRAME) {
    reactions.watch(cast, t);
    ring.forEach((a, i) => {
      if (Number.isNaN(first[i]) && reactions.noticed(a, i, t)) first[i] = t - from;
    });
  }
  return first;
}

test('onlookers notice a fall raggedly, none before it and none at once', () => {
  const ring = ringRound(12),
    faller = person(0, 0, 0),
    cast = [...ring, faller],
    reactions = createStageReactions({ hash: createHash(3) });
  reactions.watch(cast, 9);
  assert.equal(reactions.noticed(ring[0], 0, 9), null);
  faller.falls = {};
  const first = firstMinded(reactions, cast, ring, 10, 1.5),
    [least, more] = STAGE_EVENTS.fall.delay;
  for (const at of first) assert.ok(at >= least - 1e-9 && at <= least + more + 2 * FRAME, `noticed after ${at} s`);
  assert.ok(new Set(first.map(at => at.toFixed(2))).size >= 9, 'hardly two at the same moment');
  assert.ok(Math.max(...first) - Math.min(...first) > 0.2);
});

test('a scene wound back is answered as it was', () => {
  const run = () => {
    const ring = ringRound(8),
      screamer = person(0, 0, 0),
      cast = [...ring, screamer],
      reactions = createStageReactions({ hash: createHash(3) });
    reactions.reset();
    reactions.watch(cast, 4);
    screamer.mood = 'scream';
    return firstMinded(reactions, cast, ring, 5, 1);
  };
  assert.deepEqual(run(), run());
});

test('a blast is heard behind the back, a blow is not seen there, and the far are left alone', () => {
  const away = person(0, 5, 0),
    far = person(0, 60, Math.PI),
    fighter = person(0, 0, 0),
    cast = [away, far, fighter],
    reactions = createStageReactions({ hash: createHash(1) });
  reactions.watch(cast, 1);
  fighter.pose = 'strike';
  assert.ok(firstMinded(reactions, cast, [away, far], 2, 1).every(Number.isNaN));
  reactions.watch(cast, 6);
  reactions.blast(0, 0.5, 0, 24);
  const [near, distant] = firstMinded(reactions, cast, [away, far], 6, 1);
  assert.ok(near < 0.5);
  assert.ok(Number.isNaN(distant));
});

test('one blast after another startles less', () => {
  const onlooker = person(0, 4, Math.PI),
    reactions = createStageReactions({ hash: createHash(1) });
  const starts = [2, 5, 8].map(at => {
    reactions.watch([onlooker], at);
    reactions.blast(0, 0, 0, 24);
    return reactions.noticed(onlooker, 0, at + 0.4).startle;
  });
  assert.ok(starts[0] > starts[1] && starts[1] > starts[2] && starts[2] > 0, starts.join(', '));
});

/** Plays a stage for some seconds: the look, the body after it, and the walk that carries the turn out. */
function playStage(cast, seconds, each = () => {}) {
  const hash = createHash(7),
    gaze = createFigureGaze({ hash }),
    follow = createBodyAttention({ gaze: gaze.gaze, hash }),
    { faceTo, travel } = createFigureLocomotion();
  gaze.setGaze(cast);
  for (let frame = 0; frame < seconds * 60; frame++) {
    const t = frame * FRAME;
    each(t, { ...gaze, faceTo });
    cast.forEach(a => travel(a, FRAME));
    cast.forEach((a, i) => follow(a, i, gaze.lookOf(a, i, t), FRAME));
  }
}

test('the feet follow a head that stays turned, after it and only part of the way', () => {
  const speaker = person(0, 3, Math.PI),
    listener = person(0, 0, 1.5);
  speaker.pose = 'talk';
  let set = NaN;
  playStage([speaker, listener], 12, (t, { heed }) => {
    if (t < 0.01) heed(speaker);
    if (Number.isNaN(set) && listener.yaw < 1.49) set = t;
  });
  assert.ok(set > BODY_ATTENTION.waits[0] && set < 4, `the body set off after ${set} s`);
  assert.ok(listener.yaw < 0.95 && listener.yaw >= 0.5 - 1e-6, `it stands at ${listener.yaw}`);
  assert.ok(speaker.yaw === Math.PI, 'one who already faces the other stays');
});

test('a back that is turned on purpose stays turned, and nobody leaves their facing by more than the most', () => {
  const speaker = person(0, 3, Math.PI),
    away = person(0, 0, Math.PI - 0.1),
    aside = person(1, 0, 2.2);
  speaker.pose = 'talk';
  playStage([speaker, away, aside], 20, (t, { heed }) => t < 0.01 && heed(speaker));
  assert.equal(away.yaw, Math.PI - 0.1);
  assert.ok(Math.abs(aside.yaw - 2.2) <= BODY_ATTENTION.most + 1e-6);
});

test('a script has the facing it set back when it asks for something with a direction, and its own turns win', () => {
  const speaker = person(0, 3, Math.PI),
    archer = person(0, 0, 1.4),
    turned = person(1, 0, 1.4);
  speaker.pose = 'talk';
  playStage([speaker, archer, turned], 14, (t, { faceTo, heed }) => {
    if (t < 0.01) heed(speaker);
    if (Math.abs(t - 8) < FRAME / 2) {
      assert.ok(archer.yaw < 1.1, 'the body had followed the head');
      archer.pose = 'aim';
      faceTo(turned, -2.6);
    }
    if (Math.abs(t - 9.4) < FRAME / 2) {
      assert.ok(Math.abs(archer.yaw - 1.4) < 0.02, `the archer aims where they were set: ${archer.yaw}`);
      assert.ok(Math.abs(turned.yaw + 2.6) < 0.05, `the turn asked for is made: ${turned.yaw}`);
    }
  });
});

test('one who is set down elsewhere and crouches at once keeps the way they were set down', () => {
  const speaker = person(0, 3, Math.PI),
    scout = person(0, 0, 1.4);
  speaker.pose = 'talk';
  playStage([speaker, scout], 12, (t, { heed }) => {
    if (t < 0.01) heed(speaker);
    if (Math.abs(t - 8) >= FRAME / 2) return;
    Object.assign(scout, { x: 9, z: 9, px: 9, pz: 9, yaw: -1.6, turn: NaN, pose: 'crouch' });
  });
  assert.equal(scout.yaw, -1.6);
});
