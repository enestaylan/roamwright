/**
 * The coats of cattle (geometry/animals/cattle-breeds.js): the colour of the hide at each point of the body and the way its hair lies there, and where the
 * long hair grows: a tail's switch, a fleece, a goat's coarse coat and beard, a bison's cape, mop and chaps, a camel's throat and crown.
 *
 * @level part
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { hashNumber } from '../../math/numbers/random.js';
import { mixInto } from '../../math/numbers/vectors.js';
import { tailLine } from './cattle-landmarks.js';
import { headKind, headMarks } from './cattle-head-marks.js';
import { hoofedHair } from './coat-lengths.js';
import { BODY, FULL, POINTS, UNDER } from './coat-shares.js';
import { COAT_FAR, LONG_COAT_FAR, WOOL_FAR, coatTag, woolTag } from './coat-tags.js';

const SKIN = 1, // tag: bare skin
  WET = 1.35, // and a wet nose
  HORNY = 1.15,
  HIDE = [0.05, 0.042, 0.04],
  HOOF = [0.055, 0.046, 0.04],
  PAD = [0.16, 0.13, 0.105],
  CALLUS = [0.2, 0.155, 0.12],
  TEAT = [0.62, 0.45, 0.38],
  EMPTY = [0.01, 0.007, 0.007];

/**
 * The parts of a build's coat, as shares (coat-shares.js): a beast takes its colours from its own coat afterwards. `cloth`: the colour
 * of what lies over a loaded beast's back, which its skin there has too, so that a far beast's coarser back does not show through
 * it.
 *
 * @param {object} build The animal's build.
 * @param {object} o
 * @param {(x: number, y: number, octaves: number, seed: number) => number} o.fbm The world's noise.
 * @param {number[] | null} [cloth=null] The linear colour of what lies over its back.
 */
function cattleCoat(build, { fbm }, cloth = null) {
  const dark = build.kind === 'cattle' || build.kind === 'camel' ? 0.62 : 1;
  return {
    fbm,
    body: BODY,
    legs: POINTS,
    face: [FULL, dark, 0],
    cape: [FULL * 1.4, 0.7, 0],
    long: [FULL * 0.9, 1, 0],
    skin: build.coat.skin ?? HIDE,
    cloth,
  };
}

/**
 * What a build wears on its skin.
 * @param {object} build The build.
 * @param {object} landmarks Its landmarks.
 * @param {(x: number, y: number, z: number, out: number[]) => number[]} place Where a point is on the head (`cattleHeadPlace`).
 * @param {object} coat `cattleCoat`'s.
 * @param {boolean} near Whether its hairs are to be seen.
 * @returns {{ at: Function, grow: Function, lay: Function, colour: Function, long: boolean }} `at` writes the colour and the tag of a point of the
 *   skin; `grow`, `lay` and `colour` are what `creatureLocks` asks for (geometry/animals/creature-locks.js).
 */
function cattleHide(build, landmarks, place, coat, near) {
  const { fbm } = coat,
    hair = build.hair ?? {},
    marks = headMarks(build),
    lengthAt = hoofedHair(build, landmarks),
    onIt = { face: 0, along: 0, up: 0 }, // where on the head a point is, for its hair's length
    at3 = [0, 0, 0],
    bovine = build.kind === 'cattle' || build.kind === 'bison',
    cervine = headKind(build) === 'deer', // pale about the eyes, at the nose's end and down the throat
    shaggy = !!(hair.coarse || hair.cape),
    fleeceTo = [landmarks.knee[0] + 0.062, landmarks.hock[0] + 0.05],
    tail = tailLine(landmarks, build),
    tailEnd = tail[tail.length - 1][0],
    tailTop = tail[1][0],
    // how much a point is of the head, and where on it
    onHead = (x, y, z) => {
      const [across, up, along] = place(x, y, z, at3);
      return z > landmarks.poll[1] - 0.02 && along > -0.05 && along < 1.15 && up > -0.42 && up < 0.3 && Math.abs(across) < 0.4
        ? sstep(-0.02, 0.07, along)
        : 0;
    },
    // from the neck, where it is none of the head's colour, on to the cheek
    fromNeck = z => sstep(landmarks.poll[1] - 0.02, landmarks.poll[1] + 0.09, z),
    onTail = (x, y, z) => (z < landmarks.dock[1] - 0.012 && Math.abs(x) < 0.036 && Math.abs(z - landmarks.tail[1][1]) < 0.07 ? 1 : 0),
    fleeceAt = (y, z, face, along) =>
      build.wool ? (1 - face * sstep(0.17, 0.25, along)) * sstep(0, 0.03, y - (z < 0 ? fleeceTo[1] : fleeceTo[0])) : 0,
    // a bison's long hair: over the hump, the shoulders and the neck, and down its forelegs
    capeAt = (x, y, z) => {
      const edge = 0.02 + 0.09 * (y - 0.6) + 0.05 * (fbm(y * 9, z * 9 + x * 4, 2, 31) - 0.5);
      return sstep(edge - 0.05, edge + 0.2, z) * sstep(landmarks.knee[0] - 0.02, landmarks.knee[0] + 0.06, y);
    };

  // the way the hair lies in the body's upright plane, 0 straight back to pi straight forward
  function layAngle(x, y, z, ny, face, along) {
    if (face > 0.5) return Math.PI - landmarks.slope - 0.08 - 0.6 * sstep(0.3, 0.05, along);
    if (onTail(x, y, z)) return 1.5;
    const legs = sstep(landmarks.elbow[0] + 0.1, landmarks.elbow[0] - 0.03, y),
      neck = sstep(landmarks.shoulder[1] - 0.02, landmarks.shoulder[1] + 0.1, z),
      side = 1 - sstep(0.4, 0.95, ny),
      barrel = lerp(0.1, 0.72, side * sstep(0.95, 0.55, y));
    return lerp(lerp(barrel, 0.95, neck), 1.52, legs);
  }

  function hairAt(point, ny, face, cape) {
    onIt.face = face;
    onIt.up = at3[1];
    onIt.along = at3[2];
    return lengthAt(point, ny, onIt, cape);
  }

  function at(col, x, y, z, nx, ny, nz, open) {
    const face = onHead(x, y, z),
      [across, up, along] = at3,
      lateral = Math.abs(x),
      hind = z < 0,
      above = sstep(0.55, 1, ny) * sstep(0.7, 0.85, y),
      below = sstep(-0.2, -0.85, ny) * sstep(0.35, 0.5, y) * (1 - face),
      inner = sstep(landmarks.elbow[0] + 0.05, landmarks.knee[0], y) * sstep(0.2, -0.7, nx * Math.sign(x)),
      patch = fbm(z * 4.5 + x * 3 + 40, y * 5.5, 3, 5) - 0.5,
      grain = fbm(z * 34 + x * 21, y * 34, 2, 9) - 0.5,
      ragged = fbm(x * 40 + z * 30 + 9, y * 24, 2, 3) - 0.5,
      wool = fleeceAt(y, z, face, along),
      // the legs' own colour comes up over the knee and the hock
      legTop = build.wool ? fleeceTo[hind ? 1 : 0] + 0.06 : hind ? landmarks.hock[0] + 0.09 : landmarks.knee[0] + 0.12,
      leg = (1 - face) * sstep(legTop, build.wool ? legTop - 0.02 : legTop - (hind ? 0.14 : 0.15), y + 0.05 * ragged),
      cape = hair.cape && !face ? capeAt(x, y, z) : 0,
      tone =
        (1 -
          (build.wool ? 0.03 : 0.13) * above -
          (build.wool ? 0 : 0.14) * (1 - face) * sstep(0.66, 0.46, y) +
          0.06 * below +
          0.05 * inner +
          0.2 * patch +
          0.1 * grain) *
        lerp(face ? 0.6 : 0.45, 1, open);
    for (let i = 0; i < 3; i++) col[i] = coat.body[i];
    if (!build.wool) mixInto(col, UNDER, Math.min(1, 0.95 * below + 0.5 * inner));
    if (bovine && !face) mixInto(col, POINTS, 0.42 * sstep(landmarks.shoulder[1] - 0.1, landmarks.shoulder[1] + 0.12, z) * (1 - below)); // the neck is darker
    if (cervine && !face)
      mixInto(
        col,
        UNDER,
        0.85 * sstep(landmarks.shoulder[1] - 0.02, landmarks.shoulder[1] + 0.08, z) * sstep(0.25, -0.35, ny - 0.4 * nz + 0.4 * patch),
      );
    if (cape) mixInto(col, coat.cape, cape);
    if (cape) mixInto(col, coat.long, cape * sstep(0.62, 0.4, y));
    mixInto(col, coat.legs, leg * (1 - wool));
    // a deer's dark face runs out over the cheek, with no edge at the neck
    const cheek = cervine ? sstep(-0.06, -0.24, up) * sstep(0.48, 0.2, along) + sstep(0.12, 0, along) : 0;
    if (face)
      mixInto(
        col,
        coat.face,
        face * sstep(0.12, 0.62, fromNeck(z) + 0.5 * patch + 0.25 * ragged) * (1 - wool) * (1 - 0.9 * Math.min(1, cheek)),
      );
    if (hair.mop && face) mixInto(col, coat.long, face * 0.92);
    // a fleece is dirty where it hangs low and lies uppermost, clean in its folds
    if (wool) mixInto(col, UNDER, wool * (0.16 + 0.3 * sstep(0.62, 0.4, y) + 0.3 * Math.max(0, patch) + 0.12 * above));
    for (let i = 0; i < 3; i++) col[i] *= tone;
    if (hair.switch && onTail(x, y, z)) mixInto(col, coat.long, 0.85 * sstep(lerp(tailTop, tailEnd, 0.45), lerp(tailTop, tailEnd, 0.8), y));
    if (build.hump && !build.packed) mixInto(col, coat.long, 0.55 * sstep(0.98 + 0.1 * build.hump, 1.0 + 0.2 * build.hump, y) * tone); // the tuft on the hump is darker
    if (coat.cloth && y > 0.86) mixInto(col, coat.cloth, sstep(0.26, 0.24, z + 0.01) * sstep(-0.28, -0.26, z));
    let tag = near
      ? wool > 0.5
        ? woolTag()
        : coatTag(layAngle(x, y, z, ny, face, along), hairAt([x, y, z], ny, face, cape))
      : wool > 0.5
        ? WOOL_FAR
        : shaggy
          ? LONG_COAT_FAR
          : COAT_FAR;
    const bare = face ? headAt(col, across, up, along, ny, open) : footAt(col, x, y, z, ny, ragged);
    if (bare > 0.4) tag = bare > 2 ? HORNY : bare > 1 ? WET : SKIN;
    if (build.udder && !bare) {
      const bag = sstep(
        1.25,
        0.85,
        Math.hypot(
          lateral / (0.1 * build.udder),
          (y - landmarks.stifle[0] + 0.07) / (0.11 * build.udder),
          (z - landmarks.stifle[1] + 0.085) / (0.15 * build.udder),
        ),
      );
      if (bag > 0) {
        mixInto(
          col,
          TEAT.map(v => v * tone),
          sstep(0.2, 0.6, bag),
        );
        if (bag > 0.6) tag = SKIN;
      }
    }
    col[3] = tag;
  }

  // What part of the body a point is of, -1 the muzzle to 1 the hooves, and how soon it turns white on a beast with white on it.
  function partOf(x, y, z) {
    const face = onHead(x, y, z);
    if (face) return -Math.max(0, Math.min(1, at3[2])) * face * fromNeck(z);
    return onTail(x, y, z) ? 0 : Math.max(0, Math.min(1, 1 - y / (landmarks.elbow[0] - 0.02)));
  }
  // How far a place looks up, -1 the underside to 1 the back, by where it is round the line through the body and the neck: the skin itself looks down in
  // every fold as well, and each fold would be a speck of white.
  const { trunk } = landmarks.kind,
    neckLine = [landmarks.neck, landmarks.poll],
    steep = Math.atan2(neckLine[1][0] - neckLine[0][0], neckLine[1][1] - neckLine[0][1]),
    looksUp = (x, y, z) => {
      let i = 1;
      while (i < trunk.length - 1 && trunk[i][0] < z) i++;
      const [a, c] = [trunk[i - 1], trunk[i]],
        t = clamp((z - a[0]) / (c[0] - a[0]), 0, 1),
        onNeck = sstep(neckLine[0][1] - 0.06, neckLine[0][1] + 0.06, z),
        above = lerp(
          y - (lerp(a[1], c[1], t) + lerp(a[2], c[2], t)) / 2,
          (y - neckLine[0][0]) * Math.cos(steep) - (z - neckLine[0][1]) * Math.sin(steep),
          onNeck,
        );
      return (above / Math.hypot(above, x, 1e-3)) * lerp(1, Math.cos(steep), onNeck);
    };
  function reachOf(x, y, z) {
    const up = looksUp(x, y, z),
      face = onHead(x, y, z),
      along = at3[2],
      part = partOf(x, y, z),
      barrel = 0.36 + 0.32 * sstep(-0.1, -0.8, up) - 0.12 * sstep(0.5, 1, up);
    if (face)
      return lerp(
        barrel,
        0.5 + 0.26 * clamp(along, 0, 1) + 0.26 * clamp((0.092 - Math.abs(x) / landmarks.head) / 0.07, 0, 1) * sstep(0.05, 0.2, along),
        face * fromNeck(z),
      );
    if (onTail(x, y, z)) return 0.36 + 0.45 * sstep(lerp(tailTop, tailEnd, 0.4), lerp(tailTop, tailEnd, 0.7), y);
    return lerp(barrel, 0.42 + 0.56 * part, sstep(0, 0.2, part));
  }

  // The hoof's horn under the hair of the coronet, the dewclaws, a camel's soles, nails and kneeling pads. Returns how bare it is, over 2 for horn.
  function footAt(col, x, y, z, ny, ragged) {
    const hind = z < 0,
      fetlock = hind ? landmarks.hindFetlock : landmarks.fetlock,
      toe = hind ? landmarks.hindHoof[1] : landmarks.hoof[1],
      thickness = build.bone;
    if (build.pads) {
      const sole = sstep(0.024, 0.014, y),
        nail = sstep(0.028, 0.034, z - toe) * sstep(0.042, 0.034, y) * sstep(0.014, 0.02, y),
        callus = Math.max(
          sstep(0.075, 0.045, Math.hypot(x * 0.9, (y - 0.515) * 1.6, (z - landmarks.hoof[1] + 0.1) * 0.75)) * sstep(-0.1, -0.5, ny),
          sstep(
            0.032,
            0.02,
            Math.hypot((Math.abs(x) - landmarks.sx) * 0.8, (y - landmarks.knee[0] - 0.008) * 0.65, z - landmarks.knee[1] - 0.034),
          ),
          sstep(0.03, 0.02, Math.hypot(Math.abs(x) - landmarks.sx, y - landmarks.elbow[0] + 0.008, z - landmarks.elbow[1] + 0.045)),
          sstep(0.03, 0.02, Math.hypot(Math.abs(x) - landmarks.hx, (y - landmarks.stifle[0]) * 0.8, z - landmarks.stifle[1] - 0.045)),
        );
      mixInto(col, CALLUS, callus);
      mixInto(col, PAD, sole);
      mixInto(col, HOOF, nail);
      return Math.max(sole, callus, nail > 0.5 ? 2.5 : 0);
    }
    if (y > fetlock[0] + 0.01) return 0;
    const horn = sstep(0.052, 0.045, y + 0.006 * ragged),
      claw =
        sstep(fetlock[0] - 0.036, fetlock[0] - 0.03, y) *
        sstep(fetlock[0] - 0.006, fetlock[0] - 0.012, y) *
        sstep(fetlock[1] - 0.021 * thickness, fetlock[1] - 0.026 * thickness, z),
      share = Math.max(horn, claw);
    mixInto(
      col,
      HOOF.map(v => v * (0.85 + 0.25 * Math.sin(y * 1300) * horn + 0.8 * ragged)),
      share,
    );
    return share > 0.5 ? 2.5 : 0;
  }

  // The head's bare skin: a wet square nose on cattle with a pale ring of hair above it, slit nostrils and lips on the rest, the rims of the eyes.
  function headAt(col, across, up, along, ny, open) {
    const ax = Math.abs(across),
      eye = Math.hypot((ax - marks.eye[0]) * 0.6, up - marks.eye[1], (along - marks.eye[2]) * 0.85),
      rim = sstep(marks.r * (bovine ? 1.4 : 1.0), marks.r * (bovine ? 1.0 : 0.72), eye),
      // a nostril is drawn out up the side of the nose
      drawn = clamp((ax - marks.nostril[0]) * 0.75 + (up - marks.nostril[1]) * 0.35 - (along - marks.nostril[2]) * 0.55, 0, 0.04),
      nose = Math.hypot(
        ax - marks.nostril[0] - drawn * 0.75,
        up - marks.nostril[1] - drawn * 0.35,
        along - marks.nostril[2] + drawn * 0.55,
      ),
      lips = sstep(0.05, 0.02, Math.abs(up - marks.mouth[0])) * sstep(0.7, 0.85, along),
      pad = bovine
        ? sstep(0.875, 0.915, along - 0.5 * Math.max(0, up)) * sstep(-0.142, -0.12, up)
        : Math.max(
            sstep(0.044, 0.02, nose) * sstep(0.88, 0.93, along),
            // and from the one nostril to the other over the cleft of the lip
            cervine ? 0 : sstep(0.062, 0.035, ax) * sstep(-0.018, -0.045, up) * sstep(-0.135, -0.11, up) * sstep(0.955, 0.985, along),
          ),
      ring = bovine ? sstep(0.7, 0.82, along) * (1 - pad) : 0;
    mixInto(col, UNDER, 0.9 * ring);
    if (cervine) {
      const end = sstep(0.93, 0.99, along) * sstep(0.02, -0.02, up),
        chin = sstep(-0.17, -0.2, up) * sstep(0.6, 0.75, along);
      mixInto(col, UNDER, Math.max(0.7 * end, 0.8 * chin, 0.6 * sstep(2.1 * marks.r, 1.2 * marks.r, eye) * (1 - rim)));
    }
    if (bovine) mixInto(col, coat.long, 0.3 * sstep(0.12, 0.05, eye) * (1 - rim)); // darker about the eyes
    mixInto(col, coat.skin, Math.max(rim, pad, 0.6 * lips * (bovine ? 1 : 0.5)));
    if (along > 0.55)
      mixInto(
        col,
        EMPTY,
        sstep(0.75, 0.35, open) *
          Math.max(sstep(bovine ? 0.12 : 0.06, bovine ? 0.05 : 0.026, nose), sstep(0.03, 0.012, Math.abs(up - marks.mouth[0]))),
      );
    return pad > 0.5 ? (bovine ? 1.5 : 1) : rim > 0.5 ? 1 : 0;
  }

  function lay(at, n, out) {
    const [x, y, z] = at,
      face = onHead(x, y, z),
      along = at3[2],
      a = layAngle(x, y, z, n[1], face, along);
    out[0] = n[0] * 0.25;
    out[1] = -Math.sin(a);
    out[2] = -Math.cos(a);
  }

  // What grows at a point of the skin (geometry/animals/creature-locks.js).
  function grow(at, n, out) {
    const [x, y, z] = at,
      face = onHead(x, y, z),
      [across, up, along] = at3,
      own = 0.75 + 0.5 * hashNumber(x * 311 + y * 733 + z * 127);
    out.dense = out.length = 0;
    out.half = 0.007;
    out.lift = 0.12;
    out.raised = -1;
    out.fall = 0;
    const patch = (dense, length, half, lift, fall = 0) => {
      if (dense <= out.dense || length <= 0.004) return;
      out.dense = dense;
      out.length = length * own;
      out.half = half;
      out.lift = lift;
      out.fall = fall;
    };
    if (hair.switch && onTail(x, y, z)) {
      const end = sstep(lerp(tailTop, tailEnd, 0.62), lerp(tailTop, tailEnd, 0.96), y);
      patch(12 * end, 0.17 * hair.switch * (0.5 + 0.5 * end), 0.0045, 0.1, 0.8);
    }
    if (hair.poll && face)
      patch(2.4 * sstep(0.17, 0.06, along) * sstep(-0.02, 0.02, up) * sstep(0.12, 0.08, Math.abs(across)), 0.05 * hair.poll, 0.005, 0.13);
    if (hair.fleece) {
      const wool = fleeceAt(y, z, face, along) * (1 - 0.9 * sstep(0.2, 0.08, Math.abs(along)) * sstep(-0.1, 0, up)); // close on the crown, where a lock would stand up as a spike
      if (wool > 0.3) patch(wool * (face ? 0.7 : 1), (face ? 0.017 : 0.038) * hair.fleece, face ? 0.0062 : 0.0085, face ? 0.05 : 0.17);
    }
    if (hair.coarse && !face && y > landmarks.knee[0]) {
      const low = sstep(0.1, -0.7, n[1]) * sstep(0.4, 0.5, y),
        spine = sstep(0.7, 0.98, n[1]) * sstep(0.85, 0.95, y),
        breech = sstep(landmarks.hindHoof[1] + 0.02, landmarks.hindHoof[1] - 0.06, z) * sstep(0.45, 0.6, y);
      patch(
        0.5 + 0.5 * Math.max(low, spine, breech),
        (0.05 + 0.05 * Math.max(low, 0.6 * spine, 0.6 * breech)) * hair.coarse,
        0.0045,
        0.1,
        0.45 * low,
      );
      if (onTail(x, y, z)) patch(3, 0.075 * hair.coarse, 0.006, 0.3);
    }
    if (hair.beard && face) {
      const chin = hair.mop
        ? sstep(0.16, 0.3, along) * sstep(0.98, 0.8, along) * sstep(-0.12, -0.2, up)
        : sstep(0.72, 0.8, along) * sstep(0.98, 0.93, along) * sstep(-0.12, -0.15, up);
      patch(chin * (hair.mop ? 2 : 9), (hair.mop ? 0.15 : 0.1) * hair.beard * (0.6 + 0.4 * chin), 0.004, 0.12, 0.9);
    }
    if (hair.mop && face) {
      const crown = sstep(0.42, 0.2, along) * sstep(-0.12, 0.0, up),
        cheek = sstep(0.62, 0.35, along) * sstep(0.02, -0.1, up);
      patch(2.4 * crown, 0.075 * hair.mop, 0.0055, 0.6);
      patch(1.6 * cheek, 0.06 * hair.mop, 0.005, 0.3);
      patch(0.9 * sstep(0.8, 0.55, along), 0.026, 0.0045, 0.2);
    }
    if (hair.cape && !face) {
      const cape = capeAt(x, y, z),
        arm = sstep(0.45, 0.36, y) * cape, // the chaps of the forelegs
        under = sstep(0, -0.7, n[1]) * sstep(0.3, 0.36, y) * sstep(0.62, 0.45, y);
      if (cape > 0.15)
        patch(
          cape * (1 + 0.8 * arm + 0.8 * under),
          (0.05 + 0.055 * arm * (hair.chaps ?? 0) + 0.075 * under) * hair.cape * (0.35 + 0.65 * cape),
          0.0052,
          0.2 - 0.1 * Math.max(arm, under),
          0.55 * Math.max(arm, under),
        );
    }
    if (hair.throat && !face) {
      const u = sstep(0.12, 0.03, Math.abs(x)) * sstep(landmarks.shoulder[1], landmarks.shoulder[1] + 0.08, z);
      patch(u * sstep(0, -0.6, n[1] - 0.4 * n[2] * -1), 0.05 * hair.throat, 0.004, 0.14, 0.5);
    }
    if (hair.topknot) {
      if (face) patch(7 * sstep(0.2, 0.08, along) * sstep(0.02, 0.05, up), 0.04 * hair.topknot, 0.0024, 0.2);
      // the tuft along the top of the hump, swept back
      else if (build.hump && !build.packed)
        patch(
          4 * sstep(0.98 + 0.12 * build.hump, 1.0 + 0.16 * build.hump, y) * sstep(0.075, 0.035, Math.abs(x)),
          0.05 * hair.topknot,
          0.0034,
          0.13,
        );
    }
    // the wool a camel keeps the year round over its shoulders and the sides of its hump, in short curled locks
    if (hair.mantle && !face && !build.packed) {
      const shoulder =
          sstep(0.2, 0.08, Math.hypot((y - landmarks.blade[0] + 0.1) * 0.7, z - landmarks.blade[1] + 0.02)) *
          sstep(0.95, 0.6, Math.abs(n[1])),
        flank = sstep(0.93, 1.0, y) * sstep(0.03, 0.06, Math.abs(x));
      patch(1.1 * Math.max(shoulder, 0.8 * flank), 0.048 * hair.mantle, 0.0056, 0.12, 0.35);
    }
  }

  const own = [0, 0, 0, 0];
  function colour(at3d, n, open, tone, t) {
    at(own, at3d[0], at3d[1], at3d[2], n[0], n[1], n[2], open);
    // the locks of a coat are lighter at their tips, where the weather has bleached them, and no two are one colour; those of a fleece are all but alike
    const v = build.wool && own[3] === woolTag() ? 0.88 + 0.16 * tone + 0.09 * t : (0.86 + 0.2 * tone) * (0.88 + 0.2 * t);
    return [own[0] * v, own[1] * v, own[2] * v];
  }
  return { at, grow, lay, colour, partOf, reachOf, shaggy };
}

export { cattleCoat, cattleHide };
