/**
 * Where the joints, the eye, the poll and the dock of a horse's build are, as a riding horse's are measured: as long from the point of the
 * shoulder to the buttock as it is high, the chest nearly half its height deep, the elbow at the breastbone's level, the hock's point
 * under the buttock and above the knee, the head two fifths of its height long. In withers heights, hooves at y = 0, nose to +z.
 *
 * ```js
 * const { knee, hoof, shoulder } = horseLandmarks(horseBuild('horse')); // metres forward and up, of one a metre high
 * ```
 *
 * @level part
 * @need where a horse's knee, eye, back or tail is, to put a rider or a rope there
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * Measures of a horse. `FORE` and `HIND` are where its cannons stand along the body, in withers heights; `FACE` how far its face
 * slopes down from level, radians; `EYE` and `NOSTRIL` where those lie on the head: across, out from the face's line and along it, in
 * the head's own lengths.
 */
const FORE = 0.345, // where a fore cannon stands along the body
  HIND = -0.448, // and a hind one
  FACE = 1.02, // how far the face slopes down from level, radians
  EYE = [0.0645, 0.021, 0.131], // the middle of the socket on the head: across, out from the face's line, along it, in its own lengths
  NOSTRIL = [0.037, 0.006, 0.372]; // and of the nostril

/**
 * Where a build's joints and landmarks are, [height, place along the body] each, in withers heights.
 * @param {object} p The build (`HORSE_BUILDS`).
 */
function horseLandmarks(p) {
  const carriage = lerp(0.43, 1.18, p.neck[2]),
    reach = 0.5 * p.neck[0],
    neck = [0.84, 0.4],
    poll = [neck[0] + 0.03 + reach * Math.sin(carriage), neck[1] + reach * Math.cos(carriage)];
  return {
    sx: 0.1 * p.girth * (p.chest ?? 1),
    hx: 0.1 * p.girth ** 0.7,
    blade: [0.9, 0.29], // the shoulder blade turns on the ribs about here
    shoulder: [0.7, 0.475],
    elbow: [0.575, FORE - 0.02],
    knee: [0.312, FORE],
    fetlock: [0.12, FORE],
    hoof: [0, FORE + 0.06],
    hip: [0.8, -0.36],
    stifle: [0.605, -0.235],
    hock: [0.37, HIND - 0.017],
    hindFetlock: [0.12, HIND + 0.014],
    hindHoof: [0, HIND + 0.07],
    neck,
    poll,
    dock: [0.905, -0.465],
    hands: [1.08, 0.27],
  };
}

/**
 * The frame of a head hung from the poll: (across, out from the face, along it) to a point of the body.
 *
 * @param {object} A The body's landmarks.
 * @param {object} p The animal's build.
 * @returns {(x: number, up: number, along: number) => number[]} The frame.
 */
function headFrame(A, p) {
  const k = p.head,
    c = Math.cos(FACE),
    s = Math.sin(FACE);
  return (x, up, along) => [x * k, A.poll[0] + (up * c - along * s) * k, A.poll[1] + (up * s + along * c) * k];
}

/**
 * Where a point of the body is on that head: `along(x, y, z, out)` writes [across, out from the face, along it].
 *
 * @param {object} landmarks The body's landmarks.
 * @param {object} build The animal's build.
 * @returns {{ eye: number[], poll: number[], along: Function }} The eye, the poll, and the other way round.
 */
function headPlace(landmarks, build) {
  const cos = Math.cos(FACE),
    sin = Math.sin(FACE);
  return {
    eye: EYE,
    poll: landmarks.poll,
    lip: landmarks.poll[0] - 0.44 * build.head,
    // How much the hide there is the bed of the mane or of the tail's hair, 0 to 1. A mane drawn in a few broad locks hides little of
    // the neck: its bed then reaches down the side it `falls` to (1 or -1; 0 for one drawn whole), as far as the mane does.
    rooted(x, y, z, falls = 0) {
      const [y0, z0] = landmarks.neck,
        ny = landmarks.poll[0] - y0,
        nz = landmarks.poll[1] - z0,
        l = Math.hypot(ny, nz),
        u = ((y - y0) * ny + (z - z0) * nz) / (l * l),
        above = ((y - y0) * nz - (z - z0) * ny) / l;
      if (falls && x * falls > 0 && above > -0.02) return sstep(-0.05, 0.08, u) * sstep(1.02, 0.94, u) * sstep(-0.02, 0.05, above) * 0.9;
      if (u > -0.2 && above > 0.04) return sstep(0.032, 0.016, Math.abs(x)) * sstep(-0.2, -0.05, u) * sstep(1.06, 0.98, u);
      const [dy, dz] = landmarks.dock;
      return z < dz - 0.004 && y > dy - 0.32 ? sstep(0.034, 0.022, Math.abs(x)) * sstep(dz - 0.004, dz - 0.02, z) : 0;
    },
    along(x, y, z, out) {
      const dy = (y - landmarks.poll[0]) / build.head,
        dz = (z - landmarks.poll[1]) / build.head;
      out[0] = x / build.head;
      out[1] = dy * cos + dz * sin;
      out[2] = dz * cos - dy * sin;
      return out;
    },
  };
}

/**
 * The line of the tail's own bones from the croup down between the buttocks: [height, place along the body, radius] at each point.
 *
 * @param {object} A Its landmarks.
 * @param {number[]} A.dock Where the tail is rooted.
 * @returns {number[][]} The points.
 */
const dockLine = ({ dock: [y, z] }) => [
  [y - 0.03, z - 0.01, 0.0235],
  [y - 0.085, z - 0.038, 0.02],
  [y - 0.18, z - 0.052, 0.016],
  [y - 0.27, z - 0.05, 0.008],
];

/**
 * Where along the neck the mane's bones are, and the points of the crest they turn about: what grows between two of them turns about the
 * point between.
 */
const MANE_AT = [0.0, 0.25, 0.5, 0.75, 1.0];
/**
 * The points along the crest of a horse's neck about which its mane swings.
 *
 * @param {object} A Its landmarks.
 * @param {object} p Its build.
 * @returns {number[][]} Their height and place along the body, from the withers to the poll.
 */
function manePivots(A, p) {
  const [y0, z0] = A.neck,
    dy = A.poll[0] - y0,
    dz = A.poll[1] - z0,
    high = (0.135 * lerp(1, p.neck[1], 0.7)) / Math.hypot(dy, dz);
  return MANE_AT.map(u => {
    const h = high * lerp(1.12, 0.72, u);
    return [y0 + dy * u + dz * h, z0 + dz * u - dy * h];
  });
}

export { EYE, FACE, FORE, HIND, MANE_AT, NOSTRIL, dockLine, headFrame, headPlace, horseLandmarks, manePivots };
