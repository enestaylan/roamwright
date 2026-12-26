import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { createCrowdAlarms } from '../motion/crowds/crowd-alarms.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { createCrowdPoser, crowdMotion } from '../motion/crowds/crowd-pose.js';
import { bindBody } from '../geometry/bodies/skeleton.js';
import { followRoutine } from '../motion/crowds/crowd-routine.js';
import { CROWD_RUN, MARCH_PACE, crowdStride } from '../motion/walking/crowd-stride.js';
import { createHumanStride, gaitSpeed } from '../motion/walking/human-gait.js';
import { TREAD, treadTroop } from '../motion/troops/troop-steps.js';
import { CROWD_POSE_WIDTH } from '../geometry/people/crowd-own.js';
import { crowdRig } from '../rendering/people/crowd-rig.js';
import { createFigureAssembler } from '../rendering/people/figure-skeleton.js';

const FRAME = 1 / 60;
const FEET = [15, 16]; // the crowd rig's bones
const { buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({ material: () => new THREE.MeshStandardMaterial() });
const body = buildBody({ garb: 'tunic' }, 7, 1);
const figure = assembleFigure({ garb: 'tunic' }, 'human', { ...body, geo: geometryOf(body.parts) }, null);
const rig = crowdRig(figure);
const variant = { head: figure.head, lidA: figure.lidA, cloak: figure.cloak, rig, grip: null, clear: figure.armClear };
const row = new Float32Array(CROWD_POSE_WIDTH * 4);
const LEG = bindBody().rig,
  human = createHumanStride(LEG);
// heel and ball of each sole where the unposed body has them
const SOLES = FEET.map(bone => {
  const bind = rig.boneInverses[bone].elements;
  return [-LEG.heelOffset, LEG.ballOffset].map(ahead => [bind[12], -bind[13] - LEG.ankleHeight, -bind[14] + ahead]);
});

function soldier(role) {
  const member = new CrowdFigure({ ax: 0, az: 0, ph: 1.3, s: 1.05, walkSpeed: MARCH_PACE, steps: 0, yaw: 0, sway: 0, role });
  member.treads = true;
  member.stride = crowdStride(MARCH_PACE, member.s);
  if (role === 'fight') member.reach = 1.5;
  return member;
}

// A point of the drawn body: what the pose row makes of a point of the unposed one.
function drawn(bone, point) {
  const at = bone * 12;
  return [0, 4, 8].map(
    line => row[at + line] * point[0] + row[at + line + 1] * point[1] + row[at + line + 2] * point[2] + row[at + line + 3],
  );
}

// The most any foot slides over the ground while it bears, in metres, of one whose body goes `vx`, `vz` metres a second.
function worstSlide(role, vx, vz) {
  const member = soldier(role),
    pose = createCrowdPoser(),
    motion = crowdMotion(),
    here = {},
    planted = [null, null];
  let worst = 0,
    stances = 0;
  for (let frame = 0; frame < 420; frame++) {
    member.ax += vx * FRAME;
    member.az += vz * FRAME;
    treadTroop([member], FRAME);
    followRoutine(member, frame * FRAME, here);
    if (frame < 90) continue; // the pace has settled
    motion.t = frame * FRAME;
    motion.phase = (((here.travel / member.stride) % 1) + 1) % 1;
    motion.speed = here.speed;
    motion.step = here.step;
    motion.aside = here.aside;
    motion.focus = role;
    pose(member, variant, 0, motion, row);
    human.set(
      gaitSpeed(here.speed, member.s),
      Math.min(1, Math.max(0, (here.speed / member.s - CROWD_RUN[0]) / (CROWD_RUN[1] - CROWD_RUN[0]))),
    );
    FEET.forEach((bone, foot) => {
      if ((motion.phase + foot / 2) % 1 > human.stance) return void (planted[foot] = null);
      const sole = SOLES[foot].map(point => {
        const [x, y, z] = drawn(bone, point);
        return [here.x + member.s * x, y, here.z + member.s * z];
      });
      const last = planted[foot];
      if (!last) return void (planted[foot] = { sole, x: 0, z: 0, frames: 1 });
      const rests = sole[0][1] < sole[1][1] ? 0 : 1; // heel or ball, whichever bears: the sole rolls from one to the other
      last.x += sole[rests][0] - last.sole[rests][0];
      last.z += sole[rests][2] - last.sole[rests][2];
      last.sole = sole;
      if (++last.frames === 10) stances++;
      worst = Math.max(worst, Math.hypot(last.x, last.z));
    });
  }
  assert.ok(stances >= 4, 'several steps were measured: ' + stances);
  return worst;
}

test('no bearing foot of a company slides, whichever way and however fast its body goes', () => {
  for (const [way, vx, vz, most] of [
    ['slowly ahead', 0, 0.5, 0.015],
    ['at the march', 0, 1.5, 0.015],
    ['faster', 0, 2.3, 0.015],
    ['back', 0, -0.8, 0.02],
    ['to one side', 0.6, 0, 0.04],
    ['to the other', -0.6, 0, 0.04],
    ['aslant', 0.5, 0.7, 0.04],
  ])
    for (const role of [undefined, 'ready']) {
      const slide = worstSlide(role, vx, vz);
      assert.ok(slide < most, `${way}, ${role}: ${(slide * 100).toFixed(1)} cm`);
    }
});

test("a fighter's feet hold the ground to some centimetres as they give and take blows", () => {
  for (const [vx, vz] of [
    [0, 1.2],
    [0, -0.6],
    [0.6, 0],
    [-0.6, 0],
  ]) {
    const slide = worstSlide('fight', vx, vz);
    assert.ok(slide < 0.09, `going ${vx}, ${vz}: ${(slide * 100).toFixed(1)} cm`);
  }
});

test('a company steps as often as people do at its pace, never whirling its legs', () => {
  const rate = pace => {
    const member = soldier();
    let from = 0;
    for (let frame = 0; frame < 240; frame++) {
      member.az += pace * FRAME;
      treadTroop([member], FRAME);
      if (frame === 119) from = member.travel;
    }
    return (member.travel - from) / member.stride / 2;
  };
  const march = rate(1.5),
    run = rate(4);
  assert.ok(march > 0.8 && march < 1.15, 'strides a second at the march: ' + march.toFixed(2));
  assert.ok(run > march && run < 1.8, 'and at a run: ' + run.toFixed(2));
  assert.ok(rate(9) <= TREAD.quickest + 0.01, 'and however fast they are moved: ' + rate(9).toFixed(2));
  assert.ok(rate(0.4) > 0.3, 'a slow advance is made of short steps: ' + rate(0.4).toFixed(2));
});

test('a body pushed back or aside steps that way, and one set down elsewhere takes no step', () => {
  const push = (vx, vz) => {
    const member = soldier();
    for (let frame = 0; frame < 90; frame++) {
      member.ax += vx * FRAME;
      member.az += vz * FRAME;
      treadTroop([member], FRAME);
    }
    return member;
  };
  assert.ok(push(0, -0.8).ahead < 0, 'back');
  const aside = push(0.6, 0);
  assert.ok(aside.aside > 0.1 && Math.abs(aside.ahead) < 0.01, 'to +X');
  const member = push(0, 1.5),
    travel = member.travel;
  member.ax += 40;
  treadTroop([member], FRAME);
  assert.equal(member.travel, travel);
  assert.equal(member.speed, 0);
});

test('the legs of one who takes fright go on from the step they were in, and so when they walk home', () => {
  const PACE = 0.4,
    walker = new CrowdFigure({ ax: 0, az: 0, ph: 0.4, s: 1, stride: crowdStride(1.2), steps: 0 }),
    alarms = createCrowdAlarms({ steer: (_x, _z, want) => want }),
    here = { x: 0, z: 0, yaw: 0, speed: PACE, travel: 0, step: 1, aside: 0 };
  let last = NaN,
    fled = 0,
    most = 0;
  for (let frame = 0; frame < 60 * 40; frame++) {
    const now = frame * FRAME;
    Object.assign(here, { x: 0, z: PACE * now, yaw: 0, speed: PACE, travel: PACE * now, step: 1, aside: 0 });
    if (frame === 60) alarms.raise(0, PACE * now - 2, now, 4);
    if (alarms.flee(walker, here, now)) fled++;
    const strides = here.travel / walker.stride + walker.steps;
    if (frame) most = Math.max(most, Math.abs(strides - last));
    last = strides;
  }
  assert.ok(fled > 60 && fled < 60 * 30, 'they fled and came home: ' + fled + ' frames');
  assert.ok(Number.isNaN(walker.strode), 'and keep their own count of steps again');
  assert.ok(most < 0.06, 'the most their stride moves in a frame: ' + most.toFixed(3));
});
