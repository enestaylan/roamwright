/**
 * Where the joints, the eyes, the mouth and the dock of a canine's build are, as a wolf's are measured: the elbow a little over half its height
 * up and level with the breastbone, the wrist and the hock low, the head a third of its height long, half of that the muzzle. In withers
 * heights, paws at y = 0, nose to +z. What a build's numbers mean is in animal-canine-breeds.js.
 *
 * @level part
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';
import { CANINE_EARS } from './canine-ears.js';

/**
 * Measures of a canine's head, in its own lengths: `FACE` is how far the line of its face slopes down from level (radians), `STOP` how
 * far along it the brow steps down to the muzzle, `HINGE` where the jaw hangs, and `GAPE` how far open the jaw is sculpted (radians);
 * a bone shuts it.
 */
const FACE = 0.27, // how far the line of the face slopes down from level, radians
  STOP = 0.182, // how far along the head the brow steps down to the muzzle
  HINGE = [0, -0.018, 0.07], // the jaw's hinge on the head: across, out from the face's line, along it
  LOOK = [0.6, 0.25, 0.76], // which way an eye looks: across, out from the face, along it
  GAPE = 0.42; // the jaw is sculpted hanging open by this many radians and shut by its bone, so that its lips, its mouth and its teeth are whole

/**
 * Where a build's joints and landmarks are, [height, place along the body] each, in withers heights.
 * @param {object} build The build (`breedOf` of animal-canine-breeds.js).
 */
function canineLandmarks(build) {
  const elbow = build.leg,
    fore = 0.4 * build.long,
    hind = -0.5 * build.long,
    up = build.croup,
    carriage = lerp(0.05, 1.15, build.neck[2]),
    reach = 0.33 * build.neck[0],
    neck = [0.845 + 0.5 * build.hump, fore + 0.07],
    paw = 0.92 * build.bone ** 0.4 * build.paw;
  return {
    fore,
    hind,
    paw,
    floor: elbow + 0.46 * (1 - build.depth), // the breastbone
    sx: 0.078 * build.girth ** 0.7,
    hx: 0.078 * build.girth ** 0.6,
    blade: [0.9 + 0.8 * build.hump, fore - 0.03],
    shoulder: [elbow + 0.165 + 0.3 * build.hump, fore + 0.115],
    elbow: [elbow, fore - 0.045],
    wrist: [0.36 * elbow, fore + 0.002],
    knuckle: [0.05, fore + 0.03],
    pad: [0, fore + 0.03 + 0.068 * paw],
    hip: [0.815 + up, hind + 0.125],
    stifle: [elbow - 0.015, hind + 0.255],
    hock: [build.hock * elbow, hind - 0.028],
    heel: [0.05, hind],
    hindPad: [0, hind + 0.063 * paw],
    neck,
    poll: [neck[0] + reach * Math.sin(carriage), neck[1] + reach * Math.cos(carriage)],
    dock: [0.885 + up, hind - 0.075],
  };
}

/**
 * The frame of the head hung from the poll: (across, out from the face, along it) to a point of the body.
 *
 * @param {object} A The body's landmarks.
 * @param {object} p The animal's build.
 * @returns {(x: number, up: number, along: number) => number[]} The frame.
 */
function canineHeadFrame(A, p) {
  const k = p.head,
    c = Math.cos(FACE),
    s = Math.sin(FACE);
  return (x, up, along) => [x * k, A.poll[0] + (up * c - along * s) * k, A.poll[1] + (up * s + along * c) * k];
}

/**
 * A point of the lower jaw as it lies when shut, where it is in the head's own frame while the jaw hangs open as it is sculpted.
 *
 * @param {number} x Across; `up` out from the face's line and `along` along it, in the head's own lengths.
 * @param {number} up
 * @param {number} along
 * @returns {number[]} The point.
 */
function dropped(x, up, along) {
  const u = up - HINGE[1],
    a = along - HINGE[2],
    c = Math.cos(GAPE),
    s = Math.sin(GAPE);
  return [x, HINGE[1] + u * c - a * s, HINGE[2] + a * c + u * s];
}

/**
 * The face of a build: how high its bridge lies, where along it each part comes, and where its eyes and ears are.
 *
 * @param {object} build The animal's build.
 */
function faceOf(build) {
  const broad = 1.05 * lerp(1, build.skull, 0.75),
    snout = lerp(1, build.skull, 0.5) * (1 + 0.13 * build.blunt),
    dropEar = build.ear.up[1] < 0,
    bridge = 0.081 - (0.0115 + 0.019 * build.stop),
    orb = 0.0152 * build.orb,
    // how far out the front of the ball stands: the broader the skull and the heavier the lips, the further
    proud = orb * (0.67 + (build.skull < 1 ? 3 : 1.2) * (build.skull - 1) + 0.45 * build.jowl - 0.8 * Math.max(0, build.stop - 1.5)),
    socket = [0.0455 * lerp(1, build.skull, 0.55), 0.0465 - 0.005 * (build.stop - 0.8), 0.16];
  return {
    broad,
    snout,
    leather: lerp(1, snout, 0.35), // how broad its nose is
    bridge,
    dropEar,
    // a place along a wolf's muzzle, on this one's
    ahead: along => (along <= STOP ? along : STOP + (along - STOP) * build.muzzle),
    deep: 1 + 0.28 * build.jowl + 0.17 * build.blunt, // how much deeper hanging lips and a strong jaw make the muzzle,
    chin: 1 + 0.1 * build.jowl + 0.17 * build.blunt, // and the lower jaw, which hanging lips cover
    fall: 0.0165 - 0.0085 * build.blunt, // how far the bridge falls from its root to the nose
    eye: socket.map((v, i) => v + LOOK[i] * proud), // the front of its ball
    orb, // and the radius
    // a pricked ear stands high on the skull, a dropped one hangs from lower down
    ear: [0.056 * broad, 0.058 + 0.8 * (build.ear.at[1] - CANINE_EARS.wolf.at[1]), 0.042],
  };
}

/**
 * Where a point of the body is on that head: writes [across, out from the face, along it] into `out`.
 *
 * @param {object} A The body's landmarks.
 * @param {object} p The animal's build.
 * @returns {(x: number, y: number, z: number, out: number[]) => number[]} The other way round.
 */
function canineHeadPlace(A, p) {
  const c = Math.cos(FACE),
    s = Math.sin(FACE);
  return (x, y, z, out) => {
    const dy = (y - A.poll[0]) / p.head,
      dz = (z - A.poll[1]) / p.head;
    out[0] = x / p.head;
    out[1] = dy * c + dz * s;
    out[2] = dz * c - dy * s;
    return out;
  };
}

const TAIL_ROWS = 9; // points along the tail, the first within the croup

/**
 * The line of the tail as the animal stands: [height, place along the body, radius of its brush] at each point, from the root to the
 * tip. A tail is carried from hanging (0) to curled over the back (1); hanging, it turns out a little at the end.
 *
 * @param {object} landmarks The measured places of its body (`canineLandmarks`).
 * @param {object} build The animal's build.
 * @returns {number[][]} The points.
 */
function tailLine(landmarks, build) {
  const [length, carriage, brush] = build.tail,
    long = 0.42 * length,
    first = lerp(-1.38, 0.95, sstep(0, 0.9, carriage)), // the slope it leaves the croup at, up from straight back
    curl = lerp(0.9, 2.3, sstep(0.3, 1, carriage)) * (carriage < 0.2 ? -0.2 : 1),
    rows = [];
  let y = landmarks.dock[0] - 0.012,
    z = landmarks.dock[1] + 0.03;
  for (let i = 0; i < TAIL_ROWS; i++) {
    const u = Math.max(0, i - 1) / (TAIL_ROWS - 2),
      slope = first + curl * (u - 0.25 * (carriage < 0.2 ? 1 : 0)),
      round = brush * lerp(0.026, 0.047, Math.sin(Math.PI * Math.min(1, u * 0.82 + 0.1))) * (u > 0.8 ? 1 - 2.6 * (u - 0.8) : 1);
    rows.push([y, z, i ? round : 0.02 + 0.012 * build.bone]);
    const step = i ? long / (TAIL_ROWS - 2) : 0.05;
    y += Math.sin(slope) * step;
    z -= Math.cos(slope) * step;
  }
  return rows;
}

export { FACE, GAPE, HINGE, LOOK, STOP, canineHeadFrame, canineHeadPlace, canineLandmarks, dropped, faceOf, tailLine };
