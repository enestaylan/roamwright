import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { cupHeld } from '../geometry/props/paper-cup.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { createArmTravel } from '../motion/people/arm-travels.js';
import { createSmallSteps } from '../motion/people/small-steps.js';
import { createTurns } from '../motion/people/talk-turns.js';
import { gather } from '../rendering/people/company.js';
import { holdInHand } from '../rendering/people/held-in-hand.js';
import { createPerson } from '../rendering/people/person.js';

const STEP = 1 / 30,
  hands = { grip: true, leftGrip: true },
  somebody = (seed, words) => createPerson({ seed, ...hands, ...words }, { detail: 1 }),
  at = bone => new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld);

test('the word goes round: all speak by their shares, whoever is asked answers, and a turn is never as long as the last', () => {
  const turns = createTurns(3, { seed: 0.4, shares: [2, 1, 1] }),
    said = [0, 0, 0],
    began = [];
  let last = null,
    laughed = 0;
  for (let t = 0; t < 1200; t += 0.1) {
    const now = turns.at(t);
    assert.ok(now.to !== now.speaker && now.since >= 0 && now.left >= 0);
    if (now.turn !== last?.turn) {
      if (last?.asks) assert.equal(now.speaker, last.to, 'who was asked answers');
      began.push(t);
    }
    last = { ...now };
    said[now.speaker] += now.voice;
    laughed += [0, 1, 2].filter(member => turns.laughs(member, t) > 0.3).length > 1 ? 1 : 0;
  }
  assert.ok(said[0] > said[1] && said[0] > said[2] && Math.min(...said) > said[0] / 4, said.join(' '));
  const long = began.slice(1).map((t, i) => t - began[i]);
  assert.ok(Math.max(...long) > 1.8 * Math.min(...long));
  assert.ok(laughed > 100, 'they laugh together');
  assert.deepEqual({ ...createTurns(3, { seed: 0.4, shares: [2, 1, 1] }).at(77.7) }, { ...turns.at(77.7) }, 'the same at every visit');
});

test('an arm goes from one thing to the next without a jump, told to turn back halfway or not', () => {
  const arm = createArmTravel([0, 0, 0, 0, 0, 0, 0]),
    there = [-1, 0.4, 0.2, -2, 0.5, 0.3, 0.1];
  let [before, speed, hardest] = [0, 0, 0];
  arm.goTo(there, 0.8);
  for (let i = 0; i < 90; i++) {
    if (i === 12) arm.goTo([0, 0, 0, -0.2, 0, 0, 0], 0.7);
    if (i === 40) arm.goTo(there, 0.8);
    const elbow = arm.step(STEP)[3],
      now = (elbow - before) / STEP;
    hardest = Math.max(hardest, Math.abs(now - speed));
    [before, speed] = [elbow, now];
  }
  assert.ok(hardest < 1.6, `${hardest} radians a second from one frame to the next`);
  assert.ok(Math.abs(arm.row[3] + 2) < 1e-6 && arm.left === 0);
});

test('a small step is taken by the foot that bears nothing, and it is on the ground between steps', () => {
  const steps = createSmallSteps({ seed: 0.3 });
  let taken = 0;
  for (let t = 0; t < 300; t += STEP) {
    const weight = Math.sin(t / 9),
      before = steps.moved.map(({ x, z }) => [x, z]);
    steps.update(t, weight);
    steps.moved.forEach(({ x, z, up }, foot) => {
      if (Math.hypot(x - before[foot][0], z - before[foot][1]) > 5e-4) assert.ok(up > 0, 'no foot slides');
      if (up > 0) {
        taken++;
        assert.ok(foot ? weight < 0.1 : weight > -0.1, 'the other bears them');
      }
    });
  }
  assert.ok(taken > 60);
});

test('a paper cup is made of its cup, sleeve and lid, and says where it is held', () => {
  const high = words => {
    const into = new GeometryBuilder();
    buildThing(into, 'paperCup', words);
    const made = into.build();
    made.computeBoundingBox();
    return made.boundingBox.max.y;
  };
  assert.ok(high({}) > high({ lid: null }) && Math.abs(high({ lid: null, high: 0.14 }) - 0.14) < 1e-6);
  assert.ok(cupHeld({}).round > cupHeld({ sleeve: null }).round && cupHeld({ high: 0.14 }).up > cupHeld({}).up);
});

test('a cup in a hand has its own size whoever holds it, and stays by the palm of either hand', () => {
  for (const [size, hand] of [[1.12, 'right'], [0.9, 'left']]) {
    const person = somebody(3, { size }),
      cup = holdInHand(person, 'cup', { hand });
    person.group.updateMatrixWorld(true);
    const scale = new THREE.Vector3().setFromMatrixScale(cup.object.matrixWorld);
    assert.ok(Math.abs(scale.x - 1) < 0.01 && Math.abs(scale.y - 1) < 0.01, `${scale.toArray()}`);
    const { handL, handR } = person.figure,
      [near, far] = [handL, handR].map(bone => at(bone).distanceTo(at(cup.object))).sort((a, b) => a - b);
    assert.ok(near < 0.16 && far > 0.25);
    cup.dispose();
  }
}); // prettier-ignore

test('people who stand together: a cup stays level till it is drunk from, no arm jumps, no foot slides, and nobody does it over again', () => {
  const [first, ...others] = [1, 2, 3].map(seed => somebody(seed)),
    talk = gather(
      first,
      [
        { person: others[0], at: [-0.7, 0.9], holds: { right: 'telephone' } },
        { person: others[1], at: [0.7, 1], rests: ['folded', 'hang'] },
      ],
      {
        seed: 0.4,
        as: { holds: { right: holdInHand(first, 'cup') }, watch: 'left', rests: ['hang'] },
      },
    ),
    away = { visitor: { x: 0, y: 1.7, z: 60 }, eye: { x: 0, y: 1.7, z: 4 } },
    people = [first, ...others],
    lips = new THREE.Vector3(),
    up = new THREE.Vector3(),
    cup = first.figure.handR.children.find(one => one.name === 'cup'),
    was = new Map();
  let [sips, tilted, fastest, spilt] = [0, 0, 0, 0];
  for (let i = 0; i < 40 / STEP; i++) {
    talk.update(i * STEP, away);
    first.group.updateMatrixWorld(true);
    up.setFromMatrixColumn(cup.matrixWorld, 1).normalize();
    first.figure.head.getWorldPosition(lips);
    const isBy = at(cup).distanceTo(lips) < 0.24;
    if (isBy) sips++;
    if (up.y < 0.9) at(cup).distanceTo(lips) > 0.42 ? spilt++ : tilted++;
    for (const [k, person] of people.entries()) {
      if (k) person.group.updateMatrixWorld(true);
      for (const name of ['handL', 'handR', 'footL', 'footR']) {
        const place = at(person.figure[name]),
          key = `${k} ${name}`,
          before = was.get(key);
        if (before && name.startsWith('hand')) fastest = Math.max(fastest, place.distanceTo(before) / STEP);
        // (a foot that is on the ground stays there)
        if (before && name.startsWith('foot') && Math.abs(place.y - before.y) < 1e-5)
          assert.ok(Math.hypot(place.x - before.x, place.z - before.z) < 1.5e-3, key);
        was.set(key, place);
      }
    }
  }
  assert.ok(sips > 20 && tilted > 0, `drunk from in ${sips} frames`);
  assert.equal(spilt, 0, 'level wherever it is not at the lips');
  assert.ok(fastest < 3.2, `a hand goes ${fastest.toFixed(1)} m/s`);
});

test('a visitor is looked up at, by one sooner than by another, and the talk goes on', () => {
  const [first, ...others] = [4, 5].map(seed => somebody(seed)),
    talk = gather(first, [{ person: others[0], at: [0, 2.4], heeds: { near: 6, slow: 1 } }], {
      seed: 0.2,
      as: { heeds: { near: 6, slow: 0 } },
    }),
    // how far to the east each one's face points
    faces = () => [first, ...others].map(({ group, figure }) => (group.updateMatrixWorld(true), figure.head.matrixWorld.elements[8]));
  let t = 0;
  const after = (seconds, visitor) => {
    for (const until = t + seconds; t < until; t += STEP) talk.update(t, { visitor });
    return faces();
  };
  after(3, { x: 0, y: 1.7, z: 60 });
  const [soon] = after(0.9, { x: 2.5, y: 1.7, z: 1.2 }),
    met = after(1.2, { x: 2.5, y: 1.7, z: 1.2 });
  assert.ok(soon > 0.35, `${soon}`);
  assert.ok(met[1] > 0.3, `${met[1]}`);
  let back = 0;
  for (let i = 0; i < 20; i++) if (Math.abs(after(0.5, { x: 2.5, y: 1.7, z: 1.2 })[0]) < 0.3) back++;
  assert.ok(back > 4, 'and then at each other again');
});
