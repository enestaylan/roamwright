import assert from 'node:assert/strict';
import test from 'node:test';
import { solveCrawlSlope, solveRecumbentSlope } from '../motion/biped-lie-ground.js';
import { solveGarmentDrape, solveListenerPosture } from '../motion/biped-posture.js';
import { compileSpeechCadence, createSpeechSchedule, sampleSpeechCadence } from '../motion/speech-cadence.js';

test('compileSpeechCadence distinguishes open, wide, and rounded vowels with clause pauses', () => {
  const schedule = createSpeechSchedule(64);
  const line = 'Father, see how the moon moves! Wait.';
  compileSpeechCadence(line, schedule);

  assert.ok(schedule.count >= 8);
  assert.ok(schedule.totalDuration > 1.5);

  let sawOpen = false,
    sawWide = false,
    sawRound = false,
    sawPause = false;
  const sample = {};
  for (let t = 0; t < schedule.totalDuration; t += 0.03) {
    sampleSpeechCadence(t, 0.3, schedule, sample);
    if (sample.jawOpen > 0.72 && sample.lipRound < 0.25) sawOpen = true;
    if (sample.lipWidth > 0.55) sawWide = true;
    if (sample.lipRound > 0.65 && sample.lipWidth < -0.2) sawRound = true;
    if (sample.speaking === 0 && sample.jawOpen === 0) sawPause = true;
  }

  assert.ok(sawOpen, 'expected open vowel peak');
  assert.ok(sawWide, 'expected spread vowel width');
  assert.ok(sawRound, 'expected rounded vowel lip protrusion');
  assert.ok(sawPause, 'expected silent clause or sentence pause');
});

test('sampleSpeechCadence closes bilabials and synthesizes natural phrase pauses without text', () => {
  const schedule = compileSpeechCadence('Map, pack, boom.', createSpeechSchedule(32));
  const firstEnd = schedule.ends[0];
  const boundary = sampleSpeechCadence(firstEnd - 0.002, 0.5, schedule, {});
  assert.ok(boundary.jawOpen < 0.05, 'expected bilabial closure near syllable end');

  let activeSamples = 0,
    pauseSamples = 0;
  const fallback = {};
  for (let t = 0; t < 4.0; t += 0.05) {
    sampleSpeechCadence(t, 0.42, null, fallback);
    if (fallback.speaking > 0) activeSamples++;
    else pauseSamples++;
  }
  assert.ok(activeSamples > 30);
  assert.ok(pauseSamples >= 6, 'expected natural breathing pauses in seeded fallback');
});

test('solveListenerPosture turns torso 0.28..0.42 of gaze yaw, nods on handoffs, and recoils on threats', () => {
  const standing = solveListenerPosture(0.6, 0.5, 'standing', -1, -1, 0, {});
  const ratioStand = standing.trunkTwist / 0.6;
  assert.ok(ratioStand >= 0.28 && ratioStand <= 0.42);

  const seated = solveListenerPosture(-0.5, 0.2, 'seated', 0.28, -1, 0, {});
  const ratioSeat = seated.trunkTwist / -0.5;
  assert.ok(ratioSeat >= 0.28 && ratioSeat <= 0.42);
  assert.ok(seated.headNod > 0.02, 'expected subtle listener acknowledgment nod after handoff');

  const threatened = solveListenerPosture(0.2, 0.4, 'standing', -1, 0.1, 0.35, {});
  assert.ok(threatened.shoulderShrug > 0.25);
  assert.ok(threatened.trunkLean < -0.05);
  assert.ok(threatened.browRaise > 0.2);
});

test('solveRecumbentSlope, solveCrawlSlope, and solveGarmentDrape conform to slopes and clear seats', () => {
  const curved = solveRecumbentSlope((x, z) => 0.15 * z * z - 0.2 * z + 0.12 * x, 0, 0, 0, 1, 1.7, 0.35, {});
  assert.ok(curved.pitch > 0.1);
  assert.ok(curved.roll < -0.05);
  assert.notEqual(curved.chestPitch, 0);
  assert.notEqual(curved.headPitch, 0);

  const crawl = solveCrawlSlope((x, z) => 0.3 * z + 0.15 * x, 0, 0, 0, 0.85, 0.3, {});
  assert.ok(crawl.pitch > 0.2);
  assert.ok(crawl.roll > 0.1);

  const seatedDrape = solveGarmentDrape(1, 0, 0, 1, 0, true, {});
  const supineDrape = solveGarmentDrape(0, 0, 1, 1, 0, true, {});
  assert.ok(seatedDrape.cloakLowPitch > 0.5);
  assert.ok(seatedDrape.skirtRearPitch > 0.5);
  assert.ok(seatedDrape.capeSpread > 0.1);
  assert.ok(supineDrape.capeSpread > seatedDrape.capeSpread);
  assert.ok(supineDrape.skirtRearPitch === 0);
  assert.ok(supineDrape.cloakPitch < 0.03);
});
