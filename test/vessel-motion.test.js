import assert from 'node:assert/strict';
import test from 'node:test';
import { Euler, Vector3 } from 'three';
import { solveVesselMotion, vesselDeckHeight } from '../motion/vessel-motion.js';

test('solveVesselMotion reuses output record and matches Euler deck displacement', () => {
  const record = {};
  const returned = solveVesselMotion(7.2, { rollAmplitude: 0.04, pitchAmplitude: 0.025, heaveAmplitude: 0.22, windHeel: 0.03 }, record);
  assert.equal(returned, record);
  assert.ok(Number.isFinite(record.roll) && Number.isFinite(record.pitch) && Number.isFinite(record.heave));

  const point = new Vector3(2.4, 1.8, -6.5).applyEuler(new Euler(record.pitch, 0, record.roll, 'XYZ'));
  const approxY = vesselDeckHeight(1.8, 2.4, -6.5, record);
  assert.ok(Math.abs(point.y + record.heave - approxY) < 0.02);
});
