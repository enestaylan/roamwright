import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler } from '../index.js';
import { fallSeconds } from '../motion/physics/free-fall.js';
import { HorseFall } from '../motion/animals/horse-fall.js';
import { BONE, LEGS } from '../motion/animals/quadruped-rig.js';
import { rigHorseAtOnce } from '../rendering/animals/animal-horse-figure.js';
import { DT, LOOK, material, people, pipeline, play, stage, world } from './figure-stage.js';

// A fall stepped to rest; `each` sees it after every frame.
function falls(how, each = () => {}) {
  const fall = new HorseFall();
  fall.begin(how);
  let t = 0,
    went = 0;
  while (!fall.resting && t < 9) {
    went += fall.step(DT);
    each(fall, (t += DT));
  }
  return { fall, t, went };
}

test('a horse goes down forehand first, then over, and its neck last, and stays there', () => {
  for (const killed of [true, false])
    for (const seed of [0, 0.5, 1]) {
      const met = {};
      const { fall, t } = falls({ killed, seed }, (one, now) => {
        if (one.fore === 1) met.fore ??= now;
        if (one.hind === 1) met.hind ??= now;
        if (one.down > 0.99) met.over ??= now;
        if (one.neck > 0.98) met.neck ??= now;
      });
      const told = `killed ${killed}, ${seed}: ${JSON.stringify(met)} at rest at ${t}`;
      assert.ok(met.fore < met.over && met.over <= met.neck + 0.1, told);
      assert.ok(met.fore >= fallSeconds(0.55 * 1.2, Infinity) - DT && met.fore < 0.75, 'no slower than legs that hold a little: ' + told);
      assert.ok(met.over > 0.7 && met.over < 1.6 && t < 4, told);
      assert.ok(fall.hit > 1 && fall.hit < 6, `${fall.hit} m/s`);
    }
});

test('one that ran slides on by its speed, and further the faster it came', () => {
  const [stood, trotted, galloped] = [0, 4, 10].map(speed => falls({ speed }).went);
  assert.equal(stood, 0);
  assert.ok(trotted > 1 && trotted < 4 && galloped > 6 && galloped < 13, `${trotted} m, ${galloped} m`);
});

test('nothing of the trunk goes under the ground or jumps on the way over', () => {
  const at = { aside: 0, up: 0 };
  let aside = 0;
  falls({ killed: true }, fall => {
    fall.place(at);
    const middle = at.up + fall.middle() * Math.cos(fall.over);
    assert.ok(middle > 0.24 * 1.2 - 1e-6, `${middle} m`);
    assert.ok(Math.abs(at.aside - aside) < 0.08, `${at.aside} after ${aside}`);
    aside = at.aside;
  });
});

const { assembleFigure } = createFigureAssembler({
    material,
    mount: () => rigHorseAtOnce(material, { hex: 0x6a4a30, cloth: 0x6a2a26, tack: true, build: 'horse', marked: true, detail: [2, 0] }),
  }),
  person = people(assembleFigure);

// Somebody in the saddle, on the way to a place 40 m off in so many seconds or standing, and what is played of them; `each` sees them after every frame.
function ride(seconds, seed, look = {}) {
  const cast = [],
    { motion, clock } = pipeline({ ground: () => 0, others: () => cast }),
    a = person({ ...LOOK, horse: 0x6a4a30, ...look }, { seed });
  Object.assign(a, { inScene: true, active: true });
  motion.takePose(a);
  cast.push(a);
  if (seconds) a.move = motion.newMove(a, 0, 40, seconds);
  play(motion, cast, 1.5, clock);
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      play(motion, cast, DT, clock);
      each(t);
    }
  };
  return { a, motion, run, horse: a.mount };
}

test('a rider struck dead slides off to a side, to the ground, clear of the horse, which goes on to a stand', () => {
  for (const seconds of [0, 7])
    for (const seed of [0.2, 0.8]) {
      const { a, motion, run, horse } = ride(seconds, seed),
        from = a.z,
        speed = a.fwd;
      let was = world(a.head),
        fastest = 0,
        landed = NaN;
      assert.ok(motion.fall(a, { start: 'struck', outcome: 'dead' }));
      a.pose = 'dead';
      run(5, t => {
        const head = world(a.head);
        fastest = Math.max(fastest, head.distanceTo(was) / DT);
        was = head;
        if (Number.isNaN(landed) && a.falls.down) landed = t;
      });
      const told = `${speed} m/s, ${seed}: down after ${landed} s, head ${was.toArray()}, up to ${fastest} m/s`;
      assert.ok(landed > 0.7 && landed < 2, told);
      assert.ok(was.y < 0.4 && Math.abs(was.x) > 0.4, told);
      assert.ok(fastest < speed + 8, 'nothing flings it: ' + told);
      assert.equal(a.loose, horse);
      assert.ok(speed ? horse.z > from + 2 && horse.z < from + 13 : Math.abs(horse.z - from) < 0.1, `the horse from ${from} to ${horse.z}`);
      stage.clear();
    }
});

test('a horse brought down takes its rider with it, who lies beside it and not in it', () => {
  const { a, motion, run, horse } = ride(8, 0.4);
  assert.ok(motion.horseCue(a, 'founder', { side: 1, outcome: 'prone' }));
  run(4);
  const { bones, leg } = horse.H.rig,
    back = world(bones[BONE.root]),
    size = horse.H.mesh.scale.x;
  assert.ok(back.y < 0.6 * leg * size, `the horse's back ${back.y} m up`);
  for (const part of [a.head, a.chest]) {
    const at = world(part);
    assert.ok(at.y < 0.75, `${at.y} m up`);
    assert.ok(new THREE.Vector2(at.x - back.x, at.z - back.z).length() > 0.3, `${at.x} ${at.z} beside ${back.x} ${back.z}`);
  }
  stage.clear();
});

test('a rider killed with the horse lies beside it too: over no part of its trunk, its neck, its head or its legs', () => {
  const line = new THREE.Line3(),
    near = new THREE.Vector3();
  for (const [seconds, seed] of [
    [0, 0.15],
    [0, 0.8],
    [12, 0.4],
    [7, 0.8],
  ])
    for (const side of [-1, 1]) {
      const { a, motion, run, horse } = ride(seconds, seed);
      assert.ok(motion.horseCue(a, 'founder', { side, outcome: 'dead' }));
      a.pose = 'dead';
      run(5);
      const { bones, leg } = horse.H.rig,
        size = leg * horse.H.mesh.scale.x,
        flat = bone => world(bones[bone]).setY(0),
        parts = [
          [BONE.hips, BONE.chest, 0.2],
          [BONE.neck, BONE.head, 0.08],
          [BONE.head, BONE.jaw, 0.07],
          ...LEGS.flatMap(top => [0, 1, 2].map(k => [top + k, top + k + 1, 0.04])),
        ];
      for (const name of ['head', 'chest', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR', 'handL', 'handR'])
        for (const [from, to, round] of parts) {
          const at = world(a[name]).setY(0),
            off = line.set(flat(from), flat(to)).closestPointToPoint(at, true, near).distanceTo(at);
          assert.ok(
            off > round * size,
            `${name} ${off.toFixed(2)} m from bones ${from} to ${to}, ${seconds} s, seed ${seed}, side ${side}`,
          );
        }
      stage.clear();
    }
});

test('the same rider falls the same way with the horse each time: nothing of it is drawn anew', () => {
  const rests = [0.4, 0.4, 0.7].map(seed => {
    const { a, motion, run, horse } = ride(12, seed);
    motion.horseCue(a, 'founder', { side: -1, outcome: 'dead' });
    a.pose = 'dead';
    run(3);
    const at = [a.head, a.handL, a.footL, horse.H.rig.bones[BONE.head]].flatMap(bone => world(bone).toArray());
    stage.clear();
    return at;
  });
  assert.deepEqual(rests[1], rests[0]);
  assert.notDeepEqual(rests[2], rests[0], 'another seed, another fall');
});

test('who is to get up again lies a moment first', () => {
  const { a, motion, run } = ride(0, 0.4);
  motion.horseCue(a, 'throw', { side: -1, outcome: 'idle' });
  run(1);
  assert.equal(a.pose, 'prone');
  run(3.5);
  assert.equal(a.pose, 'idle');
  assert.ok(world(a.head).y > 1.2, `${world(a.head).y} m`);
  stage.clear();
});

test('a rider in a turn is thrown from where they sit, and once up again walks off without a jump', () => {
  for (const hand of ['left', 'right']) {
    const { a, motion, run } = ride(8, 0.4, { hand });
    a.move = motion.newMove(a, 8, a.z + 8, 3);
    run(0.4);
    let was = world(a.pelvis),
      most = 0;
    const watch = () => {
      const now = world(a.pelvis);
      most = Math.max(most, now.distanceTo(was));
      was = now;
    };
    motion.horseCue(a, 'founder', { side: -1, outcome: 'prone' });
    run(9, watch);
    assert.ok(most < 0.16, `${hand}: thrown ${most.toFixed(2)} m in a frame`);
    most = 0;
    a.pose = 'kneel';
    run(1.2, watch);
    a.pose = 'idle';
    run(0.8, watch);
    a.move = motion.newMove(a, a.x - 3, a.z - 2, 3.6);
    run(2, watch);
    assert.ok(most < 0.14, `${hand}: up and off ${most.toFixed(2)} m in a frame`);
    stage.clear();
  }
});
