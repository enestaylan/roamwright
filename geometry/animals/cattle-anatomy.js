/**
 * A build of cattle (cattle, sheep, goats, bison, camels: geometry/animals/cattle-breeds.js) as the parts of a field (geometry/bodies/creature-field.js): the
 * barrel hung between its limbs, the bones that show at the hips and the tail, the flank's hollow, the neck with its dewlap, the udder, a
 * camel's hump, a sheep's fleece. In withers heights, hooves at y = 0 and nose to +z. The limbs are in cattle-limbs.js and the head in
 * cattle-skull.js.
 *
 * @level part
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE, QUADRUPED_BONES, LEGS } from '../../motion/animals/quadruped-rig.js';
import { cattleHeadFrame, cattleLandmarks, tailLine } from './cattle-landmarks.js';
import { foreLeg, hindLeg } from './cattle-limbs.js';
import { headMarks } from './cattle-head-marks.js';
import { cattleSkull } from './cattle-skull.js';
import { createCreatureField } from '../bodies/creature-field.js';
import { mirrorBone } from './quadruped-bones.js';

function trunk(landmarks, build) {
  const girth = build.girth,
    rings = landmarks.kind.trunk,
    { hips, root, ribs, chest } = BONE,
    middle = (landmarks.hoof[1] + landmarks.hindHoof[1]) / 2,
    boneAt = z => (z < middle - 0.08 ? hips : z < middle + 0.07 ? root : z < landmarks.hoof[1] - 0.15 ? ribs : chest),
    // a stouter beast is broader and deeper below, no higher
    deep = lerp(1, girth, 0.35),
    wide = z => girth * lerp(build.rump, 1, sstep(rings[0][0] + 0.12, middle + 0.05, z)),
    loft = rings.map(([z, top, low, w, mid, a, b]) => [mid, z, top - mid, (mid - low) * deep, w * wide(z), a, b]),
    topAt = z => {
      let i = 0;
      while (i < rings.length - 2 && rings[i + 1][0] < z) i++;
      const [a, b] = [rings[i], rings[i + 1]];
      return lerp(a[1], b[1], clamp((z - a[0]) / (b[0] - a[0]), 0, 1));
    },
    broad = Math.max(...rings.map(r => r[3])) * girth;
  return [
    { loft, bone: rings.map(r => boneAt(r[0])) },
    // the long muscles either side of the spine, and the ridge between the blades
    {
      muscle: [landmarks.hindHoof[1] + 0.16, middle, landmarks.hoof[1] - 0.24].map(z => [0.05 * girth ** 0.5, topAt(z) - 0.047, z, 0.042]),
      k: 0.05,
      bone: [hips, root, chest],
    },
    {
      muscle: [landmarks.blade[1] - 0.2, landmarks.blade[1] - 0.06, landmarks.blade[1] + 0.06].map(z => [0, topAt(z) - 0.024, z, 0.027]),
      k: 0.06,
      bone: chest,
    },
    ...(build.bony ? bones(landmarks, build, topAt, broad) : []),
    ...(build.hump ? [hump(build.hump)] : []),
  ];
}

// The bones that stand under a lean beast's hide: the points of the hips, the pins either side of the tail, the ends of the loin's own bones, and
// the hollow of the flank below them behind the last rib.
function bones(landmarks, build, topAt, broad) {
  const bony = build.bony,
    girth = broad / 0.208, // against a cow's
    hook = landmarks.hip[1] + 0.15,
    top = topAt(hook),
    { hips, root } = BONE;
  return [
    {
      muscle: [
        [0.118 * girth, top - 0.038, hook - 0.03, 0.028],
        [0.162 * girth * build.rump, top - 0.062, hook, 0.026],
        [0.156 * girth * build.rump, top - 0.108, hook - 0.012, 0.034],
        [0.134 * girth * build.rump, top - 0.17, hook - 0.035, 0.05], // the flesh that hangs from it over the thigh: no pit under the bone, and no ridge down the side
        [0.112 * girth * build.rump, top - 0.24, hook - 0.06, 0.05],
      ],
      k: 0.085,
      bone: hips,
    },
    { ball: [0.056 * girth, landmarks.dock[0] - 0.052, landmarks.dock[1] - 0.006], r: [0.021, 0.026, 0.03], k: 0.035, bone: hips },
    // the flesh from the hip back to the pin, and before the hip the hollow of the flank, wide and shallow
    {
      muscle: [
        [0.142 * girth * build.rump, top - 0.1, hook - 0.03, 0.034],
        [0.122 * girth * build.rump, top - 0.105, hook - 0.12, 0.044],
        [0.084 * girth, top - 0.09, hook - 0.22, 0.04],
      ],
      k: 0.09,
      bone: hips,
    },
    // the rump's great muscle, which fills the side between the hip bone, the thigh and the round
    { ball: [0.118 * girth * build.rump, top - 0.19, hook - 0.085], r: [0.062, 0.13, 0.11], k: 0.08, bone: hips },
    { swell: [0.166 * girth, top - 0.15, hook + 0.16], r: [0.13, 0.17, 0.15], tilt: 0.3, by: -0.002 * bony },
    // and what fills the side between them, so that the hollow is a shallow dish with no edge
    { ball: [0.108 * girth, top - 0.25, hook + 0.06], r: [0.09 * girth, 0.18, 0.2], k: 0.11, bone: [hips, root] },
    { ball: [0.1 * girth, top - 0.15, hook + 0.13], r: [0.075 * girth, 0.1, 0.15], k: 0.1, bone: [hips, root] },
    {
      muscle: [
        [0.115 * girth, top - 0.045, hook + 0.035, 0.03],
        [0.136 * girth, top - 0.07, hook + 0.13, 0.034],
        [0.142 * girth, top - 0.105, hook + 0.23, 0.034],
      ],
      k: 0.1,
      bone: [hips, root, root],
    },
    // the last ribs, broad and shallow under the skin
    ...[0, 1, 2, 3].map(i => {
      const z = hook + 0.2 + i * 0.062,
        w = 0.2 * girth;
      return {
        swell: [w, 0.7 * top, z],
        r: [0.06, 0.24, 0.032],
        tilt: -0.22,
        by: 0.003 * bony,
      };
    }),
  ];
}

// A camel's hump: fat, higher and sharper the better the beast is fed.
const hump = size => ({
  muscle: [
    [0, 0.93, -0.17, 0.06],
    [0, 0.985 + 0.065 * size, -0.1, 0.1],
    [0, 1.0 + 0.11 * size, -0.015, 0.105],
    [0, 0.97 + 0.055 * size, 0.09, 0.095],
    [0, 0.93, 0.17, 0.055],
  ],
  flat: 0.72,
  k: 0.085,
  bone: [BONE.hips, BONE.root, BONE.root, BONE.ribs, BONE.chest],
});

function neckAndThroat(landmarks, build) {
  const t = build.neck,
    { chest, neck, neck2, neck3, head } = BONE,
    at = landmarks.neckAt,
    boneAt = u => (u < 0.06 ? chest : u < 0.35 ? neck : u < 0.62 ? neck2 : u < 0.92 ? neck3 : head),
    under = u => {
      const rows = landmarks.kind.neck.rings;
      let i = 0;
      while (i < rows.length - 2 && rows[i + 1][0] < u) i++;
      const [a, b] = [rows[i], rows[i + 1]];
      return lerp(a[2], b[2], clamp((u - a[0]) / (b[0] - a[0]), 0, 1)) * lerp(1, t, 0.7);
    },
    parts = [
      {
        loft: landmarks.kind.neck.rings.map(([u, up, down, w]) => [...at(u), up * lerp(1, t, 0.8), down * lerp(1, t, 0.7), w * t, 2, 2]),
        k: build.pads ? 0.06 : 0.085,
        bone: landmarks.kind.neck.rings.map(r => boneAt(r[0])),
      },
    ];
  if (!build.wool && !build.pads)
    // the long muscles from behind the jaw to the breast and the shoulder, and the groove between them and the windpipe
    parts.push(
      {
        muscle: [
          [0.03, ...at(0.92, -0.01), 0.03],
          [0.044 * t, ...at(0.5, -0.02), 0.04 * t],
          [0.066 * t, ...at(0.08, -0.03), 0.05 * t],
        ],
        k: 0.045,
        bone: [neck3, neck2, chest],
      },
      { swell: [0.07 * t, ...at(0.45, -0.6 * under(0.45))], r: [0.05, 0.045, 0.17], tilt: -0.45, by: -0.007 },
    );
  if (build.crest)
    // a bull's or an ox's heavy neck
    parts.push({
      muscle: [
        [0, ...at(-0.12, 0.15), 0.05 * build.crest],
        [0, ...at(0.25, 0.128), 0.056 * build.crest],
        [0, ...at(0.65, 0.092), 0.036 * build.crest],
      ],
      k: 0.07,
      bone: [chest, neck, neck3],
    });
  if (build.dewlap) {
    // loose skin hanging in one thin fold from the throat to between the forelegs
    const dewlap = build.dewlap,
      brisket = [landmarks.elbow[0] - 0.045 - 0.018 * dewlap, landmarks.shoulder[1] - 0.012];
    parts.push(
      {
        muscle: [
          [0, ...at(0.9, -under(0.9) + 0.006), 0.022 * dewlap],
          [0, ...at(0.7, -under(0.7) - 0.006 * dewlap), 0.034 * dewlap],
          [0, ...at(0.45, -under(0.45) - 0.012 * dewlap), 0.046 * dewlap],
          [0, ...at(0.2, -under(0.2) - 0.016 * dewlap), 0.056 * dewlap],
          [0, lerp(brisket[0], landmarks.neck[0], 0.3), landmarks.shoulder[1] + 0.058, 0.062 * dewlap],
          [0, brisket[0] + 0.042, brisket[1] + 0.028, 0.052 * dewlap],
          [0, brisket[0] + 0.036, brisket[1] - 0.12, 0.028 * dewlap],
        ],
        flat: 0.36,
        k: 0.036,
        bone: [neck3, neck3, neck2, neck, chest, chest, chest],
      },
      // its folds, which run down and forward, and the finer ones where the neck bends behind the jaw
      ...[0, 1, 2, 3].map(i => ({
        swell: [0.03, ...at(0.14 + 0.165 * i, -under(0.18 + 0.165 * i) * (0.86 + 0.04 * (i % 2)))],
        r: [0.06, 0.1 - 0.012 * i, 0.021],
        tilt: -0.42 - 0.08 * (i % 2),
        by: -0.0085 * dewlap,
      })),
      ...[0, 1, 2].map(i => ({
        swell: [0.062 * t, ...at(0.86 - 0.075 * i, -0.028 - 0.014 * i)],
        r: [0.045, 0.085 - 0.01 * i, 0.017],
        tilt: 0.1 - 0.12 * i,
        by: -0.0055 * dewlap,
      })),
    );
  }
  return parts;
}

// The udder between the thighs, with its teats.
function udder(A, p) {
  const u = p.udder,
    y = A.stifle[0] - 0.075,
    z = A.stifle[1] - 0.085,
    { hips } = BONE;
  return [
    { ball: [0, y + 0.02, z], r: [0.082 * u, 0.082 * u, 0.115 * u], tilt: 0.12, k: 0.035, bone: hips },
    { swell: [0, y - 0.06 * u, z], r: [0.02, 0.07, 0.13], by: -0.007 * u, paired: false },
    ...[-1, 1].map(i => ({
      muscle: [
        [0.036 * u, y - 0.05 * u, z + 0.045 * i * u, 0.013 * u],
        [0.039 * u, y - 0.088 * u, z + 0.05 * i * u, 0.0085 * u],
      ],
      k: 0.012,
      bone: hips,
    })),
  ];
}

// The pads a camel kneels on: the great one under its breast, and at its elbows, knees and stifles.
function callosities(A) {
  const f = LEGS[1],
    h = LEGS[3];
  return [
    { ball: [0, 0.523, A.hoof[1] - 0.1], r: [0.046, 0.024, 0.06], k: 0.02, bone: BONE.chest },
    { ball: [A.sx, A.elbow[0] - 0.008, A.elbow[1] - 0.04], r: [0.02, 0.024, 0.016], k: 0.014, bone: f + 1 },
    { ball: [A.sx, A.knee[0] + 0.008, A.knee[1] + 0.027], r: [0.024, 0.032, 0.014], k: 0.014, bone: [f + 1, f + 2] },
    { ball: [A.hx, A.stifle[0] - 0.004, A.stifle[1] + 0.036], r: [0.021, 0.03, 0.015], k: 0.014, bone: h + 1 },
  ];
}

function tail(A, p) {
  const rows = tailLine(A, p),
    chain = [BONE.tail, BONE.tail + 1, BONE.tail + 2, BONE.tail4];
  return {
    muscle: rows.map(([y, z, r]) => [0, y, z, r]),
    k: p.wool ? 0.09 : 0.024, // a fleece fills the hollow between the tail and the breech
    bone: rows.map((_, i) => (i ? chain[Math.min(3, i - 1)] : BONE.hips)),
  };
}

/**
 * A beast of a build as `skinNet` draws it (geometry/animals/creature-skin.js).
 * @param {object} build The build.
 * @returns {import('./creature-skin.js').CreaturePlan & { landmarks: object }}
 */
function cattlePlan(build) {
  const A = cattleLandmarks(build),
    k = A.head,
    head = cattleHeadFrame(A),
    marks = headMarks(build),
    field = createCreatureField(
      [
        ...trunk(A, build),
        ...neckAndThroat(A, build),
        ...foreLeg(A, build),
        ...hindLeg(A, build),
        ...(build.udder ? udder(A, build) : []),
        ...(build.pads ? callosities(A) : []),
        tail(A, build),
        ...cattleSkull(build, head, A),
      ],
      { axes: 3 },
    ),
    eye = head(...marks.eye),
    nose = head(...marks.nostril),
    lips = head(0, marks.mouth[0], marks.mouth[1]),
    corner = head(...marks.corner),
    // the box the head fills, whichever way it hangs
    chin = head(0, -0.36, 0.3),
    tip = head(0, 0, 1.04),
    crown = head(0, 0.14, 0),
    low = Math.min(chin[1], tip[1], lips[1]) - 0.03,
    high = Math.max(crown[1], tip[1]) + 0.02,
    from = Math.min(chin[2], A.poll[1]) - 0.02,
    fine = 0.0185 * k,
    body = build.wool ? 0.0155 : 0.0135,
    near = (at, x, y, z) => Math.hypot(x - at[0], y - at[1], z - at[2]) / k,
    inHead = (y, z) => z > from && y > low && y < high,
    foot = z => Math.max(sstep(0.1, 0.075, Math.abs(z - A.hoof[1])), sstep(0.1, 0.075, Math.abs(z - A.hindHoof[1])));
  return {
    field,
    landmarks: A,
    bones: QUADRUPED_BONES,
    mirror: mirrorBone,
    spacing: {
      x: x => (x < 0.24 * k ? 0.0205 * k : x < A.sx + 0.05 ? 0.0078 : 0.012),
      y: y =>
        y < 0.085 ? 0.0072 : y < A.knee[0] + 0.06 ? 0.011 : lerp(body, fine, sstep(low - 0.04, low, y) * sstep(high + 0.04, high, y)),
      z: z => (z > from ? lerp(body, fine, sstep(from, from + 0.05, z)) : lerp(body, 0.0082, foot(z))),
    },
    // how widely one bone's hold on the skin gives way to the next: over the shoulder, the neck's root and the flank it slides, over the shin it is tight
    supple: (x, y, z) =>
      inHead(y, z) && z > A.poll[1]
        ? 0.01
        : y < A.elbow[0] - 0.03
          ? lerp(0.007, 0.02, sstep(A.knee[0], A.elbow[0], y))
          : lerp(0.022, 0.046, clamp((y - A.elbow[0] + 0.03) / 0.14, 0, 1)) +
            0.05 * sstep(A.shoulder[1] - 0.1, A.shoulder[1] + 0.06, z) * sstep(0.5, 0.65, y) +
            0.05 * sstep(0.2, 0.07, Math.hypot(y - A.stifle[0] - 0.06, z - A.stifle[1] - 0.03)),
    fine: (x, y, z) =>
      inHead(y, z) && z > A.poll[1] - 0.1 * k
        ? 0.0045 * k
        : y < 0.09
          ? 0.0016
          : y < A.elbow[0] - 0.05
            ? 0.0021
            : build.wool
              ? 0.004
              : 0.005,
    care: (x, y, z) =>
      inHead(y, z) && z > A.poll[1] - 0.05 * k
        ? Math.max(
            13,
            210 * sstep(0.12, 0.055, near(eye, x, y, z)),
            210 * sstep(0.1, 0.05, near(nose, x, y, z)),
            60 * sstep(0.17, 0.09, near(lips, x, y, z)),
            70 * sstep(0.12, 0.07, near(corner, x, y, z)),
          )
        : y < 0.09
          ? 12
          : y < A.elbow[0] - 0.05
            ? 6
            : 1,
  };
}

export { cattlePlan };
