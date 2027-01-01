import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSceneForecast } from '../motion/films/scene-forecast.js';
import { createSceneCombat } from '../motion/fights/melee-combat.js';
import { setFigurePose } from '../motion/bodies/figure-support.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { people, pipeline, play } from './figure-stage.js';

const walker = id => ({ id, kind: 'human', height: 1.75, seed: 0.4, group: { scale: { y: 1 } }, head: {} });
const world = more => ({
  ground: () => 0,
  heightAt: (h, _x, _z, y) => (typeof h === 'number' ? y + h : 0),
  actors: { a: walker('a'), b: walker('b') },
  ...more,
});
const ORIGIN = { x: 100, y: 0, z: 0 };

test('a walk is foretold where the figure walks it, turning first and stepping round who stands there', () => {
  const ev = {
    dur: 8,
    cast: { a: { p: [0, 0], yaw: Math.PI }, b: { p: [0.1, 3], yaw: 0 } },
    steps: [[1, 'move', 'a', 0, 6, 4.5]],
  };
  const told = createSceneForecast(world()).open(ev, ORIGIN);
  const person = people(),
    { clock, motion } = pipeline(),
    a = Object.assign(person(undefined, { x: 100, z: 0, yaw: Math.PI, seed: 0.4 }), { inScene: true }),
    b = Object.assign(person(undefined, { x: 100.1, z: 3, yaw: 0, seed: 0.4 }), { inScene: true });
  play(motion, [a, b], 1, clock);
  motion.moveActor?.(a, 100, 6, 4.5);
  if (!motion.moveActor) a.move = motion.newMove(a, 100, 6, 4.5);
  for (let t = 1.5; t < 7; t += 0.5) {
    play(motion, [a, b], 0.5, clock);
    const { x, z } = told.at(t).cast.a;
    assert.ok(Math.hypot(x - a.x, z - a.z) < 0.2, `${t} s: ${x.toFixed(2)}, ${z.toFixed(2)} for ${a.x.toFixed(2)}, ${a.z.toFixed(2)}`);
  }
});

test('what is foretold does not depend on what was asked before', () => {
  const ev = {
    dur: 10,
    cast: { a: { p: [0, 0] }, b: { p: [2, 2], pose: 'sit', seat: 0.5 } },
    steps: [
      [1, 'move', 'a', 3, 3, 3],
      [2, 'pose', 'b', 'talk'],
      [5, 'place', 'a', -4, 0],
      [6, 'couple', 'b', 'a', 'carry'],
      [7, 'hide', 'b'],
    ],
  };
  const asked = createSceneForecast(world()).open(ev, ORIGIN),
    once = createSceneForecast(world()).open(ev, ORIGIN);
  for (let t = 0; t < 6.5; t += 0.7) asked.at(t);
  assert.deepEqual(asked.at(6.5), once.at(6.5));
  const { a, b } = once.at(6.5).cast;
  assert.ok(Math.hypot(a.x - 96, a.z) < 0.01);
  assert.ok(Math.hypot(b.x - a.x, b.z - a.z) < 0.4, 'carried along');
  assert.deepEqual(b.coupled, ['a']);
  assert.equal(once.at(8).cast.b.active, false);
  const talking = once.at(3).cast.b;
  assert.deepEqual([talking.pose, talking.task], ['sit', 'talk'], 'still seated as they talk');
});

test('who falls out of the arms that carry them is let go of, and stays where they fell', () => {
  const ev = {
    dur: 12,
    cast: { a: { p: [0, 0] }, b: { p: [1, 0] } },
    steps: [
      [1, 'couple', 'b', 'a', 'carry'],
      [3, 'fall', 'b', 'thrown', { to: [2, 1], outcome: 'lie' }],
      [6, 'move', 'a', -6, 0, 4],
    ],
  };
  const { a, b } = createSceneForecast(world()).open(ev, ORIGIN).at(11).cast;
  assert.ok(Math.hypot(a.x - 94, a.z) < 0.05, 'the carrier walks on');
  assert.ok(Math.hypot(b.x - 102, b.z - 1) < 0.05, `not with them: ${b.x}, ${b.z}`);
  assert.deepEqual([a.coupled, b.coupled], [[], []]);
});

test('the camera forecast follows a jaw-held body with its carrier until release', () => {
  const ev = {
    dur: 9,
    cast: { a: { p: [0, 0], yaw: 0 }, b: { p: [0, 1], yaw: 0 } },
    steps: [
      [0, 'move', 'b', 10, 4, 9],
      [1, 'couple', 'b', 'a', 'jaw', 0],
      [1, 'move', 'a', 0, 6, 5],
      [4, 'uncouple', 'b'],
      [4, 'move', 'b', 2, 7, 2, 0, 'ride'],
    ],
  };
  const told = createSceneForecast(world()).open(ev, ORIGIN);
  const held = told.at(3).cast;
  assert.deepEqual(held.b.coupled, ['a']);
  assert.ok(Math.abs(held.b.x - held.a.x) < 0.01 && Math.abs(held.b.z - held.a.z - 1.4) < 0.01);
  const released = told.at(7).cast;
  assert.deepEqual(released.b.coupled, []);
  assert.ok(Math.hypot(released.b.x - 102, released.b.z - 7) < 0.05);
});

test('a boat goes where its steps send it, and those aboard with it; a prop in a hand stands nowhere of its own', () => {
  const ev = {
    dur: 10,
    carriedBy: 'boat',
    cast: { a: { p: [0, 0] } },
    steps: [
      [0, 'prop', 'boat', 'show', 0, 0, 0],
      [0, 'place', 'a', 0.5, 0],
      [2, 'prop', 'boat', 'to', 10, 0, 0, 1, 4],
      [0, 'prop', 'cup', 'hand', 'a'],
    ],
  };
  const told = createSceneForecast(world()).open(ev, ORIGIN),
    out = { x: 0, y: 0, z: 0, s: 1 };
  told.run(Infinity);
  assert.equal(told.propAt('boat', 4, out), true);
  assert.ok(Math.abs(out.x - 105) < 1e-9);
  assert.equal(told.propAt('boat', 9, out), true);
  assert.equal(out.x, 110);
  assert.ok(Math.abs(told.at(9).cast.a.x - 110.5) < 0.2);
  assert.equal(told.propAt('cup', 4, out), false);
  assert.equal(told.propAt('lamp', 4, out), undefined);
});

test('a blow is foretold: whoever strikes comes within reach first, and the struck one falls', () => {
  const ev = {
    dur: 8,
    cast: { a: { p: [0, 0], yaw: 0 }, b: { p: [0, 3.2], yaw: Math.PI } },
    steps: [[1, 'attack', 'a', 'b', 'kill']],
  };
  const hash = (x, y, salt) => Math.abs(Math.sin(x * 12.9898 + y * 78.233 + salt)) % 1;
  const told = createSceneForecast(world({ combat: { hash } })).open(ev, ORIGIN);
  const { a, b } = told.at(4).cast;
  assert.ok(b.z - a.z < 2, `within reach: ${b.z - a.z}`);
  assert.equal(b.pose, 'dead');
  assert.equal(told.at(0.5).cast.b.pose, 'idle');
});

test('a rider whose horse goes down lies beside it, and one whose horse bolts is taken along', () => {
  const actors = { a: { ...walker('a'), mount: {} }, b: { ...walker('b'), mount: {} } };
  const ev = {
    dur: 8,
    cast: { a: { p: [0, 0], yaw: 0 }, b: { p: [10, 0], yaw: 0 } },
    steps: [
      [1, 'horse', 'a', 'founder', { side: 1, outcome: 'prone' }],
      [1, 'horse', 'b', 'bolt', { to: [10, 12], speed: 6 }],
      [5, 'pose', 'a', 'crouch', 'rise'],
    ],
  };
  const told = createSceneForecast(world({ actors })).open(ev, ORIGIN);
  assert.equal(told.at(0.9).cast.a.mounted, true);
  const { a, b } = told.at(3).cast;
  assert.deepEqual([a.mounted, a.pose], [false, 'prone']);
  assert.ok(a.x - 100 > 0.8 && a.x - 100 < 1.8 && Math.abs(a.z) < 0.1, `beside the horse: ${a.x - 100}, ${a.z}`);
  assert.ok(b.mounted && b.z > 2, `taken along: ${b.z}`);
  assert.ok(Math.abs(told.at(7.5).cast.b.z - 12) < 0.1);
  assert.equal(told.at(6).cast.a.pose, 'crouch');
});

test('someone who draws a blade is on their feet from then on', () => {
  const ev = { dur: 5, cast: { a: { p: [0, 0], pose: 'kneel' } }, steps: [[0.5, 'act', 'a', 'draw']] };
  const told = createSceneForecast(world()).open(ev, ORIGIN);
  assert.equal(told.at(0.3).cast.a.pose, 'kneel');
  assert.equal(told.at(4).cast.a.pose, 'guard');
});

test('whoever gets down from the saddle is foretold beside the horse, and walks from there', () => {
  const rider = { ...walker('a'), mount: {} };
  const ev = {
    dur: 9,
    cast: { a: { p: [0, 0], yaw: 0 } },
    steps: [
      [1, 'dismount', 'a'],
      [2, 'move', 'a', 3, 0, 3],
    ],
  };
  const told = createSceneForecast(world({ actors: { a: rider } })).open(ev, ORIGIN);
  const { a: astride } = told.at(1.5).cast,
    { a: down } = told.at(3.4).cast;
  assert.equal(astride.mounted, true);
  assert.equal(down.mounted, false);
  assert.ok(Math.abs(down.x - 100.62) < 0.05 && Math.abs(down.z - 0.12) < 0.05, `${down.x.toFixed(2)}, ${down.z.toFixed(2)}`);
  assert.ok(Math.abs(told.at(8).cast.a.x - 103) < 0.2);
});

test('one sent off from a knee, from their haunches or from the ground is foretold to get up first', () => {
  for (const pose of ['kneel', 'crouch', 'cower', 'lie', 'sit']) {
    const ev = { dur: 9, cast: { a: { p: [0, 0], yaw: 0, pose } }, steps: [] },
      a = Object.assign(people()(undefined, { x: 100, z: 0, yaw: 0, seed: 0.4 }), { inScene: true, pose }),
      { clock, motion } = pipeline();
    ev.steps.push(...(pose === 'lie' ? [[1, 'pose', 'a', 'idle']] : []), [1, 'move', 'a', 0, 9, 3]);
    const told = createSceneForecast(world()).open(ev, ORIGIN);
    play(motion, [a], 1, clock);
    if (pose === 'lie') setFigurePose(a, 'idle');
    a.move = motion.newMove(a, 100, 9, 3);
    for (let t = 1.4; t < 6; t += 0.4) {
      play(motion, [a], 0.4, clock);
      const { z } = told.at(t).cast.a;
      assert.ok(Math.abs(z - a.z) < 0.35, `${pose}, ${t.toFixed(1)} s: ${z.toFixed(2)} for ${a.z.toFixed(2)}`);
    }
  }
});

test('a horse stands where its rider left it, and one sent to mount walks round it to the stirrup first', () => {
  const rider = { ...walker('a'), mount: null, steed: {} }; // set on foot already as the film opens
  const ev = {
    dur: 16,
    cast: { a: { p: [0, 0], yaw: 0, afoot: 'beside' } },
    steps: [
      [1, 'move', 'a', -3, 0, 4], // to the other side of the horse at their right
      [7, 'mount', 'a'],
    ],
  };
  const told = createSceneForecast(world({ actors: { a: rider } })).open(ev, ORIGIN),
    { a: before } = told.at(0.5).cast,
    { a: across } = told.at(6.8).cast,
    { a: up } = told.at(15).cast;
  assert.ok(Math.abs(before.horse.x - 99.38) < 0.01, 'at their right hand');
  for (let t = 1; t < 7; t += 0.1) {
    const { x, z } = told.at(t).cast.a;
    assert.ok(Math.abs(x - before.horse.x) > 0.3 || Math.abs(z - before.horse.z) > 1.2, `through the horse after ${t.toFixed(1)} s`);
  }
  assert.ok(across.x < 98.5 && !across.mounted, `${across.x}`);
  assert.deepEqual([up.mounted, up.horse], [true, null]);
  assert.ok(Math.hypot(up.x - before.horse.x, up.z - before.horse.z) < 0.05, 'in the saddle');
});

test('what somebody does moves their trunk while it lasts, and no longer', () => {
  const ev = { dur: 6, cast: { a: { p: [0, 0], yaw: 0 } }, steps: [[1, 'act', 'a', 'reachDown']] };
  const told = createSceneForecast(world()).open(ev, ORIGIN);
  assert.equal(told.at(0.9).cast.a.sway, null);
  assert.ok(told.at(1.45).cast.a.sway.lean > 0.2);
  assert.equal(told.at(3).cast.a.sway, null);
});

test('a horse goes on without its rider: down and sliding, or led by the bridle behind another', () => {
  const rider = id => ({ ...walker(id), mount: {} });
  const ev = {
    dur: 14,
    cast: { a: { p: [0, 0], yaw: 0 }, b: { p: [10, 0], yaw: 0, afoot: 'beside' }, c: { p: [10.8, 1.4], yaw: 0 } },
    steps: [
      [0, 'move', 'a', 0, 20, 4],
      [2, 'horse', 'a', 'founder', { side: 1, outcome: 'prone' }],
      [1, 'horse', 'b', 'lead', { leader: 'c' }],
      [1.2, 'move', 'c', 10.8, 10, 6],
    ],
  };
  const told = createSceneForecast(world({ actors: { a: rider('a'), b: rider('b'), c: walker('c') } })).open(ev, ORIGIN),
    fallsAt = told.at(1.95).cast.a.z,
    { a, b, c } = told.at(13).cast;
  assert.ok(a.horse.z - fallsAt > 1 && a.horse.z - fallsAt < 9, `slid ${a.horse.z - fallsAt} m`);
  assert.equal(told.at(6).cast.a.horse.z, a.horse.z, 'and lies');
  assert.ok(a.z - told.at(2.6).cast.a.z > 1 && Math.abs(a.x - 100) > 0.8, 'its rider slides on beside it');
  assert.ok(c.z - b.horse.z > 0.8 && c.z - b.horse.z < 2.2, `behind the hand: ${c.z - b.horse.z}`);
  assert.ok(Math.abs(b.z) < 0.01, 'its rider stays');
});

test('whoever holds somebody back is taken along with them', () => {
  const ev = {
    dur: 8,
    cast: { a: { p: [0, 0], yaw: 0 }, b: { p: [0, -1.6], yaw: 0 } },
    steps: [
      [1, 'couple', 'a', 'b', 'holdBack'],
      [2, 'move', 'a', 0, 6, 4],
    ],
  };
  const { a, b } = createSceneForecast(world()).open(ev, ORIGIN).at(7).cast;
  assert.ok(a.z - b.z > 0.5 && a.z - b.z < 0.95, `${a.z - b.z} m behind`);
});

test('one who lies keeps the way they went down, and a crouch, a rise from it and a turn onto the face take their time', () => {
  const ev = {
    dur: 12,
    cast: { a: { p: [0, 0], yaw: 0, pose: 'lie' } },
    steps: [
      [1, 'pose', 'a', 'prone'],
      [3, 'pose', 'a', 'crouch'],
      [6, 'pose', 'a', 'idle'],
    ],
  };
  const told = createSceneForecast(world()).open(ev, ORIGIN);
  assert.equal(told.at(2).cast.a.laid, 'lie', 'still on the side they lay');
  const { change } = told.at(6.3).cast.a;
  assert.equal(change.from, 'crouch');
  assert.ok(change.share > 0.1 && change.share < 0.8, `${change.share}`);
  assert.deepEqual([told.at(5.5).cast.a.laid, told.at(11.8).cast.a.change], [null, null]);
});

test('a fight and whoever stands by it are foretold where the figures go', () => {
  const hash = (x, y, salt) => Math.abs(Math.sin(x * 12.9898 + y * 78.233 + salt) * 43758.5453) % 1,
    at = { a: [0, 0, 0], b: [0, 2.6, Math.PI], c: [2, 1.4, -1.2] },
    ev = {
      n: 1,
      dur: 14,
      space: 'yard',
      cast: Object.fromEntries(Object.entries(at).map(([id, [x, z, yaw]]) => [id, { p: [x, z], yaw }])),
      steps: [
        [1, 'duel', 'a', 'b', 6],
        [8, 'attack', 'b', 'a', 'dodge'],
        [10, 'attack', 'a', 'b', 'hit'],
      ],
    };
  const actors = Object.fromEntries(Object.keys(at).map(id => [id, walker(id)])),
    told = createSceneForecast(world({ actors, combat: { hash } })).open(ev, ORIGIN);
  const { clock, motion } = pipeline(),
    person = people(),
    live = Object.fromEntries(
      Object.entries(at).map(([id, [x, z, yaw]]) => [
        id,
        Object.assign(person(undefined, { x: 100 + x, z, yaw, seed: 0.4 }), { id, inScene: true, space: 'yard', kind: 'human' }),
      ]),
    ),
    cast = Object.values(live),
    fight = createSceneCombat({ actors: live, actorList: cast, getSpaceId: () => 'yard', getElapsed: () => clock.t, hash });
  let next = 0;
  for (let k = 1; k <= 14 * 60; k++) {
    const t = k / 60;
    while (next < ev.steps.length && ev.steps[next][0] <= t) {
      const [, verb, who, whom, ...how] = ev.steps[next++];
      if (verb === 'attack') fight.startAttack(live[who], live[whom], how[0]);
      else {
        for (const one of [who, whom]) setFigurePose(live[one], 'guard', 'rise');
        fight.startDuel(live[who], live[whom], how[0], undefined, undefined, 13);
      }
    }
    fight.updateCombat(1 / 60);
    motion.spaceActors?.(cast, 1 / 60);
    play(motion, cast, 1 / 60, clock);
    if (k % 30) continue;
    for (const id in at) {
      const { x, z } = told.at(t).cast[id],
        off = Math.hypot(x - live[id].x, z - live[id].z);
      assert.ok(off < 0.35, `${id} after ${t} s: ${off.toFixed(2)} m off`);
    }
  }
  assert.ok(Math.hypot(live.c.x - 102, live.c.z - 1.4) > 0.4, 'whoever stood by went back');
});

test('the feet of one who listens over a shoulder come round in the forecast when the figure’s do', () => {
  const hash = (x, z) => (((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1) + 1) % 1, // the figure stage's own
    ev = {
      dur: 14,
      cast: { a: { p: [0, 3], yaw: Math.PI, pose: 'talk' }, b: { p: [0, 0], yaw: 1.5 }, c: { p: [1.5, 0], yaw: 2.9 } },
      steps: [
        [0, 'pose', 'a', 'talk'],
        [7, 'look', 'b', 'c'],
        [10, 'pose', 'b', 'aim'],
      ],
    };
  const told = createSceneForecast(world({ actors: { a: walker('a'), b: walker('b'), c: walker('c') }, combat: { hash } })).open(
      ev,
      ORIGIN,
    ),
    { clock, motion } = pipeline(),
    person = people(),
    [a, b, c] = Object.entries(ev.cast).map(([id, { p, yaw }]) =>
      Object.assign(person(undefined, { x: 100 + p[0], z: p[1], yaw, seed: 0.4 }), { id, inScene: true }),
    );
  a.pose = 'talk';
  motion.setGaze([a, b, c]);
  motion.heed(a);
  let turned = 0;
  for (let t = 0.5; t < 13; t += 0.5) {
    play(motion, [a, b, c], 0.5, clock);
    if (t === 7) b.watch = c;
    if (t === 10) b.pose = 'aim';
    const { yaw } = told.at(t).cast.b;
    turned = Math.max(turned, Math.abs(yaw - 1.5));
    assert.ok(Math.abs(yaw - b.yaw) < 0.3, `${t} s: ${yaw.toFixed(2)} for ${b.yaw.toFixed(2)}`);
  }
  assert.ok(turned > 0.4, 'they did come round');
  motion.setGaze(null);
});

test("a world's own act is foreseen as it is played, and nobody is told that it is not there", t => {
  const said = t.mock.method(console, 'warn', () => {}).mock,
    kinds = createKindList();
  defineKind('movement', 'testVow', { title: 'A palm on a chest', act: [2, 'left', [[0.5, { la: -1 }]]] }, { list: kinds });
  const ev = { dur: 6, cast: { a: { p: [0, 0] } }, steps: [[1, 'act', 'a', 'testVow']] };
  createSceneForecast(world({ locomotion: { kinds } }))
    .open(ev, ORIGIN)
    .at(4);
  assert.equal(said.callCount(), 0);
  createSceneForecast(world()).open(ev, ORIGIN).at(4);
  assert.equal(said.callCount(), 1, 'another world has no such act');
});
