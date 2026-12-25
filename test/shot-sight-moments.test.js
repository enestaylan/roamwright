import assert from 'node:assert/strict';
import { test } from 'node:test';
import { people, pipeline, play, world } from './figure-stage.js';
import { ACT_PARTS, momentParts } from '../motion/people/figure-act-moments.js';
import { startAct } from '../motion/people/figure-acts.js';
import { SWAY_PARTS, keepSway, swayAt } from '../motion/films/sway-forecast.js';
import { setFigurePose } from '../motion/bodies/figure-support.js';
import * as THREE from 'three';
import { createSceneForecast } from '../motion/films/scene-forecast.js';
import { createShotMoments, restShapeOf } from '../rendering/camera/shot-sight-moments.js';

const person = (id, more = {}) => ({
  id,
  active: true,
  kind: 'human',
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  size: 1,
  breadth: 0.2,
  height: 1.75,
  humanSized: true,
  awake: true,
  pose: 'idle',
  task: '',
  watch: '',
  coupled: [],
  ...more,
});

/** One moment of a film of one shot, in which these people stand still. */
function momentOf(people, { ground = () => 0, stage = { who: null, was: null }, speakers = [] } = {}) {
  const cast = Object.fromEntries(people.map(who => [who.id, who])),
    film = { cam: [[0, 0, 1.6, 6, 0, 1.4, 0]], dur: 4 },
    moments = createShotMoments({
      film,
      forecast: { at: () => ({ cast, anchor: { x: 0, y: 0, z: 0 }, stage }), propLegs: () => undefined },
      space: { ground, lowLens: 0.4 },
      baseFov: 50,
      aspect: 16 / 9,
      named: {},
      set: { propAt: () => [] },
      props: [],
    });
  return moments.at({ t0: 0, t1: 4, framed: false, headroom: false }, 2, new Set(speakers));
}

test('two who talk have a line between them, and of a company only those who look at each other', () => {
  const linesOf = (speakers, talks = speakers[0]) =>
    momentOf(
      [person('a', { watch: 'b' }), person('b', { x: 2 }), person('c', { x: 1, z: 2 })].map(who => ({
        ...who,
        task: who.id === talks ? 'talk' : '',
      })),
      { speakers },
    ).lines;
  assert.deepEqual(linesOf(['b', 'c']), [[2, 0, 1, 2]]);
  assert.deepEqual(linesOf(['a', 'b', 'c']), [[0, 0, 2, 0]]);
  assert.deepEqual(linesOf(['a', 'b'], 'nobody'), [], 'while nobody speaks they may go where they like');
});

test('whoever lies face down is foretold on the side that has room', () => {
  const lying = [person('a', { pose: 'prone' })],
    open = momentOf(lying).heads[0].point[2],
    besideWall = momentOf(lying, { ground: (_x, z) => (z > 0.6 ? 1.2 : 0) }).heads[0].point[2];
  assert.ok(open > 0.8, `on open ground ${open.toFixed(2)}`);
  assert.ok(besideWall < -0.8, `before a wall ${besideWall.toFixed(2)}`);
});

test('a face turns after whoever it watches, or whoever did something last, and looks down with its pose', () => {
  const facing = (more, others = [], stage = undefined) =>
    momentOf([person('a', more), ...others], { stage }).heads.find(head => head.id === 'a').facing;
  const b = person('b', { x: 0.5, z: 2 }),
    turned = Math.atan2(0.5, 2) * 0.9;
  const told = facing({ watch: 'b' }, [b]),
    led = facing({}, [b], { who: 'b', was: null }),
    speaks = facing({}, [b, person('c', { x: -4, z: 1 })], { who: 'a', was: null });
  for (const [x, , z] of [told, led, speaks]) assert.ok(Math.abs(Math.atan2(x, z) - turned) < 1e-9);
  const behind = facing({ watch: 'c' }, [person('c', { x: 0.1, z: -3 })]);
  assert.deepEqual(behind, [0, 0, 1], 'nobody looks over their back');
  assert.ok(facing({ watch: 'c', pose: 'cower' }, [person('c', { x: 0.1, z: -3 })])[1] < -0.7);
});

test('whoever crawls or lies on a slope is foretold as the ground tips them', () => {
  const posed = people();
  for (const [pose, slope] of [
    ['crawl', 0.3],
    ['crawl', -0.3],
    ['prone', 0.25],
    ['prone', -0.25],
  ]) {
    const ground = (_x, z) => z * slope,
      { clock, motion } = pipeline({ ground }),
      a = posed(undefined, { x: 0, z: 0, yaw: 0 });
    setFigurePose(a, pose);
    a.awake = true;
    play(motion, [a], 4.4, clock);
    const head = world(a.head),
      told = momentOf([person('a', { pose, breadth: a.armR.position.x })], { ground }).heads[0].point;
    assert.ok(
      Math.hypot(head.x - told[0], head.y + 0.08 - told[1], head.z - told[2]) < 0.16,
      `${pose} ${slope}: ${told} for ${head.toArray()}`,
    );
  }
});

test('a body goes down on its face when it is told to, however long a frame takes', () => {
  const posed = people();
  for (const frame of [1 / 60, 1 / 20]) {
    const { clock, motion } = pipeline(),
      a = posed(undefined, { x: 0, z: 0, yaw: 0 });
    setFigurePose(a, 'kneel');
    play(motion, [a], 2, clock, frame);
    setFigurePose(a, 'prone');
    play(motion, [a], 4, clock, frame);
    assert.ok(world(a.head).z > 1, `${frame}: ${world(a.head).z}`);
  }
});

test('whoever bows, starts back or picks something up is foretold with head and shoulders where the act has them', () => {
  const parts = new Float32Array(ACT_PARTS),
    kept = new Float32Array(SWAY_PARTS);
  for (const name of ['bow', 'recoil', 'stumble', 'reachDown', 'pickUp', 'throw', 'struck']) {
    const { clock, motion } = pipeline(),
      a = people()(undefined, { x: 0, z: 0, yaw: 0 });
    play(motion, [a], 2, clock);
    startAct(a, name);
    const { A } = a.act;
    for (let t = 0.1; t < A.seconds - 0.1; t += 0.1) {
      play(motion, [a], 0.1, clock);
      momentParts(parts, A, a.act.t / A.seconds);
      keepSway(parts, null, kept);
      const { obstacles } = momentOf([person('a', { x: a.x, z: a.z, sway: swayAt(kept, 0, 0, 0) })]),
        { parts: body } = obstacles.find(o => o.kind === 'body'),
        head = world(a.head),
        shoulder = world(a.armL),
        told = body.find(p => p.part === 'head').a,
        sides = body.find(p => p.part === 'shoulder');
      const off = Math.hypot(head.x - told[0], head.y + 0.08 - told[1], head.z - told[2]),
        aside = Math.min(...[sides.a, sides.b].map(p => Math.hypot(shoulder.x - p[0], shoulder.y - p[1], shoulder.z - p[2])));
      assert.ok(off < 0.2 && aside < 0.2, `${name} after ${t.toFixed(1)} s: head ${off.toFixed(2)}, shoulder ${aside.toFixed(2)} m off`);
    }
  }
});

test('the horse of a rider on foot is in the way where it stands', () => {
  const horse = { x: -0.6, z: 0, yaw: Math.PI / 2 },
    { obstacles } = momentOf([person('a', { x: 3, horse })]),
    mount = obstacles.find(o => o.kind === 'body').parts.find(p => p.part === 'mount');
  assert.ok(Math.abs((mount.a[0] + mount.b[0]) / 2 + 0.6) < 1e-9 && mount.a[1] > 1);
  const neck = obstacles.find(o => o.kind === 'body').parts.find(p => p.part === 'neck');
  assert.ok(neck.b[0] > 0.6 && neck.b[1] > 1.5, 'its head is before it');
});

test('a beast faces the way its head is built, whatever way its bones lie', () => {
  const group = new THREE.Group(),
    root = new THREE.Bone(),
    head = new THREE.Bone();
  head.position.set(0, 1, 0.5);
  head.rotation.y = Math.PI / 2;
  root.add(head);
  group.add(root);
  group.updateMatrixWorld(true);
  const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  group.add(mesh);
  mesh.bind(new THREE.Skeleton([root, head]));
  const { faces, head: at } = restShapeOf({ group, head });
  assert.ok(Math.abs(faces[0] - 1) < 1e-6 && Math.abs(faces[2]) < 1e-6, `${faces}`);
  assert.deepEqual(at, [0, 1, 0.5]);
});

test('a body on its way from one pose to another is foretold with the head where the figure has it', () => {
  for (const [from, to, most] of [
    ['crouch', 'idle', 0.28],
    ['idle', 'kneel', 0.15],
    ['lie', 'idle', 0.2],
    ['lie', 'crouch', 0.2],
    ['prone', 'idle', 0.2],
    ['prone', 'kneel', 0.2],
  ]) {
    const { clock, motion } = pipeline(),
      a = Object.assign(people()(undefined, { x: 0, z: 0, yaw: 0, seed: 0.4 }), { inScene: true }),
      ev = { dur: 8, cast: { a: { p: [0, 0], yaw: 0, pose: from } }, steps: [[3, 'pose', 'a', to]] },
      told = createSceneForecast({ ground: () => 0, heightAt: h => h, actors: { a } }).open(ev, { x: 0, y: 0, z: 0 });
    setFigurePose(a, from);
    play(motion, [a], 3, clock);
    setFigurePose(a, to);
    for (let t = 3.1; t < 7; t += 0.1) {
      play(motion, [a], 0.1, clock);
      const { obstacles } = momentOf([told.at(t).cast.a]),
        head = world(a.head),
        point = obstacles.find(o => o.kind === 'body').parts[0].a,
        off = Math.hypot(head.x - point[0], head.y + 0.08 - point[1], head.z - point[2]);
      assert.ok(off < most, `${from} to ${to}, after ${(t - 3).toFixed(1)} s: ${off.toFixed(2)} m off`);
    }
  }
});

test('a head is foretold as large and as high as its look has it, not as a common man of that height', () => {
  const headOf = more => {
    const { heads, obstacles } = momentOf([person('a', more)]);
    return { ...heads[0], radius: obstacles.find(o => o.actorId === 'a').parts.find(p => p.part === 'head').radius };
  };
  const man = headOf({}),
    giant = headOf({ size: 1.6, height: 2.8, headSize: 1.1 }), // well made: a large head
    tall = headOf({ size: 1.6, height: 2.8, headSize: 0.82 }); // only a man made larger
  assert.equal(man.large, 1);
  assert.ok(Math.abs(giant.large - 1.76) < 1e-9);
  assert.ok(Math.abs(giant.radius / man.radius - 1.76) < 1e-9);
  assert.ok(giant.point[1] > tall.point[1] + 0.03, 'the middle of the face is further over its joint');
});
