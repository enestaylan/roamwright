/**
 * Every pose a flock of a kind takes, worked out once and laid out in rows, twelve numbers to a bone (three rows of a matrix), for the graphics card to read and mix between two of
 * them (rendering/animals/bird-flock.js). A row is asked for by a number, and one between two rows is a mixture of both.
 *
 * ```js
 * const rows = birdRows(birdFrame(birdKind('raven'))); // twelve numbers to a bone, for a texture
 * ```
 *
 * @level place
 * @need hundreds of birds that each flap, soar or sit on their own
 * @module
 */

import { BIRD_BONES } from '../../geometry/animals/bird-frame.js';
import { flapPose, glidePose, landPose, lookPose, peckPose, preenPose, risePose, walkPose } from './bird-gaits.js';
import { POSE, poseBird } from './bird-pose.js';

const FLAP = 24,
  LAND = 28,
  RISE = 28,
  WALK = 16;

/** Where each row begins; `flap` and `walk` come round again to their first after `flaps` and `walks` rows. */
export const ROW = Object.freeze({
  flap: 0,
  flaps: FLAP,
  glide: FLAP + 1, // drawn in
  soar: FLAP + 2, // at full stretch
  rise: FLAP + 3,
  rises: RISE,
  land: FLAP + RISE + 4,
  lands: LAND,
  walk: FLAP + RISE + LAND + 5,
  walks: WALK,
  stand: FLAP + RISE + LAND + WALK + 6,
  looks: 6, // standing with its head turned six ways
  low: FLAP + RISE + LAND + WALK + 12, // and with it drawn down, two ways
  peck: FLAP + RISE + LAND + WALK + 14, // the bill over the ground, at it, and at it to a side
  preen: FLAP + RISE + LAND + WALK + 17, // three places, each at the beginning and the end of a stroke
  count: FLAP + RISE + LAND + WALK + 23,
});
const LOOKS = [
  [0, 0, 0],
  [0.75, 0.05, 0],
  [-0.7, -0.05, 0.05],
  [0.3, -0.3, 0.32],
  [-1.25, 0.1, 0],
  [-0.2, 0.28, -0.12],
];
/** How long one pose of a bird is in the texture its flock reads: twelve numbers to a bone, a matrix without its last row. */
export const ROW_LENGTH = BIRD_BONES * 12;

const kept = new WeakMap();

/**
 * Every pose a flock of one kind of bird is drawn from, worked out once and kept: standing, walking, flapping, landing and the rest,
 * one row to a pose in `ROW`'s order.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @returns {Float32Array} `ROW.count * ROW_LENGTH` numbers; shared, so do not change them.
 */
export function birdRows(frame) {
  let rows = kept.get(frame);
  if (rows) return rows;
  rows = new Float32Array(ROW.count * ROW_LENGTH);
  const pose = new Float32Array(POSE.count),
    bones = new Float32Array(BIRD_BONES * 16),
    write = row => {
      poseBird(frame, pose, bones);
      for (let b = 0, o = row * ROW_LENGTH; b < BIRD_BONES; b++)
        for (let line = 0; line < 3; line++) for (let c = 0; c < 4; c++) rows[o++] = bones[b * 16 + c * 4 + line];
    };
  for (let i = 0; i <= FLAP; i++) write(ROW.flap + i, flapPose(frame, pose, (i % FLAP) / FLAP));
  write(ROW.glide, glidePose(frame, pose, 0));
  write(ROW.soar, glidePose(frame, pose, 1));
  for (let i = 0; i <= RISE; i++) write(ROW.rise + i, risePose(frame, pose, i / RISE));
  for (let i = 0; i <= LAND; i++) write(ROW.land + i, landPose(frame, pose, i / LAND));
  for (let i = 0; i <= WALK; i++) write(ROW.walk + i, walkPose(frame, pose, (i % WALK) / WALK));
  LOOKS.forEach((l, i) => write(ROW.stand + i, lookPose(frame, pose, ...l)));
  write(ROW.low, lookPose(frame, pose, 0.15, 0, 0, 1));
  write(ROW.low + 1, lookPose(frame, pose, -0.6, -0.05, 0.1, 0.9));
  write(ROW.peck, peckPose(frame, pose, 0));
  write(ROW.peck + 1, peckPose(frame, pose, 1));
  write(ROW.peck + 2, peckPose(frame, pose, 1, 0.4));
  for (let w = 0; w < 3; w++) for (let k = 0; k < 2; k++) write(ROW.preen + w * 2 + k, preenPose(frame, pose, w, k));
  kept.set(frame, rows);
  return rows;
}
