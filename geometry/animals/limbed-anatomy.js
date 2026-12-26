/**
 * A limbed beast's build as the parts of a field (creature-field.js): the trunk in one from the tail to the skull, over it each limb with the muscles that
 * carry it (the mass that roots it in the body, the two sides of the upper length, a belly below the elbow that runs out into cords), and at its end a
 * palm with its digits, knuckle by knuckle.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { createCreatureField } from '../bodies/creature-field.js';
import { digitLines, limbFlesh } from './limb-flesh.js';
import { limbedBones, limbedLandmarks, limbedMirror, limbsOf } from './limbed-landmarks.js';
import { saurianFace, saurianSkull } from './saurian-head.js';
import { trunkFlesh } from './trunk-flesh.js';

const SUNK = { hips: 0.1, spine: 0.24, chest: 0.12, neck: 0.16, nape1: 0.16, nape2: 0.16, nape3: 0.14, nape4: 0.12, neck2: 0.12 }; // how far each part of a starved trunk has fallen in

function trunk(build, bones) {
  const gaunt = build.gaunt ?? 0,
    left = row => 1 - gaunt * (SUNK[row[7]] ?? 0);
  return {
    loft: build.trunk.map(r => [r[0], r[1], r[2], r[3] * left(r), r[4] * left(r), r[5], r[6]]),
    k: 0.05,
    steps: 5,
    bone: build.trunk.map(r => bones.indexOf(r[7])),
  };
}

/**
 * What `creatureSkin` needs to draw a build as one skin (`CreaturePlan`), everything in hip heights.
 *
 * @param {import('./limbed-landmarks.js').LimbedBuild} build The beast as numbers.
 * @returns {object} The plan: `field`, `landmarks`, `bones`, `mirror`, `spacing`, `supple`, `fine`, `care` and `closes`.
 */
function limbedPlan(build) {
  const landmarks = limbedLandmarks(build),
    { head } = build,
    k = head.long,
    bones = limbedBones(build),
    limbs = limbsOf(build),
    numberOf = name => bones.indexOf(name),
    own = (build.flesh ?? []).map(({ points, plate, bone, k: melt = 0.05, flat, cut }) => ({
      ...(plate ? { loft: plate } : { muscle: points }),
      bone: cut ? undefined : Array.isArray(bone) ? bone.map(numberOf) : numberOf(bone),
      k: melt,
      ...(flat && { flat }),
      ...(cut && { cut }),
    })),
    field = createCreatureField(
      [
        trunk(build, bones),
        ...limbs.flatMap(limb => limbFlesh(limb, numberOf, build)),
        ...own,
        ...trunkFlesh(build, landmarks, numberOf),
        ...saurianSkull(landmarks, head),
      ],
      { axes: 3 },
    ),
    face = saurianFace(landmarks, head),
    faceGrain = (head.net ?? 0.036) * k,
    grain = build.grain ?? 0.024,
    // the ends of its limbs: where the net is finer, as boxes about the digits
    ends = limbs
      .filter(limb => limb.digits)
      .map(limb => {
        const points = [...digitLines(limb).flat(), limb.at[2]],
          box = [0, 1, 2].map(c => [Math.min(...points.map(p => p[c])) - 0.03, Math.max(...points.map(p => p[c])) + 0.03]);
        return { box, net: Math.min(0.02, 0.66 * limb.digits.thick) };
      }),
    // and the lower lengths, whose cords and bones are as fine as the wrist is thin
    shanks = limbs.map(limb => {
      const wide = 0.9 * limb.flesh[2],
        points = [limb.at[1], limb.at[2], limb.at[3]];
      return {
        box: [0, 1, 2].map(c => [Math.min(...points.map(p => p[c])) - wide, Math.max(...points.map(p => p[c])) + wide]),
        net: Math.min(grain, 0.5 * limb.flesh[3]),
      };
    }),
    inside = boxes => (x, y, z) => boxes.some(({ box }) => [Math.abs(x), y, z].every((v, c) => v > box[c][0] && v < box[c][1])),
    within = inside(ends),
    lower = inside(shanks),
    near = (at, x, y, z) => Math.hypot(x - at[0], y - at[1], z - at[2]),
    inFace = (y, z) => z > face.from && y > face.low,
    width = 1.02 * k * Math.max(...head.crown.map(r => r[3])),
    finest = Math.min(grain, ...ends.map(e => e.net)),
    slender = Math.min(...shanks.map(e => e.net)),
    // along one axis: fine over the digits and the face, coarse between
    along = c => v => {
      let net = grain;
      for (const { box, net: fine } of [...ends, ...shanks])
        net = Math.min(net, lerp(grain, fine, sstep(box[c][0] - 0.05, box[c][0], v) * sstep(box[c][1] + 0.05, box[c][1], v)));
      const [low, high] = c === 0 ? [-1, width] : c === 1 ? [face.low, face.high] : [face.from, 99];
      return Math.min(net, lerp(grain, faceGrain, sstep(low - 0.05, low, v) * sstep(high + 0.05, high, v)));
    };
  return {
    field,
    landmarks,
    closes: 300,
    bones: bones.length,
    mirror: limbedMirror(build),
    spacing: { x: along(0), y: along(1), z: along(2) },
    supple: (x, y, z) => (inFace(y, z) ? 0.02 * k : within(x, y, z) ? 0.6 * finest : lower(x, y, z) ? 0.028 : 0.04),
    fine: (x, y, z) => (inFace(y, z) ? 0.0038 * k : within(x, y, z) ? 0.24 * finest : lower(x, y, z) ? 0.3 * slender : 0.3 * grain),
    care: (x, y, z) =>
      inFace(y, z)
        ? Math.max(
            10,
            130 * sstep(2.6 * head.eye.r * k, 1.3 * head.eye.r * k, face.eyeAway(x, y, z)),
            50 * sstep(0.1 * k, 0.05 * k, near(face.nostril, x, y, z)),
            30 * sstep(0.06 * k, 0.02 * k, face.lipAway(x, y, z)),
          )
        : within(x, y, z)
          ? 6
          : lower(x, y, z)
            ? 3
            : 1.4,
  };
}

export { limbedPlan };
