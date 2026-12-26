import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { formationSlot, marchTiming, meleeOffset } from '../motion/troops/formation.js';

test('formationSlot breaks rigid grids deterministically without allocations', () => {
  const rngA = mulberry32(42);
  const rngB = mulberry32(42);
  const outA = { slotX: 0, slotZ: 0, rank: 0, file: 0, rankNorm: 0, edgeNorm: 0 };
  const outB = { slotX: 0, slotZ: 0, rank: 0, file: 0, rankNorm: 0, edgeNorm: 0 };

  const slots = [];
  for (let i = 0; i < 30; i++) {
    const ret = formationSlot(i, 30, 8, 1.2, 1.3, 0.35, rngA, outA);
    assert.equal(ret, outA);
    formationSlot(i, 30, 8, 1.2, 1.3, 0.35, rngB, outB);
    assert.deepEqual(outA, outB);
    slots.push({ ...outA });
  }

  // Front rank should stay roughly ahead of back ranks.
  const frontMeanZ = slots.slice(0, 8).reduce((s, p) => s + p.slotZ, 0) / 8;
  const backMeanZ = slots.slice(24, 30).reduce((s, p) => s + p.slotZ, 0) / 6;
  assert.ok(frontMeanZ > backMeanZ + 2.0, 'front rank leads rear rank');

  // Partial last rank (6 of 8) should be centred around x = 0 rather than pulled to the left edge.
  const lastRankMeanX = slots.slice(24, 30).reduce((s, p) => s + p.slotX, 0) / 6;
  assert.ok(Math.abs(lastRankMeanX) < 1.2, `partial last rank centred (got ${lastRankMeanX})`);

  // Files should not sit on identical x coordinates across ranks (broken chessboard grid).
  const columnSpread = Math.abs(slots[0].slotX - slots[8].slotX);
  assert.ok(columnSpread > 0.05, 'alternating ranks break strict vertical file alignment');
});

test('marchTiming staggers rear ranks after front ranks within commanded duration', () => {
  const front = { delay: 0, duration: 0 };
  const rear = { delay: 0, duration: 0 };

  marchTiming(0, 4, 10, 0.3, 7, 0.4, front);
  marchTiming(5, 0, 10, 0.3, 7, 0.4, rear);

  assert.ok(front.delay >= 0 && rear.delay > front.delay, 'rear flank steps off after front centre');
  assert.ok(rear.delay <= 7 * 0.26 + 1e-6, 'delay bounded to a fraction of march duration');
  assert.ok(front.duration > 0.2 && rear.duration > 0.2, 'durations remain positive');

  // Zero duration snaps immediately.
  marchTiming(3, 2, 10, 0.5, 0, 0.4, front);
  assert.equal(front.delay, 0);
  assert.equal(front.duration, 0);
});

test('meleeOffset closes front ranks further than rear ranks and varies pockets across the line', () => {
  const frontLeft = { along: 0, across: 0, sway: 0, speed: 0 };
  const frontRight = { along: 0, across: 0, sway: 0, speed: 0 };
  const rear = { along: 0, across: 0, sway: 0, speed: 0 };

  meleeOffset(6.5, 1.2, 0.5, 0.4, -12, 0, 1.1, 4.0, 1.2, frontLeft);
  meleeOffset(6.5, 1.2, 0.5, 0.4, 12, 0, 1.1, 4.0, 1.2, frontRight);
  meleeOffset(6.5, 1.2, 0.5, 0.4, -12, -8, 1.1, 4.0, 1.2, rear);

  assert.ok(frontLeft.along > rear.along + 0.5, 'front rank presses deeper into the scrimmage line than rear rank');
  assert.ok(Math.abs(frontLeft.along - frontRight.along) > 0.05, 'localized pocket waves desynchronize opposite flanks');
  assert.ok(Number.isFinite(frontLeft.speed) && frontLeft.speed >= 0, 'speed is finite and non-negative');

  // Low reach (e.g. archers holding a parapet or barricade line) scales knot loosening proportionally instead of wandering 1 m.
  const tight = { along: 0, across: 0, sway: 0, speed: 0 };
  const wide = { along: 0, across: 0, sway: 0, speed: 0 };
  meleeOffset(12, 1.2, 0.8, 0.4, 0, -2, 0.2, 10, 0, tight);
  meleeOffset(12, 1.2, 0.8, 0.4, 0, -2, 1.0, 10, 0, wide);
  assert.ok(Math.hypot(tight.along, tight.across) < 0.45, `low-reach offset stayed bounded (${tight.along}, ${tight.across})`);
  assert.ok(Math.hypot(tight.along, tight.across) < Math.hypot(wide.along, wide.across) * 0.35);
});
