// A turn on the spot is led by the head, then the chest, and the feet come last; it is stepped round, not spun.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, createFigurePose, figureActor, geometryOf } from '../index.js';
import { turnBetween } from '../motion/walking/figure-locomotion.js';

const DT = 1 / 60;
const LOOK = { garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' };
const { buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial() });
const geo = body => ({ ...body, geo: geometryOf(body.parts) });
const [far, near] = [geo(buildBody(LOOK, 7, 1)), geo(buildBody(LOOK, 7, 0))];
const q = new THREE.Quaternion(),
  v = new THREE.Vector3();
// the way a bone faces, as a yaw
const facing = o => (o.updateWorldMatrix(true, false), v.set(0, 0, 1).applyQuaternion(o.getWorldQuaternion(q)), Math.atan2(v.x, v.z));

test('a turn on the spot: the head goes first, the chest after it, the feet last, and it takes a step or two', () => {
  const clock = { t: 0 },
    motion = createFigurePose({ clock: () => clock.t, random: () => 0.5, ground: () => 0 });
  const a = figureActor(assembleFigure(LOOK, 'human', far, near), { look: LOOK, x: 0, z: 0, yaw: 0 });
  new THREE.Scene().add(a.group);
  const frame = () => {
    clock.t += DT;
    motion.travel(a, DT);
    motion.poseActor(a, 0, DT, clock.t);
  };
  for (let s = 0; s < 90; s++) frame();
  // where the head looks of itself as the figure stands, which the turn's lead goes beyond
  const looks = turnBetween(a.yaw, facing(a.head)),
    to = 2.6;
  motion.faceTo(a, to);
  let headFirst = 0,
    chestFirst = 0,
    took = 0;
  for (let s = 0; s < 240; s++) {
    frame();
    headFirst = Math.max(headFirst, turnBetween(a.yaw, facing(a.head)) - looks);
    chestFirst = Math.max(chestFirst, turnBetween(facing(a.pelvis), facing(a.chest)));
    if (!took && Math.abs(turnBetween(a.yaw, to)) < 0.01) took = (s + 1) * DT;
  }
  assert.ok(headFirst > 0.4, `the head goes ${headFirst} ahead into the turn`);
  assert.ok(chestFirst > 0.12 && chestFirst < headFirst, `the chest goes ${chestFirst} ahead of the hips, less than the head`);
  assert.ok(took > 0.9, `a half turn takes ${took} s, not a spin`);
  assert.ok(Math.abs(motion.motionOf(a).lead) < 0.01, 'the head comes back over the body once the turn is done');
});
