/**
 * A canine's head as parts of a field (creature-field.js): the domed skull with the jaw's muscles over it, the cheek bones, the brow and the
 * socket, the muzzle with its hanging lip and its bare nose, and the lower jaw hanging open on its hinge, the hollow of the mouth between.
 *
 * @level part
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { BONE } from '../../motion/animals/quadruped-rig.js';
import { FACE, LOOK, canineHeadFrame, dropped, faceOf } from './canine-landmarks.js';

const HOLLOW = 0.0095; // how deep the face is sunk before the eye, in the head's own lengths

/** @param {object} landmarks The landmarks. @param {object} build The build. */
function canineSkull(landmarks, build) {
  const place = canineHeadFrame(landmarks, build),
    k = build.head,
    { broad, snout: n, leather, bridge, ahead, deep, chin, fall, eye, orb, dropEar } = faceOf(build),
    { head, jaw, lip } = BONE,
    fur = 0.004 * Math.min(1.5, build.fur), // the hair of the cheeks and the crown
    on = (x, up, along, r) => [...place(x, up, ahead(along)), r * k],
    under = (x, up, along, r) => [...place(...dropped(x, up, ahead(along))), r * k],
    ball = (x, up, along, r, rest = {}, turn = 0) => ({
      ball: place(x, up, ahead(along)),
      r: r.map(v => v * k),
      tilt: FACE + turn,
      ...rest,
    }),
    swell = (x, up, along, r, by) => ({ swell: place(x, up, ahead(along)), r: r.map(v => v * k), by: by * k, tilt: FACE }),
    skullRing = (along, top, low, wide, above = 2.2, below = 2.2) => {
      const mid = (top + low) / 2,
        c = place(0, mid, ahead(along));
      return [c[1], c[2], (top - mid) * k, (mid - low) * k, wide * k, above, below];
    },
    jawRing = (along, top, low, wide, above = 2.4, below = 2.2) => {
      const mid = (top + low) / 2,
        c = place(...dropped(0, mid, ahead(along)));
      return [c[1], c[2], (top - mid) * k, (mid - low) * k, wide * k, above, below];
    },
    lipLine = -0.021 * deep, // the lower edge of the upper lip along the muzzle
    pad = 0.0165, // and how far under it the nose sits, by the same measure
    jowl = build.jowl,
    thick = Math.min(1.35, build.fur * build.ruff ** 0.5); // how deep the ruff beside the face is
  return [
    {
      loft: [
        skullRing(-0.03, 0.03, -0.045, 0.045 * broad),
        skullRing(0.01, 0.062 + fur, -0.062, 0.066 * broad + fur),
        skullRing(0.05, 0.078 + fur, -0.066, 0.075 * broad + fur, 2.1),
        skullRing(0.09, 0.084 + fur, -0.06, 0.073 * broad + fur, 2.1),
        skullRing(0.125, 0.083 + fur, -0.045, 0.063 * broad, 2.1),
        skullRing(0.155, 0.074, -0.036, 0.052 * lerp(broad, n, 0.5), 2.2),
        skullRing(0.183, lerp(0.07, bridge, 0.93), -0.033 * deep, 0.0425 * n, 2.3),
        skullRing(0.21, bridge, -0.03 * deep, 0.0365 * n, 2.4),
        skullRing(0.255, bridge - 0.2 * fall, -0.0275 * deep, 0.033 * n, 2.6, 2.6),
        skullRing(0.295, bridge - 0.45 * fall, -0.0255 * deep, 0.0325 * n, 2.6, 2.6),
        skullRing(0.325, bridge - 0.65 * fall, -(0.0145 + 0.005 * jowl) * deep, 0.028 * n, 2.4, 2.2),
        skullRing(0.34, bridge - 0.95 * fall, 0.006, 0.0165 * n, 2, 2),
      ],
      k: 0.045,
      bone: [head, head, head, head, head, head, head, head, lip, lip, lip, lip],
    },
    // the jaw's muscle domed over either side of the skull, the furrow between them running down between the eyes
    ball(0.03 * broad, 0.052, 0.07, [0.036 * broad, 0.034, 0.06], { k: 0.03, bone: head }),
    swell(0, 0.09, 0.135, [0.014, 0.03, 0.05], -0.0055),
    // the cheek bone standing out below and behind the eye, and the cheek's muscle under it down to the jaw's angle
    {
      muscle: [
        on(0.066 * broad, 0.0, 0.055, 0.022),
        on(0.069 * broad, 0.004, 0.09, 0.021),
        on(0.058 * broad, 0.014, 0.13, 0.015),
        on(0.044 * n, 0.016, 0.17, 0.011),
      ],
      k: 0.028,
      bone: head,
    },
    ball(0.053 * broad, -0.03, 0.09, [0.033 * broad + fur, 0.046, 0.053], { k: 0.028 + 0.022 * jowl, bone: [head, jaw] }),
    // the flesh of the cheek between that bone and the lip
    ball(0.036 * lerp(broad, n, 0.5), -0.004, 0.158, [0.022 * lerp(broad, n, 0.5), 0.026 * deep, 0.046], {
      k: 0.03 + 0.025 * jowl,
      bone: head,
    }),
    // the brow over the eye, running back into the temple
    {
      muscle: [
        on(eye[0] - 1.5 * orb, eye[1] + 1.55 * orb, eye[2] - 0.9 * orb, 0.0105),
        on(eye[0] - 0.5 * orb, eye[1] + 1.35 * orb, eye[2] - 1.1 * orb, 0.0085),
        on(eye[0] + 0.1 * orb, eye[1] + 0.8 * orb, eye[2] - 2.2 * orb, 0.0085),
      ],
      k: 0.03,
      bone: head,
    },
    // the hollow before the eye, where the muzzle's root would stand in its way, and the ball's own socket
    swell(eye[0] - 0.9 * orb, eye[1] - 1.1 * orb, eye[2] + 0.6 * orb, [1.6 * orb, 1.8 * orb, 2.3 * orb], -HOLLOW),
    { ...ball(...eye.map((v, i) => v - 0.35 * orb * LOOK[i]), [0.74 * orb, 0.64 * orb, 0.74 * orb]), cut: true, k: 0.005 },
    // the hollow of the muzzle's side between the bridge and the lip
    swell(0.04 * n, 0.02, 0.232, [0.024, 0.02, 0.045], -0.004),
    // the pad the whiskers grow from, full on either side of the nose
    ball(0.0185 * n, 0.006 * deep, 0.306, [0.0165 * n, 0.0175 * deep, 0.029], { k: 0.02, bone: lip }),
    // the ruff of a thick coat stands out from the cheeks behind the jaw, and makes the face broad
    ...(build.fur > 0.55
      ? [
          {
            muscle: [
              on(0.07 * broad, 0.036, 0.018, 0.03 + 0.008 * thick),
              on(0.078 * broad, -0.008, 0.028, 0.03 + 0.012 * thick),
              on(0.062 * broad, -0.052, 0.045, 0.028 + 0.01 * thick),
            ],
            k: 0.045,
            bone: head,
          },
        ]
      : []),
    // the upper lip: full of whiskers beside the nose, hanging over the lower jaw behind, looser the heavier the head
    {
      muscle: [
        on(0.0115 * n, -0.0035, 0.323, 0.0115),
        on(0.0235 * n, lipLine + 0.013 - 0.004 * jowl, 0.302, 0.0135),
        on(0.0295 * n, lipLine + 0.0085 - 0.009 * jowl, 0.262, 0.0125 + 0.003 * jowl),
        on(0.036 * n, lipLine + 0.004 - 0.012 * jowl, 0.222, 0.0115 + 0.005 * jowl),
        on(0.043 * n, lipLine + 0.001 - 0.014 * jowl, 0.19, 0.0105 + 0.005 * jowl),
        on(0.05 * lerp(broad, n, 0.5), lipLine - 0.004 - 0.008 * jowl, 0.16, 0.0115 + 0.004 * jowl),
        on(0.052 * broad, lipLine - 0.009, 0.13, 0.014),
      ],
      k: 0.016 + 0.014 * jowl,
      bone: [lip, lip, lip, lip, head, head, head],
    },
    // loose skin lies in folds behind the corner of the lip, curving down to the jaw's angle
    ...(jowl > 0.4
      ? [
          { ...swell(0.066 * broad, -0.02, 0.15, [0.03, 0.034, 0.0125], -0.0052 * jowl), tilt: FACE - 0.35 },
          { ...swell(0.072 * broad, -0.032, 0.114, [0.03, 0.036, 0.0125], -0.0048 * jowl), tilt: FACE - 0.2 },
          { ...swell(0.07 * broad, -0.026, 0.132, [0.03, 0.034, 0.011], 0.0035 * jowl), tilt: FACE - 0.28 },
        ]
      : []),
    // the roof of the mouth, hollow between the lips
    {
      muscle: [
        on(0, -0.029 * deep, 0.325, 0.006),
        on(0, -0.032 * deep, 0.29, 0.0165),
        on(0, -0.035 * deep, 0.235, 0.022),
        on(0, -0.036 * deep, 0.195, 0.0175),
        on(0, -0.04 * deep, 0.165, 0.009),
      ],
      cut: true,
      k: 0.007,
    },
    // the nose: a broad bare pad, overhanging the lip a little, its nostrils opening forward and curling out to the side
    ball(0, bridge - 1.32 * pad, 0.337, [0.0185 * leather, 0.0145, 0.014], { k: 0.026, bone: lip }, 0.12),
    ball(0.0105 * leather, bridge - 1.5 * pad - 0.002, 0.34, [0.0105 * leather, 0.0125, 0.012], { k: 0.007, bone: lip }),
    { ...ball(0.0088 * leather, bridge - 1.45 * pad - 0.0005, 0.354, [0.0038 * leather, 0.0036, 0.007]), cut: true, k: 0.003 },
    { ...ball(0.0158 * leather, bridge - 1.68 * pad - 0.001, 0.347, [0.0055 * leather, 0.0019, 0.0065]), cut: true, k: 0.003, yaw: 0.7 },
    {
      muscle: [on(0, bridge - 1.9 * pad, 0.3525, 0.0013), on(0, -0.002, 0.343, 0.0018), on(0, -0.016, 0.332, 0.002)],
      cut: true,
      k: 0.004,
    },
    // the lower jaw, narrower than the lips that close over it, its bars running back into the cheek
    {
      loft: [
        jawRing(0.105, -0.026, -0.07 * chin, 0.043 * broad),
        jawRing(0.15, -0.027 * chin, -0.0675 * chin, 0.0365 * lerp(broad, n, 0.5)),
        jawRing(0.2, -0.026 * chin, -0.0635 * chin, 0.0315 * n),
        jawRing(0.25, -0.023 * chin, -0.0585 * chin, 0.0265 * n),
        jawRing(0.29, -0.02 * chin, -0.0545 * chin, 0.0225 * n),
        jawRing(0.32, -0.0185 * chin, -0.0485 * chin, 0.0185 * n),
        jawRing(0.334, -0.021 * chin, -0.041 * chin, 0.0105 * n),
      ],
      k: 0.012,
      bone: jaw,
    },
    // the floor of the mouth, and the tongue lying in it
    {
      muscle: [under(0, -0.0165 * chin, 0.312, 0.005), under(0, -0.0165 * chin, 0.27, 0.0125), under(0, -0.018 * chin, 0.2, 0.0165)],
      cut: true,
      k: 0.006,
    },
    {
      muscle: [
        under(0, -0.0265 * chin, 0.302, 0.0065),
        under(0, -0.0265 * chin, 0.27, 0.0095),
        under(0, -0.0285 * chin, 0.2, 0.013),
        under(0, -0.03, 0.14, 0.016),
      ],
      k: 0.004,
      bone: jaw,
    },
    // the skin of the throat, from under the jaw to the neck
    {
      muscle: [under(0, -0.05 * chin, 0.17, 0.02), under(0.0, -0.052 * chin, 0.12, 0.034), on(0, -0.075, 0.045, 0.045)],
      k: 0.05,
      bone: [jaw, jaw, BONE.neck3],
    },
    // the root of the ear
    ...(() => {
      const [ex, eu, ea] = faceOf(build).ear;
      return dropEar
        ? [ball(ex + 0.002, eu - 0.012, ea - 0.006, [0.022, 0.02, 0.028], { k: 0.04, bone: head })]
        : [ball(ex, eu - 0.008, ea - 0.022, [0.026, 0.018, 0.016], { k: 0.03, bone: head })];
    })(),
  ];
}

export { canineSkull };
