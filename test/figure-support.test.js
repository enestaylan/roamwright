import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, createFigurePose, figureActor, geometryOf } from '../index.js';
import { setFigurePose } from '../motion/bodies/figure-support.js';
import { createFigureContact } from '../motion/people/figure-contact.js';
import { stanceOf, FIGURE_POSES, POSE_TRUNK } from '../motion/bodies/figure-pose-table.js';

const DT = 1 / 60;
const LOOK = { garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' };
const { buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial() });
const geo = body => ({ ...body, geo: geometryOf(body.parts) });
const [far, near] = [geo(buildBody(LOOK, 7, 1)), geo(buildBody(LOOK, 7, 0))];

function rig(slope = 0) {
  let t = 0;
  const motion = createFigurePose({ clock: () => t, random: () => 0.5, ground: (_x, z) => slope * z });
  const actor = figureActor(assembleFigure(LOOK, 'human', far, near), { look: LOOK, x: 0, z: 0, yaw: 0 });
  new THREE.Scene().add(actor.group);
  function play(frames) {
    for (let i = 0; i < frames; i++) {
      t += DT;
      motion.travel(actor, DT);
      motion.poseActor(actor, 0, DT, t);
    }
  }
  return { motion, actor, play };
}

test('a reach bends at the waist without levering the foot off its support', () => {
  for (const slope of [0, 0.12, -0.12]) {
    const { motion, actor: a, play } = rig(slope);
    setFigurePose(a, 'kneel');
    play(120);
    const at = new THREE.Vector3();
    const height = () => {
      a.toesL.getWorldPosition(at);
      return at.y - at.z * slope;
    };
    const rest = height();
    assert.ok(Math.abs(rest) < 0.065, rest);
    motion.startAct(a, 'reachDown');
    for (let i = 0; i < 60; i++) {
      play(1);
      if (i === 26) {
        a.handR.getWorldPosition(at);
        assert.ok(at.y < 0.22 && at.y > slope * at.z && at.z > 0.5, 'the hand reaches low in front of the planted knee');
      }
      assert.ok(Math.abs(height() - rest) < 0.025, height() - rest);
    }
    setFigurePose(a, 'talk');
    play(70);
    setFigurePose(a, 'reach');
    play(70);
    assert.ok(Math.abs(height() - rest) < 0.025);
    setFigurePose(a, 'carry', 'rise');
    play(100);
    assert.ok(a.pelvis.getWorldPosition(at).y > 0.7);
  }
});

test('chained tasks preserve support but release on travel and explicit rises', () => {
  const { motion, actor: a } = rig();
  for (const base of ['kneel', 'crouch', 'sit', 'lie', 'prone']) {
    setFigurePose(a, base);
    for (const task of ['talk', 'point', 'reach']) {
      setFigurePose(a, task);
      assert.equal(a.support, base);
      assert.deepEqual(stanceOf(a).slice(POSE_TRUNK), FIGURE_POSES[base].slice(POSE_TRUNK));
      assert.deepEqual(stanceOf(a).slice(0, POSE_TRUNK), FIGURE_POSES[task].slice(0, POSE_TRUNK));
    }
    setFigurePose(a, 'idle');
    assert.equal(a.support, null);
  }
  setFigurePose(a, 'kneel');
  setFigurePose(a, 'guard');
  motion.newMove(a, 0, 2, 2);
  assert.equal(a.support, null);
  assert.equal(a.pose, 'guard');
});

test('contact waits for arrival and a supported target takes a blow in place', () => {
  const { motion, actor: a, play } = rig();
  const b = rig().actor;
  const perform = createFigureContact({
    turnActor: (c, yaw) => {
      c.turn = yaw;
    },
    actorMoveTo: (c, ...args) => {
      c.move = motion.newMove(c, ...args);
    },
    startAct: motion.startAct,
  });
  b.z = -0.1;
  a.move = motion.newMove(a, 0, 2, 2);
  const walk = a.move;
  assert.ok(perform(b, 'punch', a));
  assert.equal(a.move, walk);
  assert.equal(b.act.t, -2);
  assert.equal(a.act.t, -2.36);
  play(122);
  assert.equal(a.move.back, true);
  play(60);
  assert.ok(a.z > 2.3);
  setFigurePose(a, 'kneel');
  setFigurePose(a, 'talk');
  perform(b, 'punch', a);
  assert.equal(a.move, null);
});

test('one told to lie curled up draws the knees and the hands in, on the side and on the ground', () => {
  for (const seed of [0.2, 0.8]) {
    const { actor, play } = rig(),
      at = bone => new THREE.Vector3().setFromMatrixPosition((bone.updateWorldMatrix(true, false), bone).matrixWorld);
    actor.seed = seed;
    setFigurePose(actor, 'lie', 'awake');
    play(120);
    const flat = at(actor.shinL).distanceTo(at(actor.chest));
    setFigurePose(actor, 'lie', 'curled');
    let most = 0,
      before = at(actor.shinL);
    for (let i = 0; i < 150; i++) {
      play(1);
      const now = at(actor.shinL);
      most = Math.max(most, now.distanceTo(before));
      before = now;
    }
    assert.ok(most < 0.04, `the knee goes ${most} m in a frame`);
    for (const knee of [actor.shinL, actor.shinR]) assert.ok(at(knee).distanceTo(at(actor.chest)) < flat - 0.08);
    for (const hand of [actor.handL, actor.handR]) assert.ok(at(hand).distanceTo(at(actor.head)) < 0.42, 'the hands are under the chin');
    assert.ok(Math.abs(at(actor.armL).y - at(actor.armR).y) > 0.3, 'one shoulder lies over the other');
    for (const part of [actor.head, actor.foreL, actor.foreR, actor.handL, actor.handR, actor.shinL, actor.shinR, actor.toesL, actor.toesR])
      assert.ok(at(part).y > 0 && at(part).y < 0.56, `at ${at(part).y} m`);
    setFigurePose(actor, 'lie', 'awake');
    play(150);
    assert.equal(actor.curl, 0);
  }
});
