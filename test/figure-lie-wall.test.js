import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, createFigurePose, figureActor, geometryOf } from '../index.js';

// A body posed dead beside a step in the ground (a wall) is laid where there is room for it, not up the step's face.
const DT = 1 / 60;
const LOOK = { garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' };
const material = new THREE.MeshStandardMaterial();
const { kit, buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({ material, holds: kit.holds });
const geo = body => ({ ...body, geo: geometryOf(body.parts) });
const [far, near] = [geo(buildBody(LOOK, 7, 1)), geo(buildBody(LOOK, 7, 0))];
const stage = new THREE.Scene();
function person(look, at) {
  const a = figureActor(assembleFigure(look, 'human', far, near), { look, ...at });
  a.group.position.set(a.x, 0, a.z);
  stage.add(a.group);
  return a;
}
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

test('a body that goes down a metre from a wall lies flat, falling where there is room', () => {
  // the top of a wall three metres up, a metre behind where the person stands: they face +z, so their head would fall back into it
  const { clock, motion } = pipeline({ ground: (x, z) => (z <= -1 ? 3 : 0) }),
    a = person(LOOK, { x: 0, z: 0 });
  a.pose = 'dead';
  play(motion, [a], 4, clock);
  assert.equal(a.fall, -1, 'fell away from the wall');
  const head = world(a.head);
  assert.ok(head.y < 0.45, `lying: the head at ${head.y}`);
  assert.ok(head.z > -0.9, `clear of the wall: the head at z ${head.z}`);
  // with a wall within reach on both sides it keeps the side it was given and lies as flat as the ground allows
  const narrow = pipeline({ ground: (x, z) => (Math.abs(z) >= 0.8 ? 3 : 0) }),
    b = person(LOOK, { x: 3, z: 0 });
  b.pose = 'dead';
  play(narrow.motion, [b], 4, narrow.clock);
  assert.equal(b.fall, 1);
  assert.ok(world(b.head).y < 0.45, `lying between walls: the head at ${world(b.head).y}`);
  // and away from any wall a body falls as it is told
  const open = pipeline(),
    c = person(LOOK, { x: 6, z: 0 });
  c.pose = 'dead';
  play(open.motion, [c], 4, open.clock);
  assert.equal(c.fall, 1);
});
