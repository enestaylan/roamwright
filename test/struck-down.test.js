import assert from 'node:assert/strict';
import test from 'node:test';
import { createStruckDown, isFalling } from '../motion/fights/struck-down.js';

const someone = (over = {}) => ({ x: 0, y: 0, z: 0, yaw: 0, seed: 0.5, pose: 'guard', ...over });
const bound = (options = {}) => {
  const falls = [];
  return { falls, down: createStruckDown({ fall: (a, how) => (falls.push(how), true), ...options }) };
};

test('a blow that folds brings its victim down towards it, any other takes them along', () => {
  const { falls, down } = bound();
  assert.ok(down.byBlow(someone(), 0, 1, true, 1));
  assert.ok(down.byBlow(someone(), 0, 1, false, 1));
  assert.ok(falls[0].way[1] < -0.7 && falls[1].way[1] > 0.7, JSON.stringify(falls));
  assert.equal(falls[0].outcome, 'dead');
});

test('nobody is sent into a wall while another side has room', () => {
  const { falls, down } = bound({ collide: (x, z) => z > 0.5 });
  down.byBlow(someone(), 0, 1, false, 1);
  assert.ok(falls[0].way[1] < 0.44, JSON.stringify(falls[0].way));
  const { falls: shut, down: anyway } = bound({ collide: () => true });
  assert.ok(anyway.byBlow(someone(), 0, 1, false, 1) && shut.length === 1, 'and with no room at all they go the way they would');
});

test('who sits, lies, is carried or falls already does not fall from their feet', () => {
  const { down } = bound();
  for (const over of [{ pose: 'lie' }, { pose: 'sit' }, { link: {} }, { falls: { phase: 'falls' } }])
    assert.equal(down.byItself(someone(over)), false, JSON.stringify(over));
  const risen = someone({ falls: { phase: 'rises' } });
  assert.ok(!isFalling(risen) && down.byItself(risen));
  assert.ok(down.byItself(someone({ mount: {}, pose: 'sit' })), 'a rider falls out of the saddle');
  const asleep = someone({ pose: 'lie' });
  down.watch(asleep);
  asleep.pose = 'dead';
  assert.equal(down.byItself(asleep), false, 'a sleeper dies where they lie');
});

test('one who stands on a deck comes down on it, and a world without falls keeps its poses', () => {
  const { falls, down } = bound({ groundAt: () => -3 });
  down.byItself(someone({ y: 1 }));
  assert.equal(falls[0].y, 1);
  assert.equal(createStruckDown({}).byItself(someone()), false);
});

test('who is laid down in a moment of a blow falls and lives; who lies down by choice does not fall', () => {
  const { falls, down } = bound(),
    hit = someone({ pose: 'idle', act: { drives: true, t: 0 } }),
    pass = (a, seconds) => {
      for (let t = 0; t < seconds; t += 1 / 60) {
        down.watch(a, 1 / 60);
        a.act = null;
      }
    };
  pass(hit, 0.6);
  hit.pose = 'lie';
  assert.ok(down.laidDown(hit));
  assert.equal(falls[0].outcome, 'lie');
  assert.ok(falls[0].way[1] < -0.9, 'onto the back');
  const slips = someone({ pose: 'idle', act: { drives: true, t: 0 } });
  pass(slips, 1);
  slips.pose = 'prone';
  assert.ok(down.laidDown(slips) && falls[1].way[1] > 0.9, 'and onto the face');
  const thrown = someone({ pose: 'idle', move: { back: true, x0: 0, x1: 0, z0: 0, z1: -1, dur: 0.6 } });
  pass(thrown, 0.6);
  thrown.move = null;
  thrown.pose = 'lie';
  assert.ok(down.laidDown(thrown), 'nor does who was thrown back');
  const steps = someone({ pose: 'idle', move: { back: true, x0: 0, x1: 0, z0: 0, z1: -1, dur: 1.4 } });
  pass(steps, 0.6);
  steps.pose = 'lie';
  assert.equal(down.laidDown(steps), false, 'who only steps back does');
  const hurt = someone({ pose: 'talk' });
  pass(hurt, 0.1);
  down.wound(hurt);
  hurt.pose = 'lie';
  hurt.forward = true;
  assert.ok(down.laidDown(hurt) && falls[3].way[1] > 0.9, 'a wounded one falls, onto the face where they lie so');
  const fights = someone();
  pass(fights, 0.1);
  fights.pose = 'lie';
  assert.ok(down.laidDown(fights), 'out of a stance nobody lies down by choice');
  const late = someone({ pose: 'idle', act: { drives: true, t: 0 } });
  pass(late, 2);
  late.pose = 'lie';
  assert.equal(down.laidDown(late), false);
  assert.equal(down.laidDown(someone({ pose: 'lie' })), false);
});
