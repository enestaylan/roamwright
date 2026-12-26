// The act of one who halts others: an arm raised, the open palm to them, held and let down.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { haltAct } from '../motion/people/define-act.js';
import { FIGURE_ACTS, startAct } from '../motion/people/figure-acts.js';
import { people, pipeline, play, world } from './figure-stage.js';

const person = people();

/** Where one of somebody's hands is, which way its fingers and its palm look, so long after they began. */
function handAfter(seconds, act = FIGURE_ACTS.halt, side = 'R') {
  const { clock, motion } = pipeline(),
    body = person();
  play(motion, [body], 1, clock);
  startAct(body, 'tried', 0, { tried: act });
  play(motion, [body], seconds, clock);
  const hand = body[`hand${side}`],
    way = (x, y, z) => new Vector3(x, y, z).transformDirection(hand.matrixWorld);
  return { at: world(hand), fingers: way(0, -1, 0), palm: way(side === 'R' ? -1 : 1, 0, 0), body };
}

test('the open palm stands before the chest, its face to the front, and is let down again', () => {
  const { at, fingers, palm, body } = handAfter(1.2),
    shoulder = world(body.armR);
  assert.ok(fingers.y > 0.8, `the fingers point up: ${fingers.y}`);
  assert.ok(palm.z > 0.75, `the palm looks to the front: ${palm.toArray()}`);
  assert.ok(at.z - shoulder.z > 0.25, `it is ${at.z - shoulder.z} m before the shoulder`);
  assert.ok(Math.abs(at.y - shoulder.y) < 0.25, `and ${at.y - shoulder.y} m over it`);
  assert.ok(world(body.handL).y < shoulder.y - 0.3, 'the other arm stays down');
  assert.ok(handAfter(FIGURE_ACTS.halt.seconds + 0.8).at.y < shoulder.y - 0.3);
});

test('it is held higher, longer and with the other hand as it is told', () => {
  const low = handAfter(1.2).at,
    act = haltAct({ seconds: 6, left: true, high: 1 }),
    { at, palm } = handAfter(5, act, 'L');
  assert.ok(at.y > low.y + 0.25, `${at.y} over ${low.y}`);
  assert.ok(palm.z > 0.6, `the palm looks to the front: ${palm.toArray()}`);
  assert.equal(act.left, 1);
  assert.equal(act.right, 0);
});
