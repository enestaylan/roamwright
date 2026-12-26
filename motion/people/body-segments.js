/**
 * A falling body by numbers: its seventeen points, the bones between them, what each weighs and how thick it is, and how far each joint
 * goes. The segments' shares of the weight are Dempster's, as Winter's Biomechanics and Motor Control of Human Movement gives them, from memory; the limits are common
 * ranges of motion.
 *
 * @level matter
 * @module
 */

/** The body's points, by name. */
export const JOINT = Object.freeze({
  waist: 0,
  hipL: 1,
  hipR: 2,
  shoulderL: 3,
  shoulderR: 4,
  neck: 5,
  head: 6,
  elbowL: 7,
  elbowR: 8,
  handL: 9,
  handR: 10,
  kneeL: 11,
  kneeR: 12,
  ankleL: 13,
  ankleR: 14,
  toeL: 15,
  toeR: 16,
});
/** How many points a body has. */
export const JOINTS = 17;

const { waist, hipL, hipR, shoulderL, shoulderR, neck, head, elbowL, elbowR, handL, handR, kneeL, kneeR, ankleL, ankleR, toeL, toeR } =
  JOINT;
/** Each point's share of the weight: the trunk's 0.497 over waist, hips, shoulders and neck, and of each limb's segment what
 * its centre of mass gives either end. */
export const MASS = [
  0.097, 0.157, 0.157, 0.106, 0.106, 0.02, 0.081, 0.025, 0.025, 0.0095, 0.0095, 0.0697, 0.0697, 0.0274, 0.0274, 0.0073, 0.0073,
];
/** How thick the body is about each point, metres at full size: where it meets the ground. */
export const THICK = [0.1, 0.095, 0.095, 0.09, 0.09, 0.07, 0.105, 0.045, 0.045, 0.035, 0.035, 0.055, 0.055, 0.05, 0.05, 0.03, 0.03];
/** How the air holds each point back: light limbs more than the trunk, for their weight, so they trail. */
export const DRAG = [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.9, 1.8, 1.8, 3, 3, 1.3, 1.3, 2.2, 2.2, 3, 3];
/** The bones, from the trunk outwards; the trunk's two halves are stiff in themselves and joined at the waist. */
export const BONES = [
  [hipL, hipR],
  [waist, hipL],
  [waist, hipR],
  [shoulderL, shoulderR],
  [waist, shoulderL],
  [waist, shoulderR],
  [neck, shoulderL],
  [neck, shoulderR],
  [waist, neck],
  [neck, head],
  [shoulderL, elbowL],
  [shoulderR, elbowR],
  [elbowL, handL],
  [elbowR, handR],
  [hipL, kneeL],
  [hipR, kneeR],
  [kneeL, ankleL],
  [kneeR, ankleR],
  [ankleL, toeL],
  [ankleR, toeR],
];
/** Parts that may not come nearer than this (metres at full size): a limb does not go through the trunk or through another limb. */
export const APART = [
  [kneeL, kneeR, 0.15],
  [ankleL, ankleR, 0.12],
  [kneeL, ankleR, 0.12],
  [kneeR, ankleL, 0.12],
  [elbowL, waist, 0.19],
  [elbowR, waist, 0.19],
  [handL, waist, 0.19],
  [handR, waist, 0.19],
  [handL, neck, 0.16],
  [handR, neck, 0.16],
  [handL, head, 0.15],
  [handR, head, 0.15],
  [handL, hipL, 0.15],
  [handL, hipR, 0.15],
  [handR, hipR, 0.15],
  [handR, hipL, 0.15],
  [handL, handR, 0.08],
  [head, waist, 0.44],
  [kneeL, waist, 0.3],
  [kneeR, waist, 0.3],
];
/** Joints' limits, radians: how far each may turn from the middle of its range (`of`, in the frame of the part that carries it: x to the body's right, y up its spine, z out of its chest). */
export const LIMITS = Object.freeze({
  trunk: { of: [0, 0.955, 0.296], within: 0.85 },
  head: { of: [0, 0.98, 0.2], within: 0.85 },
  arm: { of: [0.55, -0.35, 0.76], within: 1.92 },
  thigh: { of: [0.14, -0.78, 0.61], within: 1.2 },
  elbow: 2.5, // how far an elbow and a knee bend, and past straight not at all
  knee: 2.45,
  twist: 0.7, // the shoulders over the hips
});

const mirrored = ({ of: [x, y, z], within }) => ({ of: [-x, y, z], within });
/** The same limits of the left arm and thigh. */
export const LEFT = { arm: mirrored(LIMITS.arm), thigh: mirrored(LIMITS.thigh) };
