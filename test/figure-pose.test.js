import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { HALF_BARREL } from '../rendering/animals/animal-horse-still.js';
import { sideToMount } from '../motion/walking/figure-round-horse.js';
import { trackOrigin } from '../rendering/camera/scene-shots.js';
import { FIGURE_HEIGHT, RIDER, createFigureAssembler, figureActor, geometryOf, rigHorseAtOnce } from '../index.js';
import { FIGURE_POSES, POSE_HIPS, POSE_LIE, POSE_PARTS, easePose, stanceOf, takePose } from '../motion/bodies/figure-pose-table.js';
import { defineAct } from '../motion/people/define-act.js';
import { FIGURE_ACTS, actOf, startAct } from '../motion/people/figure-acts.js';
import { DRIFT_MODE_SCALES } from '../motion/people/biped-posture.js';
import { ANKLE } from '../geometry/bodies/figure-bones.js';
import { flatPose, handOf, pointPose, spreadPose } from '../motion/people/figure-fingers.js';
import { shutPose } from '../motion/people/hand-grasp.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { TOP_PACE } from '../motion/walking/figure-locomotion.js';
import { BONE } from '../motion/animals/quadruped.js';
import movementCheck from '../tools/movement-check.cjs';
import { DT, LOOK, buildBody, material, people, pipeline, play, stage, world } from './figure-stage.js';

const { createMovementJudge } = movementCheck;
const { assembleFigure } = createFigureAssembler({
  material,
  mount: () => rigHorseAtOnce(material, { hex: 0x6a4a30, cloth: 0x6a2a26, tack: true, build: 'horse', marked: true, detail: [2, 0] }),
});
const person = people(assembleFigure);
const finite = a => {
  let ok = true;
  a.group.traverse(o => {
    for (const v of [...o.position.toArray(), ...o.quaternion.toArray()]) ok &&= Number.isFinite(v);
  });
  return ok;
};

test('a rider sits close round the barrel with the balls of the feet on the stirrups’ treads, of any size and at any pace', () => {
  for (const [h, speed] of [
    [1, 0],
    [0.92, 0],
    [1.08, 0],
    [1, 1.6],
    [1, 3.6],
    [1, 9],
  ]) {
    const a = person({ ...LOOK, h, horse: 0x6a4a30 }),
      { clock, motion } = pipeline({ topPace: { afoot: 5, mounted: 20 } }),
      { near, mesh } = a.mount.H,
      { position, aTag } = near.attributes,
      inHorse = new THREE.Matrix4(),
      tread = new THREE.Vector3();
    if (speed) a.move = motion.newMove(a, 0, 900, speed);
    play(motion, [a], 2, clock);
    let worst = 0;
    for (let frame = 0; frame < 30; frame++) {
      play(motion, [a], 1 / 60, clock);
      a.group.updateWorldMatrix(true, true);
      mesh.skeleton.update();
      inHorse.copy(mesh.matrixWorld).invert();
      for (const [side, toes, foot, shin] of [
        [1, a.toesL, a.footL, a.shinL], // a body's left is at +x as it faces +z
        [-1, a.toesR, a.footR, a.shinR],
      ]) {
        // the middle of the drawn iron's floor
        let floor = Infinity;
        const low = [];
        for (let i = 0; i < aTag.count; i++)
          if (Math.abs(aTag.getX(i) - 1.6) < 0.01 && position.getX(i) * side > 0 && position.getZ(i) < 0.6) {
            floor = Math.min(floor, position.getY(i));
            low.push(i);
          }
        tread.set(0, 0, 0);
        const at = low.filter(i => position.getY(i) < floor + 0.012);
        for (const i of at) tread.add(mesh.getVertexPosition(i, new THREE.Vector3()));
        tread.divideScalar(at.length);
        const ball = world(toes).applyMatrix4(inHorse);
        worst = Math.max(worst, Math.hypot(ball.y - tread.y, ball.z - tread.z), Math.abs(ball.x - tread.x) / 2);
        assert.ok(Math.abs(world(shin).applyMatrix4(inHorse).x) < 0.42, 'the knee is against the horse');
        assert.ok(Math.abs(world(foot).applyMatrix4(inHorse).x) < 0.42, 'the ankle hangs along the horse');
      }
    }
    assert.ok(worst < 0.035, `a rider of ${h} at ${speed} m/s: a ball ${worst} from its tread`);
  }
});

test('a figure reports what it draws: a crown FIGURE_HEIGHT up, and a rider RIDER over it', () => {
  // the body itself, sole to crown, at both levels of detail
  for (const lod of [1, 0]) {
    const geo = geometryOf(buildBody(LOOK, 7, lod).parts);
    geo.computeBoundingBox();
    assert.ok(Math.abs(geo.boundingBox.min.y) < 0.01, `lod ${lod}: the sole at ${geo.boundingBox.min.y}`);
    assert.ok(Math.abs(geo.boundingBox.max.y - FIGURE_HEIGHT) < 0.01, `lod ${lod}: the crown at ${geo.boundingBox.max.y}`);
  }
  // what it says of itself is its look's share of that
  for (const h of [0.82, 1, 1.18]) {
    const look = { ...LOOK, h },
      geo = body => ({ ...body, geo: geometryOf(body.parts) }),
      f = assembleFigure(look, 'human', geo(buildBody(look, 7, 1)), geo(buildBody(look, 7, 0)));
    assert.ok(Math.abs(f.height - FIGURE_HEIGHT * h) < 1e-9, `h ${h}: ${f.height}`);
    assert.ok(Math.abs(f.group.scale.y - h) < 1e-9, `h ${h}: drawn at ${f.group.scale.y}`);
  }
  // posed: what is reported lies within a couple of centimetres of the crown the director reads (the head bone, and a quarter
  // of a figure over it)
  const { clock, motion } = pipeline(),
    at = new THREE.Vector3(),
    crown = a => (a.head.updateWorldMatrix(true, false), a.head.getWorldPosition(at), at.y + 0.25 * a.group.scale.y);
  const standing = person(LOOK, { x: 0, z: 0 }),
    rider = person({ ...LOOK, horse: 0x6a4a30, saddle: 0x6a2a26 }, { x: 4, z: 0 });
  play(motion, [standing, rider], 5, clock);
  for (const a of [standing, rider]) {
    // where a head is turned or tipped moves its crown by a couple of centimetres: the report is within that
    assert.ok(Math.abs(a.height - crown(a)) < 0.03, `${a.mount ? 'a rider' : 'a figure'} reports ${a.height}, its crown at ${crown(a)}`);
  }
  assert.ok(Math.abs(rider.height - standing.height - RIDER) < 1e-9);
});

test('a pose is taken at once, or eased toward as a spring: no jump, and settled in a few seconds', () => {
  const a = { pose: 'kneel', cur: new Array(POSE_PARTS).fill(0), poseSpeed: new Array(POSE_PARTS).fill(0) };
  takePose(a);
  assert.deepEqual(a.cur, [...stanceOf(a)]);
  a.pose = 'idle';
  const to = stanceOf(a),
    from = a.cur.slice();
  easePose(a, to, DT);
  for (let j = 0; j < POSE_PARTS; j++) assert.ok(Math.abs(a.cur[j] - from[j]) <= Math.abs(to[j] - from[j]) + 1e-9);
  for (let s = 0; s < 240; s++) easePose(a, to, DT);
  for (let j = 0; j < POSE_PARTS; j++) assert.ok(Math.abs(a.cur[j] - to[j]) < 0.01, `part ${j}`);
  assert.ok(FIGURE_POSES.dead[POSE_LIE] === 1 && FIGURE_POSES.sit[POSE_HIPS] < FIGURE_POSES.idle[POSE_HIPS]);
});

// A world's own list with one act in it: the right arm raised so far within so many seconds.
function waving(seconds, ra) {
  const list = createKindList();
  defineKind('movement', 'wave', { title: 'Wave', act: [seconds, 'right', [[0.5, { ra }]]] }, { list });
  return list;
}

test('an act runs its moments, cues once at its time and ends; only a person acts, and only a known act', () => {
  let cued = 0;
  const acts = { ...FIGURE_ACTS, nod: defineAct(1, 'right', [[0.4, { nod: 0.3 }]], [0.5, () => cued++]) };
  const a = { kind: 'human', hold: null, act: null };
  assert.equal(startAct(a, 'nothing', 0, acts), false);
  assert.equal(startAct({ ...a, kind: 'horse' }, 'nod', 0, acts), false);
  assert.ok(startAct(a, 'nod', 0.2, acts));
  assert.equal(actOf(a, 0.1), null); // not begun
  let frames = 0;
  while (a.act) {
    actOf(a, DT);
    frames++;
  }
  assert.equal(cued, 1);
  assert.ok(Math.abs(frames * DT - 1.1) < 2 * DT);
});

test('an actor keeps its optional body parts and its own phase, breath, weight rate and blink clock', () => {
  const figure = { group: new THREE.Group(), kind: 'human', height: 1.8, worn: new THREE.Object3D(), gearSwings: true };
  const parts = ['capeL', 'capeR', 'shinL', 'toesL', 'toesR', 'itemL', 'openR', 'openL', 'sheath', 'hairBone', 'sheaths'];
  for (const name of parts) figure[name] = new THREE.Object3D();
  const actor = figureActor(figure, { phase: 0.3, breath: 0.7, blinkIn: 4.5 });
  for (const name of parts) assert.equal(actor[name], figure[name], name);
  assert.equal(actor.gearSwings, true);
  assert.equal(actor.phase, 0.3);
  assert.equal(actor.breath, 0.7);
  assert.equal(actor.blinkIn, 4.5);
});

test('drawing and sheathing move the blades, scabbard and open fingers with the act', () => {
  const { clock, motion } = pipeline(),
    actor = person({ ...LOOK, item: 'daggers' });
  assert.ok(actor.itemR && actor.sheath && actor.openR);
  motion.startAct(actor, 'draw');
  play(motion, [actor], 1.1, clock);
  assert.ok(actor.itemR.scale.x > 0.9);
  assert.ok(actor.sheath.scale.x < 0.01);
  assert.ok(actor.openR.scale.x < 0.01);
  motion.startAct(actor, 'sheathe');
  play(motion, [actor], 1.3, clock);
  assert.ok(actor.itemR.scale.x < 0.01);
  assert.equal(actor.sheath.scale.x, 1);
  assert.equal(actor.openR.scale.x, 1);
});

test('nobody is sent faster than a hard run, and a walk arrives where and when it was sent', () => {
  const { clock, motion } = pipeline(),
    a = person();
  const hurried = motion.newMove(a, 0, 46, 1);
  assert.ok(Math.abs(hurried.dur - 46 / TOP_PACE.afoot) < 1e-9);
  a.move = motion.newMove(a, 1, 6, 4);
  const sent = a.move.dur;
  play(motion, [a], sent + DT, clock);
  assert.equal(a.move, null);
  assert.ok(Math.hypot(a.x - 1, a.z - 6) < 0.05, `${a.x}, ${a.z}`);
  assert.ok(finite(a));
});

test("a walk moves the legs and swings the arms; the world's own top pace and acts are taken", () => {
  const { clock, motion } = pipeline({ topPace: { afoot: 2, mounted: 5 }, kinds: waving(1, -1) }),
    a = person();
  assert.ok(Math.abs(motion.newMove(a, 0, 10, 1).dur - 5) < 1e-9);
  assert.ok(motion.startAct(a, 'wave'));
  a.act = null;
  const legs = [],
    arms = [];
  a.move = motion.newMove(a, 0, 8, 5);
  for (let s = 0; s < 120; s++) {
    play(motion, [a], DT, clock);
    if (s > 50) {
      legs.push(a.legL.rotation.x);
      arms.push(a.armR.rotation.x);
    }
  }
  const range = v => Math.max(...v) - Math.min(...v);
  assert.ok(range(legs) > 0.3, `legs ${range(legs)}`);
  assert.ok(range(arms) > 0.05, `arms ${range(arms)}`);
  assert.ok(finite(a));
});

test('hands that begin or leave off a casting set out from rest, with no jump in the first frame', () => {
  const { clock, motion } = pipeline(),
    a = person(),
    was = new THREE.Vector3(),
    now = new THREE.Vector3();
  play(motion, [a], 1, clock);
  for (const pose of ['cast', 'idle'])
    for (const hand of [a.handL, a.handR]) {
      a.pose = pose === 'cast' ? 'idle' : 'cast';
      play(motion, [a], 2, clock);
      world(hand, was);
      a.pose = pose;
      play(motion, [a], DT, clock);
      const went = world(hand, now).distanceTo(was) / DT;
      assert.ok(went < 1, `${went.toFixed(2)} m/s in the first frame of ${pose}`);
    }
});

test('the arms ease off the thighs as someone rises from a seat or begins to gesture on it', () => {
  const { clock, motion } = pipeline(),
    a = person();
  a.seat = { y: 0.45 };
  const way = new THREE.Vector3(),
    elbow = new THREE.Vector3(),
    was = new THREE.Vector3();
  let most = 0;
  const watched = seconds => {
    for (let s = 0; s < seconds / DT; s++) {
      play(motion, [a], DT, clock);
      way.subVectors(world(a.handL, way), world(a.foreL, elbow)).normalize();
      most = Math.max(most, was.angleTo(way));
      was.copy(way);
    }
  };
  for (const [pose, support] of [
    ['idle', null],
    ['talk', null],
    ['reach', 'sit'],
  ]) {
    Object.assign(a, { pose: 'sit', support: null });
    play(motion, [a], 3, clock);
    was.subVectors(world(a.handL, way), world(a.foreL, elbow)).normalize();
    Object.assign(a, { pose, support });
    watched(2);
  }
  assert.ok(most < 0.4, `the forearm turns ${most.toFixed(2)} in one frame`);
});

test('one who crouches or kneels takes a thing off the ground without sinking into it', () => {
  for (const pose of ['idle', 'crouch', 'cower', 'kneel']) {
    const { clock, motion } = pipeline(),
      a = person(LOOK, { x: 0 });
    a.pose = pose;
    play(motion, [a], 3, clock);
    const before = world(a.pelvis).y;
    let lowest = before;
    assert.ok(startAct(a, 'pickUp', 0));
    for (let i = 0; i < 2 / DT; i++) {
      play(motion, [a], DT, clock);
      lowest = Math.min(lowest, world(a.pelvis).y);
    }
    assert.ok(lowest > 0.33, `${pose}: hips from ${before} down to ${lowest}`);
  }
});

test('a drawn blade hangs point down at rest, and is aimed along the arm by one who points', () => {
  const { clock, motion } = pipeline(),
    a = person({ ...LOOK, item: 'knife' }, { x: 0 }),
    along = new THREE.Vector3();
  const pitch = () => {
    a.group.updateWorldMatrix(true, true);
    return Math.asin(along.set(0, 0, 1).transformDirection(a.itemR.matrixWorld).y);
  };
  startAct(a, 'draw', 0);
  play(motion, [a], 2, clock);
  a.pose = 'idle'; // off the guard that drawing leaves one in
  play(motion, [a], 3, clock);
  assert.ok(a.armed && pitch() < -0.2, `at rest ${pitch()}`);
  a.pose = 'point';
  play(motion, [a], 3, clock);
  assert.ok(Math.abs(pitch()) < 0.2, `pointing ${pitch()}`);
});

test('a seat lowers the hips to it, and the ground a body lies on is followed', () => {
  const { clock, motion } = pipeline({ ground: (x, z) => 0.2 * x }),
    a = person(LOOK, { x: 2 }),
    standing = new THREE.Vector3(),
    seated = new THREE.Vector3();
  a.y = 0.4;
  play(motion, [a], 1, clock);
  world(a.pelvis, standing);
  a.seat = { y: 0.45 };
  a.pose = 'sit';
  play(motion, [a], 3, clock);
  world(a.pelvis, seated);
  assert.ok(standing.y - seated.y > 0.3, `${standing.y} → ${seated.y}`);
  assert.ok(Math.abs(seated.y - (0.4 + 0.45)) < 0.25, `hips at ${seated.y}`);
  assert.ok(finite(a));

  // Low cushion and ground seats raise the knees so soles stay at floor level instead of sinking underground.
  const b = person(LOOK, { x: 0 });
  b.pose = 'sit';
  for (const height of [0, 0.13]) {
    b.seat = { y: height };
    play(motion, [b], 3, clock);
    assert.ok(world(b.pelvis).y < height + 0.22, `low seat pelvis ${world(b.pelvis).y}`);
    for (const foot of [b.footL, b.footR]) {
      assert.ok(Math.abs(world(foot).y - ANKLE) < 0.03, `low seat ankle ${world(foot).y}`);
    }
  }
  assert.ok(finite(b));
});

test('a high seat with a footrest sits with the thighs out and the soles on the rest, not kneeling down to the floor', () => {
  const { clock, motion } = pipeline(),
    high = person(LOOK, { x: 0 }),
    rested = person(LOOK, { x: 3 });
  high.pose = rested.pose = 'sit';
  high.seat = { y: 0.62 };
  rested.seat = { y: 0.62, foot: 0.2 };
  play(motion, [high, rested], 3, clock);
  const legDrop = a => world(a.pelvis).y - (world(a.footL).y + world(a.footR).y) / 2;
  for (const foot of [rested.footL, rested.footR])
    assert.ok(Math.abs(world(foot).y - (0.2 + ANKLE)) < 0.04, `the soles on the rest: ankle ${world(foot).y}`);
  for (const foot of [high.footL, high.footR]) assert.ok(world(foot).y < 0.2, `with none, the feet hang lower: ${world(foot).y}`);
  assert.ok(Math.abs(world(rested.pelvis).y - world(high.pelvis).y) < 0.01, 'on the same seat at the same height');
  assert.ok(legDrop(rested) < legDrop(high) - 0.15, 'the legs drawn up to the rest');
  assert.ok(finite(rested));
});

test('a backed chair gathers the robe forward through the sit and releases it on rising', () => {
  const { clock, motion } = pipeline({ seatHere: seat => seat.space === 'room' });
  const regular = person({ ...LOOK, garb: 'robe' });
  const tucked = person({ ...LOOK, garb: 'robe' });
  const away = person({ ...LOOK, garb: 'robe' });
  regular.seat = { y: 0.44, space: 'room' };
  tucked.seat = { ...regular.seat, tuckRobe: true };
  away.seat = { ...tucked.seat, space: 'other room' };
  const cast = [regular, tucked, away];
  for (const actor of cast) actor.pose = 'sit';
  play(motion, cast, 1.5, clock);
  assert.ok(tucked.worn.rotation.x < -1);
  assert.ok(regular.worn.rotation.x > 0.5);
  assert.equal(away.worn.rotation.x, regular.worn.rotation.x);
  for (const actor of cast) actor.pose = 'idle';
  play(motion, cast, 3, clock);
  assert.ok(Math.abs(tucked.worn.rotation.x) < 0.001);
});

test('a rider gets up on the horse beside them, rides, and gets down again', () => {
  const hoofs = [],
    { clock, motion } = pipeline({ hoofbeat: (x, y, z, speed) => hoofs.push(speed) }),
    a = person({ ...LOOK, horse: 0x6a4a30, saddle: 0x6a2a26 }),
    hips = new THREE.Vector3();
  assert.ok(a.mount, 'the look gives a horse');
  assert.ok(Math.abs(a.mount.y - a.mount.H.seat) < 1e-9);
  motion.setAfoot(a, 'beside');
  assert.ok(a.beside, 'horse stands beside the rider');
  assert.ok(
    Math.hypot(a.beside.H.mesh.matrixWorld.elements[12] - a.beside.x, a.beside.H.mesh.matrixWorld.elements[14] - a.beside.z) < 1e-6,
    'setAfoot("beside") updates the horse world matrix immediately',
  );
  play(motion, [a], 0.5, clock);
  const afoot = world(a.pelvis, hips).y;
  motion.getUp(a);
  play(motion, [a], 3.5, clock);
  assert.ok(a.mount && !a.mounting);
  const up = world(a.pelvis, hips).y;
  assert.ok(up - afoot > 0.5, `${afoot} → ${up}`);
  a.move = motion.newMove(a, 0, 20, 4);
  play(motion, [a], 4.2, clock);
  assert.ok(hoofs.length > 4 && hoofs.every(Number.isFinite));
  motion.getDown(a);
  play(motion, [a], 3, clock);
  assert.ok(!a.mount && !a.mounting);
  assert.ok(Math.abs(world(a.pelvis, hips).y - afoot) < 0.15);
  assert.ok(finite(a));
});

test('a rider springs into the stirrup off the other leg: sinks on it first, its foot where it stands, then rises', () => {
  const { clock, motion } = pipeline(),
    a = person({ ...LOOK, horse: 0x6a4a30, saddle: 0x6a2a26 }),
    far = a.footR,
    height = () => world(a.pelvis).y;
  motion.setAfoot(a, 'beside');
  play(motion, [a], 0.5, clock);
  const stood = height(),
    heights = [],
    foot = [];
  motion.getUp(a);
  for (let k = 0; k < 600 && (a.rounding || !a.mounting); k++) play(motion, [a], 1 / 60, clock);
  while (a.mounting) {
    play(motion, [a], 1 / 60, clock);
    if (!a.mounting) break;
    heights.push([a.mounting.u, height()]);
    if (a.mounting.u < 0.3 && a.mounting.u > 0.05) foot.push(world(far).clone());
  }
  const least = heights.filter(([u]) => u < 0.4).reduce((m, h) => (h[1] < m[1] ? h : m));
  assert.ok(stood - least[1] > 0.04 && stood - least[1] < 0.12, `sinks ${(stood - least[1]).toFixed(3)} m at ${least[0].toFixed(2)}`);
  assert.ok(Math.max(...foot.map(p => p.distanceTo(foot[0]))) < 0.05, 'the foot it springs from stays');
  let fastest = 0;
  for (let i = 1; i < heights.length; i++) fastest = Math.max(fastest, Math.abs(heights[i][1] - heights[i - 1][1]) * 60);
  assert.ok(fastest < 1.8, `the hips rise at ${fastest.toFixed(2)} m/s at the most`);
});

test('a rider getting down and up on level ground or a slope sets the feet on the ground beside the horse, and neither slides', () => {
  const NAMES = ['pelvis', 'legL', 'shinL', 'footL', 'toesL', 'legR', 'shinR', 'footR', 'toesR'];
  for (const rise of [0, 0.25, -0.25]) {
    const ground = x => rise * x,
      { clock, motion } = pipeline({ ground }),
      a = person({ ...LOOK, horse: 0x6a4a30, saddle: 0x6a2a26 }),
      judge = createMovementJudge({ slide: 0.17, over: 0.12, under: 0.06, offFor: 0.1 }),
      at = new THREE.Vector3();
    let t = 0;
    const watch = seconds => {
      for (let k = 0; k < seconds * 60; k++) {
        play(motion, [a], 1 / 60, clock);
        const joints = Object.fromEntries(NAMES.map(name => [name, world(a[name], at).toArray()]));
        joints.root = joints.pelvis;
        const under = Object.fromEntries(['footL', 'toesL', 'footR', 'toesR'].map(name => [name, ground(joints[name][0])])),
          // on its own feet once one of them is down
          loose = !a.mount && (!a.mounting || a.mounting.u < 0.24);
        judge.frame({
          t: (t += 1 / 60),
          dt: 1 / 60,
          cut: false,
          people: 1,
          caption: null,
          bodies: [{ id: 'rider', tall: 400, joints, ground: under, loose, upright: true, living: false }],
        });
      }
    };
    play(motion, [a], 0.5, clock);
    motion.getDown(a);
    watch(3.4);
    assert.ok(!a.mount && !a.mounting);
    motion.getUp(a);
    watch(3.4);
    assert.ok(a.mount && !a.mounting);
    assert.deepEqual(judge.faults(), [], `a slope of ${rise}`);
  }
});

test('a rider mounts from the horse’s left: one at its right goes round its head first, and nobody walks through it', () => {
  const { clock, motion } = pipeline({}),
    a = person({ ...LOOK, horse: 0x6a4a30, saddle: 0x6a2a26 });
  motion.setAfoot(a, 'beside');
  const horse = a.beside,
    // the horse faces +z here: its left is +x
    across = () => world(a.pelvis).x - horse.x,
    ahead = () => world(a.pelvis).z - horse.z;
  assert.ok(across() > 0.5, `set down at its left (${across()})`);
  // away to its right: round it, not through it
  a.move = motion.newMove(a, horse.x - 1.6, horse.z + 0.2, 2);
  let nearest = Infinity;
  const seen = () => {
    if (ahead() > -1.2 && ahead() < 1.6) nearest = Math.min(nearest, Math.abs(across()));
  };
  for (let k = 0; k < 480; k++) {
    play(motion, [a], 1 / 60, clock);
    seen();
  }
  assert.ok(across() < -1.2, `beyond it (${across()})`);
  assert.ok(nearest > 0.3, `never nearer its middle than ${nearest}`);
  // and back to mount: up from the left again
  nearest = Infinity;
  motion.getUp(a);
  let k = 0;
  for (; k < 600 && !a.mounting; k++) {
    play(motion, [a], 1 / 60, clock);
    seen();
  }
  assert.ok(k < 600 && across() > 0.4, `at its left (${across()})`);
  assert.ok(nearest > 0.3, `never nearer its middle than ${nearest}`);
  play(motion, [a], 3, clock);
  assert.ok(a.mount && !a.mounting && finite(a));
});

test('one told to mount while still going round their horse to its right turns back and is up in the saddle', () => {
  const { clock, motion } = pipeline({}),
    a = person({ ...LOOK, horse: 0x6a4a30, saddle: 0x6a2a26 });
  motion.setAfoot(a, 'beside');
  const horse = a.beside,
    mark = [horse.x - 0.6, horse.z];
  a.move = motion.newMove(a, ...mark, 2);
  play(motion, [a], 1, clock);
  assert.ok(a.rounding && !a.mount);
  motion.getUp(a);
  play(motion, [a], 8, clock);
  assert.ok(a.mount && !a.mounting && finite(a));
  // and a walk that ends in mounting leads to the left side at once
  const [x, z] = sideToMount(horse, ...mark);
  assert.ok(x - horse.x > 0.4 && Math.abs(z - horse.z) < 0.4);
  assert.deepEqual(sideToMount(horse, horse.x - 5, horse.z), [horse.x - 5, horse.z]);
});

test('a rider’s fists close on the reins, whose ends lie in them, and the right one opens for an act and closes again', () => {
  const { clock, motion } = pipeline({ kinds: waving(1, -2.4) }),
    a = person({ ...LOOK, horse: 0x6a4a30, saddle: 0x6a2a26 }),
    grips = () => [a.gripL.r > 0, a.gripR.r > 0];
  play(motion, [a], 2, clock);
  assert.deepEqual(grips(), [true, true]);
  const fist = left => motion.inHand(a, 0.012, new THREE.Vector3(), left),
    middle = fist(true).add(fist(false)).multiplyScalar(0.5),
    ends = world(a.mount.H.rig.bones[BONE.crest]);
  assert.ok(ends.distanceTo(middle) < 0.03, `the reins end ${ends.distanceTo(middle)} m from the fists`);
  assert.ok(motion.startAct(a, 'wave'));
  play(motion, [a], 0.5, clock);
  assert.deepEqual(grips(), [true, false]);
  play(motion, [a], 2, clock);
  assert.deepEqual(grips(), [true, true]);
  motion.getDown(a);
  play(motion, [a], 3, clock);
  assert.deepEqual(grips(), [false, false]);
});

test('the hand is round the hilt from the frame in which the blade is drawn', () => {
  const { clock, motion } = pipeline(),
    a = person({ ...LOOK, item: 'sword', grip: true });
  play(motion, [a], 1, clock);
  assert.ok(!a.armed && !a.gripR.r);
  a.pose = 'guard';
  play(motion, [a], DT, clock);
  assert.ok(a.armed);
  assert.deepEqual([a.gripR.r, a.gripR.eased], [a.hold.r, 1]);
  a.pose = 'idle';
  play(motion, [a], DT, clock);
  assert.ok(!a.armed && a.gripR.eased < 1, 'and opens over a moment as it goes back');
});

test('an act moves the arm it names in the saddle, and the other keeps the rein', () => {
  const { clock, motion } = pipeline({ kinds: waving(3, -2.4) }),
    a = person({ ...LOOK, horse: 0x6a4a30, saddle: 0x6a2a26 });
  assert.ok(a.mount, 'the look gives a horse');
  play(motion, [a], 2, clock);
  const restR = a.armR.rotation.x,
    restL = a.armL.rotation.x;
  assert.ok(motion.startAct(a, 'wave'));
  play(motion, [a], 1.5, clock);
  assert.ok(a.armR.rotation.x < restR - 1, `right arm ${restR} → ${a.armR.rotation.x}`);
  assert.ok(Math.abs(a.armL.rotation.x - restL) < 0.15, `left arm ${restL} → ${a.armL.rotation.x}`);
  assert.ok(finite(a));
});

test("a runner's foot comes down near under the hips, not thrown out ahead of them", () => {
  const { clock, motion } = pipeline(),
    a = person();
  a.move = motion.newMove(a, 0, 60, 12);
  play(motion, [a], 3, clock);
  let farthest = 0;
  for (let s = 0; s < 180; s++) {
    play(motion, [a], DT, clock);
    farthest = Math.max(farthest, a.feet[0], a.feet[1]);
  }
  assert.ok(a.speed > 4.5, `running at ${a.speed} m/s`);
  // a runner lands a third of a metre or so ahead of the hips, which ride ahead of the middle; the foot goes some centimetres
  // further and comes back as it lands, no more: once the swing threw it 0.72 m out
  assert.ok(farthest < 0.54, `a foot ${farthest} m ahead of the hips`);
});

test('one carries another: the carried keeps to the carrier as they walk, and is let go', () => {
  const { clock, motion } = pipeline(),
    host = person(),
    subject = person(LOOK, { x: 0.6 }),
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  subject.pose = 'dead';
  takePose(subject);
  motion.linkActors(subject, host, 'carry');
  host.pose = 'carry';
  play(motion, [host, subject], 0.8, clock);
  host.move = motion.newMove(host, 0, 3, 3);
  play(motion, [host, subject], 3.2, clock);
  assert.ok(world(host.chest, a).distanceTo(world(subject.pelvis, b)) < 0.8);
  motion.unlinkActor(subject);
  assert.equal(subject.link, null);
  motion.clearActorLinks();
});

test('a fitted carry socket keeps the carried torso on its moving limb', () => {
  const { motion } = pipeline(),
    host = person(),
    subject = person();
  host.carrySocket = new THREE.Object3D();
  host.handR.add(host.carrySocket);
  host.carrySocket.position.set(0.18, 0.06, 0.12);
  host.carrySocket.rotation.set(-1.36, 0.12, -0.18);
  motion.linkActors(subject, host, 'carry', 0);
  for (const angle of [-0.3, 0.5]) {
    host.armR.rotation.x = angle;
    host.group.position.set(4, 2, -3);
    motion.applyActorLinks(DT);
    const torso = subject.group.localToWorld(new THREE.Vector3(0, 0.88, 0));
    assert.ok(torso.distanceTo(host.carrySocket.getWorldPosition(new THREE.Vector3())) < 1e-6);
  }
});

test('one caught up into a fitted socket comes to it from where it was', () => {
  const { motion } = pipeline(),
    host = person(),
    subject = person(),
    was = new THREE.Vector3(2, 0, 1);
  host.carrySocket = new THREE.Object3D();
  host.handR.add(host.carrySocket);
  subject.group.position.copy(was);
  motion.linkActors(subject, host, 'carry', 0.4);
  let furthest = 0;
  for (let i = 0; i < 40; i++) {
    motion.applyActorLinks(DT);
    furthest = Math.max(furthest, was.distanceTo(subject.group.position));
    was.copy(subject.group.position);
  }
  assert.ok(furthest < 0.3, `${furthest} m in one frame`);
  const torso = subject.group.localToWorld(new THREE.Vector3(0, 0.88, 0));
  assert.ok(torso.distanceTo(host.carrySocket.getWorldPosition(new THREE.Vector3())) < 1e-6);
});

test('carry posture counterbalances weight backward, lowers hips and turns forearms inward', () => {
  const { clock, motion } = pipeline(),
    a = person();
  a.pose = 'carry';
  play(motion, [a], 2, clock);
  assert.ok(a.cur[POSE_HIPS] < -0.005, `carry hips ${a.cur[POSE_HIPS]}`);
  assert.ok(a.chest.rotation.x < -0.06, `carry waist counterbalance ${a.chest.rotation.x}`);
  assert.ok(a.armL.rotation.y > 0.15 && a.armR.rotation.y < -0.15, `carry forearms inward ${a.armL.rotation.y}, ${a.armR.rotation.y}`);
  assert.ok(a.foreL.rotation.x < -1.1 && a.foreR.rotation.x < -1.1, `carry elbows bent ${a.foreL.rotation.x}, ${a.foreR.rotation.x}`);
  assert.ok(finite(a));
});

test('one who carries a load walks under it on legs that straighten, not in a crouch', () => {
  const { clock, motion } = pipeline(),
    a = person();
  a.pose = 'carry';
  play(motion, [a], 1, clock);
  a.move = motion.newMove(a, a.x, a.z + 40, 40);
  play(motion, [a], 3, clock);
  let straightest = Infinity;
  for (let i = 0; i < 90; i++) {
    play(motion, [a], 1 / 60, clock);
    straightest = Math.min(straightest, a.shinL.rotation.x);
  }
  assert.ok(straightest > 0.05 && straightest < 0.35, `the knee's least bend ${straightest}`);
});

test('one who pushes lays the hands at the height of the breast and keeps them there', () => {
  const { clock, motion } = pipeline(),
    a = person();
  play(motion, [a], 1, clock);
  const breast = world(a.armR).y - 0.2;
  motion.startAct(a, 'push');
  play(motion, [a], 0.5, clock);
  for (let i = 0; i < 12; i++) {
    play(motion, [a], 0.1, clock);
    for (const hand of [a.handL, a.handR]) assert.ok(Math.abs(world(hand).y - breast) < 0.16, `${world(hand).y} by a breast at ${breast}`);
  }
});

test('hand shapes: flat open palm for stay and behold, flatter thumb for point, spread fingers for cast', () => {
  const hand = handOf(),
    flat = flatPose(hand),
    spread = spreadPose(hand),
    shut = shutPose(hand, 0.011, 1),
    point = pointPose(hand, 1);
  // Flat palm keeps every finger straighter than relaxed open.
  for (let k = 0; k < hand.thumb; k++) assert.ok(flat.curl[k] < hand.open.curl[k], `flat curl ${k}`);
  // Pointing hand extends first finger and lays the thumb flatter (smaller forward u protrusion) than a closed fist grip.
  assert.ok(point.curl[0] < 0.1 && point.curl[hand.each] > 1.0);
  const thumbTip = (hand.thumb + 2) * 3;
  assert.ok(
    point.way[thumbTip] < shut.way[thumbTip] + 0.25 && Math.abs(point.way[thumbTip]) < 0.45,
    `point thumb u ${point.way[thumbTip]}`,
  );
  // Spread hand fans fingers apart across the palm from negative (index) to positive (little finger).
  assert.ok(spread.splay[0] < -0.15 && spread.splay[3] > 0.15);

  const { clock, motion } = pipeline(),
    a = person({ ...LOOK, grip: true, leftGrip: true });
  assert.ok(a.gripR && a.gripL, 'both hands bend');

  // stay and behold hold a flat open palm on the right hand
  assert.ok(motion.startAct(a, 'stay'));
  play(motion, [a], 1.5, clock);
  assert.equal(a.gripR.shape, 'flat');
  play(motion, [a], 4.5, clock);
  assert.equal(a.gripR.shape, 'slack');

  assert.ok(motion.startAct(a, 'behold'));
  play(motion, [a], 1.4, clock);
  assert.equal(a.gripR.shape, 'flat');
  play(motion, [a], 2.5, clock);
  assert.equal(a.gripR.shape, 'slack');

  // point shapes right hand only; cast spreads both hands
  a.pose = 'point';
  play(motion, [a], 0.5, clock);
  assert.equal(a.gripR.shape, 'point');
  assert.equal(a.gripL.shape, 'open');

  a.pose = 'cast';
  play(motion, [a], 0.5, clock);
  assert.equal(a.gripR.shape, 'spread');
  assert.equal(a.gripL.shape, 'spread');
  // knuckle quaternions carry non-zero x component from finger splay
  assert.ok(Math.abs(a.gripR.bones[0].quaternion.x) > 0.05 && Math.abs(a.gripL.bones[0].quaternion.x) > 0.05);
  // a hand at rest hangs with no two fingers alike
  a.pose = 'idle';
  play(motion, [a], 1, clock);
  const curls = [0, 1, 2, 3].map(f => a.gripR.bones[f * a.gripR.hand.each + 1].quaternion.z.toFixed(3));
  assert.equal(new Set(curls).size, 4, curls.join(' '));
  assert.notEqual(a.gripR.to[6], -a.gripL.to[6], 'nor the two hands');
  assert.ok(finite(a));
});

test('the gaze follows who holds the stage, and heads turn to them', () => {
  const { clock, motion } = pipeline(),
    speaker = person(LOOK, { x: 2.5, z: 2 }),
    listener = person(LOOK, { yaw: 0 }),
    cast = [speaker, listener];
  for (const o of cast) o.inScene = true;
  motion.setGaze(cast, null);
  motion.heed(speaker);
  assert.equal(motion.gaze.who, speaker);
  play(motion, cast, 2.5, clock);
  listener.head.updateWorldMatrix(true, false);
  assert.ok(new THREE.Vector3(0, 0, 1).transformDirection(listener.head.matrixWorld).x > 0.15, 'the listener looks to the speaker');
  motion.setGaze(null);
  assert.equal(motion.gaze.who, null);
});

test('palms meet a moving head or belt and a seated boot extends and recovers', () => {
  const { motion, clock } = pipeline();
  const a = person(LOOK, { yaw: 0.7 });
  for (const [act, bone, x, y, z] of [
    ['coverEars', a.head, 0.11, 0.145, 0],
    ['handsOnHips', a.pelvis, 0.15, 0.035, 0.055],
  ]) {
    motion.startAct(a, act);
    play(motion, [a], 1.2, clock);
    for (const side of [-1, 1]) {
      const hand = side < 0 ? a.handL : a.handR;
      const palm = hand.localToWorld(new THREE.Vector3(0, -0.068, 0.012));
      const contact = bone.localToWorld(new THREE.Vector3(x * side, y, z));
      assert.ok(palm.distanceTo(contact) < 0.06, act + ' palm distance ' + palm.distanceTo(contact));
    }
  }
  const rider = person({ ...LOOK, horse: 0x473b34 });
  play(motion, [rider], 1, clock);
  const rest = rider.footR.getWorldPosition(new THREE.Vector3());
  motion.startAct(rider, 'kick');
  play(motion, [rider], 0.5, clock);
  assert.ok(world(rider.footR).distanceTo(rest) > 0.45);
  play(motion, [rider], 1, clock);
  assert.ok(world(rider.footR).distanceTo(rest) < 0.1);
});

test('someone dozing keeps their eyes shut in any pose, and opens them with another mood', () => {
  const { motion, clock } = pipeline();
  const a = person(LOOK);
  a.mood = 'dozing';
  play(motion, [a], 2, clock);
  assert.ok(a.unconscious > 0.95 && a.pose === 'idle');
  a.mood = 'calm';
  play(motion, [a], 2, clock);
  assert.ok(a.unconscious < 0.05);
});

test('a rider stands up in the stirrups and sits again, and a hand pats the belly', () => {
  const { motion, clock } = pipeline();
  const rider = person({ ...LOOK, horse: 0x473b34 });
  rider.mount.H.rig.seed = rider.mount.H.rig.ph = 0; // else the horse shifts its weight at times of its own, and the seat with it
  play(motion, [rider], 3, clock);
  const above = () => world(rider.pelvis).y - world(rider.mount.H.mesh).y,
    seat = above(),
    foot = world(rider.footL).clone(),
    bent = rider.shinL.rotation.x,
    hooves = world(rider.mount.H.mesh).clone();
  motion.startAct(rider, 'riseInStirrups');
  play(motion, [rider], 2, clock);
  assert.ok(above() - seat > 0.13, `the hips leave the saddle by ${above() - seat}`);
  assert.ok(world(rider.footL).distanceTo(foot) < 0.09, `the foot stays in its stirrup: ${world(rider.footL).distanceTo(foot)}`);
  assert.ok(world(rider.mount.H.mesh).distanceTo(hooves) < 0.02, 'and the horse where it stands');
  assert.ok(rider.shinL.rotation.x < bent - 0.2, `and the knee straightens: from ${bent} to ${rider.shinL.rotation.x}`);
  play(motion, [rider], 4, clock);
  assert.ok(Math.abs(above() - seat) < 0.03);

  const eater = person(LOOK);
  play(motion, [eater], 0.5, clock);
  motion.startAct(eater, 'patBelly');
  play(motion, [eater], 0.6, clock);
  const palm = eater.pelvis.worldToLocal(eater.handR.localToWorld(new THREE.Vector3(0, -0.068, 0.012)));
  assert.ok(Math.abs(palm.x) < 0.12 && palm.y > 0 && palm.y < 0.3 && palm.z > 0.1 && palm.z < 0.3, `palm at ${palm.toArray()}`);
});

test('a running leap takes both feet off the ground with the knees drawn up, and brings them down again', () => {
  const { motion, clock } = pipeline();
  const runner = person(LOOK);
  runner.move = motion.newMove(runner, 0, 60, 6);
  play(motion, [runner], 1, clock);
  const low = a => Math.min(world(a.footL).y, world(a.footR).y);
  motion.startAct(runner, 'leap');
  play(motion, [runner], 0.37, clock);
  assert.ok(low(runner) > 0.3, `mid-leap the lower foot clears the ground: ${low(runner)}`);
  assert.ok(world(runner.footR).z - world(runner.pelvis).z > 0.15, 'the lead foot is out before the body');
  play(motion, [runner], 0.6, clock);
  let lowest = Infinity; // over a stride: between two steps a runner has both feet off the ground
  for (let i = 0; i < 24; i++) {
    play(motion, [runner], 1 / 60, clock);
    lowest = Math.min(lowest, low(runner));
  }
  assert.ok(lowest < 0.15, `and back on the ground: ${lowest}`);
});

test('pulling a cord brings the right hand back and casting off cloth opens both arms', () => {
  const { motion, clock } = pipeline();
  const actor = person(LOOK);
  motion.startAct(actor, 'pullCord');
  play(motion, [actor], 0.32, clock);
  const reach = world(actor.handR);
  play(motion, [actor], 0.4, clock);
  assert.ok(reach.distanceTo(world(actor.handR)) > 0.18);
  motion.startAct(actor, 'castOffCloak');
  play(motion, [actor], 0.43, clock);
  const gathered = world(actor.handR).distanceTo(world(actor.handL));
  play(motion, [actor], 0.61, clock);
  assert.ok(world(actor.handR).distanceTo(world(actor.handL)) > gathered + 0.2);
});

test('a seize lunges both hands far out and holds them, the seized are drawn forward, and a backhand crosses then flies out', () => {
  const { motion, clock } = pipeline();
  const reach = (actor, hand) => {
    const at = world(hand);
    return Math.hypot(at.x - actor.x, at.z - actor.z);
  };
  const grabber = person(LOOK),
    held = person(LOOK),
    slapper = person(LOOK);
  play(motion, [grabber, held, slapper], 0.5, clock);
  const restReach = reach(grabber, grabber.handR),
    restChest = world(held.handR).y;
  motion.startAct(grabber, 'seize');
  motion.startAct(held, 'seized');
  play(motion, [grabber, held], 1.6, clock);
  assert.ok(reach(grabber, grabber.handR) > restReach + 0.45, 'the right hand out across the gap');
  assert.ok(reach(grabber, grabber.handL) > restReach + 0.45, 'and the left beside it');
  assert.ok(world(grabber.handR).y > 1.0, 'at the height of a chest, not hanging');
  assert.ok(world(held.handR).y > restChest + 0.3, 'the seized raise their hands to the wrists that hold them');
  play(motion, [grabber, held], 2.6, clock);
  assert.ok(reach(grabber, grabber.handR) < restReach + 0.2, 'let go, and upright again');
  // the left hand goes to the right shoulder first, then out past the left one, at the height of a face
  motion.startAct(slapper, 'backhand');
  let right = -Infinity,
    left = Infinity,
    rightAt = 0,
    leftAt = 0,
    high = 0;
  for (let i = 1; i <= 12; i++) {
    play(motion, [slapper], 0.075, clock);
    const at = world(slapper.handL),
      side = slapper.x - at.x; // to the body's right, which faces +z
    if (side > right) [right, rightAt] = [side, i];
    if (side < left) [left, leftAt] = [side, i];
    high = Math.max(high, at.y);
  }
  assert.ok(right - left > 0.5 && rightAt < leftAt, 'across the body, then out');
  assert.ok(high > 1.4, 'at the height of a face');
});

test('a stay lays the flat hand on the chest of one a pace off who faces the doer, or on the near upper arm of one side-on, never at the face', () => {
  // where the palm lies, a hand's breadth on from the wrist along the forearm
  const palm = a => {
    const wrist = world(a.handR);
    return wrist.clone().add(wrist.clone().sub(world(a.foreR)).normalize().multiplyScalar(0.08));
  };
  // how far a point is from the upper arm, shoulder to elbow
  const fromArm = (p, shoulder, elbow) => {
    const d = elbow.clone().sub(shoulder),
      t = Math.min(1, Math.max(0, p.clone().sub(shoulder).dot(d) / d.lengthSq()));
    return p.distanceTo(shoulder.clone().addScaledVector(d, t));
  };
  // the distances between middles the scenes step in to (a pace, further by half the shoulders for one side-on)
  for (const [yaw, apart] of [
    [Math.PI, 0.72],
    [Math.PI / 2, 0.85],
  ]) {
    const { motion, clock } = pipeline(),
      doer = person(LOOK, { x: 10, z: 0, yaw: 0 }),
      other = person(LOOK, { x: 10, z: apart, yaw });
    play(motion, [doer, other], 0.5, clock);
    motion.startAct(doer, 'stay');
    doer.act.on = other;
    play(motion, [doer, other], 2.5, clock);
    const at = palm(doer);
    assert.ok(
      at.y < world(other.armR).y - 0.08 && at.y > world(other.foreR).y + 0.08,
      `at the height of an upper arm (${at.y.toFixed(2)})`,
    );
    assert.ok(at.y < world(other.head).y - 0.2, 'well below the face');
    if (yaw === Math.PI) assert.ok(Math.abs(at.z - (apart - 0.12)) < 0.05 && Math.abs(at.x - 10) < 0.1, 'on the chest');
    else {
      const far = fromArm(at, world(other.armL), world(other.foreL)); // the left one is nearer, of one who faces +x
      assert.ok(far < 0.08, `on the near upper arm, not ${far.toFixed(3)} m from it`);
    }
  }
});

test('a travois lays its rider head foremost between two bearers and its tail on the ground, then is set down', () => {
  const { motion, clock } = pipeline();
  const host = person(LOOK, { x: -0.62, z: 0, yaw: 0 });
  const partner = person(LOOK, { x: 0.62, z: 0, yaw: 0 });
  const subject = person(LOOK, { x: 0, z: -3, pose: 'lie' });
  const cast = [host, partner, subject];
  play(motion, cast, 0.3, clock);
  motion.linkActors(subject, host, 'travois', 0, partner);
  play(motion, cast, 0.5, clock);
  const head = world(subject.head),
    foot = world(subject.footR);
  assert.ok(head.z < -0.4 && head.z > foot.z + 1, 'the head toward the bearers, behind their backs');
  assert.ok(Math.abs(head.x) < 0.2, 'midway between them');
  assert.ok(head.y > foot.y + 0.3 && foot.y > 0.05, 'the frame tilts up to their shoulders over the ground');
  motion.setDown(subject, 4, 1, 4, Math.PI / 2, 0.5);
  play(motion, cast, 1, clock);
  assert.ok(subject.link.front.distanceTo(new THREE.Vector3(4, 1, 4)) < 1e-6, 'its head end rests where it was set');
  assert.ok(world(subject.head).x < 4 && world(subject.footR).x < world(subject.head).x - 1, 'the tail away from the wall');
  motion.unlinkActor(subject);
  assert.equal(subject.link, null);
});

test('one hand holds another up by the scruff, then stands them on their feet', () => {
  const { motion, clock } = pipeline();
  for (const [h, turned] of [
    [0.75, 0],
    [1, Math.PI],
  ]) {
    const host = person({ ...LOOK, h: 1.4 }, { x: 2, z: 1, yaw: 0.6 });
    const subject = person({ ...LOOK, h }, { x: 2.5, z: 1.7, yaw: 0.6 + turned });
    const pair = [host, subject];
    play(motion, pair, 0.4, clock);
    motion.linkActors(subject, host, 'hoist', 0.6);
    play(motion, pair, 1.6, clock);
    const nape = subject.group.localToWorld(new THREE.Vector3(0, 1.42, turned ? 0.09 : -0.09));
    assert.ok(world(host.handR).distanceTo(nape) < 0.2, 'the fist on the scruff');
    assert.ok(Math.min(world(subject.footL).y, world(subject.footR).y) > 0.2, 'the feet clear of the ground');
    motion.setDown(subject, 3, 0, 2, 1, 0.5);
    play(motion, pair, 0.8, clock);
    motion.unlinkActor(subject);
    play(motion, pair, 0.3, clock);
    assert.ok(Math.hypot(subject.x - 3, subject.z - 2) < 0.05 && Math.abs(subject.group.position.y) < 0.02, 'down where it was set');
    assert.equal(host.hosting, null);
  }
});

test('a pillion rider sits level with the lead, whatever the size of either', () => {
  const { motion, clock } = pipeline();
  let knees = 0;
  for (const h of [1.6, 1]) {
    const host = person({ ...LOOK, h }, { x: 2, z: 1, yaw: 0.6 }),
      rider = person({ ...LOOK, h: 1 }, { x: 2.5, z: 1.7 }),
      pair = [host, rider];
    play(motion, pair, 0.4, clock);
    motion.linkActors(rider, host, 'pillion', 0);
    play(motion, pair, 0.6, clock);
    const hips = [host, rider].map(p => world(p.pelvis).y);
    assert.ok(Math.abs(hips[0] - hips[1]) < 0.1, `level hips at ${h}: ${hips}`);
    const apart = world(rider.shinL).distanceTo(world(rider.shinR));
    if (h === 1) assert.ok(apart < knees - 0.1, 'knees closer together over a horse of the rider’s own size');
    knees = apart;
    motion.unlinkActor(rider);
  }
});

test('a moving carrier supports a shoulder load, a trailing body, and a rider at a named seat', () => {
  const { motion, clock } = pipeline();
  const host = person(LOOK, { x: 4, z: 3, yaw: 0.8 });
  const subject = person({ ...LOOK, h: 0.7, cloak: 0x443322 }, { x: 4.2, z: 3.4 });
  const pair = [host, subject];
  play(motion, pair, 0.5, clock);
  motion.linkActors(subject, host, 'shoulderCarry', 0.7);
  play(motion, pair, 1, clock);
  assert.ok(world(subject.pelvis).distanceTo(world(host.armR)) < 0.13);
  subject.cloakLow.updateWorldMatrix(true, false);
  const hemDirection = new THREE.Vector3(0, -1, 0).transformDirection(subject.cloakLow.matrixWorld);
  assert.ok(hemDirection.y < -0.9, 'the hem hangs down from the tipped body');
  motion.linkActors(subject, host, 'drag', 0.4);
  play(motion, pair, 1, clock);
  assert.ok(world(subject.chest).y < host.y + 0.75);
  assert.ok(world(subject.head).y > world(subject.footR).y);
  assert.ok(Math.abs(world(subject.footR).y - 0.065 * subject.group.scale.y) < 0.025);
  host.backSeat = new THREE.Object3D();
  host.group.add(host.backSeat);
  host.backSeat.position.set(0, 1.3, -0.2);
  subject.pose = 'sit';
  motion.linkActors(subject, host, 'rideBack', 1.4);
  play(motion, pair, 1.8, clock);
  host.move = motion.newMove(host, 5, 4, 2);
  play(motion, pair, 2.3, clock);
  assert.ok(world(subject.pelvis).distanceTo(world(host.backSeat)) < 0.1);
  motion.clearActorLinks();
  assert.equal(subject.link, null);
  assert.equal(host.hosting, null);
});

test('a body laid across a horse behind its rider hangs down both flanks, and gallops along with them', () => {
  const { motion, clock } = pipeline();
  const rider = person({ ...LOOK, horse: 0x6a4a30, saddle: 0x6a2a26 }, { x: 0, z: 0 }),
    limp = person(LOOK, { x: 1.2, z: -0.4, pose: 'slump' }),
    pair = [rider, limp];
  play(motion, pair, 0.5, clock);
  motion.linkActors(limp, rider, 'acrossBack', 1);
  play(motion, pair, 1.4, clock);
  const across = () => {
    const middle = world(limp.pelvis);
    rider.group.updateWorldMatrix(true, false);
    const to = o => rider.group.worldToLocal(world(o));
    assert.ok(Math.abs(to(limp.pelvis).x) < 0.05, 'its middle lies over the back');
    assert.ok(to(limp.pelvis).z < -0.35, 'behind the saddle');
    assert.ok(to(limp.head).x * to(limp.footL).x < 0, 'head and feet on two flanks');
    for (const end of [limp.head, limp.footL, limp.footR, limp.handL, limp.handR])
      assert.ok(world(end).y < middle.y - 0.12, 'and all of it hangs down');
    assert.ok(finite(limp));
  };
  across();
  assert.ok(rider.group.worldToLocal(world(limp.head)).x < 0, 'lifted on from the left, its head goes to the right');
  rider.move = motion.newMove(rider, 0, 30, 4);
  play(motion, pair, 2, clock);
  across();
  motion.unlinkActor(limp);
  assert.equal(limp.link, null);
});

test('an ankleDrag carrier walks forward with one hand gripping the ankle, keeps a weapon in the other hand, and slides the body supine on sloped ground', () => {
  const slope = (x, z) => 0.12 * z;
  const { motion, clock } = pipeline({ ground: slope });
  const armedHost = person({ ...LOOK, item: 'sword' }, { x: 0, z: 2, yaw: 0 });
  const subject = person(LOOK, { x: 0, z: 0.4, pose: 'lie' });
  const pair = [armedHost, subject];
  armedHost.drawn = true;
  play(motion, pair, 0.5, clock);
  motion.linkActors(subject, armedHost, 'ankleDrag', 0.4);
  assert.equal(subject.link.left, true, 'armed right-handed carrier uses its free left hand');
  armedHost.move = motion.newMove(armedHost, 0, 5.2, 2.4);
  play(motion, pair, 1.4, clock);
  assert.equal(armedHost.armed, true, 'the sword stays drawn in the carrier’s other hand while dragging');
  assert.ok(armedHost.itemR.scale.x > 0.5, 'drawn blade remains visible');

  const handL = world(armedHost.handL),
    heldFoot = world(subject.footL),
    freeFoot = world(subject.footR),
    pelvis = world(subject.pelvis),
    chest = world(subject.chest),
    head = world(subject.head),
    handSubL = world(subject.handL),
    handSubR = world(subject.handR);

  assert.ok(handL.distanceTo(heldFoot) < 0.16, `left hand grips left ankle (dist=${handL.distanceTo(heldFoot).toFixed(3)})`);
  assert.ok(heldFoot.z < armedHost.z && heldFoot.z > pelvis.z + 0.3, 'held ankle trails behind carrier ahead of pelvis');
  assert.ok(pelvis.z > head.z + 0.5, 'head trails behind pelvis along the path');
  // Face up: subject local +Z points upward in world Y.
  const chestFront = new THREE.Vector3(0, 0, 1).transformDirection(subject.group.matrixWorld);
  assert.ok(chestFront.y > 0.75, `subject lies on its back (chestFront.y=${chestFront.y.toFixed(3)})`);
  // Grounded sliding contact on sloped ground: pelvis, chest, head, free foot and trailing hands neither float nor sink.
  for (const [name, pt, minOff, maxOff] of [
    ['pelvis', pelvis, 0.04, 0.25],
    ['chest', chest, 0.04, 0.25],
    ['head', head, 0.04, 0.3],
    ['freeFoot', freeFoot, 0.03, 0.28],
    ['handSubL', handSubL, 0.01, 0.3],
    ['handSubR', handSubR, 0.01, 0.3],
  ]) {
    const clearance = pt.y - slope(pt.x, pt.z);
    assert.ok(
      clearance >= minOff && clearance <= maxOff,
      `${name} ground clearance=${clearance.toFixed(3)} outside [${minOff}, ${maxOff}]`,
    );
  }
  assert.ok(heldFoot.y > freeFoot.y + 0.3, 'held ankle is lifted by the carrier while free leg trails on the ground');

  motion.unlinkActor(subject);
  assert.equal(subject.link, null);
  assert.equal(armedHost.hosting, null);

  // An unarmed carrier defaults to its right hand holding the subject’s right ankle.
  const unarmed = person({ ...LOOK, item: null }, { x: 2, z: 2, yaw: Math.PI / 2 });
  const body = person(LOOK, { x: 0.4, z: 2, pose: 'lie' });
  play(motion, [unarmed, body], 0.3, clock);
  motion.linkActors(body, unarmed, 'ankleDrag', 0);
  assert.equal(body.link.left, false, 'unarmed carrier defaults to right hand');
  play(motion, [unarmed, body], 0.4, clock);
  assert.ok(world(unarmed.handR).distanceTo(world(body.footR)) < 0.16, 'right hand grips right ankle');
  motion.clearActorLinks();
});

test('an armDrag carrier walks forward holding one wrist low behind the hip; the body slides on its back head first, that arm over its head', () => {
  const slope = (x, z) => 0.08 * z;
  const { motion, clock } = pipeline({ ground: slope });
  const host = person({ ...LOOK, item: null }, { x: 0, z: 2, yaw: 0 });
  const subject = person(LOOK, { x: 0, z: 0.4, pose: 'lie' });
  const pair = [host, subject];
  play(motion, pair, 0.5, clock);
  motion.linkActors(subject, host, 'armDrag', 0.4);
  assert.equal(subject.link.left, false, 'an unarmed carrier drags with its right hand');
  host.move = motion.newMove(host, 0, 5.2, 2.4);
  play(motion, pair, 1.4, clock);

  const hand = world(host.handR),
    wrist = world(subject.handL),
    shoulder = world(subject.armL),
    head = world(subject.head),
    pelvis = world(subject.pelvis),
    footL = world(subject.footL),
    footR = world(subject.footR);
  assert.ok(hand.distanceTo(wrist) < 0.16, `the carrier's hand holds the wrist (dist=${hand.distanceTo(wrist).toFixed(3)})`);
  // head first: the held hand, then the shoulder and head, then the hips, then the feet trail along the path
  assert.ok(wrist.z < host.z && wrist.z > shoulder.z + 0.3, 'the held wrist trails the carrier, ahead of the shoulder');
  assert.ok(head.z > pelvis.z + 0.3 && pelvis.z > Math.max(footL.z, footR.z), 'head foremost, the feet trailing last');
  const front = new THREE.Vector3(0, 0, 1).transformDirection(subject.group.matrixWorld);
  assert.ok(front.y > 0.75, `the body lies on its back (front.y=${front.y.toFixed(3)})`);
  // the arm is stretched from the lifted shoulder up to the hand; the hips and heels slide on the ground
  assert.ok(wrist.y > shoulder.y + 0.15, 'the held arm rises from the shoulder to the hand');
  for (const [name, pt, low, high] of [
    ['pelvis', pelvis, 0.03, 0.3],
    ['footL', footL, 0.0, 0.3],
    ['footR', footR, 0.0, 0.3],
    ['shoulder', shoulder, 0.05, 0.55],
  ]) {
    const clearance = pt.y - slope(pt.x, pt.z);
    assert.ok(clearance >= low && clearance <= high, `${name} ground clearance=${clearance.toFixed(3)} outside [${low}, ${high}]`);
  }
  motion.clearActorLinks();
  assert.equal(subject.link, null);
});

test('two who drag a body by the arms hold one wrist each, and it slides on its back between them', () => {
  const { motion, clock } = pipeline();
  const host = person({ ...LOOK, item: null }, { x: -0.45, z: 2, yaw: 0 }),
    partner = person({ ...LOOK, item: null }, { x: 0.45, z: 2, yaw: 0 }),
    subject = person(LOOK, { x: 0, z: 0.4, pose: 'lie' });
  const three = [host, partner, subject];
  play(motion, three, 0.5, clock);
  motion.linkActors(subject, host, 'armDrag', 0.4, partner);
  host.move = motion.newMove(host, -0.45, 5.2, 2.4);
  partner.move = motion.newMove(partner, 0.45, 5.2, 2.4);
  play(motion, three, 1.4, clock);
  // the left hand is on +x of someone who walks along +z: the inner hands are the host's left and the partner's right
  assert.equal(subject.link.left, true, 'the carrier holds with the hand nearer the partner');
  const wrists = [world(subject.handL), world(subject.handR)],
    [a, b] = [world(host.handL), world(partner.handR)],
    near = (hand, points) => Math.min(...points.map(p => hand.distanceTo(p)));
  assert.ok(near(a, wrists) < 0.16 && near(b, wrists) < 0.16, `each hand holds a wrist (${near(a, wrists)}, ${near(b, wrists)})`);
  assert.ok(wrists[0].distanceTo(wrists[1]) > 0.15, 'not the same one');
  const chest = world(subject.chest),
    pelvis = world(subject.pelvis);
  assert.ok(Math.abs(chest.x) < 0.12 && Math.abs(pelvis.x) < 0.12, 'the body lies between the two');
  assert.ok(chest.z < host.z && pelvis.z < chest.z && pelvis.y < 0.3, 'head foremost, its hips on the ground');
  motion.unlinkActor(subject);
  assert.equal(subject.link, null);
});

test('a wristsDrag swimmer tows a body through water by both wrists in one hand, both its arms over its head', () => {
  const { motion, clock } = pipeline();
  const host = person({ ...LOOK, item: null }, { x: 0, z: 2, yaw: 0, pose: 'swim' }),
    subject = person(LOOK, { x: 0, z: 0.4, pose: 'dead' });
  host.fixY = -0.5;
  subject.fixY = -0.7;
  const pair = [host, subject];
  play(motion, pair, 0.5, clock);
  motion.linkActors(subject, host, 'wristsDrag', 0.4);
  host.move = motion.newMove(host, 0, 5.2, 4);
  play(motion, pair, 1.4, clock);
  const hand = world(host.handR),
    wristL = world(subject.handL),
    wristR = world(subject.handR),
    head = world(subject.head),
    pelvis = world(subject.pelvis);
  assert.ok(hand.distanceTo(wristL) < 0.16, `the hand holds one wrist (dist=${hand.distanceTo(wristL).toFixed(3)})`);
  assert.ok(hand.distanceTo(wristR) < 0.2, `and the other beside it (dist=${hand.distanceTo(wristR).toFixed(3)})`);
  assert.ok(head.z > pelvis.z + 0.3 && head.z < host.z, 'the body trails head first behind the swimmer');
  for (const [name, pt] of [
    ['pelvis', pelvis],
    ['head', head],
  ])
    assert.ok(Math.abs(pt.y - host.fixY) < 0.45, `${name} floats at the swimmer's level (y=${pt.y.toFixed(3)})`);
  motion.clearActorLinks();
});

test('a tunic or cloaked sitter with tuckRobe folds forward clear of a chair back, and a face-down corpse keeps thighs flat', () => {
  const { motion, clock } = pipeline(),
    sitter = person({ ...LOOK, garb: 'tunic', cloak: 0x8a2824 }),
    fallen = person(LOOK, { seed: 0.7 });

  sitter.pose = 'sit';
  sitter.seat = { y: 0.46, table: 0.76, tuckRobe: true };
  motion.takePose(sitter);
  play(motion, [sitter], 1.2, clock);
  assert.ok(sitter.worn.rotation.x < -0.5, `expected tucked tunic skirt < -0.5, got ${sitter.worn.rotation.x}`);
  assert.ok(sitter.cloak.rotation.x < 0.08, `expected tucked upper cloak flush against back, got ${sitter.cloak.rotation.x}`);
  assert.ok(sitter.cloakLow.rotation.x < -0.4, `expected tucked lower cloak folded forward, got ${sitter.cloakLow.rotation.x}`);

  fallen.pose = 'dead';
  fallen.fall = -1;
  fallen.groundLift = 0.17;
  motion.takePose(fallen);
  play(motion, [fallen], 0.8, clock);
  assert.ok(Math.abs(fallen.legL.rotation.x) < 0.5 && Math.abs(fallen.legR.rotation.x) < 0.5, 'face-down thighs stay flat on floor');
  assert.ok(fallen.shinR.rotation.x > 0.1, 'one face-down shin relaxes gently upward');
  assert.ok(fallen.group.position.y > 0.2, `expected groundLift to raise recumbent figure, got y=${fallen.group.position.y}`);
  assert.ok(finite(sitter) && finite(fallen));
});

test('a seated figure keeps its standing girth and belly, clears broad arms and capes, and leaves pregnancy forward-only', () => {
  const { motion, clock } = pipeline(),
    rotundLook = { ...LOOK, h: 0.86, w: 1.5, belly: 0.13, garb: 'robe', cloak: 0x7a2420 },
    slimLook = { ...LOOK, h: 0.92, w: 0.84, garb: 'tunic' },
    rotund = person(rotundLook),
    slim = person(slimLook);

  const measureBellyAndWidth = a => {
    a.group.updateMatrixWorld(true);
    a.hi.skeleton.update();
    const pos = a.hi.geometry.attributes.position,
      si = a.hi.geometry.attributes.skinIndex,
      v = new THREE.Vector3(),
      h = a.group.scale.y;
    let minX = 9,
      maxX = -9,
      maxZ = -9,
      skirtMinDz = 9;
    for (let i = 0; i < pos.count; i++) {
      const bx = pos.getX(i),
        by = pos.getY(i),
        bz = pos.getZ(i),
        b0 = si.getX(i);
      v.fromBufferAttribute(pos, i);
      a.hi.applyBoneTransform(i, v);
      if ((b0 === 0 || b0 === 30 || b0 === 31) && by >= 0.98 && by <= 1.12) {
        if (v.x < minX) minX = v.x;
        if (v.x > maxX) maxX = v.x;
        if (v.z > maxZ) maxZ = v.z;
      }
      if (by >= 0.91 && by <= 0.96 && Math.abs(bx) < 0.06 && bz > 0.16) {
        skirtMinDz = Math.min(skirtMinDz, (v.z - bz) * h);
      }
    }
    return { width: (maxX - minX) * h, bellyZ: maxZ * h, skirtMinDz };
  };

  play(motion, [rotund, slim], 1, clock);
  const standRotund = measureBellyAndWidth(rotund),
    standSlim = measureBellyAndWidth(slim);

  rotund.pose = slim.pose = 'sit';
  rotund.seat = slim.seat = { y: 0.46, table: 0.76, tuckRobe: true };
  motion.takePose(rotund);
  motion.takePose(slim);
  play(motion, [rotund, slim], 1.5, clock);
  const sitRotund = measureBellyAndWidth(rotund),
    sitSlim = measureBellyAndWidth(slim);

  assert.ok(Math.abs(sitRotund.width - standRotund.width) < 0.015, `rotund waist width ${standRotund.width} -> ${sitRotund.width}`);
  assert.ok(Math.abs(sitRotund.bellyZ - standRotund.bellyZ) < 0.01, `rotund belly ${standRotund.bellyZ} -> ${sitRotund.bellyZ}`);
  assert.ok(sitRotund.skirtMinDz > -0.02, `front belly skirt should not cave inward on sit: ${sitRotund.skirtMinDz}`);
  assert.ok(sitRotund.width > sitSlim.width + 0.15, `rotund stays clearly wider than slim seated (${sitRotund.width} vs ${sitSlim.width})`);
  assert.ok(rotund.armL.rotation.z < 0 && rotund.armR.rotation.z > 0, 'rotund seated arms clear torso outward');
  assert.ok(
    Math.abs(rotund.capeL.rotation.y) < 0.12 && Math.abs(rotund.capeR.rotation.y) < 0.12,
    'seated cape sides stay clear of forearm yaw',
  );

  // A female pregnant belly widens forward without adding male lateral waist corpulence.
  const femPlain = buildBody({ ...LOOK, fem: 1, w: 1 }, 7, 0).parts,
    femPregnant = buildBody({ ...LOOK, fem: 1, w: 1, belly: 0.2 }, 7, 0).parts;
  const waistXOf = parts => {
    let max = 0;
    for (let i = 0; i < parts.position.length; i += 3) {
      const y = parts.position[i + 1];
      if (y >= 1.04 && y <= 1.12) max = Math.max(max, Math.abs(parts.position[i]));
    }
    return max;
  };
  assert.ok(Math.abs(waistXOf(femPregnant) - waistXOf(femPlain)) < 0.005, 'female belly keeps lateral waist unchanged');
  assert.ok(finite(rotund) && finite(slim));
});

test('a stooped figure walks bent at the waist and knees, its head nearly half a metre lower; it stands as it was after', () => {
  const { motion, clock } = pipeline(),
    upright = person(LOOK, { x: 0, z: 0 }),
    stooped = person(LOOK, { x: 3, z: 0 });
  stooped.pose = 'stoop';
  upright.move = motion.newMove(upright, 0, 4, 3);
  stooped.move = motion.newMove(stooped, 3, 4, 3);
  play(motion, [upright, stooped], 1.6, clock);
  const head = a => world(a.head).y;
  assert.ok(head(upright) - head(stooped) > 0.45, `the stoop takes ${(head(upright) - head(stooped)).toFixed(2)} m off the head`);
  assert.ok(stooped.z > 1, 'and it walks on');
  for (const foot of [stooped.footL, stooped.footR]) assert.ok(world(foot).y < 0.25, 'its feet on the ground');
  stooped.pose = 'idle';
  play(motion, [upright, stooped], 2.2, clock);
  assert.ok(Math.abs(head(upright) - head(stooped)) < 0.06, 'upright again');
});

test('a swimmer lies slanted low in the water: shoulders and the top of the chest just over its face, the legs trailing under', () => {
  const { motion, clock } = pipeline(),
    swimmer = person(LOOK, { x: 0, z: 0 }),
    water = 1.5;
  swimmer.fixY = water;
  swimmer.pose = 'swim';
  swimmer.move = motion.newMove(swimmer, 0, 3, 3, water);
  play(motion, [swimmer], 1.5, clock);
  const shoulder = world(swimmer.armL).y,
    head = world(swimmer.head),
    pelvis = world(swimmer.pelvis),
    feet = (world(swimmer.footL).y + world(swimmer.footR).y) / 2;
  assert.ok(shoulder > water - 0.05 && shoulder < water + 0.35, `shoulders at the face of the water: ${(shoulder - water).toFixed(2)}`);
  assert.ok(head.y > water + 0.1, 'the head above it');
  assert.ok(pelvis.y < water - 0.15 && feet < pelvis.y, 'the hips under it, the feet lower still');
  assert.ok(head.z > pelvis.z + 0.3, 'the body slants forward along the way it swims');
});

test('both hands close on a planted grip, one over the other, and let go when it is released', () => {
  const { motion, clock } = pipeline(),
    a = person(LOOK, { x: 0, z: 0 });
  a.yaw = 0;
  const hilt = new THREE.Vector3(0.05, 0.95, 0.42);
  motion.gripAt(a, hilt.x, hilt.y, hilt.z, 0.4);
  play(motion, [a], 1.2, clock);
  const left = world(a.handL, new THREE.Vector3()),
    right = world(a.handR, new THREE.Vector3());
  assert.ok(left.distanceTo(hilt) < 0.1, `the left hand on the grip: ${left.distanceTo(hilt).toFixed(3)} m off`);
  assert.ok(Math.hypot(right.x - hilt.x, right.z - hilt.z) < 0.1 && right.y < left.y, 'the right hand under it');
  motion.releaseGrip(a);
  play(motion, [a], 1.5, clock);
  assert.ok(world(a.handL, new THREE.Vector3()).distanceTo(hilt) > 0.2, 'let go, the hands hang again');
  assert.ok(finite(a));
});

test('a free strike once begun is finished, though the pose goes back to the guard in the middle of it', () => {
  for (const seed of [0.1, 0.7]) {
    const { clock, motion } = pipeline(),
      a = person({ ...LOOK, item: 'sword' }, { seed, pose: 'guard' });
    a.inScene = true;
    play(motion, [a], 2, clock);
    a.pose = 'strike';
    play(motion, [a], 0.95, clock);
    a.pose = 'guard';
    let was = world(a.pelvis);
    for (let i = 0; i < 40; i++) {
      play(motion, [a], DT, clock);
      const now = world(a.pelvis);
      assert.ok(now.distanceTo(was) < 0.08, `${now.distanceTo(was).toFixed(2)} m in a frame`);
      was = now;
    }
  }
});

test('a free overhead strike starts on cue, opens the elbow through contact and recovers before repeating', () => {
  const { motion, clock } = pipeline(),
    a = person(LOOK, { seed: 0.05 }),
    cast = [a];
  a.inScene = true;
  for (const start of [0.7, 12.3]) {
    clock.t = start;
    a.pose = 'guard';
    play(motion, cast, 1, clock);
    a.pose = 'strike';
    play(motion, cast, DT, clock);
    assert.ok(a.armR.rotation.x > -0.7);
    play(motion, cast, 0.48, clock);
    assert.ok(a.armR.rotation.x < -2.6 && a.foreR.rotation.x < -1.4);
    play(motion, cast, 0.24, clock);
    assert.ok(a.foreR.rotation.x > -0.3);
    const contact = a.armR.rotation.x;
    play(motion, cast, 0.24, clock);
    assert.ok(a.armR.rotation.x > contact + 0.7);
    play(motion, cast, 0.6, clock);
    assert.ok(a.foreR.rotation.x < -1);
    assert.ok(!a.fx_ && finite(a));
    // Leave in mid-cut so the next cue has to reset the cycle.
    play(motion, cast, 0.5, clock);
  }
});

test('the arm that leads a horse never snaps over as the leader stops, sets off again and lets it go', () => {
  const { motion, clock } = pipeline();
  const leader = person({ ...LOOK, horse: 0x473b34 });
  leader.inScene = true;
  play(motion, [leader], 0.5, clock);
  motion.getDown(leader);
  play(motion, [leader], 3, clock);
  assert.ok(motion.horseCue(leader, 'lead', { leader, across: 0.7 }));
  const fore = new THREE.Vector3(),
    elbow = new THREE.Vector3(),
    last = new THREE.Vector3();
  let most = 0;
  const go = seconds => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      play(motion, [leader], DT, clock);
      fore.copy(world(leader.handL)).sub(world(leader.foreL, elbow));
      if (clock.t > 7) most = Math.max(most, fore.angleTo(last)); // (the horse has come round to its side of the leader)
      last.copy(fore);
    }
  };
  leader.move = motion.newMove(leader, leader.x, leader.z + 8, 8);
  go(12);
  leader.move = motion.newMove(leader, leader.x, leader.z + 8, 8);
  go(3);
  go(8);
  motion.horseCue(leader, 'hold');
  go(1);
  assert.ok(most < 0.5, `the forearm turns ${most} in one frame`);
});

test('a camera that rides with a passenger keeps step with the platform through uneven frames', () => {
  const { motion, clock } = pipeline(),
    rider = person(LOOK, { x: 4, z: 3 }),
    deck = { x: 10, y: 0, z: 0 };
  rider.active = true;
  motion.setCarrier(rider, deck);
  assert.deepEqual({ ...motion.carriedAhead(rider) }, { x: 0, z: 0 });
  for (const dt of [0.016, 0.034, 0.008, 0.05]) {
    deck.x += 3 * dt; // the platform moves first, then the camera is placed, and the passengers travel last
    const lens = trackOrigin({ camOn: 'rider' }, { x: 0, y: 1, z: 0 }, { rider }, {}, motion.carriedAhead);
    assert.ok(Math.abs(lens.x - deck.x - (4 - 10)) < 1e-9, 'the lens keeps its place over the deck');
    play(motion, [rider], dt, clock, dt);
  }
});

// How the horse stands under its rider, by chance otherwise: each of these throws him another way.
for (const [seed, phase] of [
  [0, 0],
  [36.55, 0.09],
  [65.79, 0.562],
  [24.13, 0.924],
])
  test(`a rider killed falls from the saddle as anything falls, and lies on the ground beside the horse, one that stands by ${seed}`, () => {
    const a = person({ ...LOOK, horse: 0x6a4a30, saddle: 0x6a2a26 }),
      { clock, motion } = pipeline(),
      seen = [a.legL, a.head].map(bone => ({ bone, now: new THREE.Vector3(), last: new THREE.Vector3() })), // the figure's origin swings round under it
      [hips] = seen;
    Object.assign(a.mount.H.rig, { seed, ph: phase });
    a.drifts = DRIFT_MODE_SCALES.mounted.body; // long in the saddle
    play(motion, [a], 1, clock);
    for (const { bone, last } of seen) world(bone, last);
    const high = hips.last.y;
    a.pose = 'dead';
    let far = 0,
      down = 0;
    for (let frame = 1; frame <= 150; frame++) {
      play(motion, [a], DT, clock);
      for (const { bone, now, last } of seen) {
        far = Math.max(far, world(bone, now).distanceTo(last));
        last.copy(now);
      }
      if (!down && hips.now.y < 0.3) down = frame * DT;
    }
    assert.ok(high > 0.4, `${high} m up in the saddle`);
    assert.ok(far < 0.12, `${far} m in a frame`);
    assert.ok(down > 0.6 && down < 1.6, `down after ${down} s`); // he slides off first, and then falls from so high
    assert.ok(a.group.position.y < 0.15, `at ${a.group.position.y}`);
    assert.ok(Math.abs(a.x) > HALF_BARREL + 0.15 && Math.abs(a.x) < 1, `${a.x} m aside`); // clear of its flank by half his own breadth
  });
