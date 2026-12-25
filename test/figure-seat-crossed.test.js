import assert from 'node:assert/strict';
import test from 'node:test';
import { Object3D, Vector3 } from 'three';
import { createFigureSeat } from '../motion/people/figure-seat.js';
import { POSE_THIGH_L, POSE_THIGH_R } from '../motion/bodies/figure-pose-table.js';

// Turns one leg as the rig does (XYZ order, the knee bending about the shin's x) and gives its knee and ankle.
function legEnds(leg, hipX) {
  const thigh = new Object3D(),
    shin = new Object3D(),
    ankle = new Object3D();
  thigh.position.set(hipX, 0, 0);
  thigh.rotation.set(leg.x, leg.y, leg.z);
  shin.position.set(0, -0.46, 0);
  shin.rotation.x = leg.knee;
  ankle.position.set(0, -0.389, 0);
  thigh.add(shin);
  shin.add(ankle);
  thigh.updateMatrixWorld(true);
  return [new Vector3().setFromMatrixPosition(shin.matrixWorld), new Vector3().setFromMatrixPosition(ankle.matrixWorld)];
}

test('a cross-legged sitter folds its knees out over the seat and crosses its shins before it', () => {
  const seat = createFigureSeat();
  for (const seed of [0.2, 0.8]) {
    const a = { seed };
    const [kneeL, ankleL] = legEnds(seat.crossedLeg(a, true), -0.1),
      [kneeR, ankleR] = legEnds(seat.crossedLeg(a, false), 0.1);
    // the knees out to either side and forward, about level with the hips, on the seat's height
    assert.ok(kneeL.x < -0.3 && kneeR.x > 0.3 && kneeL.z > 0.3 && kneeR.z > 0.3);
    assert.ok(Math.abs(kneeL.y) < 0.05 && Math.abs(kneeR.y) < 0.05);
    // the ankles meet before the hips, one shin in front of the other by its thickness
    assert.ok(Math.abs(ankleL.x) < 0.05 && Math.abs(ankleR.x) < 0.05);
    assert.ok(Math.abs(ankleL.z - ankleR.z) > 0.08);
    // one sitter's left shin is in front, another's the right
    assert.equal(ankleL.z > ankleR.z, seed < 0.5);
    // the knees fold the shins back past square, and the feet point along them
    assert.ok(seat.crossedLeg(a, true).knee > 2 && seat.crossedLeg(a, false).foot === 1);
  }
});

test('a cross-legged seat holds the thighs about level and the knees at their crossed bend', () => {
  const seat = createFigureSeat();
  const a = { seed: 0.3, seat: { y: 0, cross: true }, joints: new Array(8).fill(0), seated: 1, pose: 'sit' };
  const target = seat.seatTarget(a, { stance: new Array(9).fill(0), size: 1, easeK: 1, still: true }, 0);
  // the stance has no lean, so each thigh's rise is the crossed seat's own
  assert.ok(Math.abs(target[POSE_THIGH_L] + (Math.PI / 2 - 0.05)) < 1e-9 && target[POSE_THIGH_R] === target[POSE_THIGH_L]);
  assert.equal(a.joints[0], seat.crossedLeg(a, true).knee);
  assert.equal(a.joints[1], seat.crossedLeg(a, false).knee);
});
