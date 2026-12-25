// Who walks on a slope leans into it by and by: the head is not thrown as they set off, halt or meet a stone on the way.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { LOOK, people, pipeline, world } from './figure-stage.js';

const THROWN = 30, // metres a second squared, from where the movement score counts a head as thrown (tools/movement-score.cjs)
  FPS = 30,
  person = people();

/** The hardest the head is thrown against the hips on a walk of 4.2 m in 4.6 s, as a share of THROWN. */
function hardest(ground) {
  const { motion, clock } = pipeline({ ground }),
    a = person(LOOK, { seed: 0.4 }),
    dt = 1 / FPS,
    head = new Vector3(),
    hips = new Vector3();
  let last = null,
    speed = null,
    most = 0;
  for (let n = -FPS; n < 5.6 * FPS; n++) {
    if (n === 0) a.move = motion.newMove(a, -0.4, -4.2, 4.6);
    clock.t += dt;
    motion.travel(a, dt);
    motion.poseActor(a, 0, dt, clock.t);
    const now = world(a.head, head).clone().sub(world(a.root, hips)),
      goes = last && now.clone().sub(last).divideScalar(dt);
    if (n > 1 && speed) most = Math.max(most, goes.distanceTo(speed) / dt / THROWN);
    last = now;
    speed = goes;
  }
  a.group.removeFromParent();
  return most;
}

const WAYS = {
  'uphill': (x, z) => -0.57 * z,
  'downhill': (x, z) => 0.57 * z,
  'over a stone on a slope': (x, z) => -0.57 * x + (Math.abs(z + 2) < 0.3 ? 0.25 : 0),
}; // prettier-ignore

for (const [way, ground] of Object.entries(WAYS))
  test(`the head is not thrown on a walk ${way}`, () => {
    const most = hardest(ground);
    assert.ok(most < 0.6, `thrown at ${most.toFixed(2)} of the measure`);
  });
