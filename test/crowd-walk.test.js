import assert from 'node:assert/strict';
import test from 'node:test';
import { ballCradle, BALL_RADIUS } from '../geometry/props/ball-return.js';
import { bowlingSize } from '../geometry/props/bowling-lanes.js';
import { createBowlingGame } from '../motion/towns/bowling-game.js';
import { holdAt } from '../motion/crowds/crowd-hold.js';
import * as THREE from 'three';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { CROWD_CHEST } from '../geometry/people/crowd-weld.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { createCrowdPoser, crowdMotion } from '../motion/crowds/crowd-pose.js';
import { HIPS, SHANK, THIGH } from '../geometry/bodies/figure-bones.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { CROWD_POSE_WIDTH } from '../geometry/people/crowd-own.js';
import { crowdRig } from '../rendering/people/crowd-rig.js';
import { createFigureAssembler } from '../rendering/people/figure-skeleton.js';

const { buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({
  material: () => new THREE.MeshStandardMaterial({ vertexColors: true }),
});
const body = buildBody({ garb: 'tunic' }, 7, 1);
const fig = assembleFigure({ garb: 'tunic' }, 'human', { ...body, geo: geometryOf(body.parts) }, null);
const rig = crowdRig(fig),
  b = rig.bones;
const variant = { head: fig.head, lidA: fig.lidA, cloak: fig.cloak, rig, grip: null, clear: fig.armClear, firewood: false };
const row = new Float32Array(CROWD_POSE_WIDTH * 4);

// One walker's pose at a share of its stride: the left leg's knee and ankle height, the hips' height and roll, and so on.
function walkAt(poser, member, phase, speed = 1.3, kind = 'walker') {
  const motion = crowdMotion();
  motion.t = 3;
  motion.phase = phase;
  motion.speed = speed;
  motion.kind = kind;
  poser(member, variant, 0, motion, row);
  const hip = HIPS + b[0].position.y,
    thigh = b[6].rotation.x,
    knee = b[7].rotation.x;
  return {
    hip,
    knee,
    ankle: hip - THIGH * Math.cos(thigh) - SHANK * Math.cos(thigh + knee),
    list: b[0].rotation.z,
    shoulders: b[0].rotation.z + b[CROWD_CHEST].rotation.z,
    hipTurn: b[0].rotation.y,
    arm: b[2].rotation.x,
  };
}
const member = (ph = 0.7) => new CrowdFigure({ ph, s: 1, stride: 1.1 });

test("a crowd walker's knee gives as the heel takes the weight, the swing heel kicks up early and the foot passes low", () => {
  const poser = createCrowdPoser(),
    g = member(),
    at = phase => walkAt(poser, g, phase);
  assert.ok(at(0.14).knee > at(0.02).knee + 0.12, 'the knee bends as the heel takes the weight');
  assert.ok(at(0.3).knee < at(0.14).knee, 'and straightens again as the body passes over the foot');
  const kick = Math.max(at(0.65).ankle, at(0.68).ankle, at(0.7).ankle);
  assert.ok(at(0.82).ankle < kick - 0.08, 'the foot passes low under the body after the heel kicks up');
  assert.ok(at(0.3).hip > at(0.02).hip + 0.01, 'the hips ride highest over the bearing foot');
});

test("a crowd walker's hips drop on the side of the swinging leg while the shoulders stay level", () => {
  const poser = createCrowdPoser(),
    walk = walkAt(poser, member(), 0.3);
  assert.ok(Math.abs(walk.list) > 0.025, 'the hips list');
  assert.ok(Math.abs(walk.shoulders) < 0.4 * Math.abs(walk.list), 'the shoulders undo most of it');
});

test('no two of a crowd walk alike, and a people walks in the style its row gives it', () => {
  const kinds = createKindList();
  defineKind('people', 'soldier', { looks: ['soldier'], gait: 'march' }, { list: kinds });
  const poser = createCrowdPoser({ kinds });
  const arms = [0.2, 0.9, 1.7, 2.6, 3.3, 4.8].map(ph => walkAt(poser, member(ph), 0).arm);
  assert.ok(Math.max(...arms) - Math.min(...arms) > 0.04, 'members swing their arms differently: ' + arms.map(a => a.toFixed(2)));
  assert.equal(walkAt(poser, member(1.7), 0).arm, walkAt(poser, member(1.7), 0).arm, 'the same member walks the same each frame');
  const plain = walkAt(poser, member(), 0, 1.3, 'walker'),
    march = walkAt(poser, member(), 0, 1.3, 'soldier');
  assert.ok(march.arm > plain.arm * 1.1, 'a marcher swings the arms further');
  assert.ok(Math.abs(march.hipTurn) < Math.abs(plain.hipTurn), 'and holds the hips squarer');
});

test('a bowler takes the ball off the rails and the swinging hand lets go just over the foul line', () => {
  const poser = createCrowdPoser();
  for (const side of [-1, 1]) {
    const game = createBowlingGame({ lane: { x: 0, z: 0, side }, offset: -3.5 }),
      player = new CrowdFigure({ ...game.figures[0], stride: 1.4 }),
      motion = crowdMotion(),
      [x, y, z] = ballCradle(side > 0 ? 4 : 5),
      { axis } = bowlingSize();
    game.figures[0] = player;
    for (let i = 0; i <= 210; i++) {
      if (i) game.update(1 / 60);
      motion.t = i / 60;
      motion.speed = player.speed;
      motion.focus = player.role;
      motion.phase = (player.travel / player.stride) % 1;
      poser(player, variant, 0, motion, row);
      holdAt(player, { x: player.ax, y: 0, z: player.az, ry: player.dir, rx: 0, s: 1 }, true, i);
      const hand = player.held;
      assert.ok(hand.y > BALL_RADIUS);
      if (i === 0) assert.ok(Math.hypot(hand.x - x, hand.y - y, hand.z - z - 4.15) < 0.01);
      if (i === 210) assert.ok(Math.hypot(hand.x - side * axis, hand.y - BALL_RADIUS - 0.042, hand.z) < 0.025);
    }
  }
});
