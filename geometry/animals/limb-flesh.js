/**
 * The limb of a limbed beast (limbed-landmarks.js) as parts of its body's field (creature-field.js): the heads of its muscles with the cords they run out
 * into, its bones where they lie under the skin, its palm, and its digits knuckle by knuckle.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { minus, cross, dot, moved, unit } from '../../math/numbers/vectors.js';
import { JOINTS, on, spot } from './saurian-arm.js';
import { fleshBone } from './limbed-landmarks.js';
import { SAURIAN as S } from './saurian-landmarks.js';

/**
 * The way out of the outside of a limb's bend: towards the point of the elbow or the kneecap, square to its upper length.
 *
 * @param {number[][]} joints The limb's root, its elbow or knee, and its wrist or hock, [x, y, z] in any one unit.
 * @returns {number[]} A unit way; straight back for a limb that does not bend.
 */
function bendOf([root, bend, wrist]) {
  const along = unit(bend.map((v, i) => v - root[i])),
    chord = wrist.map((v, i) => v - root[i]),
    off = bend.map((v, i) => v - root[i]),
    share = dot(off, chord) / dot(chord, chord),
    out = off.map((v, i) => v - chord[i] * share),
    square = out.map((v, i) => v - along[i] * dot(out, along));
  return Math.hypot(...square) > 1e-4 ? unit(square) : [0, 0, -1];
}

/**
 * Where the digits of a limb lie as it is sculpted, those of the right side.
 *
 * @param {import('./limbed-landmarks.js').LimbedLimb} limb The limb, which must have digits.
 * @returns {number[][][]} For each digit its points at the shares of `JOINTS` from root to tip: [x, y, z, radius] in hip heights.
 */
function digitLines(limb) {
  const { count, long, thick, spread, arch = 0.5, thumb, heel, way = [0, 0, 1], up = [0, 1, 0] } = limb.digits,
    palm = limb.at[3],
    across = unit(cross(up, way)),
    wrist = limb.flesh[3],
    floor = limb.hangs ? -Infinity : 0,
    line = (angle, reach, size, root = 0) =>
      JOINTS.map((u, i) => {
        const d = 0.3 * wrist * (1 - u) + u * reach,
          rise = arch * thick * Math.sin(Math.PI * Math.min(1, u * 1.15)) * 2,
          drop = limb.hangs ? -0.16 * reach * u * u : lerp(0, thick * size - palm[1], sstep(0, 0.75, u)),
          at = palm.map(
            (v, c) => v + (way[c] * Math.cos(angle) + across[c] * Math.sin(angle)) * d + across[c] * root + up[c] * (rise + drop),
          );
        return [at[0], Math.max(floor + 0.9 * thick * size, at[1]), at[2], thick * size * (i ? lerp(1.04, 0.82, u) : 1.18)];
      }),
    lines = [];
  for (let i = 0; i < count; i++) {
    const u = count > 1 ? (2 * i) / (count - 1) - 1 : 0,
      middle = 1 - 0.2 * Math.abs(u - 0.12);
    if (limb.single && u < -1e-6) continue; // its twin stands on the other side
    lines.push(line(u * spread, long * middle, 1, u * 0.75 * wrist));
  }
  if (thumb) lines.push(line(-thumb, 0.62 * long, 0.95, -0.7 * wrist));
  if (heel) lines.push(line(Math.PI * 0.94, heel * long, 0.9));
  return lines;
}

/** The two ways across a length of a limb: `out`, square to it on the outside of the bend, and `side`, away from the body's middle. */
function acrossOf(along, out) {
  const side = unit(cross(out, along)),
    outward = side[0] < -1e-6 ? -1 : 1;
  return side.map(v => v * outward);
}

/**
 * The flesh of one limb as parts of the body's field, those of the right side: over the bones the heads of the muscles, each with its belly and the cord
 * it runs out into, and the bones themselves where nothing covers them (the point of the elbow or the kneecap, the shin, the wrist, the heel).
 *
 * A limb whose bend points ahead is a hind leg: its calf stands high behind the shank and ends in a cord to the heel, free of the bone. One whose bend
 * points back is a foreleg or an arm: muscles before and behind the forearm, and cords over the wrist.
 *
 * @param {import('./limbed-landmarks.js').LimbedLimb} limb
 * @param {(name: string) => number} numberOf The number of a bone by its name: the limb's own, its length (`Upper`, `Lower`, `Wrist`, `Palm`, `Digits`, and
 *   `Flesh` for its muscles) and the side, `R`, or nothing for a limb in the middle.
 * @param {import('./limbed-landmarks.js').LimbedBuild} build The beast as numbers: how gaunt it is thins the flesh and leaves the bones.
 * @returns {object[]} Parts for `createCreatureField`, in the order they are melted together.
 */
function limbFlesh(limb, numberOf, build) {
  const twin = limb.single ? '' : 'R',
    bone = length => numberOf(limb.name + length + twin),
    [root, bend, wristAt, palm] = limb.at,
    gaunt = build.gaunt ?? 0,
    lean = 1 - 0.3 * gaunt,
    [rootWide, upperWide, lowerWide] = limb.flesh.slice(0, 3).map(r => r * lean),
    wristWide = limb.flesh[3],
    out = bendOf(limb.at),
    along = unit(bend.map((v, i) => v - root[i])),
    side = acrossOf(along, out),
    shank = unit(wristAt.map((v, i) => v - bend[i])),
    lowerOut = unit(moved(out, shank, -dot(out, shank))),
    lowerSide = acrossOf(shank, lowerOut),
    kneed = out[2] > 0 && !limb.hangs,
    BODY = S[limb.on],
    [UPPER, LOWER, WRIST, PALM] = ['Upper', 'Lower', 'Wrist', 'Palm'].map(bone),
    BELLY = numberOf(fleshBone(limb, twin)), // where a muscle is thickest: it swells as the joint is drawn shut
    // a place on the upper or the lower length: how far along it, and out and aside in the thickness of its flesh; with the flesh's own radius there
    upper = (u, o, s, r) => spot(moved(moved(on(root, bend, u), out, o * upperWide), side, s * upperWide), r),
    lower = (u, o, s, r, by = lowerWide) => spot(moved(moved(on(bend, wristAt, u), lowerOut, o * by), lowerSide, s * by), r),
    tight = 0.24, // how far a muscle melts into what it lies on, of its own thickness: little, so that a furrow is left between two
    parts = [],
    muscle = (points, moves, k, rest = {}) => parts.push({ muscle: points, bone: moves, k, ...rest });

  // rooted in the trunk: each blade runs out over the joint and down the upper length
  for (const blade of limb.blade ?? [])
    muscle(
      [
        spot(blade, blade[3] * lean),
        spot(on(blade, root, 0.62), lerp(blade[3], rootWide, 0.6) * lean),
        spot(on(root, bend, 0.14), 0.86 * rootWide),
        upper(0.46, 0, 0, 0.62 * upperWide),
      ],
      [BODY, BODY, UPPER, UPPER],
      0.06,
      { flat: limb.single ? 1 : 0.88 },
    );
  // what is left of the upper length under its muscles
  muscle(
    [spot(root, 0.7 * rootWide), upper(0.4, 0, 0, 0.6 * upperWide), upper(0.78, 0, 0, 0.5 * upperWide), spot(bend, 0.56 * lowerWide)],
    [UPPER, UPPER, UPPER, LOWER],
    0.035,
  );
  // the great muscle on the outside of the bend, in three heads that meet over the point of the elbow or the kneecap
  muscle(
    [
      upper(0.02, 0.62, 0, 0.46 * rootWide),
      upper(0.32, 0.66, -0.1, 0.62 * upperWide),
      upper(0.6, 0.5, 0, 0.44 * upperWide),
      upper(0.97, 0.52, 0, 0.24 * lowerWide),
    ],
    [UPPER, BELLY, UPPER, LOWER],
    tight * upperWide,
  );
  muscle(
    [
      upper(0.12, 0.2, 0.5, 0.34 * rootWide),
      upper(0.42, 0.34, 0.56, 0.5 * upperWide),
      upper(0.7, 0.34, 0.42, 0.32 * upperWide),
      upper(0.95, 0.42, 0.14, 0.16 * lowerWide),
    ],
    [UPPER, BELLY, UPPER, LOWER],
    tight * upperWide,
  );
  muscle(
    [upper(0.4, 0.4, -0.3, 0.36 * upperWide), upper(0.72, 0.38, -0.44, 0.38 * upperWide), upper(0.93, 0.36, -0.24, 0.2 * upperWide)],
    [UPPER, UPPER, LOWER],
    tight * upperWide,
  );
  // what shuts the joint: a belly high on the inside of the bend, and its cord, which stands in the crook
  muscle(
    [
      upper(0.04, -0.46, 0.1, 0.44 * rootWide),
      upper(0.4, -0.62, 0.06, 0.56 * upperWide),
      upper(0.66, -0.56, 0, 0.38 * upperWide),
      upper(0.88, -0.44, 0, 0.17 * upperWide),
      lower(0.1, -0.3, 0, 0.15 * lowerWide),
    ],
    [UPPER, BELLY, BELLY, UPPER, LOWER],
    tight * upperWide,
  );
  muscle(
    [upper(0.5, -0.24, 0.52, 0.28 * upperWide), upper(0.76, -0.22, 0.5, 0.32 * upperWide), lower(0.06, -0.1, 0.42, 0.18 * lowerWide)],
    [UPPER, UPPER, LOWER],
    tight * upperWide,
  );
  // the cap of the shoulder or the haunch, broad above, that ends in a point half way down
  if (!limb.single)
    muscle(
      [
        upper(-0.14, 0.1, 0.5, 0.5 * rootWide),
        upper(0.08, 0.08, 0.84, 0.52 * rootWide),
        upper(0.3, 0.02, 0.86, 0.34 * upperWide),
        upper(0.52, -0.02, 0.62, 0.13 * upperWide),
      ],
      [BODY, UPPER, UPPER, UPPER],
      0.3 * upperWide,
    );
  // the joint's own bones: broad across, and the point of the elbow or the kneecap on its outside
  parts.push(
    {
      muscle: [lower(-0.02, 0.04, 0.42, 0.34 * lowerWide), lower(-0.02, 0.04, -0.42, 0.34 * lowerWide)],
      k: 0.2 * lowerWide,
      bone: LOWER,
      ...(limb.single && { paired: false }),
    },
    {
      muscle: [
        upper(0.94, 0.5 * (lowerWide / upperWide), 0, 0.26 * lowerWide),
        lower(0.03, kneed ? 0.6 : 0.78, 0, 0.27 * lowerWide),
        lower(0.15, 0.5, 0, 0.18 * lowerWide),
      ],
      k: 0.12 * lowerWide,
      bone: LOWER,
    },
  );
  // the bones of the lower length, which run out bare towards the wrist
  muscle(
    [
      spot(bend, 0.52 * lowerWide),
      lower(0.3, 0, 0, 0.6 * lowerWide),
      lower(0.62, 0, 0, lerp(0.62 * lowerWide, 0.8 * wristWide, 0.6)),
      lower(0.88, 0, 0, 0.8 * wristWide),
      spot(wristAt, 0.92 * wristWide),
    ],
    [LOWER, LOWER, LOWER, LOWER, WRIST],
    0.026,
  );
  if (kneed) {
    // the calf's two heads, the hollow under them, and the cord that stands off the shank as far as the heel
    for (const s of [0.34, -0.34])
      muscle(
        [
          upper(0.9, -0.34, s, 0.2 * lowerWide),
          lower(0.18, -0.52, s, 0.46 * lowerWide),
          lower(0.36, -0.44, 0.7 * s, 0.32 * lowerWide),
          lower(0.54, -0.42, 0.2 * s, 0.15 * lowerWide),
        ],
        [UPPER, LOWER, LOWER, LOWER],
        tight * lowerWide,
      );
    muscle(
      [
        lower(0.44, -0.46, 0, 0.16 * lowerWide),
        lower(0.72, -0.98, 0, 0.3 * wristWide, wristWide),
        lower(0.93, -1.08, 0, 0.32 * wristWide, wristWide),
        lower(1.02, -1.0, 0, 0.44 * wristWide, wristWide),
      ],
      [LOWER, LOWER, LOWER, WRIST],
      0.16 * wristWide,
    );
    // the shin's edge, and the muscle beside it that lifts the toes
    muscle(
      [
        lower(0.08, 0.42, -0.1, 0.24 * lowerWide),
        lower(0.45, 0.34, -0.12, 0.17 * lowerWide),
        lower(0.85, 0.52, 0, 0.3 * wristWide, wristWide),
      ],
      [LOWER, LOWER, LOWER],
      0.2 * lowerWide,
    );
    muscle(
      [
        lower(0.07, 0.16, 0.42, 0.22 * lowerWide),
        lower(0.26, 0.24, 0.48, 0.32 * lowerWide),
        lower(0.54, 0.24, 0.32, 0.17 * lowerWide),
        lower(0.9, 0.7, 0.3, 0.2 * wristWide, wristWide),
        spot(moved(wristAt, lowerOut, 0.84 * wristWide), 0.18 * wristWide),
      ],
      [LOWER, LOWER, LOWER, LOWER, WRIST],
      tight * lowerWide,
    );
  } else {
    // what shuts the hand, under the forearm, and what opens it, over it and aside, high and full below the elbow; then cords
    muscle(
      [
        upper(0.93, 0.1, -0.38, 0.24 * lowerWide),
        lower(0.2, 0.36, -0.34, 0.5 * lowerWide),
        lower(0.44, 0.34, -0.22, 0.32 * lowerWide),
        lower(0.72, 0.6, -0.3, 0.3 * wristWide, wristWide),
        spot(moved(wristAt, lowerOut, 0.62 * wristWide), 0.3 * wristWide),
      ],
      [UPPER, LOWER, LOWER, LOWER, WRIST],
      tight * lowerWide,
    );
    muscle(
      [
        lower(0.05, 0.4, 0.2, 0.22 * lowerWide),
        lower(0.24, 0.44, 0.3, 0.38 * lowerWide),
        lower(0.52, 0.34, 0.26, 0.2 * lowerWide),
        lower(0.9, 0.55, 0.45, 0.24 * wristWide, wristWide),
      ],
      [LOWER, LOWER, LOWER, WRIST],
      tight * lowerWide,
    );
    muscle(
      [
        upper(0.8, -0.16, 0.5, 0.2 * upperWide),
        lower(0.13, -0.3, 0.46, 0.42 * lowerWide),
        lower(0.36, -0.3, 0.32, 0.32 * lowerWide),
        lower(0.62, -0.5, 0.3, 0.26 * wristWide, wristWide),
        lower(0.95, -0.72, 0.1, 0.22 * wristWide, wristWide),
      ],
      [UPPER, LOWER, LOWER, LOWER, WRIST],
      tight * lowerWide,
    );
  }
  // the wrist: a block of small bones, a knob on its outer side, and the back of the hand
  parts.push(
    { ball: wristAt, r: [0.98 * wristWide, 1.1 * wristWide, wristWide], k: 0.9 * wristWide, bone: [LOWER, WRIST] },
    {
      muscle: [
        spot(moved(on(bend, wristAt, 0.93), lowerSide, 0.72 * wristWide), 0.36 * wristWide),
        spot(moved(wristAt, lowerSide, 0.74 * wristWide), 0.34 * wristWide),
      ],
      k: 0.22 * wristWide,
      bone: LOWER,
    },
    {
      muscle: [
        spot(wristAt, 0.92 * wristWide),
        spot(on(wristAt, palm, 0.5), 0.86 * wristWide),
        spot(palm, Math.min(0.96 * wristWide, limb.hangs ? 1 : 1.12 * palm[1])),
      ],
      flat: limb.palmWide ?? 1.3,
      k: 0.4 * wristWide,
      bone: [WRIST, WRIST, PALM],
    },
  );
  if (limb.digits) parts.push(...digitFlesh(limb, wristAt, wristWide, [WRIST, PALM, bone('Digits')]));
  return parts;
}

// Each digit knuckle by knuckle with a pad under each length, and the cord that runs to it over the back of the hand.
function digitFlesh(limb, wristAt, wristWide, [WRIST, PALM, DIGITS]) {
  const parts = [],
    { up = [0, 1, 0], way = [0, 0, 1], thick } = limb.digits,
    // out of the back of the hand, square to its own length: a foot that stands on its toes has it before it, not above it
    hand = unit(limb.at[3].map((v, i) => v - wristAt[i])),
    lean = way.map((v, i) => v + up[i]),
    back = unit(moved(lean, hand, -dot(lean, hand)));
  for (const line of digitLines(limb)) {
    const paired = Math.abs(line[3][0]) > 1e-4,
      root = line[0],
      knuckle = line[1];
    parts.push({
      muscle: line.flatMap(([x, y, z, r], i) => {
        const next = line[i + 1];
        // knuckles stand out, and between them the digit is leaner
        return next
          ? [
              [x, y, z, 1.06 * r],
              [(x + next[0]) / 2, (y + next[1]) / 2, (z + next[2]) / 2, 0.8 * r],
            ]
          : [[x, y, z, 0.7 * r]];
      }),
      paired,
      k: 0.42 * thick,
      bone: [PALM, PALM, DIGITS, DIGITS, DIGITS, DIGITS, DIGITS],
    });
    // the skin over the knuckle, and the cord behind it; a heel has none
    parts.push({
      ball: moved(knuckle.slice(0, 3), up, 0.42 * knuckle[3]),
      r: [0.62 * thick, 0.62 * thick, 0.72 * thick],
      k: 0.3 * thick,
      bone: DIGITS,
      paired,
    });
    if (dot(minus(knuckle, limb.at[3]), way) > 0)
      parts.push({
        muscle: [
          spot(moved(wristAt, back, 0.74 * wristWide), 0.28 * wristWide),
          // it keeps to the hand as far as the knuckles do: a cord that crossed the hollow before a steep foot would hang in the air
          spot(moved(on(wristAt, limb.at[3], 0.7), back, 0.7 * wristWide), 0.3 * wristWide),
          spot(moved(root.slice(0, 3), up, 0.5 * root[3]), 0.55 * root[3]),
          spot(moved(knuckle.slice(0, 3), up, 0.62 * knuckle[3]), 0.3 * thick),
        ],
        k: 0.24 * wristWide,
        bone: [WRIST, PALM, PALM, DIGITS],
        paired,
      });
  }
  return parts;
}

export { bendOf, digitLines, limbFlesh };
