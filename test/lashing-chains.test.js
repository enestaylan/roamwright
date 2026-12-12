import assert from 'node:assert/strict';
import test from 'node:test';
import { LASHING_CHAINS_DEFAULTS, createLashingChains, lashPhase, lashPoint } from '../rendering/lashing-chains.js';

test('lashPoint runs from the root to the reached tip, bowed only between its ends', () => {
  const from = [0, 100, 0],
    to = [0, 0, 40],
    side = [1, 0, 0],
    p = [0, 0, 0];
  assert.deepEqual(lashPoint(p, from, to, 1, 5, side, 0), [0, 100, 0]);
  lashPoint(p, from, to, 1, 5, side, 1);
  assert.ok(Math.abs(p[0]) < 1e-9 && Math.abs(p[1]) < 1e-9 && Math.abs(p[2] - 40) < 1e-9);
  lashPoint(p, from, to, 0.5, 0, side, 1);
  assert.deepEqual(p, [0, 50, 20]);
  lashPoint(p, from, to, 1, 5, side, 0.5);
  assert.ok(Math.abs(p[0] - 5) < 1e-9);
});

test('lashPhase falls, holds, rises and ends', () => {
  const timing = { drop: 1, hold: 1, rise: 2 };
  assert.equal(lashPhase(0, timing).reach, 0);
  assert.ok(lashPhase(0.5, timing).reach > 0.5); // eased: most of the way in the first half
  assert.deepEqual(lashPhase(1.5, timing), { reach: 1, swing: 0, done: false });
  const rising = lashPhase(3, timing);
  assert.ok(rising.reach > 0 && rising.reach < 1 && !rising.done);
  assert.equal(lashPhase(4.1, timing).done, true);
});

test('createLashingChains lands each strike once, refuses one past its chains, and draws nothing at rest', () => {
  const landed = [],
    chains = createLashingChains({ chains: 2, links: 8, linkLength: 4, onStrike: at => landed.push(at) });
  assert.equal(chains.mesh.count, 16);
  assert.ok(chains.strike([0, 60, 0], [0, 0, 10]));
  assert.ok(chains.strike([30, 60, 0], [30, 0, 10]));
  assert.equal(chains.strike([60, 60, 0], [60, 0, 10]), false);
  for (let t = 0; t <= 1; t += 0.05) chains.update(t);
  assert.equal(landed.length, 2);
  const { drop, hold, rise } = LASHING_CHAINS_DEFAULTS;
  chains.update(drop + hold + rise + 0.1);
  assert.equal(chains.busy(), 0);
  const m = chains.mesh.instanceMatrix.array;
  for (let i = 0; i < 16; i++) assert.equal(m[i * 16], 0); // every link scaled to nothing
  chains.dispose();
});
