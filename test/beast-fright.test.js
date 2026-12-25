// A scene's horses, dogs and birds take fright at a blast or a scream, each in its own time, and are themselves again.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from '../math/numbers/random.js';
import { createBeastFright } from '../motion/animals/beast-fright.js';
import { createBirdFlight } from '../motion/animals/bird-flight.js';
import { HORSE_SHY_SECONDS, poseHorseAction } from '../motion/animals/horse-action.js';
import { createStageReactions } from '../motion/people/stage-reactions.js';
import { birdKind } from '../geometry/animals/bird-breeds.js';
import { mulberry32 } from '../math/numbers/random.js';

const FRAME = 1 / 60;

/** A stage whose beasts are asked each frame; `told` is what the horses were cued to do, and when. */
function stage(cast, { collide } = {}) {
  const hash = createHash(4),
    reactions = createStageReactions({ hash }),
    told = [];
  let t = 20;
  const fright = createBeastFright({
    noticed: reactions.noticed,
    mounts: {
      idle: a => !told.some(cue => cue.who === a && t - cue.at < HORSE_SHY_SECONDS),
      cue: (who, kind, how) => told.push({ who, kind, how, at: t }),
    },
    creatures: { dog: { flees: () => 7 }, wolf: {} },
    newMove: (a, x, z, seconds) => ({ x, z, seconds, until: t + seconds }),
    collide,
    hash,
  });
  const run = (seconds, each = () => {}) => {
    for (const until = t + seconds; t < until; t += FRAME) {
      reactions.watch(cast, t);
      for (const a of cast) {
        fright(a, FRAME, t);
        if (a.move && t >= a.move.until) {
          a.x = a.move.x;
          a.z = a.move.z;
          a.move = null;
        }
        each(a, t);
      }
    }
  };
  return { reactions, told, run };
}
const being = (x, z, more) => ({
  kind: 'human',
  x,
  y: 0,
  z,
  yaw: 0,
  seed: (x * 0.37 + z * 0.11 + 5) % 1,
  pose: 'idle',
  active: true,
  space: 'land',
  speed: 0,
  move: null,
  ...more,
});
const rider = (x, z, more) => being(x, z, { mount: { yaw: 0 }, ...more });

test('a horse that lies, fallen or dead, does not start', () => {
  const down = rider(4, 0, { mount: null, beside: { yaw: 0, H: { down: 1 } } }),
    up = rider(4, 1, { mount: null, beside: { yaw: 0, H: { down: 0 } } }),
    { reactions, told, run } = stage([down, up]);
  run(1);
  reactions.blast(0, 0, 0, 24);
  run(2);
  assert.deepEqual(new Set(told.map(cue => cue.who)), new Set([up]));
});

test('horses near a blast start, each in its own time and once, and those far off do not', () => {
  const near = [rider(4, 0), rider(5, 2), rider(-6, 1), rider(0, 7), rider(3, -5)],
    far = rider(60, 0),
    { reactions, told, run } = stage([...near, far]);
  run(1);
  assert.equal(told.length, 0);
  reactions.blast(0, 0, 0, 24);
  run(3);
  assert.deepEqual(new Set(told.map(cue => cue.who)), new Set(near));
  assert.equal(told.length, near.length);
  const delays = told.map(cue => cue.at - 21);
  assert.ok(Math.min(...delays) > 0.1 && Math.max(...delays) < 0.5, `they start after ${delays.map(d => d.toFixed(2))} s`);
  assert.ok(new Set(delays.map(d => d.toFixed(2))).size > 2, 'and not all at one moment');
  assert.ok(told.every(cue => cue.kind === 'shy' || cue.kind === 'rear'));
});

test('a horse on its way throws its head up, one held on foot turns its head to the noise, and a blow frightens none', () => {
  const going = rider(4, 0, { speed: 3 }),
    held = being(0, 5, { beside: { yaw: Math.PI / 2 } }),
    fighter = being(1, 1),
    { reactions, told, run } = stage([going, held, fighter]);
  run(1);
  fighter.pose = 'strike';
  run(2);
  assert.equal(told.length, 0);
  reactions.blast(0, 0, 0, 24);
  run(2);
  assert.equal(told.find(cue => cue.who === going).kind, 'toss');
  const { kind, how } = told.find(cue => cue.who === held);
  assert.equal(kind, 'shy');
  assert.ok(Math.abs(how.toward - Math.PI / 2) < 1e-6, `the noise is ${how.toward} rad off its facing`);
});

test('a horse that shies stands on its feet, and its body is where it was when it is over', () => {
  const manner = () => ({ dy: 0, dz: 0, pitch: 0, roll: 0, yaw: 0, twist: 0, legs: Array.from({ length: 4 }, () => ({ w: 0.5 })) }),
    at = time => {
      const m = manner(),
        neck = poseHorseAction(m, { leg: 1.2 }, { kind: 'shy', time, toward: 1, hard: 1 }, 0, 1);
      return { ...m, neck };
    };
  const top = at(0.3),
    over = at(HORSE_SHY_SECONDS);
  assert.ok(top.dy < -0.05 && top.dz < -0.08 && top.neck < -0.5 && top.yaw > 0.2);
  assert.ok(
    top.legs.every(leg => leg.w < 1e-9),
    'the leg it rested bears',
  );
  assert.ok(Math.abs(over.dy) + Math.abs(over.dz) + Math.abs(over.neck) + Math.abs(over.yaw) < 1e-9);
});

test('a dog runs from a blast, not into a wall, cowers and is itself again; a wolf stands', () => {
  const dog = being(3, 0, { kind: 'dog', pose: 'sit' }),
    wolf = being(0, 3, { kind: 'wolf' }),
    wall = x => x > 5,
    { reactions, run } = stage([dog, wolf], { collide: wall });
  run(1);
  reactions.blast(0, 0, 0, 24);
  let cowered = false;
  run(3, a => {
    if (a === dog && a.pose === 'cower') cowered = true;
    assert.ok(!wall(a.x));
  });
  assert.ok(cowered);
  assert.ok(Math.hypot(dog.x, dog.z) > 5, `it is ${Math.hypot(dog.x, dog.z).toFixed(1)} m off`);
  assert.deepEqual([wolf.x, wolf.z, wolf.pose], [0, 3, 'idle']);
  run(8);
  assert.equal(dog.pose, 'sit');
});

test('birds on a roof go up at a blast one after another, those out of hearing stay, and all come home', () => {
  const perches = Array.from({ length: 16 }, (_, i) => ({ x: i < 12 ? i : 200 + i, y: 5, z: 0 })),
    flight = createBirdFlight({ count: 16, kind: birdKind('pigeon'), size: 1, random: mulberry32(7), perches }),
    lens = { x: 0, y: 2, z: 400 },
    left = new Array(16).fill(NaN);
  let t = 5;
  const fly = seconds => {
    for (const until = t + seconds; t < until; t += FRAME) {
      flight.fly(0, 12, 0, 8, 2, t, 8, lens, () => {});
      flight.birds.forEach((b, i) => Number.isNaN(left[i]) && b.y !== 5 && (left[i] = t));
    }
  };
  fly(10);
  assert.ok(left.every(Number.isNaN));
  const at = t;
  flight.scare(5, 0, 3, 60);
  fly(3);
  const near = left.slice(0, 12).map(when => when - at);
  assert.ok(
    near.every(wait => wait > 0.1 && wait < 1.6),
    `they go after ${near.map(w => w.toFixed(2))} s`,
  );
  assert.ok(new Set(near.map(w => w.toFixed(2))).size > 6);
  assert.ok(left.slice(12).every(Number.isNaN));
  fly(60);
  flight.birds.forEach((b, i) => assert.deepEqual([b.x, b.y, b.z], [perches[i].x, 5, 0]));
});
