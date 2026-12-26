/**
 * A canine's coat (canine-body.js builds the animal): its colours from its look and its breed, the colour of its skin at each point, which way
 * the hair lies there and how long it grows.
 * @module
 */

import { hashNumber, mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { mixed } from '../../math/numbers/vectors.js';
import { FACE, GAPE, HINGE, STOP, canineHeadPlace, faceOf, tailLine } from './canine-landmarks.js';
import { clawedHair } from './coat-lengths.js';
import { BODY, POINTS, UNDER } from './coat-shares.js';
import { COAT_FAR, LONG_COAT_FAR, coatTag } from './coat-tags.js';
import { C } from '../builder/primitives.js';

const GAIN = 1.25, // a coat's colour is given as it looks; in the sun's exposure it needs this much to keep its form
  NOSE = [0.013, 0.012, 0.013],
  LIP = [0.016, 0.013, 0.013],
  MOUTH = [0.2, 0.055, 0.05],
  TONGUE = [0.42, 0.13, 0.12],
  HIDE = [0.27, 0.19, 0.17], // bare hide where the coat has gone
  WELT = [0.33, 0.25, 0.22], // an old scar
  WHITE = [0.62, 0.59, 0.53],
  GREY = [0.34, 0.33, 0.32],
  WET = 1.35, // tag: the leather of the nose
  BARE = 1,
  SINEW = [0.17, 0.125, 0.08], // dried tendon and bone, where the hide of one long dead has split
  EMPTY = [0.012, 0.01, 0.009], // what lies open under it
  SHAGGY = 0.55; // the fur of a breed from which its coat is a long one

/**
 * The colours of a canine's coat.
 *
 * @param {object} look Its look: c1 the body, c2 the darker back and c3 the pale parts (sRGB hex); with c1 'shared', the shares of a coat
 *   (geometry/animals/coat-shares.js) for a skin that dogs of many colours wear.
 * @param {object} build Its breed's numbers.
 * @param {(x: number, y: number, octaves: number, seed: number) => number} fbm The world's noise.
 * @returns {object} The coat: its colours and what gives the colour at a point.
 */
function canineCoat(look, build, fbm) {
  const shared = look.c1 === 'shared',
    paint = hex => C(hex).map(v => v * GAIN),
    body = shared ? BODY : paint(look.c1 ?? 0x6a5c4c),
    dark = shared ? POINTS : paint(look.c2 ?? 0x2a2420).map(v => v * 0.62),
    light = Math.max(...body),
    // the pale parts of a dark coat stay in its own range unless they are painted
    pale = shared
      ? UNDER
      : look.c3 === undefined
        ? body.map((v, i) => lerp(v * 1.25, 0.5 * v + [0.27, 0.235, 0.185][i], sstep(0.02, 0.2, light)))
        : paint(look.c3),
    // the lips, the cheeks, the chin and the throat of a wild one
    bright = mixed(pale, WHITE, shared ? 0 : 0.85),
    seed = shared ? 7 : ((look.c1 ?? 7) % 97) + 3,
    R = mulberry32(seed * 131),
    white = shared ? 0 : build.white * hashNumber(seed * 7.7 + (look.h ?? 1) * 311),
    scars = Array.from({ length: build.scars }, () => {
      const z = -0.42 + 0.95 * R(),
        y = 0.62 + 0.3 * R(),
        a = (R() - 0.5) * 2.2,
        l = 0.03 + 0.05 * R();
      return [R() < 0.5 ? -1 : 1, z - Math.cos(a) * l, y - Math.sin(a) * l, z + Math.cos(a) * l, y + Math.sin(a) * l];
    }),
    long = build.fur > SHAGGY;
  return {
    paint,
    body,
    dark,
    pale,
    bright,
    seed,
    scars,
    white,
    fbm,
    long,
    shared,
    lid: mixed(shared ? HIDE : body, LIP, 0.55),
    ear: mixed(body, dark, Math.max(build.mask > 0.5 ? 0.75 : 0.3 + 0.25 * build.saddle, build.socks)),
    earInside: mixed(shared ? HIDE : mixed(pale, WHITE, 0.6 * build.cheeks), HIDE, 0.35 - 0.2 * build.cheeks),
    earHair: mixed(pale, WHITE, shared ? 0 : 0.85 * build.cheeks),
    whisker: mixed(dark, LIP, 0.6),
    earTag: long ? LONG_COAT_FAR : COAT_FAR,
  };
}

// The way the hair lies, in the body's upright plane, 0 straight back to pi straight forward: back over the crown and the cheeks from the nose, down
// and back along the neck, back along the barrel and ever more down its side, down the legs.
function layAngle(landmarks, build, x, y, z, ny, face) {
  if (face > 0.99) return 0.1;
  const legs = sstep(landmarks.elbow[0] + 0.12, landmarks.elbow[0] - 0.02, y),
    neck = sstep(landmarks.fore + 0.02, landmarks.fore + 0.16, z),
    side = 1 - sstep(0.35, 0.95, ny),
    barrel = lerp(0.12, 0.62, side * sstep(0.95, 0.6, y)),
    girdle =
      Math.max(sstep(landmarks.fore - 0.14, landmarks.fore, z), sstep(landmarks.hind + 0.22, landmarks.hind + 0.05, z)) *
      side *
      sstep(0.95, 0.75, y);
  if (z < landmarks.dock[1] - 0.02) return clamp(Math.PI / 2 - 0.35 * (build.tail[1] < 0.3 ? 1 : 3.4 * build.tail[1]), 0.05, 1.5);
  return lerp(lerp(lerp(lerp(barrel, 1.05, girdle), 0.95 * side + 0.15, neck), 1.45, legs), 0.1, face);
}

/**
 * @param {object} coat `canineCoat`'s.
 * @param {object} landmarks The landmarks.
 * @param {object} build The build.
 * @param {number} near Metres to a withers height of a body near enough for its hairs to be seen, else 0.
 * @returns {{ at: Function, colour: Function, lay: Function, grow: Function, parted: { beside: Function, within: Function } | null }} `at` writes the colour and the tag of the skin at a point into `col`, as
 *   `withSkin` asks; `lay`, `grow` and `colour` are what the locks of its coat ask (creature-locks.js).
 */
function canineHide(coat, landmarks, build, near) {
  const { body, dark, pale, bright, white, fbm, scars, long } = coat,
    faceTable = faceOf(build),
    place = [0, 0, 0],
    onHead = canineHeadPlace(landmarks, build),
    lengthAt = clawedHair(build, landmarks, true),
    onIt = { face: 0, along: 0, up: 0 }, // where on the head a point is, for its hair's length
    tail = tailLine(landmarks, build),
    from = landmarks.poll[1] + 0.02 * build.head,
    flat = long ? LONG_COAT_FAR : COAT_FAR,
    points = build.pale,
    patch = { whole: 0, within: -1 }, // the white of its patches: 1 all of it asked for, -1 none, 0 as it lies; and how far within it the last point was
    weltOn = WELT.map((v, i) => lerp(v, body[i] * 1.8, 0.55)), // healed hide, near the coat's own depth
    mix = (col, to, share) => {
      for (let i = 0; i < 3; i++) col[i] += (to[i] - col[i]) * share;
    };
  // how far along the tail a point is, 0 on the body
  const tailAt = (y, z) => {
    if (z > landmarks.dock[1] + 0.005) return 0;
    let best = 1e9,
      u = 0;
    for (let i = 0; i < tail.length; i++) {
      const d = Math.hypot(y - tail[i][0], z - tail[i][1]) - tail[i][2];
      if (d < best) {
        best = d;
        u = i / (tail.length - 1);
      }
    }
    return best < 0.035 ? u : 0;
  };
  const faceAt = (y, z) =>
    z > landmarks.poll[1] - 0.02 * build.head && y > landmarks.poll[0] - 0.42 * build.head ? sstep(-0.01, 0.05, place[2]) : 0;

  const whiteShare = (within, soft) => (patch.whole ? Math.max(0, patch.whole) : sstep(-soft, soft, within));

  function at(col, x, y, z, nx, ny, nz, open) {
    patch.within = -1;
    onHead(x, y, z, place);
    const [across, up, along] = place,
      side = Math.abs(x),
      out = nx * Math.sign(x),
      face = z > from - 0.1 ? faceAt(y, z) : 0,
      brush = face ? 0 : tailAt(y, z),
      haunch = sstep(landmarks.hind + 0.42, landmarks.hind + 0.34, z), // the flank, the thigh and the shank keep the body's colour down to the hock, for they fold together
      high = lerp(landmarks.floor + 0.02, landmarks.hock[0] + 0.05, haunch),
      leg = face || brush ? 0 : sstep(high, high - 0.08, y),
      ragged = fbm(z * 9 + x * 4 + 31, y * 9, 3, coat.seed) - 0.5,
      streak = fbm(z * 26 + 7, y * 26 + x * 20, 2, coat.seed + 3) - 0.5,
      rump = haunch * sstep(-0.1, 0.5, out), // over the outside of the haunch the back's dark comes down further, and is gone at the hock
      top = Math.max(
        sstep(0.64, 0.88, y + 0.1 * ragged - 0.05 * sstep(0.1, 0.06, side) + 0.06 * ny),
        0.8 * rump * sstep(landmarks.hock[0] + 0.02, landmarks.stifle[0], y + 0.1 * ragged),
      ),
      cape = sstep(landmarks.fore - 0.42, landmarks.fore - 0.1, z) * 0.35, // the back's dark comes lowest over the shoulders
      saddle = (1 - face) * (1 - leg) * build.saddle * clamp(top + cape * sstep(0.62, 0.85, y) + 0.35 * streak * top, 0, 1),
      belly =
        (1 - face) *
        (1 - brush) *
        points *
        sstep(lerp(-0.1, -0.5, haunch), lerp(-0.75, -0.95, haunch), ny + 0.4 * ragged) *
        lerp(1, sstep(0.085, 0.045, side), haunch) * // the web of skin before the stifle faces out when the dog sits
        sstep(0.9, 0.62, y),
      bib = (1 - face) * points * sstep(landmarks.fore + 0.08, landmarks.fore + 0.17, z) * sstep(0.35, -0.45, ny) * 0.8,
      // the outside of the hind leg pales only below the hock, for the whole shank lies on the flank of one that sits
      outside = lerp(0.35, 0.04, haunch * sstep(landmarks.hock[0] - 0.06, landmarks.hock[0] + 0.05, y)),
      inside = leg * points * lerp(outside, 1, sstep(0.3, -0.6, out)) * lerp(1, sstep(0.36, 0.18, y), 0.6 * haunch);
    for (let i = 0; i < 3; i++) col[i] = body[i];
    mix(col, dark, brush ? 0 : 0.9 * saddle);
    mix(col, pale, Math.max(belly, bib, inside * 0.85));
    mix(col, bright, build.cheeks * bib);
    if (leg) {
      if (build.agouti && z > 0)
        mix(col, dark, 0.45 * build.agouti * sstep(0.35, 0.95, nz) * sstep(0.16, 0.24, y) * sstep(landmarks.elbow[0], 0.36, y)); // the streak down a wolf's foreleg
      if (build.socks) mix(col, dark, build.socks * sstep(0.32, 0.1, y + 0.1 * ragged));
    }
    if (brush) {
      mix(
        col,
        dark,
        Math.max(
          build.agouti * sstep(0.68, 0.88, brush + 0.2 * ragged),
          build.saddle * 0.7 * sstep(-0.2, 0.6, ny),
          0.6 * build.agouti * sstep(0.1, 0.03, Math.abs(brush - 0.26)) * sstep(0, 0.5, ny),
        ),
      );
      mix(col, pale, points * 0.7 * sstep(-0.1, -0.7, ny) * (1 - build.agouti * sstep(0.6, 0.85, brush)));
      mix(col, bright, build.cheeks * build.socks * sstep(0.8, 0.9, brush + 0.1 * ragged)); // a red fox's white tip
    }
    if (build.mottle)
      mix(col, dark, build.mottle * 0.85 * sstep(0.52, 0.62, fbm(z * 5.5 + x * 2.2 + 11, (y + side * 0.7) * 5.5, 3, coat.seed)));
    if (white && face < 1) {
      const soon = Math.max(whiteAt(y, z, ny, brush), 0.75 * sstep(0.5, 0.7, fbm(z * 3.4 + 17, y * 3.4 + x * 2.6, 2, coat.seed + 9)));
      patch.within = (soon + 0.16 * ragged - 1 + white) / 0.18;
      mix(col, WHITE, whiteShare(patch.within, 0.2));
    }
    // a coat is never one colour: tufts paler and darker, the undercoat showing where it parts
    const tone =
      (1 + 0.5 * ragged * (0.5 + 0.5 * build.agouti) + (0.35 + 0.5 * build.agouti) * streak * (1 - leg)) * lerp(0.38, 1.06, open);
    for (let i = 0; i < 3; i++) col[i] *= tone;
    if (near) {
      onIt.face = face;
      onIt.along = along;
      onIt.up = up;
      col[3] = coatTag(layAngle(landmarks, build, x, y, z, ny, face), near * lengthAt([x, y, z], ny, onIt));
    } else col[3] = flat;
    if (face) faceAtPoint(col, across, up, along, nx, ny, nz, open, face);
    else if (build.mange) {
      const bare = build.mange * sstep(0.6, 0.68, fbm(z * 8 + x * 5 + 40, y * 8 + 7, 2, coat.seed + 5));
      mix(col, HIDE, 0.7 * bare);
      if (bare > 0.5) col[3] = BARE;
    }
    if (build.withered) wither(col, x, y, z, face, brush, along, up, across, open);
    if (!face && !brush)
      for (const [s, z0, y0, z1, y1] of scars) {
        if (s * x < 0.02) continue;
        const t = clamp(((z - z0) * (z1 - z0) + (y - y0) * (y1 - y0)) / ((z1 - z0) ** 2 + (y1 - y0) ** 2), 0, 1),
          welt = sstep(0.009, 0.003, Math.hypot(z - z0 - (z1 - z0) * t, y - y0 - (y1 - y0) * t) + 0.004 * ragged);
        mix(col, weltOn, 0.7 * welt);
      }
  }

  // How far the hide of one long dead has gone at a place: split along the tendons of the legs, in rags over the ribs and the flank, off the bridge of the nose.
  function torn(x, y, z, face, brush, along) {
    const legs = sstep(landmarks.elbow[0] + 0.02, landmarks.elbow[0] - 0.08, y),
      cords = fbm((x + z) * 90 + 3, y * 9, 2, 7),
      rags = fbm(z * 9 + x * 4, y * 15 + z * 5, 3, 13);
    return (
      build.withered *
      Math.max(
        (1 - face) * legs * sstep(0.5, 0.6, cords),
        (1 - face) * (1 - legs) * (1 - 0.5 * brush) * sstep(0.56, 0.63, rags),
        face * sstep(0.5, 0.6, rags) * sstep(0.02, 0.12, along),
      )
    );
  }
  function wither(col, x, y, z, face, brush, along, up, across, open) {
    const gone = torn(x, y, z, face, brush, along),
      socket =
        face *
        sstep(
          1.25,
          0.9,
          Math.hypot(Math.abs(across) - faceTable.eye[0], (up - faceTable.eye[1]) * 1.15, along - faceTable.eye[2]) / faceTable.orb,
        ),
      dry = 0.5 + 0.9 * fbm(x * 130 + z * 130, y * 30, 2, 5);
    // a tongue and gums dried black; what is left of the coat has lost its colour, and what is under it is dry
    if (face) mix(col, [0.05, 0.034, 0.024], build.withered * sstep(1.3, 1.9, col[0] / (col[1] + 0.004)));
    const grey = 0.3 * (col[0] + col[1] + col[2]);
    mix(col, [0.52 * grey + 0.02, 0.47 * grey + 0.016, 0.39 * grey + 0.011], 0.75 * build.withered);
    mix(
      col,
      SINEW.map(v => v * dry),
      0.88 * gone,
    );
    mix(col, EMPTY, Math.max(socket, 0.6 * sstep(0.75, 0.4, open)));
    if (gone > 0.35 || socket > 0.3) col[3] = BARE;
  }

  // The head's own colours, in its own lengths.
  function faceAtPoint(col, across, up, along, nx, ny, nz, open, face) {
    const x = Math.abs(across),
      cf = Math.cos(FACE),
      sf = Math.sin(FACE),
      nUp = ny * cf + nz * sf, // the normal against the face's line
      // the lower jaw as it hangs, and where the point would be with the mouth shut
      du = up - HINGE[1],
      da = along - HINGE[2],
      half = du * Math.cos(GAPE / 2) + da * Math.sin(GAPE / 2),
      lower = along > 0.1 && half < -0.012 ? 1 : 0,
      shutUp = lower ? HINGE[1] + du * Math.cos(GAPE) + da * Math.sin(GAPE) : up,
      shutAlong = lower ? HINGE[2] + da * Math.cos(GAPE) - du * Math.sin(GAPE) : along,
      reach = lerp(along, shutAlong, lower * sstep(-0.012, -0.03, half) * sstep(0.1, 0.13, along)),
      muzzleAlong = reach <= STOP ? reach : STOP + (reach - STOP) / build.muzzle, // along a wolf's muzzle
      fromEyeAcross = (x - faceTable.eye[0]) * 0.95,
      fromEyeUp = up - faceTable.eye[1],
      fromEyeAlong = along - faceTable.eye[2],
      eye = Math.hypot(fromEyeAcross, fromEyeUp, fromEyeAlong),
      strayed = 0.05 * (fbm(across * 34 + 3, along * 34 + up * 30, 3, coat.seed + 7) - 0.5), // no colour of a face ends along a ruled line
      muzzle = sstep(0.155, 0.225, muzzleAlong + strayed),
      crown = sstep(0.02, 0.055, up + 0.012 * nUp) * (1 - muzzle),
      bridge = muzzle * sstep(0.2, 0.75, nUp) * sstep(0.018, 0.034, up),
      cheek = sstep(0.038, 0.006, up - 0.12 * (along - 0.16) + 0.5 * strayed) * (1 - 0.35 * muzzle),
      jaw = lower * sstep(0.1, 0.17, muzzleAlong);
    const shade = lerp(0.42, 1.04, open);
    const tint = [0, 0, 0];
    for (let i = 0; i < 3; i++) tint[i] = body[i];
    mix(tint, dark, build.saddle * crown * (0.75 + 0.5 * (fbm(across * 60 + 9, along * 40, 2, coat.seed) - 0.5)));
    mix(tint, dark, build.saddle * (0.42 + 0.2 * build.agouti) * bridge);
    mix(tint, pale, points * Math.max(cheek * 0.9, jaw, 0.8 * muzzle * sstep(0.028, 0.012, up)));
    if (build.cheeks) {
      // white from the lips over the lower cheek to the ruff and under the jaw, up to a line that rises beside the nose and falls behind the eye
      const line = lerp(lerp(0.022, 0.004, sstep(0.14, 0.05, along)), 0.03, muzzle) + 0.8 * strayed,
        lit = Math.max(jaw, sstep(0.008, -0.008, up - line) * (1 - 0.5 * bridge)),
        brow = sstep(
          1.5,
          0.5,
          Math.hypot(
            (x - faceTable.eye[0] + 0.7 * faceTable.orb) / faceTable.orb,
            (up - faceTable.eye[1] - 1.75 * faceTable.orb) / (0.62 * faceTable.orb),
            (0.5 * fromEyeAlong) / faceTable.orb,
          ),
        );
      mix(tint, bright, build.cheeks * Math.max(lit, 0.75 * brow));
      // and a dark line drawn from the inner corner of the eye down to it
      const t = clamp((along - faceTable.eye[2] - 0.6 * faceTable.orb) / 0.06, 0, 1),
        off = Math.hypot(
          x - lerp(faceTable.eye[0] - 0.85 * faceTable.orb, 0.034 * faceTable.snout, t),
          0.8 * (up - lerp(faceTable.eye[1] - 0.6 * faceTable.orb, 0.03, t)),
        );
      mix(tint, dark, 0.7 * build.cheeks * sstep(0.0075, 0.002, off) * sstep(0, 0.1, t) * sstep(1, 0.5, t));
    }
    // a blaze from the crown down between the eyes, and the end of the muzzle with it
    if (white > 0.2) {
      const blaze = Math.min(0.05 * white * (1 + 0.6 * muzzle) - x + 0.5 * strayed, along - 0.035) / 0.022;
      patch.within = lerp(patch.within, blaze, face);
      mix(tint, WHITE, whiteShare(blaze, 0.2));
    } else patch.within = lerp(patch.within, -1, face);
    // pale over the inner eye, and the dark line that runs from it down beside the muzzle
    mix(
      tint,
      pale,
      0.6 *
        points *
        sstep(0.02, 0.009, Math.hypot(x - faceTable.eye[0] + 0.009, up - faceTable.eye[1] - 0.021, (along - faceTable.eye[2]) * 0.8)),
    );
    mix(
      tint,
      dark,
      0.55 *
        build.agouti *
        sstep(0.011, 0.004, Math.abs(fromEyeUp + 0.5 * fromEyeAlong + 0.004)) *
        sstep(-0.04, -0.012, fromEyeAlong) *
        sstep(0.05, 0.016, fromEyeAlong),
    );
    if (build.mask > 0) mix(tint, dark, build.mask * Math.max(muzzle, sstep(0.05, 0.022, eye) * 0.8));
    else if (build.mask < 0) mix(tint, pale, -build.mask * muzzle);
    if (build.grizzle) mix(tint, GREY, build.grizzle * muzzle * 0.6);
    const grain = hashNumber(x * 411 + up * 977 + along * 613) - 0.5;
    for (let i = 0; i < 3; i++) col[i] = lerp(col[i], tint[i] * shade * (1 + 0.05 * grain), face);
    // the dark rim of the eye, drawn out towards the nose at the inner corner
    const rim = Math.max(
      sstep(1.0, 0.84, Math.hypot(fromEyeAcross, fromEyeUp * 1.3, fromEyeAlong) / faceTable.orb),
      0.8 *
        sstep(0.0055, 0.002, Math.hypot(x - faceTable.eye[0] + 0.85 * faceTable.orb, fromEyeUp + 0.67 * faceTable.orb)) *
        sstep(2.1, 1.4, eye / faceTable.orb),
    );
    mix(col, LIP, lerp(0.92, 0.5, sstep(0.2, 0.7, fromEyeUp / faceTable.orb)) * rim); // the upper lid wears its coat, which shows when it is shut
    // the bare edge of both lips, a dark line along the mouth however it is held; then lips, gums and mouth
    const edge = lower
      ? sstep(-0.0315 * faceTable.chin, -0.0265 * faceTable.chin, shutUp)
      : sstep(-0.019 * faceTable.deep, -0.0255 * faceTable.deep, up);
    mix(col, LIP, 0.85 * edge * sstep(0.12, 0.16, along));
    const turned = lower ? sstep(0.05, 0.6, nUp * Math.cos(GAPE) + nz * Math.sin(GAPE) * 0.6) : sstep(0.05, -0.5, nUp),
      lipAt = lower ? sstep(-0.044 * faceTable.chin, -0.032 * faceTable.chin, shutUp) : sstep(-0.004, -0.0135 * faceTable.deep, up),
      within = faceTable.snout * lerp(0.047, 0.021, sstep(0.18, 0.335, muzzleAlong)), // half the width between the lips there
      inMouth = along > 0.12 ? sstep(0.13, 0.165, along) * turned * lipAt * sstep(1.12 * within, 0.92 * within, x) : 0;
    if (inMouth > 0) {
      mix(col, LIP, 0.95 * inMouth);
      const flesh = inMouth * sstep(0.95, 0.6, open);
      mix(
        col,
        lower && x < 0.0155 && muzzleAlong > 0.12 ? TONGUE.map(v => v * lerp(0.35, 1, open)) : MOUTH.map(v => v * lerp(0.15, 1, open)),
        flesh,
      );
      col[3] = lerp(col[3] > 2 ? flat : col[3], WET, inMouth);
      if (inMouth > 0.4) col[3] = WET;
    }
    const noseY = faceTable.bridge - 0.0195,
      nose =
        sstep(faceTable.ahead(0.328), faceTable.ahead(0.335), along) * // none of it back along the bridge
        sstep(
          1.32,
          1.12,
          Math.hypot(across / (0.0225 * faceTable.leather), (up - noseY) / 0.0168, (along - faceTable.ahead(0.347)) / 0.0145),
        );
    if (nose > 0) {
      mix(
        col,
        NOSE.map(v => v * lerp(0.3, 1.15, open)),
        nose,
      );
      if (nose > 0.4) col[3] = WET;
    }
  }

  const ways = [0, 0, 0];
  function lay([x, y, z], [, ny], out) {
    onHead(x, y, z, place);
    const face = z > from - 0.1 ? faceAt(y, z) : 0,
      a = brushWay(y, z, ny, ways) ?? layAngle(landmarks, build, x, y, z, ny, face);
    if (a === ways) {
      for (let i = 0; i < 3; i++) out[i] = ways[i];
      return;
    }
    out[0] = Math.sign(x) * (face ? 0.35 : 0.12); // away from the middle line
    out[1] = -Math.sin(a) - (face ? 0.35 : 0);
    out[2] = -Math.cos(a);
  }
  // How soon a place turns white on a beast with white on it: first the feet, the breast and the end of the tail, then the belly and the collar.
  const whiteAt = (y, z, ny, brush) =>
    Math.max(
      sstep(0.34, 0.02, y),
      0.86 * sstep(landmarks.fore + 0.02, landmarks.fore + 0.17, z) * sstep(0.5, -0.4, ny),
      0.95 * sstep(0.72, 1, brush),
      0.6 * sstep(0.9, 0.55, y) + 0.3 * sstep(0.5, 0.1, y), // a white leg is white from the foot to a line round it
      0.5 * sstep(0.12, 0.03, Math.abs(z - landmarks.fore - 0.12)),
    );
  // the same for a skin of shares (geometry/animals/coat-shares.js), its head too: the blaze and the muzzle first; and what part of the body a point is of
  function reachOf(x, y, z, ny) {
    onHead(x, y, z, place);
    const face = z > from - 0.1 ? faceAt(y, z) : 0;
    if (face)
      return lerp(
        whiteAt(y, z, ny, 0),
        0.26 + 0.24 * clamp(place[2] / 0.3, 0, 1) + 0.5 * sstep(0.03, 0.008, Math.abs(place[0]) - 0.02 * sstep(0.17, 0.21, place[2])),
        face,
      );
    return whiteAt(y, z, ny, tailAt(y, z));
  }
  function partOf(x, y, z) {
    onHead(x, y, z, place);
    const face = z > from - 0.1 ? faceAt(y, z) : 0;
    if (face) return -face * clamp(place[2] / 0.35, 0, 1);
    return tailAt(y, z) ? 0 : clamp(1 - y / (landmarks.elbow[0] - 0.02), 0, 1);
  }
  // the hair of the tail lies along it, and out from it
  function brushWay(y, z, ny, out) {
    const u = tailAt(y, z);
    if (!u) return null;
    const i = Math.min(tail.length - 2, Math.max(1, Math.round(u * (tail.length - 1))));
    out[0] = 0;
    out[1] = tail[i + 1][0] - tail[i][0];
    out[2] = tail[i + 1][1] - tail[i][1];
    return out;
  }

  // Where the long hair is: deep over the neck, the shoulders and the breast, along the back, behind the thighs, under the tail; none on the legs or the face.
  function grow([x, y, z], [nx, ny, nz], out) {
    onHead(x, y, z, place);
    const face = z > from - 0.1 ? faceAt(y, z) : 0,
      brush = face ? 0 : tailAt(y, z),
      low = sstep(landmarks.elbow[0] - 0.12, landmarks.elbow[0] + 0.02, y),
      neck = sstep(landmarks.fore - 0.34, landmarks.fore + 0.1, z) * (1 - face) * low,
      spine = sstep(0.75, 0.97, ny) * low,
      belly = sstep(-0.4, -0.85, ny) * low * (1 - neck),
      hams =
        sstep(-0.35, -0.85, nz) * sstep(landmarks.hock[0] + 0.1, landmarks.stifle[0], y) * sstep(landmarks.hind + 0.15, landmarks.hind, z),
      feather =
        sstep(-0.4, -0.85, nz) *
        sstep(0.2, 0.42, y) *
        sstep(landmarks.fore + 0.1, landmarks.fore, z) *
        sstep(landmarks.fore - 0.16, landmarks.fore - 0.1, z) *
        (1 - low),
      // the outside of the shank, down to the hock, as thick as the flank it is folded against
      shank =
        sstep(landmarks.hock[0] + 0.03, landmarks.hock[0] + 0.14, y) *
        sstep(landmarks.hind + 0.42, landmarks.hind + 0.34, z) *
        sstep(-0.1, 0.4, nx * Math.sign(x)) *
        (1 - low) *
        (1 - face),
      nape = face * sstep(0.088, 0.066, place[2]) * sstep(0.03, 0.05, place[1]), // short, round the roots of the ears and before them
      // the hair of the cheeks, short under the eye and longer the nearer the ruff
      cheek = long ? face * sstep(0.115, 0.03, place[2]) * sstep(0.05, 0.02, place[1]) * sstep(0.03, 0.05, Math.abs(place[0])) : 0;
    if (brush) {
      out.dense = 1.6;
      out.length = build.fur * build.tail[2] ** 0.7 * 0.085;
      out.half = 0.0028;
      out.lift = 0.3;
    } else {
      const rich = Math.max(neck * build.ruff, 0.55 * spine, 0.8 * hams, 0.5 * belly, 0.3 * nape, 0.45 * feather, 0.62 * low, 0.5 * shank);
      out.dense = face ? Math.max(nape * 1.5, cheek * 4.5) : 0.5 * Math.max(low, shank) + 0.9 * rich;
      out.length = face
        ? build.fur * Math.max(0.018 + 0.012 * nape, lerp(0.012, 0.044, cheek))
        : build.fur * lerp(0.026, 0.066, Math.min(1.25, rich));
      out.half = lerp(0.002, 0.0026, Math.min(1, rich));
      out.lift = face ? 0.05 + 0.06 * cheek : lerp(0.1, 0.2, Math.min(1, Math.max(neck, hams, belly)));
    }
    if (build.withered) out.dense *= 0.55 * (1 - torn(x, y, z, face, brush, place[2]));
    out.raised = spine > 0.35 && !brush && z > landmarks.fore - 0.32 && z < landmarks.fore + 0.04;
  }
  const skinColour = [0, 0, 0, 0];
  // A guard hair of a wild coat is dark at its root, pale in a band and dark at its tip; a dog's is of one colour.
  function colour([x, y, z], [nx, ny, nz], open, tone, t) {
    at(skinColour, x, y, z, nx, ny, nz, open);
    const band = build.agouti * sstep(-0.3, 0.5, ny + 0.6 * sstep(0.7, 0.9, y)),
      v = lerp(0.88, 1.03, sstep(0, 0.6, t)) * lerp(0.9, 1.09, tone),
      tip = band * sstep(0.62, 0.9, t) * sstep(0.35, 0.6, tone),
      pale1 = 0.16 * band * sstep(0.2, 0.45, t) * sstep(0.85, 0.6, t);
    return [0, 1, 2].map(i => {
      let w = skinColour[i] * v;
      w += (pale[i] * open - w) * pale1;
      return w + (lerp(dark[i] * 0.7, skinColour[i] * 0.5, 0.35) - w) * tip;
    });
  }
  // The coat beside its patches, the coat within them, and how far within them a point is: `withSkin`'s `colour` and `patch` for a coat with white on it.
  const parted = {
    beside(...of) {
      patch.whole = -1;
      at(...of);
      patch.whole = 0;
    },
    within(...of) {
      patch.whole = 1;
      at(...of);
      patch.whole = 0;
      return patch.within;
    },
  };
  return { at, lay, grow, colour, partOf, reachOf, parted: white > 0 ? parted : null };
}

export { canineCoat, canineHide };
