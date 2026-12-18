import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  FIGURE_HEIGHT,
  RIDER,
  createFigureAssembler,
  createFigureBuilder,
  createFigurePose,
  figureActor,
  geometryOf,
  rigHorse,
} from '../index.js';
import { FIGURE_POSES, HIPS, LIE, POSE_PARTS, easePose, stanceOf, takePose } from '../motion/figure-pose-table.js';
import { FIGURE_ACTS, actOf, defineAct, startAct } from '../motion/figure-acts.js';
import { ANKLE } from '../motion/figure-bones.js';
import { flatPose, handOf, pointPose, shutPose, spreadPose } from '../motion/figure-fingers.js';
import { TOP_PACE } from '../motion/figure-locomotion.js';

const DT = 1 / 60;
const LOOK = { garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' };
const material = new THREE.MeshStandardMaterial();
const { kit, buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({
  material,
  holds: kit.holds,
  mount: () => rigHorse(material, 0x6a4a30, 0x6a2a26, true, 'riding', true, [2, 0]),
});
const bodies = new Map(),
  stage = new THREE.Scene(); // what the figures stand in, and a dead hand's weapon falls into
// A person in a look, built once a look and assembled afresh each time, stood in the world at (x, z).
function person(look = LOOK, at = {}) {
  const key = JSON.stringify(look),
    geo = body => ({ ...body, geo: geometryOf(body.parts) });
  if (!bodies.has(key)) bodies.set(key, [geo(buildBody(look, 7, 1)), geo(buildBody(look, 7, 0))]);
  const [far, near] = bodies.get(key),
    a = figureActor(assembleFigure(look, 'human', far, near), { look, ...at });
  a.group.position.set(a.x, 0, a.z);
  stage.add(a.group);
  return a;
}
// Plays a cast for some seconds as a frame loop does: each actor travels and is posed, then the links are kept.
function play(motion, cast, seconds, clock) {
  for (let s = 0; s < Math.round(seconds / DT); s++) {
    clock.t += DT;
    cast.forEach((a, i) => {
      motion.travel(a, DT);
      motion.poseActor(a, i, DT, clock.t);
    });
    motion.applyActorLinks(DT);
  }
}
const world = (o, at = new THREE.Vector3()) => (o.updateWorldMatrix(true, false), at.setFromMatrixPosition(o.matrixWorld));
const finite = a => {
  let ok = true;
  a.group.traverse(o => {
    for (const v of [...o.position.toArray(), ...o.quaternion.toArray()]) ok &&= Number.isFinite(v);
  });
  return ok;
};
function pipeline(options = {}) {
  const clock = { t: 0 },
    motion = createFigurePose({
      clock: () => clock.t,
      hash: (x, z) => (((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1) + 1) % 1,
      random: () => 0.5,
      ...options,
    });
  return { clock, motion };
}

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
  assert.ok(FIGURE_POSES.dead[LIE] === 1 && FIGURE_POSES.sit[HIPS] < FIGURE_POSES.idle[HIPS]);
});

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
  const actor = figureActor(figure, { phase: 0.3, breath: 0.7, weightRate: 1.4, blinkIn: 4.5 });
  for (const name of parts) assert.equal(actor[name], figure[name], name);
  assert.equal(actor.gearSwings, true);
  assert.equal(actor.phase, 0.3);
  assert.equal(actor.breath, 0.7);
  assert.equal(actor.weightRate, 1.4);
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
  const { clock, motion } = pipeline({ topPace: { afoot: 2, mounted: 5 }, acts: { wave: [1, 'right', [[0.5, { ra: -1 }]]] } }),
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
  play(motion, cast, 2, clock);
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

test('an act moves the arm it names in the saddle, and the other keeps the rein', () => {
  const { clock, motion } = pipeline({ acts: { wave: [3, 'right', [[0.5, { ra: -2.4 }]]] } }),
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
  // a runner lands a third of a metre or so ahead of the hips; before, the swing threw the foot 0.72 m out and drew it back
  assert.ok(farthest < 0.5, `a foot ${farthest} m ahead of the hips`);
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

test('carry posture counterbalances weight backward, lowers hips and turns forearms inward', () => {
  const { clock, motion } = pipeline(),
    a = person();
  a.pose = 'carry';
  play(motion, [a], 2, clock);
  assert.ok(a.cur[HIPS] < -0.04, `carry hips ${a.cur[HIPS]}`);
  assert.ok(a.chest.rotation.x < -0.06, `carry waist counterbalance ${a.chest.rotation.x}`);
  assert.ok(a.armL.rotation.y > 0.15 && a.armR.rotation.y < -0.15, `carry forearms inward ${a.armL.rotation.y}, ${a.armR.rotation.y}`);
  assert.ok(a.foreL.rotation.x < -1.1 && a.foreR.rotation.x < -1.1, `carry elbows bent ${a.foreL.rotation.x}, ${a.foreR.rotation.x}`);
  assert.ok(finite(a));
});

test('hand shapes: flat open palm for stay and behold, flatter thumb for point, spread fingers for cast', () => {
  const hand = handOf(),
    flat = flatPose(hand),
    spread = spreadPose(hand),
    shut = shutPose(hand, 0.011, 1, { curl: new Float32Array(hand.thumb), way: new Float32Array(hand.count * 3) }),
    point = pointPose(hand, 1, { curl: new Float32Array(hand.thumb), way: new Float32Array(hand.count * 3) });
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
  assert.equal(a.gripR.shape, 'open');

  assert.ok(motion.startAct(a, 'behold'));
  play(motion, [a], 1.4, clock);
  assert.equal(a.gripR.shape, 'flat');
  play(motion, [a], 2.5, clock);
  assert.equal(a.gripR.shape, 'open');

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
  assert.ok(listener.headYaw + listener.lookYaw > 0.15 || listener.head.rotation.y > 0.15, 'the listener looks to the speaker');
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
  play(motion, [runner], 0.9, clock);
  assert.ok(low(runner) < 0.15, `and back on the ground: ${low(runner)}`);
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
      side = at.x - slapper.x;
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
    play(motion, [doer, other], 2.5, clock);
    const at = palm(doer);
    assert.ok(
      at.y < world(other.armR).y - 0.08 && at.y > world(other.foreR).y + 0.08,
      `at the height of an upper arm (${at.y.toFixed(2)})`,
    );
    assert.ok(at.y < world(other.head).y - 0.2, 'well below the face');
    if (yaw === Math.PI) assert.ok(Math.abs(at.z - (apart - 0.12)) < 0.05 && Math.abs(at.x - 10) < 0.1, 'on the chest');
    else assert.ok(fromArm(at, world(other.armR), world(other.foreR)) < 0.08, 'on the near upper arm');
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
