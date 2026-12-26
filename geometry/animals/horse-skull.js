/**
 * A horse's head as parts of a field (creature-field.js), as a living one is measured, in shares of its length from the poll to the lips: a third of the
 * way down to the eyes and two fifths of it broad there, near half of it deep through the round of the cheek and a quarter behind the lips. What lies near
 * under the skin shows: the arch of bone over the eye and the hollow above it, the straight ridge of the cheek that runs on from below the eye and
 * ends short, the flat bone of the nose, the cheek's great muscle with its edge all round, and the veins that cross it.
 *
 * @level part
 * @module
 */

import { BONE } from '../../motion/animals/quadruped-rig.js';
import { EYE, FACE, NOSTRIL, headFrame } from './horse-landmarks.js';

/**
 * How a build's face differs, each 0 for a riding horse's.
 * @typedef {object} HorseFace
 * @property {number} [profile] The line of the nose: 1 as arched as a heavy horse's, -1 as dished as a desert one's.
 * @property {number} [jowl] How much heavier the round of the cheek is, as a share.
 * @property {number} [muzzle] How much heavier the lips and the nose's end are, as a share.
 * @property {number} [brow] How much broader the forehead is, as a share.
 * @property {number} [dry] How much more the bones and the veins show, 0 to 1; less than 0, how much thicker the skin over them is.
 */

/**
 * @param {object} landmarks The landmarks of a build (`horseLandmarks`), and
 * @param {object} build the build.
 * @returns {object[]} The parts.
 */
function skull(landmarks, build) {
  const place = headFrame(landmarks, build),
    k = build.head,
    { profile = 0, jowl = 0, muzzle = 0, brow = 0, dry = 0 } = build.face ?? {},
    thin = 1 + 0.6 * dry,
    { head, jaw, lip } = BONE,
    // the nose's line: raised or sunk most halfway down it
    bow = along => 0.017 * profile * Math.max(0, Math.sin((Math.PI * (along - 0.08)) / 0.33)),
    on = (x, up, along, r) => [...place(x, up, along), r * k],
    ball = (x, up, along, r, turn = 0, rest = {}) => ({ ball: place(x, up, along), r: r.map(v => v * k), tilt: FACE + turn, ...rest }),
    swell = (x, up, along, r, by, turn = 0) => ({ swell: place(x, up, along), r: r.map(v => v * k), by: by * k, tilt: FACE + turn }),
    station = (along, top, low, w, a = 2.3, b = 2) => {
      const mid = (top + low) / 2,
        c = place(0, mid, along);
      return [c[1], c[2], (top - mid) * k, (mid - low) * k, w * k, a, b];
    },
    nasal = (along, top, w) => station(along, top + bow(along), top + bow(along) - 0.03, w, 3.2, 2),
    muzzleScale = 1 + muzzle,
    j = 1 + jowl,
    browScale = 1 + brow;
  return [
    // the head's mass: broad at the eyes, drawn in behind the lips
    {
      loft: [
        station(-0.03, 0.004, -0.06, 0.03),
        station(0.03, 0.036, -0.09, 0.045, 2.1),
        station(0.08, 0.05, -0.112, 0.054 * browScale, 2.3, 2.3),
        station(0.13, 0.05, -0.112, 0.0605 * browScale, 2.6, 2.4),
        station(0.175, 0.041 + bow(0.175), -0.099, 0.0515, 2.3, 2.4),
        station(0.225, 0.028 + bow(0.225), -0.085, 0.0435, 2.1, 2.3),
        station(0.285, 0.027 + bow(0.285), -0.071, 0.0375, 2.1, 2.3),
        station(0.33, 0.029 + bow(0.33), -0.063, 0.038 * muzzleScale, 2.3, 2.3),
        station(0.375, 0.0275 + bow(0.375), -0.057, 0.0355 * muzzleScale, 2.5, 2.4),
        station(0.405, 0.017, -0.052, 0.034 * muzzleScale, 2.5, 2.4),
        station(0.428, -0.002, -0.044, 0.023 * muzzleScale, 2.2, 2.1),
      ],
      k: 0.035,
      bone: [head, head, head, head, head, head, head, lip, lip, lip, lip],
    },
    // the flat of the forehead and the bone of the nose, with an edge down either side of it, to where it ends in a point over the nostrils
    {
      loft: [
        nasal(0.015, 0.024, 0.016),
        nasal(0.055, 0.0465, 0.03 * browScale),
        nasal(0.1, 0.0565, 0.04 * browScale),
        nasal(0.14, 0.055, 0.036 * browScale),
        nasal(0.19, 0.049, 0.027),
        nasal(0.25, 0.043, 0.022),
        nasal(0.31, 0.039, 0.0205),
        nasal(0.35, 0.033, 0.016),
      ],
      k: 0.016,
      bone: [head, head, head, head, head, head, head, lip],
    },
    // the cheek's muscle, flat and round, its edge clear behind and below and running up to the end of the ridge in front
    ball(0.034, -0.06, 0.1, [0.0285 * j, 0.079 * (1 + 0.5 * jowl), 0.083 * (1 + 0.5 * jowl)], 0.1, { k: 0.007, bone: head }),
    ball(0.04, -0.04, 0.115, [0.0235 * j, 0.045, 0.055], 0.1, { k: 0.02, bone: head }),
    // the two bars of the jaw forward to the chin
    {
      muscle: [
        on(0.03, -0.108, 0.12, 0.022),
        on(0.026, -0.093, 0.19, 0.0155),
        on(0.02, -0.073, 0.26, 0.012),
        on(0.014, -0.058, 0.33, 0.012),
      ],
      k: 0.018,
      bone: [head, jaw, jaw, jaw],
    },
    // the hollow behind the jaw's round edge, from under the ear down to the throat
    swell(0.052, -0.135, 0.03, [0.055, 0.085, 0.04], -0.014, -FACE),
    // the arch of bone over the eye, and from its hind corner back to the root of the ear
    {
      muscle: [
        on(0.036 * browScale, 0.0425, 0.082, 0.0125),
        on(0.048 * browScale, 0.0405, 0.107, 0.013),
        on(0.0525 * browScale, 0.034, 0.135, 0.0105),
        on(0.0465 * browScale, 0.0245, 0.163, 0.012),
        on(0.042 * browScale, 0.018, 0.185, 0.01),
      ],
      k: 0.014,
      bone: head,
    },
    {
      muscle: [on(0.0555 * browScale, 0.013, 0.108, 0.0095), on(0.0535 * browScale, 0.007, 0.075, 0.009), on(0.043, 0.006, 0.035, 0.01)],
      k: 0.014,
      bone: head,
    },
    // the flesh below the eye, that its lower lid lies on
    ball(0.041 * browScale, 0.01, 0.17, [0.0135, 0.016, 0.042], 0, { k: 0.034, bone: head }),
    // the ridge of the cheek: level with the face, from below the eye to where it ends over the teeth
    {
      muscle: [
        on(0.05 * browScale, 0.0, 0.13, 0.011),
        on(0.0485, -0.004, 0.17, 0.0095),
        on(0.042, -0.0085, 0.21, 0.008),
        on(0.034, -0.012, 0.245, 0.0065),
      ],
      k: 0.012,
      bone: head,
    },
    // the hollow above the eye, that between the nose's bone and the ridge, and the fall of the cheek under it
    swell(0.046 * browScale, 0.046, 0.066, [0.024, 0.022, 0.024], -0.0085 * thin),
    swell(0.045, 0.02, 0.228, [0.028, 0.022, 0.066], -0.0045 * thin),
    swell(0.05, -0.03, 0.225, [0.034, 0.02, 0.05], -0.006 * thin, 0.05),
    swell(0.04, 0.008, 0.31, [0.025, 0.018, 0.034], -0.0035), // behind the nostril, where the bone leaves it to soft skin
    // the socket the eye sits in
    { ...ball(...EYE, build.withered ? [0.024, 0.0185, 0.024] : [0.0135, 0.0125, 0.017], 0.12), cut: true, k: 0.006 },
    // the muzzle: the wings of the nostril round a hollow (animal-horse-muzzle.js draws its rim), the blunt square end of the nose
    ball(NOSTRIL[0] - 0.012, NOSTRIL[1] + 0.003, NOSTRIL[2], [0.0205 * muzzleScale, 0.0225, 0.03], -0.15, { k: 0.02, bone: lip }),
    { ...ball(NOSTRIL[0] + 0.004, NOSTRIL[1] - 0.0035, NOSTRIL[2] + 0.0025, [0.021, 0.0235, 0.011], -0.6), cut: true, k: 0.004 },
    ball(0.012, 0.004, 0.397, [0.02 * muzzleScale, 0.02, 0.022], 0, { k: 0.02, bone: lip }),
    // the upper lip, long and hanging a little over the lower; the lower lip set back under it; the round of the chin and the groove behind it
    ball(0.013, -0.023, 0.413, [0.026 * muzzleScale, 0.0215 * muzzleScale, 0.0205], 0.35, { k: 0.016, bone: lip }),
    ball(0, -0.027, 0.411, [0.032 * muzzleScale, 0.0185 * muzzleScale, 0.0205], 0.35, { k: 0.018, bone: lip }),
    ball(0.02, -0.022, 0.375, [0.0265 * muzzleScale, 0.022, 0.04], 0.1, { k: 0.016, bone: lip }),
    ball(0.0095, -0.053, 0.388, [0.0265 * muzzleScale, 0.0125 * muzzleScale, 0.04], -0.06, { k: 0.011, bone: jaw }),
    ball(0, -0.066, 0.377, [0.0225 * muzzleScale, 0.0145 * muzzleScale, 0.026], 0.1, { k: 0.02, bone: jaw }),
    swell(0, -0.08, 0.335, [0.03, 0.022, 0.024], -0.006),
  ];
}

export { skull };
