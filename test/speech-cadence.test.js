import assert from 'node:assert/strict';
import test from 'node:test';
import { solveCrawlSlope, solveRecumbentSlope } from '../motion/people/biped-lie-ground.js';
import { solveGarmentDrape, solveListenerPosture } from '../motion/people/biped-posture.js';
import { compileSpeechCadence, createSpeechSchedule, sampleSpeechCadence } from '../motion/people/speech-cadence.js';

const LYING = { x: 0, z: 0, yaw: 0, fall: 1 },
  UPRIGHT = { seated: 0, kneeling: 0, lie: 0, fall: 1, go: 0, robe: false },
  CALM = { threatAge: -1, threatYaw: 0, threat: 0 };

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
    sampleSpeechCadence(t, 0.3, line, sample);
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
  const line = 'Map, pack, boom.';
  const firstEnd = compileSpeechCadence(line, createSpeechSchedule(32)).ends[0];
  const boundary = sampleSpeechCadence(firstEnd - 0.002, 0.5, line, {});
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

test('solveListenerPosture turns torso 0.28..0.42 of gaze yaw, and recoils on threats', () => {
  const standing = solveListenerPosture({ headYaw: 0.6, seed: 0.5 }, 'standing', CALM, {});
  const ratioStand = standing.trunkTwist / 0.6;
  assert.ok(ratioStand >= 0.28 && ratioStand <= 0.42);

  const seated = solveListenerPosture({ headYaw: -0.5, seed: 0.2 }, 'seated', CALM, {});
  const ratioSeat = seated.trunkTwist / -0.5;
  assert.ok(ratioSeat >= 0.28 && ratioSeat <= 0.42);

  const threatened = solveListenerPosture({ headYaw: 0.2, seed: 0.4 }, 'standing', { threatAge: 0.1, threatYaw: 0.35, threat: 1 }, {});
  assert.ok(threatened.shoulderShrug > 0.25);
  const justNoticed = solveListenerPosture({ headYaw: 0.2, seed: 0.4 }, 'guard', { threatAge: 1 / 30, threatYaw: 0.35, threat: 1 }, {});
  assert.ok(justNoticed.shoulderShrug < 0.08, 'a nearby blow starts to lift the shoulders over several frames');
  assert.ok(threatened.trunkLean < -0.05);
  assert.ok(threatened.browRaise > 0.2);
});

test('solveRecumbentSlope, solveCrawlSlope, and solveGarmentDrape conform to slopes and clear seats', () => {
  const curved = solveRecumbentSlope((x, z) => 0.15 * z * z - 0.2 * z + 0.12 * x, LYING, 1.7, 0.35, {});
  assert.ok(curved.pitch > 0.1);
  assert.ok(curved.roll < -0.05);
  assert.notEqual(curved.chestPitch, 0);
  assert.notEqual(curved.headPitch, 0);

  const crawl = solveCrawlSlope((x, z) => 0.3 * z + 0.15 * x, LYING, 0.85, 0.3, {});
  assert.ok(crawl.pitch > 0.2);
  assert.ok(crawl.roll > 0.1);

  const seatedDrape = solveGarmentDrape({ ...UPRIGHT, seated: 1, robe: true }, {});
  const supineDrape = solveGarmentDrape({ ...UPRIGHT, lie: 1, robe: true }, {});
  assert.ok(seatedDrape.cloakLowPitch > 0.5);
  assert.ok(seatedDrape.skirtRearPitch > 0.5);
  assert.ok(seatedDrape.capeSpread > 0.1);
  assert.ok(supineDrape.capeSpread > seatedDrape.capeSpread);
  assert.ok(supineDrape.skirtRearPitch === 0);
  assert.ok(supineDrape.cloakPitch < 0.03);
});

test('a crawler over a gap in the floor keeps a pose of numbers, level with the ground it still has', () => {
  const floor = (x, z) => (z > 0.1 && z < 0.4 ? -Infinity : z <= 0.1 ? 1 : 1.05);
  for (let z = -1; z < 1.5; z += 0.02) {
    const { pitch, roll, hipOffset } = solveCrawlSlope(floor, { ...LYING, z }, 0.85, 0.3, {});
    assert.ok([pitch, roll, hipOffset].every(Number.isFinite), `numbers at ${z}`);
    assert.ok(Math.abs(hipOffset) <= 0.051 && Math.abs(pitch) < 0.1, `level at ${z}`);
  }
  assert.deepEqual(
    solveCrawlSlope(() => -Infinity, LYING, 0.85, 0.3, {}),
    { pitch: 0, roll: 0, hipOffset: 0 },
  );
});
