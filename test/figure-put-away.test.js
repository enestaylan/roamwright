// A thing carried in the hand, slung on the back, laid down, taken up and let fall: never in a frame, and never left in the air.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { geometryOf } from '../index.js';
import { ITEM_R } from '../geometry/bodies/figure-bones.js';
import { DT, LOOK, buildBody, people, pipeline, play, world } from './figure-stage.js';

const person = people(),
  bearer = item => person({ ...LOOK, item });

/** Plays the figure frame by frame and gives the farthest its thing went against the hand's own speed in one of them. */
function farthest(motion, clock, a, seconds) {
  let last = world(a.itemR),
    most = 0;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    play(motion, [a], DT, clock);
    const now = world(a.itemR);
    most = Math.max(most, now.distanceTo(last));
    last = now;
  }
  return most;
}

for (const item of ['crossbow', 'staff', 'cane', 'spear'])
  test(`a ${item} is slung on the back and drawn from there`, () => {
    const { motion, clock } = pipeline(),
      a = bearer(item);
    play(motion, [a], 1, clock);
    const held = a.itemR.position.clone();
    motion.startAct(a, 'sheathe');
    const went = farthest(motion, clock, a, 2);
    assert.ok(went < 0.16, `it went ${went} m in a frame`);
    const onBack = a.chest.worldToLocal(world(a.itemR));
    assert.ok(onBack.z < -0.12, `behind the back: ${onBack.z}`);
    // it stays there while its bearer walks
    a.move = motion.newMove(a, 0, 4, 3);
    play(motion, [a], 2, clock);
    assert.ok(a.chest.worldToLocal(world(a.itemR)).distanceTo(onBack) < 1e-6);
    motion.startAct(a, 'draw');
    play(motion, [a], 2.5, clock);
    assert.ok(a.itemR.position.distanceTo(held) < 1e-9, 'in the hand as it was');
    assert.equal(a.away, null);
  });

for (const item of ['crossbow', 'staff', 'cane', 'spear', 'mug', 'pipe'])
  test(`the shape of a ${item} goes with the bone that is put away or taken`, () => {
    for (const lod of [0, 1]) {
      const geo = geometryOf(buildBody({ ...LOOK, item }, 7, lod).parts),
        bones = geo.attributes.skinIndex,
        held = Array.from({ length: bones.count }, (_, i) => bones.getX(i)).filter(bone => bone === ITEM_R).length;
      assert.ok(held > 20, `${held} corners at detail ${lod}`);
    }
  });

test('a thing laid down lies on the ground where it was put, and is taken up from there', () => {
  const { motion, clock } = pipeline({ ground: () => 2 }),
    a = bearer('crossbow');
  play(motion, [a], 1, clock);
  motion.startAct(a, 'putDown');
  assert.ok(farthest(motion, clock, a, 2.2) < 0.16);
  const lies = world(a.itemR);
  assert.ok(Math.abs(lies.y - 2.03) < 0.01, `it lies at ${lies.y}`);
  a.move = motion.newMove(a, 0, 3, 2);
  play(motion, [a], 2.5, clock);
  assert.ok(world(a.itemR).distanceTo(lies) < 1e-9);
  motion.startAct(a, 'pickUp');
  play(motion, [a], 2.5, clock);
  assert.equal(a.away, null);
});

test('a thing let go of falls faster and faster and lies flat', () => {
  const { motion, clock } = pipeline(),
    a = bearer('staff');
  play(motion, [a], 1, clock);
  motion.startAct(a, 'letFall');
  const heights = [];
  for (let i = 0; i < 60; i++) {
    play(motion, [a], DT, clock);
    heights.push(world(a.itemR).y);
  }
  const falls = heights.slice(1).map((y, i) => heights[i] - y),
    lands = heights.findIndex(y => y < 0.031);
  assert.ok(Math.max(...falls) < 0.12, `${Math.max(...falls)} m in a frame`);
  assert.ok(falls[lands - 3] > 2 * falls[lands - 20], 'it gathers speed');
  assert.ok(Math.abs(heights.at(-1) - 0.03) < 1e-6);
  assert.ok(Math.abs(new THREE.Vector3(0, 0, 1).applyQuaternion(a.itemR.quaternion).y) < 1e-6);
});

test('what a dying hand lets go of falls beside the body', () => {
  const { motion, clock } = pipeline(),
    a = bearer('crossbow');
  play(motion, [a], 1, clock);
  a.pose = 'dead';
  assert.ok(farthest(motion, clock, a, 2) < 0.2);
  assert.ok(world(a.itemR).y < 0.1);
  a.pose = 'idle';
  play(motion, [a], 1, clock);
  assert.equal(a.drop, null);
});
