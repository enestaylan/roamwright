/**
 * The flesh of a saurian under its hide, as parts of its body's field (creature-field.js): the muscles, cords and bare bones every great beast has
 * (limb-flesh.js, trunk-flesh.js), laid along a reptile's two pairs of limbs, and over them what a theropod's scars show it is moved by: the sheet from the
 * hip blade down the front of the thigh, the hamstrings, and the thick band from the root of the tail to the thigh bone that draws the leg back at every step.
 *
 * @level part
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { limbFlesh } from './limb-flesh.js';
import { on, spot } from './saurian-arm.js';
import { SAURIAN as S } from './saurian-landmarks.js';
import { trunkFlesh } from './trunk-flesh.js';

// What each length of a limb is called among a saurian's bones; its muscles have no bone of their own to swell by.
const LINKS = {
  arm: { Upper: 'arm', Lower: 'fore', Wrist: 'hand', Palm: 'hand', Flesh: 'arm' },
  leg: { Upper: 'thigh', Lower: 'shank', Wrist: 'hock', Palm: 'foot', Flesh: 'thigh' },
};
/** The number of a saurian's bone by the name a limbed beast's flesh asks for it by: the limb, the length, the side. */
const boneNumber = name => S[LINKS[name.slice(0, 3)][name.slice(3, -1)] + name.slice(-1)];

/**
 * A saurian's limbs told as a limbed beast's are, those of the right side: the leg, and the arm, which may be a wing's.
 *
 * @param {Object<string, number[]>} landmarks Every bone's place [x, y, z] in hip heights (`saurianLandmarks`).
 * @param {import('./saurian-landmarks.js').SaurianBuild} build The reptile as numbers.
 * @returns {import('./limbed-landmarks.js').LimbedLimb[]} The limbs, without digits: a saurian's feet and hands are its own.
 */
function saurianLimbs(landmarks, build) {
  const { thigh, calf, ankle, arm, fore, wrist } = build.limbs,
    { thighR, shankR, hockR, footR, armR, foreR, handR, gripR } = landmarks;
  return [
    { name: 'leg', on: 'hips', at: [thighR, shankR, hockR, footR], flesh: [0.9 * thigh, 0.74 * thigh, calf, ankle], palmWide: 1.12 },
    {
      name: 'arm',
      on: 'chest',
      hangs: true,
      at: [armR, foreR, handR, gripR],
      flesh: [arm, 0.86 * arm, fore, wrist],
      // the blade of the shoulder, which lies along the ribs
      blade: [[armR[0] * 0.55, armR[1] + 0.75 * arm, armR[2] - 1.4 * arm, 0.56 * arm]],
      palmWide: 1.2,
    },
  ];
}

// What ties the leg to the hips and the tail, and the cord behind the long bone of the foot.
function haunch(landmarks, build) {
  const { thigh, ankle } = build.limbs,
    size = thigh * (1 - 0.34 * (build.gaunt ?? 0)),
    { thighR: hip, shankR: knee, hockR: hock, footR: foot, tail1: tail, tail2 } = landmarks;
  return [
    {
      muscle: [
        spot([hip[0] * 0.62, hip[1] + 0.62 * thigh, hip[2] - 0.05], 0.5 * size),
        spot([hip[0] * 0.98, hip[1] + 0.16 * thigh, hip[2] + 0.12 * thigh], 0.74 * size),
        spot(on(hip, knee, 0.4, [0.012, 0, 0.12 * thigh]), 0.6 * size),
        spot(on(hip, knee, 0.8, [0.004, 0, 0.03]), 0.34 * size),
      ],
      flat: 0.76,
      k: 0.045,
      bone: [S.hips, S.hips, S.thighR, S.thighR],
    },
    {
      muscle: [
        spot([hip[0] * 0.72, hip[1] + 0.16 * thigh, hip[2] - 0.9 * thigh], 0.46 * size),
        spot(on(hip, knee, 0.3, [0, 0, -0.62 * thigh]), 0.56 * size),
        spot(on(hip, knee, 0.7, [0.004, 0.01, -0.5 * thigh]), 0.36 * size),
        spot(on(knee, hock, 0.14, [0, 0, -0.02]), 0.2 * size),
      ],
      flat: 0.74,
      k: 0.03,
      bone: [S.hips, S.thighR, S.thighR, S.shankR],
    },
    {
      muscle: [
        spot([hip[0] * 0.3, lerp(tail[1], tail2[1], 0.4), lerp(tail[2], tail2[2], 0.4)], 0.34 * size),
        spot([hip[0] * 0.5, tail[1] - 0.02, tail[2] + 0.02], 0.5 * size),
        spot(on(hip, knee, 0.24, [-0.01, 0, -0.45 * thigh]), 0.46 * size),
      ],
      k: 0.05,
      bone: [S.tail1, S.hips, S.thighR],
    },
    {
      muscle: [
        spot(on(hock, foot, 0, [ankle * 0.1, 0, -0.96 * ankle]), 0.42 * ankle),
        spot(on(hock, foot, 0.55, [0, 0, -0.68 * ankle]), 0.32 * ankle),
        spot(on(hock, foot, 0.86, [0, 0, -0.6 * ankle]), 0.5 * ankle),
      ],
      k: 0.014,
      bone: [S.hockR, S.hockR, S.footR],
    },
  ];
}

/**
 * Everything that shows of a saurian's flesh and bones through its hide, those of the right side, to be melted over its trunk.
 *
 * @param {Object<string, number[]>} landmarks Every bone's place [x, y, z] in hip heights (`saurianLandmarks`).
 * @param {import('./saurian-landmarks.js').SaurianBuild} build The reptile as numbers: `gaunt` wastes the muscle and brings out the bones, `slack` hangs the
 *   skin in folds, `brawn` makes the muscle of the trunk stand out.
 * @param {boolean} [outline] Only what changes its outline: without the cords and furrows of the trunk, which are finer than a far skin's net.
 * @returns {object[]} Parts for `createCreatureField`.
 */
function saurianFlesh(landmarks, build, outline = false) {
  const limbs = saurianLimbs(landmarks, build);
  return [
    ...haunch(landmarks, build),
    ...limbs.flatMap(limb => limbFlesh(limb, boneNumber, build)),
    ...(build.cage || outline ? [] : trunkFlesh({ ...build, limbs }, landmarks, boneNumber)),
  ];
}

export { saurianFlesh, saurianLimbs };
