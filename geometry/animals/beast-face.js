/**
 * What a clawed beast (geometry/animals/beast-kin.js) has beside its skin: the eyes in the sockets its skull leaves for them, the ears, the teeth within the
 * lips, the claws and the whiskers, from the table of its head (geometry/animals/beast-skull.js).
 *
 * @level part
 * @module
 */
import { uniformSpline } from '../../math/plane/curve.js';
import { lerp } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { BONE, LEGS } from '../../motion/animals/quadruped-rig.js';
import { earShell } from './animal-ear.js';
import { earsOf } from './beast-ears.js';
import { BODY_METRES } from './beast-coat.js';
import { earHair } from './ear-hair.js';
import { EYE_TAG } from './animal-skin.js';
import { STIFF_TAG, whiskers } from './beast-whiskers.js';
import { beastHeadFrame, hung } from './beast-skull.js';
import { HORN, IVORY, TOOTH, canineEyeLost, spike } from './canine-face.js';
import { squareTo } from './creature-body.js';
import { lidHinge, socketEye } from './creature-eye.js';
import { wayOn } from './head-frame.js';

const SEGMENTS = [6, 12, 22],
  DEEP_SEGMENTS = 48, // of an eye whose iris has fibres
  EAR_SKIN = [0.62, 0.36, 0.3], // the thin skin inside a pale cat's ear, the light coming through it
  EAR = [
    [3, 3],
    [5, 5],
    [12, 8],
  ];

/**
 * Where each eye's pupil is on the body, and which way it looks: [{ at, look, r }] for the left and the right, in withers heights.
 *
 * @param {object} landmarks The body's landmarks.
 * @param {object} headTable The table of its head (`BeastHead`).
 * @returns {object[]} The left one's and the right one's.
 */
function beastPupils(landmarks, headTable) {
  const head = beastHeadFrame(landmarks, headTable),
    way = wayOn(head),
    { at, look, r } = headTable.eye;
  return [-1, 1].map(side => {
    const ahead = way(side * look[0], look[1], look[2]),
      middle = head(side * at[0], at[1], at[2]);
    return { at: middle.map((v, c) => v + ahead[c] * r * headTable.long * 0.06), look: ahead, r: r * headTable.long, middle };
  });
}

// The eye on a side as `socketEye` sets it, but for its colours and its coat.
function eyeSet(T, way, { look, r, middle }, side) {
  const table = T.eye;
  return {
    at: middle.map((v, c) => v - look[c] * r * 0.94),
    r,
    face: look,
    up: squareTo(way(side * (table.lean ?? -0.1), 0.97, 0.16), look),
    side,
    open: table.open,
    tilt: table.tilt,
    droop: table.droop,
  };
}

/**
 * What the bones of the eyes are set by (motion/animals/creature-eyes.js), left and right: where the ball turns, `at`, and the line its upper lid turns about.
 *
 * @param {object} landmarks The body's landmarks.
 * @param {object} headTable The table of its head (`BeastHead`).
 * @returns {{ at: number[], lid: { at: number[], axis: number[], shut: number } }[]} In withers heights.
 */
function beastEyes(landmarks, headTable) {
  const way = wayOn(beastHeadFrame(landmarks, headTable));
  return beastPupils(landmarks, headTable).map((pupil, i) => {
    const set = eyeSet(headTable, way, pupil, i ? 1 : -1);
    return { at: set.at, lid: lidHinge(set) };
  });
}

function eyes(builder, look, landmarks, headTable, coat, detail, head, field, skin) {
  const way = wayOn(head),
    given = look.eye === undefined ? null : [look.eye].flat(),
    table = headTable.eye;
  beastPupils(landmarks, headTable).forEach((pupil, i) => {
    const side = i ? 1 : -1,
      set = eyeSet(headTable, way, pupil, side),
      lost = canineEyeLost(look, side),
      near = detail > 1 && !lost;
    socketEye(builder, {
      ...set,
      open: lost ? [0.85, 0.02, 0.05] : table.open,
      field,
      skin,
      reach: table.reach ?? 1.5,
      hood: table.hood ?? 0.5,
      ...table.lie,
      iris: table.irisSize ?? 0.9,
      irisColour: given ? coat.paint(given[i % given.length]) : table.iris,
      pupil: table.pupil,
      deep: near && table.deep ? table.deep : undefined,
      night: table.night,
      thirdLid: near ? table.thirdLid : undefined,
      edge: [0.012, 0.01, 0.009],
      glint: [0.5, 0.53, 0.58],
      wet: EYE_TAG,
      margin: 1.2,
      bone: BONE.head,
      ballBone: side > 0 ? BONE.eyeR : BONE.eyeL,
      lidBone: side > 0 ? BONE.lidR : BONE.lidL,
      segments: near && table.deep ? (table.segments ?? DEEP_SEGMENTS) : SEGMENTS[detail],
      lashes: near ? table.lashes : undefined,
      lashTag: STIFF_TAG,
    });
  });
}

function ears(builder, headTable, coat, bare, detail, head) {
  const furred = headTable.ear.hair?.back === 'body' ? coat.body : coat.ear,
    light = Math.min(1, (coat.pale[0] + coat.pale[1] + coat.pale[2]) / 1.2),
    within =
      headTable.ear.hair?.within === 'dark'
        ? coat.ear.map((v, i) => lerp(1.6 * v, EAR_SKIN[i], 0.12))
        : headTable.ear.hair
          ? coat.earInside.map((v, i) => lerp(1.5 * v, EAR_SKIN[i], 0.7 * light))
          : coat.earInside.map(v => 1.5 * v);
  for (const [side, set] of earsOf(headTable, head)) {
    const shell = {
      ...set,
      inner: bare ? bare.map(v => 1.2 * v) : within,
      outer: bare ?? furred,
      tag: coat.earTag,
      bone: side > 0 ? BONE.earR : BONE.earL,
      rows: EAR[detail][0],
      cols: EAR[detail][1],
    };
    earShell(builder, shell);
    if (detail > 1 && headTable.ear.hair)
      earHair(builder, shell, { side, pale: coat.pale, coat: furred, bright: coat.bright, scale: BODY_METRES, fur: headTable.ear.hair });
  }
}

function teeth(builder, headTable, head) {
  const k = headTable.long,
    way = wayOn(head);
  builder.tv = TOOTH;
  for (const side of [1, -1]) {
    for (const [x, up, along, long, thick] of headTable.upper ?? [])
      spike(builder, head(side * x, up, along), way(side * 0.08, -1, 0.1), {
        bend: way(0, 0, -1),
        long: long * k,
        thick: thick * k,
        colour: IVORY,
        bone: BONE.head,
      });
    for (const [x, up, along, long, thick] of headTable.lower ?? []) {
      const root = head(...hung(headTable, side * x, up, along)),
        tip = head(...hung(headTable, side * x * 1.12, up + 0.1, along + 0.012));
      spike(builder, root, unit(tip.map((v, c) => v - root[c])), {
        bend: way(0, 0, -1),
        long: long * k,
        thick: thick * k,
        colour: IVORY,
        bone: BONE.jaw,
      });
    }
  }
}

// A run of places with another between each two, on the curve through them all.
function curved(run) {
  const at = i => run[Math.min(run.length - 1, Math.max(0, i))];
  return run.flatMap((here, i) =>
    i === run.length - 1 ? [here] : [here, here.map((v, c) => uniformSpline(at(i - 1)[c], v, at(i + 1)[c], at(i + 2)[c], 0.5))],
  );
}

// Tusks: each side's runs of pieces, round and tapering, outside the lips.
function tusks(builder, headTable, detail, head) {
  const sides = [3, 6, 8][detail],
    k = headTable.long,
    lower = (...at) => head(...hung(headTable, ...at));
  builder.tv = TOOTH;
  for (const side of [1, -1])
    for (const [table, place, bone] of [
      [headTable.tusks.upper, head, BONE.head],
      [headTable.tusks.lower, lower, BONE.jaw],
    ]) {
      const run = detail > 1 ? curved(table) : table;
      const rings = run.map(([x, up, along, r], i) => {
        const at = place(side * x, up, along),
          [a, c] = [run[Math.max(0, i - 1)], run[Math.min(run.length - 1, i + 1)]].map(p => place(side * p[0], p[1], p[2])),
          way = unit(c.map((v, n) => v - a[n])),
          u = squareTo([0, 0, 1], way),
          w = [way[1] * u[2] - way[2] * u[1], way[2] * u[0] - way[0] * u[2], way[0] * u[1] - way[1] * u[0]];
        return Array.from({ length: sides }, (_, s) => {
          const turn = (s / sides) * Math.PI * 2,
            n = u.map((v, d) => v * Math.cos(turn) + w[d] * Math.sin(turn));
          return [...at.map((v, d) => v + n[d] * r * k), ...n];
        });
      });
      for (let i = 0; i + 1 < rings.length; i++)
        for (let s = 0; s < sides; s++) {
          const t = (s + 1) % sides,
            [a, c, d, e] = [rings[i][s], rings[i][t], rings[i + 1][t], rings[i + 1][s]];
          for (const p of [a, c, d, a, d, e]) builder.raw(...p, ...IVORY, bone, bone, 1);
        }
    }
}

/** The claws of each foot: `claws(leg)` gives where each springs from, the way it goes, its length and its thickness. */
function claws(builder, landmarks, missing, of) {
  builder.tv = TOOTH;
  for (let leg = 0; leg < 4; leg++) {
    const hind = leg > 1,
      side = leg % 2 ? 1 : -1;
    if (!hind && missing === side) continue;
    for (const { at, way, long, thick, colour = HORN } of of(hind))
      spike(builder, [side * at[0], at[1], at[2]], unit([side * way[0], way[1], way[2]]), {
        bend: [0, -1, 0],
        long,
        thick,
        colour,
        bone: LEGS[leg] + 3,
        rows: 3,
        around: 5,
      });
  }
}

/**
 * @param {import('../builder/builder.js').GB} builder The beast being built, its frame in withers heights.
 * @param {object} options
 * @param {object} options.look Its look.
 * @param {object} options.landmarks Its landmarks.
 * @param {import('./beast-skull.js').BeastHead} options.headTable
 * @param {object} options.coat
 * @param {number} options.detail The detail.
 * @param {(hind: boolean) => object[]} options.clawsOf
 * @param {number[]} [options.bareEar] The colour of ears with no hair on them; an ear wears the coat when it is left out.
 * @param {object} options.field The body's field, and
 * @param {(p: number[], n: number[]) => number[]} options.skin the coat at a point of it: what the eyelids lie on and wear (creature-eye.js).
 */
function beastFace(builder, { look, landmarks, headTable, coat, detail, clawsOf, bareEar, field, skin }) {
  const head = beastHeadFrame(landmarks, headTable);
  eyes(builder, look, landmarks, headTable, coat, detail, head, field, skin);
  ears(builder, headTable, coat, bareEar, detail, head);
  if (headTable.tusks) tusks(builder, headTable, detail, head);
  if (detail < 2) return;
  teeth(builder, headTable, head);
  claws(builder, landmarks, look.missingForeleg, clawsOf);
  if (headTable.whiskers) whiskers(builder, headTable.long, headTable.whiskers, head, field);
}

export { beastEyes, beastFace, beastPupils };
