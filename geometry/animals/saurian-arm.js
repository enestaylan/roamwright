/**
 * A saurian's hand as the parts of a field (saurian-anatomy.js): a palm, and fingers that curl. Its arm is saurian-flesh.js's.
 *
 * @level part
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { SAURIAN as S } from './saurian-landmarks.js';

/** Where the joints of a toe or a finger are along it, as shares from its root to its tip. A pad of flesh stands between each two. */
const JOINTS = [0, 0.3, 0.62, 0.92];

/**
 * A point on the line from one place to another, moved aside: how a muscle is laid along a bone.
 *
 * @param {number[]} a Where the line begins, [x, y, z].
 * @param {number[]} b Where it ends.
 * @param {number} u How far along, 0 at `a` and 1 at `b`; below 0 or above 1 it runs on past them.
 * @param {number[]} [d=[0, 0, 0]] Added to the point, in the same units.
 * @returns {number[]} The point [x, y, z].
 */
const on = (a, b, u, d = [0, 0, 0]) => a.map((v, i) => v + (b[i] - v) * u + d[i]);
/**
 * One station of a muscle as a field's part takes it: a place and how thick the flesh is there.
 *
 * @param {number[]} at The place [x, y, z] in hip heights.
 * @param {number} r The flesh's radius there, in hip heights.
 * @returns {number[]} The two in one row, [x, y, z, r].
 */
const spot = (at, r) => [at[0], at[1], at[2], r];

// The palm of the right hand: how long it is, the way it goes from the wrist, and the way its back faces.
function palmOf({ handR, gripR }) {
  const way = gripR.map((v, i) => v - handR[i]),
    length = Math.hypot(...way) || 1,
    down = way.map(v => v / length);
  return { length, down, front: [0, -down[2], down[1]].map(v => (down[1] < 0 ? -v : v)) };
}

/**
 * Where the fingers of the right hand lie as it is sculpted: fanned from the grip and a little curled, more so where the forearm hangs down. With
 * three fingers or more the first is a thumb, shorter and set back.
 *
 * @param {Object<string, number[]>} landmarks Every bone's place [x, y, z] in hip heights (`saurianLandmarks`).
 * @param {import('./saurian-landmarks.js').SaurianBuild} build Its `hand` says how many there are, how long and how thick; it must have one.
 * @returns {number[][][]} For each finger its points at the shares of `JOINTS`, from root to tip: [x, y, z, radius] in hip heights.
 */
function fingerLines(landmarks, build) {
  const { fingers, long, thick } = build.hand,
    [elbow, wristAt, gripAt] = [landmarks.foreR, landmarks.handR, landmarks.gripR],
    { length, down, front } = palmOf(landmarks),
    bow = lerp(0.1, 0.24, clamp((elbow[1] - wristAt[1]) * 2, 0, 1)),
    lines = [];
  for (let i = 0; i < fingers; i++) {
    const u = fingers > 1 ? i / (fingers - 1) : 0.5,
      thumb = i === 0 && fingers > 2,
      fan = thumb ? -0.72 : lerp(-0.42, 0.62, u),
      reach = long * (thumb ? 0.62 : 1 - 0.16 * Math.abs(u - 0.55) * 2),
      side = [Math.sin(fan), 0, 0],
      root = gripAt.map((v, c) => v + (thumb ? -0.35 * down[c] * length : 0) + (c === 0 ? fan * 1.5 * thick : 0));
    lines.push(
      JOINTS.map((s, n) => {
        const d = reach * s,
          curl = -bow * long * s * s + 0.35 * thick * Math.sin(Math.PI * s);
        return [
          ...root.map((v, c) => v + (down[c] * Math.cos(fan) + side[c]) * d + front[c] * curl + (thumb ? front[c] * -0.3 * d : 0)),
          thick * (n === 0 ? 1.05 : 1) * (thumb ? 0.92 : 1),
        ];
      }),
    );
  }
  return lines;
}
/**
 * The flesh of the right hand: its palm and each finger, knuckles standing out.
 *
 * @param {Object<string, number[]>} landmarks Every bone's place [x, y, z] in hip heights (`saurianLandmarks`).
 * @param {import('./saurian-landmarks.js').SaurianBuild} build The reptile as numbers.
 * @returns {object[]} Parts for `createCreatureField`; none for a build whose `hand` is null.
 */
function hand(landmarks, build) {
  if (!build.hand) return [];
  const { thick } = build.hand,
    { wrist } = build.limbs,
    [wristAt, gripAt] = [landmarks.handR, landmarks.gripR],
    { front } = palmOf(landmarks),
    over = ([x, y, z], by) => [x, y, z].map((v, i) => v + front[i] * by),
    lines = fingerLines(landmarks, build);
  return [
    {
      muscle: [spot(wristAt, 0.86 * wrist), spot(on(wristAt, gripAt, 0.5), 0.78 * wrist), spot(gripAt, 0.86 * wrist)],
      flat: 1.45, // broad across the knuckles, thin from the back to the palm
      k: 0.025,
      bone: [S.handR, S.handR, S.handR],
    },
    // the cords that open the hand, over its back to each knuckle
    ...lines.slice(lines.length > 2 ? 1 : 0).map(([root, knuckle]) => ({
      muscle: [
        spot(over(wristAt, 0.62 * wrist), 0.24 * wrist),
        spot(over(on(wristAt, root.slice(0, 3), 0.62), 0.56 * wrist), 0.22 * wrist),
        spot(over(root, 0.62 * root[3]), 0.5 * thick),
        spot(over(knuckle, 0.6 * knuckle[3]), 0.34 * thick),
      ],
      paired: true,
      k: 0.3 * thick,
      bone: [S.handR, S.handR, S.gripR, S.gripR],
    })),
    ...lines.map(line => ({
      muscle: line.flatMap(([x, y, z, r], i) => {
        const next = line[i + 1];
        // knuckles stand out, and between them the finger is leaner
        return next
          ? [
              [x, y, z, 1.06 * r],
              [(x + next[0]) / 2, (y + next[1]) / 2, (z + next[2]) / 2, 0.88 * r],
            ]
          : [[x, y, z, 0.66 * r]];
      }),
      paired: true,
      k: 0.5 * thick,
      bone: [S.handR, S.gripR, S.gripR, S.gripR, S.gripR, S.gripR, S.gripR],
    })),
  ];
}

export { JOINTS, fingerLines, hand, on, spot };
