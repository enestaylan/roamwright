import assert from 'node:assert/strict';
import test from 'node:test';
import { createFigureSeat } from '../motion/people/figure-seat.js';

// A slope falling away along +z (the way a figure of yaw 0 faces) by `fall` metres a metre.
const slope = fall => (x, z) => -fall * z;

test('a figure sitting on flat ground is neither lifted nor has its legs turned, at any size', () => {
  const seat = createFigureSeat();
  for (const size of [1, 1.6]) {
    const fit = seat.groundSeatFit(3, -2, 0.7, 0, size, {});
    assert.equal(fit.hipOffset, 0);
    assert.equal(fit.legsTurn, 0);
  }
});

test('on ground falling away before it, a sitter rises to the ground under its seat and its legs turn down to its heels', () => {
  const seat = createFigureSeat({ ground: slope(0.3) });
  const small = seat.groundSeatFit(0, 0, 0, 0, 1, {}),
    tall = seat.groundSeatFit(0, 0, 0, 0, 1.6, {});
  // the seat lies behind the origin, where the ground is higher: lifted by the same share of each figure's height
  assert.ok(small.hipOffset > 0.05 && Math.abs(small.hipOffset - tall.hipOffset) < 1e-9);
  // the legs turn down by the slope's own angle, whatever the size
  assert.ok(Math.abs(small.legsTurn - Math.atan(0.3)) < 1e-9 && Math.abs(tall.legsTurn - small.legsTurn) < 1e-9);
  // ground rising before it turns the legs up instead
  assert.ok(createFigureSeat({ ground: slope(-0.3) }).groundSeatFit(0, 0, 0, 0, 1, {}).legsTurn < 0);
});

test('a steep drop is limited: the seat never leaves the figure far below it, the legs never fold back', () => {
  const fit = createFigureSeat({ ground: slope(5) }).groundSeatFit(0, 0, 0, 0, 1, {});
  assert.ok(fit.hipOffset <= 0.3 && fit.legsTurn <= 0.6);
});

test('who sits with no floor behind or before them sits as on flat ground', () => {
  const fit = createFigureSeat({ ground: () => -Infinity }).groundSeatFit(0, 0, 0, 2, 1, {});
  assert.deepEqual(fit, { hipOffset: 0, legsTurn: 0 });
});
