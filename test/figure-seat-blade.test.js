// A seated figure's drawn blade held point down: its fist stays on the hilt through talk and an act, and both fists can hold it.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, createFigurePose, figureActor, geometryOf } from '../index.js';

const DT = 1 / 60;
const LOOK = { garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short', item: 'sword' };
const { kit, buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial(), holds: kit.holds });
const stage = new THREE.Scene();
const geo = body => ({ ...body, geo: geometryOf(body.parts) });
const [far, near] = [geo(buildBody(LOOK, 7, 1)), geo(buildBody(LOOK, 7, 0))];
function seated(seat, x) {
  const a = figureActor(assembleFigure(LOOK, 'human', far, near), { look: LOOK, x, z: 0 });
  a.group.position.set(a.x, 0, a.z);
  stage.add(a.group);
  a.pose = 'sit';
  a.seat = seat;
  return a;
}
const clock = { t: 0 },
  motion = createFigurePose({ clock: () => clock.t, random: () => 0.5 });
function play(a, seconds) {
  for (let s = 0; s < Math.round(seconds / DT); s++) {
    clock.t += DT;
    motion.travel(a, DT);
    motion.poseActor(a, 0, DT, clock.t);
    motion.applyActorLinks(DT);
  }
}
const world = o => (o.updateWorldMatrix(true, false), new THREE.Vector3().setFromMatrixPosition(o.matrixWorld));
// where the blade points from the fist (a held blade runs out of the fist along its bone's z), and the head's height
const bladeOf = a => new THREE.Vector3(0, 0, 1).applyQuaternion(a.itemR.getWorldQuaternion(new THREE.Quaternion()));

test('talking and flinching on a seat, the fist stays on the hilt and the blade point down, never raised across the face', () => {
  const a = seated({ y: 0.59, blade: true }, 0);
  play(a, 3);
  const rest = world(a.handR);
  a.pose = 'sittalk';
  play(a, 2);
  assert.ok(world(a.handR).distanceTo(rest) < 0.05, `talking, the fist stays by the knee: ${world(a.handR).distanceTo(rest)}`);
  for (const act of ['flinch', 'shake', 'recoil']) {
    assert.ok(motion.startAct(a, act));
    for (let i = 0; i < 40; i++) {
      play(a, 0.02);
      const fist = world(a.handR);
      assert.ok(fist.y < world(a.head).y - 0.4, `${act}: the fist below the face (${fist.y.toFixed(2)})`);
      assert.ok(bladeOf(a).y < -0.5, `${act}: the blade still points down (${bladeOf(a).y.toFixed(2)})`);
    }
    play(a, 2);
  }
});

test('a seat whose blade is held in both fists has the left fist on the hilt over the right, point down between the feet', () => {
  const a = seated({ y: 0.59, blade: 'both' }, 3);
  play(a, 3);
  const right = world(a.handR),
    left = world(a.handL),
    middle = (world(a.shinL).x + world(a.shinR).x) / 2;
  assert.ok(left.distanceTo(right) < 0.16, `the fists together on the hilt: ${left.distanceTo(right).toFixed(3)}`);
  assert.ok(left.y > right.y + 0.03, `the left fist over the right: ${(left.y - right.y).toFixed(3)}`);
  assert.ok(Math.abs(right.x - middle) < 0.08, `the hilt between the knees: ${(right.x - middle).toFixed(3)}`);
  const blade = bladeOf(a);
  assert.ok(blade.y < -0.6 && Math.abs(blade.x) < 0.25, `point down, plumb across the body: ${blade.toArray().map(v => v.toFixed(2))}`);
  assert.ok(world(a.itemR).addScaledVector(blade, 0.9).y < 0.25, 'the point near the floor');
  a.seat = { y: 0.59, blade: true };
  play(a, 2);
  assert.ok(world(a.handR).x - world(a.shinR).x > 0.06, 'let go with the left, the right fist goes back beside the knee');
  assert.ok(Math.abs(bladeOf(a).x) < 0.2 && a.itemR.rotation.y === 0 && a.itemR.rotation.z === 0, 'the blade plumb in it again');
});
