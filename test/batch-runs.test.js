import assert from 'node:assert/strict';
import test from 'node:test';
import { BatchRuns } from '../rendering/batches/batch-runs.js';

test('runs take the first gap that fits and retain its unused tail', () => {
  const runs = new BatchRuns();
  assert.equal(runs.claim(8), 0);
  assert.equal(runs.claim(6), 8);
  assert.equal(runs.claim(4), 14);
  runs.release(8, 6);
  runs.release(0, 4);
  assert.equal(runs.claim(3), 0);
  assert.deepEqual(runs.gaps, [
    [3, 1],
    [8, 6],
  ]);
  assert.equal(runs.claim(5), 8);
  assert.deepEqual(runs.gaps, [
    [3, 1],
    [13, 1],
  ]);
  assert.equal(runs.claim(2), 18);
  assert.equal(runs.end, 20);
});

test('released neighbours coalesce in order and shrink the tail', () => {
  const runs = new BatchRuns(24);
  runs.release(0, 4);
  runs.release(8, 4);
  runs.release(4, 4);
  assert.deepEqual(runs.gaps, [[0, 12]]);
  runs.release(20, 4);
  runs.release(16, 4);
  runs.release(12, 4);
  assert.equal(runs.end, 0);
  assert.deepEqual(runs.gaps, []);
});
