/**
 * What the head of a beast of cattle has beside its skin: the eyes in the sockets its skull leaves for them, their pupils the level bar of a
 * grazing beast, the ears held out below the horns, and the horns themselves.
 *
 * @level part
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { uniformSpline } from '../../math/plane/curve.js';
import { unit } from '../../math/numbers/vectors.js';
import { BONE } from '../../motion/animals/quadruped-rig.js';
import { earShell } from './animal-ear.js';
import { EYE_TAG } from './animal-skin.js';
import { headKind, headMarks } from './cattle-head-marks.js';
import { UNDER } from './coat-shares.js';
import { COAT_FAR, coatTag } from './coat-tags.js';
import { hideAt, squareTo } from './creature-body.js';
import { levelOf, lidHinge, socketEye } from './creature-eye.js';
import { STIFF_TAG, whiskers } from './beast-whiskers.js';
import { earHair } from './ear-hair.js';
import { wayOn } from './head-frame.js';

const SEGMENTS = [6, 12, 20],
  EAR = [
    [3, 3],
    [6, 5],
    [11, 8],
  ],
  HORN = [
    [4, 5],
    [8, 7],
    [22, 12],
  ], // pieces along a horn and round it
  HORNY = 1.15,
  EAR_LAY = 1.9,
  EAR_HAIR = 0.04, // metres: how long the hair in the cup is, under the tufts that cross it; the skin there so lies clear of their shadow
  // Each kind's ears in head lengths: where they are rooted, the way they stand, the way their hollow looks, how long and broad.
  EARS = {
    cattle: {
      at: [0.172, -0.05, 0.12],
      up: [0.97, 0.02, 0.1],
      front: [0.12, 0.15, 0.95],
      long: 0.4,
      wide: 0.225,
      lean: 0.12,
      tip: 0.55,
      cup: 0.3,
      hair: { lift: 0.04 },
    },
    bison: {
      at: [0.225, -0.08, 0.13],
      up: [0.93, -0.25, 0.05],
      front: [0.15, 0.1, 0.95],
      long: 0.27,
      wide: 0.17,
      lean: 0.1,
      tip: 0.7,
      cup: 0.3,
      hair: { lift: 0.05, fringe: 0.09 },
    },
    sheep: {
      at: [0.17, -0.02, 0.11],
      up: [0.95, -0.12, 0.14],
      front: [0.14, 0.18, 0.95],
      long: 0.42,
      wide: 0.2,
      lean: 0.14,
      tip: 0.45,
      cup: 0.32,
      hair: { rim: 'pale', lift: 0.04 },
    },
    goat: {
      at: [0.148, 0.01, 0.1],
      up: [0.88, 0.3, -0.1],
      front: [0.3, 0.05, 0.9],
      long: 0.44,
      wide: 0.19,
      lean: 0.12,
      tip: 0.55,
      cup: 0.36,
      hair: { lift: 0.05 },
    },
    deer: {
      at: [0.15, 0.01, 0.05],
      up: [0.8, 0.5, -0.3],
      front: [0.5, 0.05, 0.85],
      long: 0.33,
      wide: 0.19,
      lean: 0.1,
      tip: 0.92,
      cup: 0.36,
      hair: { lift: 0.05, fringe: 0.07 },
    },
    camel: {
      at: [0.118, 0.03, 0.0],
      up: [0.62, 0.62, -0.48],
      front: [0.6, 0.1, 0.8],
      long: 0.15,
      wide: 0.135,
      lean: 0.03,
      tip: 0.95,
      cup: 0.4,
    },
  },
  // what is seen of an eye close to: how deep its iris lies, how wide its pupil opens in the dark, the third lid's colour, points round it
  NEAR_EYE = { deep: 0.14, night: 0.62, thirdLid: [0.05, 0.03, 0.028], segments: 22, lashTag: STIFF_TAG },
  DARK = { iris: 0.93, irisColour: [0.02, 0.0105, 0.006], pupil: [0.5, 0.24], reach: 1.5, tilt: -0.06, ...NEAR_EYE },
  GOLD = { iris: 0.93, irisColour: [0.2, 0.125, 0.04], pupil: [0.5, 0.15], reach: 1.5, tilt: -0.04, ...NEAR_EYE },
  // Each kind's eye: the opening in the ball's radii, its iris and the bar of its pupil, how heavy its lids and lashes are. A cow's or a camel's is
  // brown to blackness and shows its white only as it glances aside; a sheep's and a goat's is a dull gold about a level bar.
  EYES = {
    cattle: { ...DARK, open: [0.94, 0.47, 0.41], droop: 0.14, lashes: 1.25 },
    bison: { ...DARK, open: [0.88, 0.4, 0.37], droop: 0.14, lashes: 0.8 },
    sheep: { ...GOLD, open: [0.9, 0.4, 0.37], droop: 0.15, lashes: 0.7, hood: 1.2 },
    goat: { ...GOLD, irisColour: [0.27, 0.17, 0.052], open: [0.91, 0.42, 0.38], droop: 0.16, lashes: 0.7, hood: 1.1 },
    deer: { ...DARK, irisColour: [0.034, 0.016, 0.008], open: [0.9, 0.42, 0.4], droop: 0.2, lashes: 1.0, hood: 1.1 },
    camel: { ...DARK, open: [0.9, 0.37, 0.38], droop: 0.14, lashes: 1.7, hood: 1.4 },
  },
  // The feelers about a muzzle, few and long: on the upper lip, at its corner and under the chin (`Whiskers` of beast-whiskers.js), in head lengths.
  FEELERS = {
    pads: [
      [0.09, -0.1, 0.96, 5, 0.1],
      [0.1, -0.15, 0.93, 5, -0.2],
      [0.055, -0.21, 0.93, 4, -0.9],
    ],
    step: [0.004, -0.003, -0.034],
    long: [0.05, 0.12],
    half: 0.0011,
    colour: [0.2, 0.17, 0.13],
  };

// Where an eye sits and how it is turned, as `socketEye` and `lidHinge` take it.
function eyeSet(build, landmarks, head, way, side) {
  const M = headMarks(build),
    { open, tilt, droop } = EYES[headKind(build)],
    face = way(side * M.look[0], M.look[1], M.look[2]),
    set = { side, face, up: squareTo(way(side * -0.1, 0.94, -0.3), face) };
  return {
    ...set,
    at: head(side * (M.eye[0] - M.r * 0.5), M.eye[1], M.eye[2]),
    r: M.r * landmarks.head,
    open,
    tilt,
    droop,
    level: levelOf(set),
  };
}

/**
 * What the bones of the eyes are set by (`hangEyes`), left and right.
 *
 * @param {object} build The build.
 * @param {object} landmarks Its landmarks.
 * @param {(across: number, out: number, along: number) => number[]} head The head's frame.
 * @returns {{ at: number[], look: number[], lid: { at: number[], axis: number[], shut: number } }[]} In withers heights.
 */
function cattleEyes(build, landmarks, head) {
  const way = wayOn(head);
  return [-1, 1].map(side => {
    const set = eyeSet(build, landmarks, head, way, side);
    return { at: set.at, look: set.face, lid: lidHinge(set) };
  });
}

/**
 * @param {import('../builder/builder.js').GB} builder The beast being built, its frame in withers heights.
 * @param {object} options
 * @param {object} options.build Its build.
 * @param {object} options.landmarks Its landmarks.
 * @param {object} options.coat `cattleCoat`'s.
 * @param {number} options.detail The detail, 0 far to 2 near.
 * @param {(across: number, out: number, along: number) => number[]} options.head The head's frame.
 * @param {object} options.field The body's field, and
 * @param {object} options.hide what it wears (`cattleHide`): the lids run out into both.
 */
function cattleFace(builder, { build, landmarks, coat, detail, head, field, hide }) {
  const k = landmarks.head,
    way = wayOn(head),
    ear = EARS[headKind(build)],
    eye = EYES[headKind(build)],
    near = detail === 2;
  if (near) whiskers(builder, k, FEELERS, head, field);
  for (const side of [1, -1]) {
    socketEye(builder, {
      field,
      skin: hideAt(hide),
      ...eye,
      ...eyeSet(build, landmarks, head, way, side),
      deep: near ? eye.deep : undefined,
      thirdLid: near ? eye.thirdLid : undefined,
      rim: [0.17, 0.12, 0.095],
      edge: [0.012, 0.0095, 0.009],
      glint: [0.42, 0.46, 0.52],
      wet: EYE_TAG,
      margin: 1.2,
      bone: BONE.head,
      ballBone: side > 0 ? BONE.eyeR : BONE.eyeL,
      lidBone: side > 0 ? BONE.lidR : BONE.lidL,
      segments: (near && eye.segments) || SEGMENTS[detail],
      lashes: near ? eye.lashes : 0,
    });
    const up = way(side * ear.up[0], ear.up[1], ear.up[2]),
      front = squareTo(way(side * ear.front[0], ear.front[1], ear.front[2]), up),
      across = [front[1] * up[2] - front[2] * up[1], front[2] * up[0] - front[0] * up[2], front[0] * up[1] - front[1] * up[0]];
    const shell = {
      base: head(side * ear.at[0], ear.at[1], ear.at[2]),
      up,
      across,
      front,
      height: ear.long * build.ear * k,
      width: ear.wide * build.ear * k,
      cup: ear.cup,
      lean: ear.lean,
      tilt: 0,
      thick: 0.026 * k,
      point: 0,
      tip: ear.tip,
      root: 0.55,
      fur: 0.5,
      inner: UNDER,
      outer: coat.face,
      tag: detail > 0 ? coatTag(EAR_LAY) : COAT_FAR,
      innerTag: near && ear.hair ? coatTag(EAR_LAY, EAR_HAIR) : undefined,
      bone: side > 0 ? BONE.earR : BONE.earL,
      rows: EAR[detail][0],
      cols: EAR[detail][1],
    };
    earShell(builder, shell);
    if (near && ear.hair)
      earHair(builder, shell, { side, pale: UNDER, coat: coat.face, scale: landmarks.kind.metres * build.size, fur: ear.hair });
    if (build.horn)
      for (const branch of [build.horn, ...(build.horn.tines ?? [])]) horn(builder, { ...build.horn, ...branch }, side, k, detail, head);
  }
}

// A horn along its line: thick and ringed at the root, smooth and dark at the point.
function horn(builder, { line, thick, ringed = 0, flat = 1, root, tip }, side, k, detail, head) {
  const [rows, round] = HORN[detail],
    last = line.length - 1,
    at = t => {
      const s = Math.min(last - 1e-6, Math.max(0, t * last)),
        i = Math.floor(s),
        [a, c, d, e] = [line[Math.max(0, i - 1)], line[i], line[i + 1], line[Math.min(last, i + 2)]],
        v = [0, 1, 2].map(n => uniformSpline(a[n], c[n], d[n], e[n], s - i));
      return head(side * v[0], v[1], v[2]);
    },
    ring = i => {
      const t = i / rows,
        middle = at(t),
        way = unit(at(Math.min(1, t + 0.02)).map((v, n) => v - at(Math.max(0, t - 0.02))[n])),
        u = squareTo([0, 0.2, 1], way),
        v = [way[1] * u[2] - way[2] * u[1], way[2] * u[0] - way[0] * u[2], way[0] * u[1] - way[1] * u[0]],
        ridge = ringed * (1 - t) ** 1.4 * (detail > 1 ? 0.075 * Math.sin(i * 2.4) : 0),
        r = thick * k * ((1 - t ** 1.7) * 0.94 + 0.06 * (1 - t)) * (1 + ridge),
        shade = Math.min(1, Math.max(0, (t - 0.35) / 0.5)),
        col = root.map((c, n) => lerp(c, tip[n], shade) * (1 + 1.6 * ridge));
      return Array.from({ length: round }, (_, j) => {
        const a = (j / round) * Math.PI * 2,
          n = [0, 1, 2].map(c => u[c] * Math.cos(a) + v[c] * Math.sin(a) * flat),
          out = unit([0, 1, 2].map(c => u[c] * Math.cos(a) * flat + v[c] * Math.sin(a)));
        return { p: n.map((c, m) => middle[m] + c * r), n: out, col };
      });
    },
    put = ({ p, n, col }) => builder.raw(...p, ...n, ...col, BONE.head, BONE.head, 1);
  builder.tv = HORNY;
  let from = ring(0);
  for (let i = 1; i <= rows; i++) {
    const to = ring(i);
    for (let j = 0; j < round; j++) {
      const n = (j + 1) % round;
      for (const v of i === rows ? [from[j], from[n], to[j]] : [from[j], from[n], to[n], from[j], to[n], to[j]]) put(v);
    }
    from = to;
  }
}

export { cattleEyes, cattleFace };
