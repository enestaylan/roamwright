/**
 * Where the eyes, the nostrils and the mouth are on the head of each cloven-footed kind, in the head's own lengths from the poll to the end of the nose:
 * across, out from the line of the face, down along it. The breadth and the depth the heads are made to are those of living
 * breeds as they commonly look, set by eye and not taken from a survey of skulls:
 *
 * | kind   | breadth at the eyes | depth at the jaw | breadth of the muzzle | depth of the muzzle |
 * | ------ | ------------------- | ---------------- | --------------------- | ------------------- |
 * | cattle | 0.43                | 0.46             | 0.28                  | 0.26                |
 * | bison  | 0.55                | 0.52             | 0.30                  | 0.27                |
 * | sheep  | 0.45                | 0.49             | 0.24                  | 0.33                |
 * | goat   | 0.42                | 0.46             | 0.21                  | 0.30                |
 * | deer   | 0.43                | 0.48             | 0.27                  | 0.35                |
 * | camel  | 0.41                | 0.43             | 0.24                  | 0.27                |
 *
 * (`test/cattle-heads.test.js` measures the finished heads against them.)
 *
 * @level part
 * @module
 */

const MARKS = {
  cattle: {
    eye: [0.187, 0.0, 0.37],
    r: 0.046,
    look: [0.86, 0.28, 0.38],
    nostril: [0.09, -0.03, 0.965],
    mouth: [-0.165, 1.0],
    corner: [0.13, -0.145, 0.72],
  },
  bison: {
    eye: [0.232, -0.03, 0.4],
    r: 0.039,
    look: [0.87, 0.27, 0.36],
    nostril: [0.095, -0.036, 0.965],
    mouth: [-0.172, 1.0],
    corner: [0.135, -0.15, 0.72],
  },
  sheep: {
    eye: [0.187, 0.03, 0.365],
    r: 0.054,
    look: [0.87, 0.26, 0.36],
    nostril: [0.052, -0.036, 0.975],
    mouth: [-0.158, 0.985],
    corner: [0.09, -0.175, 0.77],
  },
  goat: {
    eye: [0.174, 0.04, 0.36],
    r: 0.054,
    look: [0.86, 0.3, 0.38],
    nostril: [0.048, -0.03, 0.975],
    mouth: [-0.142, 0.985],
    corner: [0.08, -0.157, 0.77],
  },
  deer: {
    eye: [0.178, 0.028, 0.35],
    r: 0.052,
    look: [0.92, 0.26, 0.28],
    nostril: [0.066, -0.006, 0.972],
    mouth: [-0.168, 0.985],
    corner: [0.096, -0.18, 0.77],
  },
  camel: {
    eye: [0.162, 0.04, 0.34],
    r: 0.05,
    look: [0.9, 0.32, 0.26],
    nostril: [0.052, 0.012, 0.925],
    mouth: [-0.17, 0.985],
    corner: [0.085, -0.19, 0.74],
  },
};

/**
 * Whose head a build has: its kind's, or another's on the same body (`face` of its row: a deer goes on a goat's).
 * @param {{ kind: string, face?: string }} build
 * @returns {string} The name of the head.
 */
const headKind = build => build.face ?? build.kind;

/**
 * The marks of a build's head.
 * @param {{ kind: string, face?: string }} build
 * @returns {{ eye: number[], r: number, look: number[], nostril: number[], mouth: number[], corner: number[] }} `eye` the middle of its ball, `r` its radius, `look` the way
 *   it looks out (across, out from the face, along it), `mouth` [out from the face, along it] of the front of the lips,
 *   `corner` where the lips meet at the side of the muzzle.
 */
const headMarks = build => MARKS[headKind(build)];

/**
 * The socket an eyeball sits in, as a part of the head's field.
 * @param {{ eye: number[], r: number }} marks The marks of the head (`headMarks`): `eye` the middle of the ball, `r` the radius of the ball, both in the
 *   head's own lengths.
 * @returns {object} A ball to be cut out of the field, a little smaller than the eye.
 */
const eyeSocket = ({ eye: [across, out, along], r }) => ({
  ball: [across + 0.3 * r, out, along],
  r: [r * 0.82, r * 0.74, r * 1.0],
  cut: true,
  k: 0.02,
});

export { eyeSocket, headKind, headMarks };
