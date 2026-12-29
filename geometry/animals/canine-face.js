/**
 * What a canine has beside its skin (canine-body.js): the eyes in the sockets its skull leaves for them, the ears, the teeth within the lips and
 * the claws.
 *
 * ```js
 * const isBlind = canineEyeLost({ eyeLost: 1 }, 1);
 * ```
 *
 * @level part
 * @need eyes, ears, teeth and claws of a wolf or a dog; one with a scarred eye
 * @module
 */

import { Color } from 'three';
import { unit } from '../../math/numbers/vectors.js';
import { earShell, earSurface } from './animal-ear.js';
import { EYE_TAG } from './animal-skin.js';
import { clawsOf } from './canine-limbs.js';
import { canineTongue } from './canine-tongue.js';
import { coatTag } from './coat-tags.js';
import { LOOK, dropped, faceOf } from './canine-landmarks.js';
import { whiskers } from './beast-whiskers.js';
import { squareTo } from './creature-body.js';
import { earHair } from './ear-hair.js';
import { lidHinge, socketEye } from './creature-eye.js';
import { BONE, LEGS } from '../../motion/animals/quadruped-rig.js';
import { wayOn } from './head-frame.js';

/** Linear colours of a canine's face: `TOOTH`, `IVORY` and `HORN` for its teeth and claws; the others its eyes'. */
const PROUD = 0.06, // how far the ball stands out of its socket, in its radii
  IRIS = [0.26, 0.125, 0.032], // a wolf's amber,
  BROWN = [0.085, 0.036, 0.013], // and a dog's brown
  THIRD_LID = [0.1, 0.05, 0.045],
  SEGMENTS = [6, 12, 22],
  EAR = [
    [3, 3],
    [5, 5],
    [13, 8],
  ],
  EAR_TAG = { at: 0.4, wide: 0.03, off: 1.1, around: 10 }, // the plate in a tagged ear: how far up it, its radius, how far off the shell's middle, and its corners
  EAR_LAY = 1.45, // the ear's hair lies near enough straight down it
  IVORY = [0.62, 0.55, 0.42],
  HORN = [0.03, 0.026, 0.024],
  TOOTH = 0.55, // tag: smooth enamel
  // each tooth of a side: [across, along, how long, how thick], the upper's then the lower's
  UPPER = [
    [0.005, 0.331, 0.0065, 0.0028],
    [0.0135, 0.326, 0.0085, 0.0032],
    [0.0212, 0.309, 0.0185, 0.0054],
    [0.0265, 0.262, 0.0085, 0.006],
    [0.0305, 0.234, 0.0125, 0.0085],
    [0.034, 0.21, 0.009, 0.007],
  ],
  LOWER = [
    [0.004, 0.32, 0.006, 0.0026],
    [0.0105, 0.317, 0.007, 0.003],
    [0.0165, 0.309, 0.0175, 0.005],
    [0.021, 0.27, 0.008, 0.0055],
    [0.0245, 0.236, 0.0095, 0.0075],
    [0.0285, 0.208, 0.0085, 0.007],
  ];

// A canine's whiskers (geometry/animals/beast-whiskers.js): few, dark and short beside a cat's
const whiskersOf = ({ snout, deep, ahead, eye, orb }, dark) => ({
  pads: [
    [0.024 * snout, 0.004 * deep, ahead(0.312), 3, 0.05],
    [0.026 * snout, -0.007 * deep, ahead(0.31), 3, -0.15],
  ],
  step: [0.0035, -0.001, -0.014],
  long: [0.035, 0.085],
  half: 0.00042,
  colour: dark,
  brow: [eye[0] - 0.8 * orb, eye[1] + 1.6 * orb, eye[2], 2, 0.045],
});

/**
 * Whether one side of a canine's face has a closed, sightless eye. `blind` of its look is a side sign (-1 left, +1 right), or both in an array.
 * @param {object} look
 * @param {-1|1} side
 */
const canineEyeLost = (look, side) => look.blind === side || (Array.isArray(look.blind) && look.blind.includes(side));

/**
 * Where each eye's pupil is on the body, and which way it looks: [{ at, look, r }] for the left and the right.
 *
 * @param {object} build The animal's build.
 * @param {Function} head The head's frame.
 * @returns {object[]} The left one's and the right one's.
 */
function pupilsOf(build, head) {
  const { eye, orb } = faceOf(build),
    way = wayOn(head),
    r = orb * build.head;
  return [-1, 1].map(side => {
    const look = way(side * LOOK[0], LOOK[1], LOOK[2]);
    return { at: head(side * eye[0], eye[1], eye[2]).map((v, i) => v + look[i] * PROUD * r), look, r };
  });
}

// The eye on a side as `socketEye` sets it, but for its colours and its coat.
function eyeSet(build, way, { at, look, r }, side) {
  return {
    at: at.map((v, c) => v - look[c] * r),
    r,
    face: look,
    up: squareTo(way(side * -0.1, 0.97, 0.16), look),
    side,
    open: [0.84, 0.42, 0.38],
    tilt: build.slant,
    droop: 0.14,
  };
}

/**
 * What the bones of the eyes are set by (motion/animals/creature-eyes.js), left and right: where the ball turns, `at`, and the line its upper lid turns about.
 *
 * @param {object} build The animal's build.
 * @param {Function} head The head's frame.
 * @returns {{ at: number[], lid: { at: number[], axis: number[], shut: number } }[]} In withers heights.
 */
function canineEyes(build, head) {
  const way = wayOn(head);
  return pupilsOf(build, head).map((pupil, i) => {
    const set = eyeSet(build, way, pupil, i ? 1 : -1);
    return { at: set.at, lid: lidHinge(set) };
  });
}

function eyes(builder, looks, build, coat, detail, head, field, skin) {
  if (build.withered) return; // nothing is left in the sockets the skull has for them
  const way = wayOn(head),
    given = looks.eye === undefined ? null : [looks.eye].flat();
  pupilsOf(build, head).forEach((pupil, i) => {
    const side = i ? 1 : -1,
      lost = canineEyeLost(looks, side),
      near = detail > 1,
      set = eyeSet(build, way, pupil, side);
    socketEye(builder, {
      ...set,
      open: lost ? [0.85, 0.02, 0.05] : set.open,
      field,
      skin,
      reach: 1.28,
      hood: 0.45,
      settle: 0.9,
      soft: 0.12,
      sink: 0.06,
      plunge: 0.45,
      under: 0.9,
      brim: 0.9,
      iris: 0.72,
      irisColour: given
        ? coat.paint(given[i % given.length])
        : build.darkEye || looks.darkEye
          ? [0.05, 0.022, 0.01]
          : build.agouti || build.cheeks
            ? IRIS
            : BROWN,
      pupil: [0.27, 0.27],
      deep: near ? 0.16 : undefined,
      night: 0.7,
      thirdLid: near ? THIRD_LID : undefined,
      edge: [0.012, 0.01, 0.009],
      glint: [0.5, 0.53, 0.58],
      wet: EYE_TAG,
      margin: 1.2,
      bone: BONE.head,
      ballBone: side > 0 ? BONE.eyeR : BONE.eyeL,
      lidBone: side > 0 ? BONE.lidR : BONE.lidL,
      segments: SEGMENTS[detail],
    });
  });
}

function ears(builder, build, coat, detail, head) {
  const way = wayOn(head),
    k = build.head,
    { ear: seat } = faceOf(build),
    shape = build.ear,
    size = shape.size ?? 1,
    upright = shape.up[1] > 0;
  for (const side of [1, -1]) {
    // the ear's frame, mirrored across the head: `front` is where its hollow looks
    const up = way(side * shape.up[0], shape.up[1], shape.up[2]),
      front = squareTo(way(side * shape.front[0], shape.front[1], shape.front[2]), up),
      across = [front[1] * up[2] - front[2] * up[1], front[2] * up[0] - front[0] * up[2], front[0] * up[1] - front[1] * up[0]];
    const shell = {
      ...shape,
      base: head(side * seat[0], seat[1] - (upright ? 0.006 : 0.01), seat[2]),
      up,
      across,
      front,
      height: shape.height * size * k,
      width: shape.width * size * k,
      thick: shape.thick * k,
      slope: 0.4 * side * (shape.slope ?? 0), //  points in on one side and out on the other
      tilt: -side * shape.tilt,
      root: shape.root ?? 0.5,
      ease: 1.5,
      crease: 0.36,
      inner: coat.earInside,
      outer: coat.ear,
      tag: detail ? coatTag(EAR_LAY) : coat.earTag,
      bone: side > 0 ? BONE.earR : BONE.earL,
      rows: EAR[detail][0],
      cols: EAR[detail][1],
    };
    earShell(builder, shell);
    if (detail && side > 0 && build.earTag !== null) earTag(builder, shell, build.earTag, k);
    if (detail > 1 && upright) earHair(builder, shell, { side, pale: coat.earHair, coat: coat.ear, scale: 1.42 });
  }
}

// The plate a town's vet has put through an ear: round, one half before the ear and one behind it.
function earTag(builder, shell, colour, k) {
  const { at, normal } = earSurface(shell),
    middle = at(EAR_TAG.at, 0, []),
    n = normal(EAR_TAG.at, 0, []),
    a = squareTo(shell.up, n),
    b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]],
    tint = new Color(colour).toArray();
  builder.tv = 0;
  for (const face of [1, -1]) {
    const out = n.map(v => v * face),
      centre = middle.map((v, i) => v + out[i] * EAR_TAG.off * shell.thick),
      corner = j => {
        const turn = (j / EAR_TAG.around) * Math.PI * 2 * face;
        return centre.map((v, i) => v + (a[i] * Math.cos(turn) + b[i] * Math.sin(turn)) * EAR_TAG.wide * k);
      };
    for (let j = 0; j < EAR_TAG.around; j++)
      for (const p of [centre, corner(j), corner(j + 1)]) builder.raw(...p, ...out, ...tint, shell.bone, shell.bone, 1);
  }
}

/**
 * A tooth or a claw: a cone bent a little towards `bend`, from its root to its point.
 *
 * @param {import('../builder/builder.js').GB} builder The animal being built.
 * @param {number[]} root The middle of its root.
 * @param {number[]} way The unit way it grows.
 * @param {object} options
 * @param {number[]} options.bend Which way its point leans, and how far.
 * @param {number} options.long Its length.
 * @param {number} options.thick Half its breadth at the root.
 * @param {number} options.bone The bone it follows.
 * @param {number} [options.rows=3] Pieces along it.
 * @param {number} [options.around=6] And round it.
 * @param {number[]} options.colour Linear colour.
 */
function spike(builder, root, way, { bend, long, thick, colour, bone, rows = 3, around = 6 }) {
  const a = squareTo(bend, way),
    c = [way[1] * a[2] - way[2] * a[1], way[2] * a[0] - way[0] * a[2], way[0] * a[1] - way[1] * a[0]],
    at = (i, j) => {
      const t = i / rows,
        r = thick * (1 - t ** 1.6) * 0.5,
        turn = (j / around) * Math.PI * 2,
        cos = Math.cos(turn),
        sin = Math.sin(turn),
        n = [0, 1, 2].map(k => a[k] * cos + c[k] * sin);
      return [...[0, 1, 2].map(k => root[k] + way[k] * long * t + a[k] * long * 0.3 * t * t + n[k] * r), ...n];
    },
    put = v => builder.raw(...v, ...colour, bone, bone, 1);
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < around; j++) {
      const A = at(i, j),
        B = at(i, j + 1),
        C = at(i + 1, j + 1),
        D = at(i + 1, j);
      for (const v of i === rows - 1 ? [A, B, D] : [A, B, C, A, C, D]) put(v);
    }
}

function teeth(builder, build, head) {
  const k = build.head,
    { snout: n, ahead, deep } = faceOf(build),
    way = wayOn(head),
    shut = way(0, 0, 1);
  builder.tv = TOOTH;
  for (const side of [1, -1]) {
    UPPER.forEach(([x, along, long, thick], i) => {
      const fang = i === 2 ? build.fang : 1,
        hid = i === 2 ? 0.012 * Math.max(0, 1.5 - fang) : 0; // a common dog's lip covers its canines when the mouth is shut
      spike(builder, head(side * x * n, -0.0135 * deep + hid, ahead(along)), way(side * 0.1, -1, 0.12), {
        bend: way(0, 0, -1),
        long: long * k * fang,
        thick: thick * k * fang ** 0.5,
        colour: IVORY,
        bone: BONE.head,
      });
    });
    LOWER.forEach(([x, along, long, thick], i) => {
      const fang = i === 2 ? build.fang : 1,
        root = dropped(side * x * n, -0.0265 * deep, ahead(along)),
        tip = dropped(side * x * 1.1 * n, -0.0265 * deep + 0.1, ahead(along) + 0.012),
        o = head(...root);
      spike(builder, o, unit(head(...tip).map((v, c) => v - o[c])), {
        bend: shut.map(v => -v),
        long: long * k * fang,
        thick: thick * k * fang ** 0.5,
        colour: IVORY,
        bone: BONE.jaw,
      });
    });
  }
}

function claws(builder, landmarks, missing) {
  builder.tv = TOOTH;
  for (let leg = 0; leg < 4; leg++) {
    const hind = leg > 1,
      side = leg % 2 ? 1 : -1,
      x = side * (hind ? landmarks.hx : landmarks.sx),
      z = hind ? landmarks.heel[1] : landmarks.knuckle[1],
      k = landmarks.paw * (hind ? 0.95 : 1);
    if (!hind && missing === side) continue;
    for (const [across, high, ahead] of clawsOf(k, hind))
      spike(builder, [x + across * 1.05, high, z + ahead - 0.006 * k], unit([0, -0.42, 0.9]), {
        bend: [0, -1, 0],
        long: 0.017 * k,
        thick: 0.0078 * k,
        colour: HORN,
        bone: LEGS[leg] + 3,
        rows: 2,
        around: 5,
      });
  }
}

/**
 * @param {import('../builder/builder.js').GB} builder The canine being built, its frame in withers heights.
 * @param {object} options
 * @param {object} options.look Its look.
 * @param {object} options.landmarks Its landmarks; null for a head alone.
 * @param {object} options.build Its build.
 * @param {object} options.coat
 * @param {number} options.detail The detail.
 * @param {Function} options.head The head's frame (`canineHeadFrame`).
 * @param {object} options.field The body's field, and
 * @param {(p: number[], n: number[]) => number[]} options.skin the coat at a point of it: the lids run out into both.
 */
function canineFace(builder, { look, landmarks, build, coat, detail, head, field, skin }) {
  eyes(builder, look, build, coat, detail, head, field, skin);
  ears(builder, build, coat, detail, head);
  if (detail < 2) return;
  teeth(builder, build, head);
  whiskers(builder, build.head, whiskersOf(faceOf(build), coat.whisker), head, field);
  if (!landmarks) return;
  claws(builder, landmarks, look.missingForeleg);
  canineTongue(builder, build, head);
}

export { HORN, IVORY, TOOTH, canineEyeLost, canineEyes, canineFace, pupilsOf, spike };
