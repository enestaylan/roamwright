/**
 * A canine (rendering/animals/animal-canine-figure.js puts it on its skeleton): its body sculpted as one skin from its build (canine-anatomy.js), and what
 * is laid on it: its eyes, ears, teeth and claws, and the locks of a long coat. Arithmetic only, so a pool's workers can build it ahead of need.
 *
 * ```js
 * const [far, near] = atOnce(canineWork({ breed: 'hound', c1: 0x8a6a48 }));
 * const shape = geometryOf(near);
 * ```
 *
 * @level part
 * @need the body of a dog, a wolf or a fox made on a worker, near and far
 * @module
 */

import * as THREE from 'three';
import { BONE, LEGS, MANE_BONES, makeRig } from '../../motion/animals/quadruped-rig.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { breedOf } from './animal-canine-breeds.js';
import { NO_ANIMAL_OPTIONS, animalNoise } from './animal-options.js';
import { BEAST_KIN, kinFace, kinHide, kinMarks, kinPupils } from './beast-kin.js';
import { GB } from '../builder/builder.js';
import { caninePlan } from './canine-anatomy.js';
import { canineHide } from './canine-coat.js';
import { canineCoat } from './canine-colours.js';
import { canineEyes, canineFace, pupilsOf } from './canine-face.js';
import { hangEyes } from './creature-eye.js';
import { tongueJoint } from './canine-tongue.js';
import { GAPE, HINGE, canineHeadFrame, canineLandmarks, faceOf, tailLine } from './canine-landmarks.js';
import { restOf, shareColours } from './coat-shares.js';
import { createBodyStore, hideAt, hideOn, withSkin } from './creature-body.js';
import { creatureLocks } from './creature-locks.js';

/**
 * Figures of a canine's skins: `WITHERS` is the height of its withers in model units, `NEAR` the finest detail (0 is the far one),
 * `LOCKS` how many locks its coat has at each.
 */
const WITHERS = 1.42, // a canine's withers in model units, before the figure's own size
  NEAR = 2, // the details of a canine's skins: 2 near (its coat's locks, teeth and claws), 1 middle, 0 far
  TRIANGLES = [680, 4200, 15000], // of the skin at each detail, far to near
  COARSE = [1.75, 1.4],
  LOCKS = [0, 0, 3250]; // the tufts of a wolf's coat at each

// How a canine's legs go, and its gaits (motion/animals/quadruped-gaits.js), held to those measured in dogs (tools/beast-gaits.cjs). A walk in lateral
// sequence, a trot on the diagonals, a gallop with both flights. Its wrist gives back under weight and folds far in the air.
const HABITS = {
  fore: { heel4: 0.62, fold4: 0.35, sink: 0, give: 0.3, glide: 0.22, behind: -0.03, spread: 0.05, clear: 0.03, ease: 0.97, sole: 0.035 },
  hind: {
    heel3: 0.3,
    fold3: 0.25,
    heel4: 0.6,
    fold4: 0.6,
    sink: 0,
    glide: 0,
    behind: -0.04,
    paired: true,
    thigh: 0.72,
    spread: 0.15,
    clear: 0.05,
    apart: 0.04,
    ease: 0.97,
    sole: 0.035,
  },
  crouch: 0.085,
  low: 0.015,
  trunk: { haunch: [0.05, 0.062], chest: [0.03, 0.036], bend: 0.3, late: 0.3 },
  gaits: [
    {
      name: 'walk',
      falls: [0.25, 0.75, 0, 0.5],
      keys: [
        [0.1, 0.6, [0.8, 0.77], [-0.008, -0.01], [0.043, 0.036], [1.05, 0.4], 0.03],
        [0.3, 0.98, [0.68, 0.64], [-0.015, -0.02], [0.06, 0.05], [1.35, 0.5], 0.035],
        [0.5, 1.28, [0.63, 0.59], [-0.02, -0.025], [0.068, 0.059], [1.6, 0.6], 0.04],
        [0.68, 1.48, [0.59, 0.56], [-0.02, -0.025], [0.076, 0.068], [1.65, 0.65], 0.04],
      ],
    },
    {
      name: 'trot',
      falls: [0.5, 0, 0, 0.5],
      keys: [
        [0.6, 1.4, [0.5, 0.48], [0.03, 0.03], [0.064, 0.054], [1.75, 0.75], 0.05],
        [0.9, 1.75, [0.46, 0.43], [0.05, 0.05], [0.072, 0.06], [1.95, 0.8], 0.05],
        [1.4, 2.25, [0.38, 0.36], [0.08, 0.08], [0.108, 0.094], [1.95, 1], 0.08],
        [1.75, 2.5, [0.35, 0.34], [0.08, 0.08], [0.115, 0.101], [1.7, 1.05], 0.09],
      ],
    },
    {
      // Rotary gallop: right hind, left hind, flight, left fore, right fore, flight.
      name: 'gallop',
      falls: [0.5, 0.6, 0, 0.92],
      keys: [
        [1.55, 2.4, [0.33, 0.33], [0.09, 0.09], [0.16, 0.12], [1.75, 1], 0.3],
        [2.2, 3, [0.285, 0.285], [0.09, 0.09], [0.176, 0.136], [1.85, 1.05], 0.33],
        [3.4, 3.9, [0.24, 0.24], [0.07, 0.07], [0.208, 0.152], [1.95, 1.1], 0.36],
      ],
    },
  ],
};

// What a build's shape is made of: its colours, its scars and its ears are laid on it.
const SHAPE = [
  'leg',
  'depth',
  'girth',
  'tuck',
  'bone',
  'long',
  'neck',
  'head',
  'muzzle',
  'stop',
  'skull',
  'jowl',
  'orb',
  'blunt',
  'tail',
  'fur',
  'ruff',
  'hock',
  'hump',
  'croup',
  'paw',
  'kin',
  'great',
  'gaunt',
  'withered',
  'points',
];
const kinOf = p => BEAST_KIN[p.kin] ?? null; // null: a canine
/** The sculpted body of a build, kept as `createBodyStore` keeps it: its skins as every canine and its kin wears them, before hair and colour. */
const bodyOf = createBodyStore({
  plan: p => (kinOf(p)?.plan ?? caninePlan)(p),
  key: p => JSON.stringify(SHAPE.map(name => p[name])),
  triangles: TRIANGLES,
  coarse: COARSE,
  most: 8,
});

// What a canine's skeleton takes from its head and its tail, in withers heights.
function canineMarks(landmarks, build) {
  const head = canineHeadFrame(landmarks, build),
    F = faceOf(build);
  return {
    hinge: head(...HINGE),
    ear: side => head(side * F.ear[0], F.ear[1], F.ear[2]),
    lip: head(0, 0, F.ahead(0.29)),
    tail: tailLine(landmarks, build),
    eyes: canineEyes(build, head),
    tongue: tongueJoint(build, head),
  };
}

// The bones' joints and the feet, in model units.
function jointsAt(landmarks, build) {
  const K = WITHERS,
    at = (x, q) => [x * K, q[0] * K, q[1] * K],
    kin = kinOf(build),
    { hinge, ear, lip, tail, eyes, tongue } = kin ? kinMarks(kin, landmarks, build) : canineMarks(landmarks, build),
    of = place => place.map(v => v * K),
    neckAt = u => [
      landmarks.neck[0] + (landmarks.poll[0] - landmarks.neck[0]) * u,
      landmarks.neck[1] + (landmarks.poll[1] - landmarks.neck[1]) * u,
    ],
    joints = [];
  joints[BONE.root] = at(0, landmarks.root ?? [0.8, (landmarks.fore + landmarks.hind) / 2]);
  joints[BONE.hips] = at(0, landmarks.loin ?? [0.85 + build.croup, landmarks.hind + 0.3]);
  joints[BONE.chest] = at(0, landmarks.back ?? [0.83, landmarks.fore - 0.28]);
  joints[BONE.neck] = at(0, neckAt(0));
  joints[BONE.neck2] = at(0, neckAt(0.35));
  joints[BONE.neck3] = at(0, neckAt(0.7));
  joints[BONE.head] = at(0, neckAt(1));
  joints[BONE.jaw] = of(hinge);
  joints[BONE.earL] = of(ear(-1));
  joints[BONE.earR] = of(ear(1));
  joints[BONE.lip] = of(lip);
  joints[BONE.ribs] = at(0, landmarks.ribs ?? [0.75, landmarks.fore - 0.22]);
  joints[BONE.crest] = at(0, [1, landmarks.fore]);
  for (let i = 0; i < MANE_BONES; i++) joints[BONE.mane + i] = at(0, landmarks.neck); // a mane's, which a canine has none of
  joints[BONE.forelock] = joints[BONE.head];
  if (tongue) joints[BONE.tongue] = of(tongue.at);
  const lids = hangEyes(joints, eyes, of);
  [-1, 1].forEach((side, i) => {
    const f = LEGS[i],
      h = LEGS[i + 2];
    joints[side < 0 ? BONE.scapulaL : BONE.scapula] = at(side * landmarks.sx * 0.7, landmarks.blade);
    joints[f] = at(side * landmarks.sx, landmarks.shoulder);
    joints[f + 1] = at(side * landmarks.sx, landmarks.elbow);
    joints[f + 2] = at(side * landmarks.sx, landmarks.wrist);
    joints[f + 3] = at(side * landmarks.sx, landmarks.knuckle);
    joints[h] = at(side * landmarks.hx, landmarks.hip);
    joints[h + 1] = at(side * landmarks.hx, landmarks.stifle);
    joints[h + 2] = at(side * landmarks.hx, landmarks.hock);
    joints[h + 3] = at(side * landmarks.hx, landmarks.heel);
  });
  [BONE.tail, BONE.tail + 1, BONE.tail + 2, BONE.tail4].forEach((bone, i) => {
    joints[bone] = at(0, tail[1 + 2 * i]);
  });
  return {
    joints,
    lids,
    tongue: tongue && { out: of(tongue.out) },
    feet: [
      at(-landmarks.sx, landmarks.pad),
      at(landmarks.sx, landmarks.pad),
      at(-landmarks.hx, landmarks.hindPad),
      at(landmarks.hx, landmarks.hindPad),
    ],
  };
}

const builderFor = (scale = WITHERS) => {
  const builder = new GB();
  builder.sk = [];
  builder.sk2 = [];
  builder.skw = [];
  builder.tg = [];
  builder.M = new THREE.Matrix4().makeScale(scale, scale, scale);
  return builder;
};

// The skin without the foreleg on a side, closed under the coat above the elbow: the points below are drawn up into a rounded end that hangs
// from the upper arm, and the triangles of the lower leg are left out.
function shortened(skin, landmarks, side) {
  const position = skin.position.slice(),
    normal = skin.normal.slice(),
    skinIndex = skin.skinIndex.slice(),
    arm = LEGS[side < 0 ? 0 : 1],
    end = landmarks.elbow[0] + 0.045,
    [, z] = landmarks.elbow,
    gone = new Uint8Array(position.length / 3);
  for (let v = 0; v < gone.length; v++) {
    const i = v * 3;
    for (let k = v * 4; k < v * 4 + 4; k++) if (skinIndex[k] > arm && skinIndex[k] <= arm + 3) skinIndex[k] = arm;
    if (position[i] * side < 0.012 || position[i + 1] > end || Math.abs(position[i + 2] - z - 0.03) > 0.16) continue;
    const down = end - position[i + 1],
      close = 1 / (1 + down * 40), // what is left is rounded in to a stump
      n = [normal[i] * close, normal[i + 1] * close - (1 - close), normal[i + 2] * close],
      l = Math.hypot(...n) || 1;
    position[i] = side * landmarks.sx + (position[i] - side * landmarks.sx) * close;
    position[i + 2] = z + 0.02 + (position[i + 2] - z - 0.02) * close;
    position[i + 1] = end - 0.022 * (1 - close);
    for (let c = 0; c < 3; c++) normal[i + c] = n[c] / l;
    gone[v] = down > 0.16 ? 1 : 0;
  }
  const index = [];
  for (let t = 0; t < skin.index.length; t += 3) {
    const [a, b, c] = [skin.index[t], skin.index[t + 1], skin.index[t + 2]];
    if (!(gone[a] && gone[b] && gone[c])) index.push(a, b, c);
  }
  return { ...skin, position, normal, skinIndex, index };
}

// One version of the mesh, at a detail; `finer` is the detail of the one it is worn beside.
function* canineParts(look, build, detail, options, finer = detail) {
  const { landmarks, field, skin } = bodyOf(build),
    whole = yield* skin(detail, finer),
    sculpted = look.missingForeleg ? shortened(whole, landmarks, look.missingForeleg) : whole,
    coat = canineCoat(look, build, animalNoise(options).fbm),
    kin = kinOf(build),
    // the middle skin wears its hair as the near one does: bare, a dog's coat is clay a few steps off, its patches cut along the sides of the net
    hide = kin ? kinHide(kin, coat, landmarks, build, detail) : canineHide(coat, landmarks, build, detail ? WITHERS : 0),
    builder = builderFor();
  if (kin) kinFace(kin, builder, { look, landmarks, build, coat, detail, field, skin: hideAt(hide) });
  else
    canineFace(builder, {
      look,
      landmarks,
      build,
      coat,
      detail,
      head: canineHeadFrame(landmarks, build),
      field,
      skin: hideOn(hide, field),
    });
  yield;
  const count = Math.round(LOCKS[detail] * Math.min(1.35, build.fur) * (coat.long ? 1 : 0));
  if (count) yield* creatureLocks(builder, sculpted, { count, steps: 2, seed: coat.seed, ...locksOf(hide) });
  yield;
  // a skin of shares has its patches drawn by its wearer's own coat
  const { beside = hide.at, within } = (!coat.shared && hide.parted) || {},
    parts = yield* withSkin(sculpted, beside, WITHERS, builder.parts(true), within);
  if (coat.shared) {
    shareColours(parts, WITHERS, hide.reachOf, hide.partOf);
    parts.aRest = restOf(parts, WITHERS, hide.partOf);
  }
  return parts;
}

// What the locks ask of the hide.
function locksOf(hide) {
  return {
    grow(at, n, out) {
      hide.grow(at, n, out);
      out.raised = out.raised ? BONE.crest : -1;
    },
    lay: hide.lay,
    colour: hide.colour,
    scale: WITHERS,
  };
}

/**
 * The arrays of a canine's two meshes, [far, near], as `geometryOf` (geometry/builder/builder.js) takes them, the near one at detail `near`: 2 a
 * figure's, 1 the middle skin a herd's nearest few wear (rendering/animals/animal-canine-cast.js), 0 the far arrays standing for both. In steps
 * (runtime/frames/in-steps.js): a build's first animal is sculpted, which is long work.
 * @param {{ breed?: string, missingForeleg?: number }} look Its look: its breed, a missing foreleg's side (-1 or +1), and its colours c1, c2 and c3
 *   (sRGB hex).
 * @param {number} [near] The near mesh's detail.
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 */
function* canineWork(look, near = NEAR, options = NO_ANIMAL_OPTIONS) {
  const build = breedOf(look, options);
  const far = yield* canineParts(look, build, 0, options, near);
  return [far, near ? yield* canineParts(look, build, near, options) : far];
}
const headOf = createBodyStore({
  plan: p => caninePlan(p, true),
  key: p => JSON.stringify(SHAPE.map(name => p[name])),
  triangles: [500, 1600, 9000],
  coarse: COARSE,
  most: 1,
});

/**
 * The severed head of a canine, whole in the coat, the ears, the eyes and the teeth of the living one, as a rigid mesh's arrays: its
 * poll at the origin, its nose to +z, its jaw hanging a little open. In steps (runtime/frames/in-steps.js).
 *
 * @param {object} look Its look, as `canineWork` takes it.
 * @param {object} [o]
 * @param {number} [o.scale] The animal's withers, in metres.
 * @param {number} [o.detail] 0 for a distant one, 2 for a near.
 * @param {number} [o.open] How far its jaw hangs, radians.
 * @param {number[]} [o.flesh] The colour of the cut.
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 * @returns {Generator<void, object>} Its value at the end: the arrays, for `geometryOf`.
 */
function* canineHeadWork(
  look,
  { scale = WITHERS, detail = NEAR, open = 0.12, flesh = [0.16, 0.035, 0.03] } = {},
  options = NO_ANIMAL_OPTIONS,
) {
  const build = breedOf(look, options),
    { landmarks, field, skin } = headOf(build),
    sculpted = yield* skin(detail),
    coat = canineCoat(look, build, animalNoise(options).fbm),
    hide = canineHide(coat, landmarks, build, detail === NEAR ? WITHERS : 0),
    head = canineHeadFrame(landmarks, build),
    builder = builderFor(scale);
  canineFace(builder, { look, landmarks: null, build, coat, detail, head, field, skin: hideOn(hide, field) });
  const behind = landmarks.poll[1] - 0.05,
    severed = (col, x, y, z, nx, ny, nz, lit) => {
      hide.at(col, x, y, z, nx, ny, nz, lit);
      const cut = Math.max(0, Math.min(1, (behind - z) / 0.012)) * Math.max(0, Math.min(1, (-0.35 - nz) / 0.3));
      if (!cut) return;
      for (let i = 0; i < 3; i++) col[i] += (flesh[i] - col[i]) * cut;
      if (cut > 0.4) col[3] = 1.25; // wet
    },
    parts = yield* withSkin(sculpted, severed, scale, builder.parts(true)),
    { position, normal, color, aTag, skinIndex, skinWeight } = parts,
    [, hingeY, hingeZ] = head(...HINGE),
    turn = open - GAPE,
    turnCos = Math.cos(turn),
    turnSin = Math.sin(turn);
  // the jaw is shut on its hinge as its bone would, and the whole put about the poll
  for (let i = 0; i < position.length; i += 3) {
    let share = 0;
    for (let k = 0; k < 4; k++) if (skinIndex[(i / 3) * 4 + k] === BONE.jaw) share += skinWeight[(i / 3) * 4 + k] / 255;
    if (share) {
      const y = position[i + 1] - hingeY * scale,
        z = position[i + 2] - hingeZ * scale,
        ny = normal[i + 1],
        nz = normal[i + 2];
      position[i + 1] += (y * turnCos - z * turnSin - y) * share;
      position[i + 2] += (z * turnCos + y * turnSin - z) * share;
      normal[i + 1] += (ny * turnCos - nz * turnSin - ny) * share;
      normal[i + 2] += (nz * turnCos + ny * turnSin - nz) * share;
    }
    position[i + 1] -= landmarks.poll[0] * scale;
    position[i + 2] -= landmarks.poll[1] * scale;
  }
  return { position, normal, color, aTag };
}

/**
 * `canineWork` done at once.
 *
 * @param {...any} of What `canineWork` takes.
 */
const canineBodies = (...of) => atOnce(canineWork(...of));

/**
 * A canine's skeleton from its look (a figure is put on it, and a herd's canines are cast on it).
 * @param {{ breed?: string }} look Its look (`breedOf` of animal-canine-breeds.js).
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 * @returns {{ rig: object, joints: number[][], pupils: { at: number[], r: number }[] }} The rig (its breed's numbers on `rig.breed`,
 *   `rig.gape` how far its jaw hangs open unturned), the joints at rest, and the left and right pupils in model units.
 */
function canineRig(look, options = NO_ANIMAL_OPTIONS) {
  const build = breedOf(look, options);
  const kin = kinOf(build),
    landmarks = (kin?.landmarks ?? canineLandmarks)(build),
    { joints, lids, feet, tongue } = jointsAt(landmarks, build),
    rig = makeRig(joints, feet, kin?.habits ?? HABITS, tongue ? { [BONE.tongue]: BONE.jaw } : undefined),
    pupils = kin
      ? kinPupils(kin, landmarks, build)
      : pupilsOf(build, canineHeadFrame(landmarks, build)).map(({ at, r }) => ({ at, r: r * 0.26 }));
  rig.breed = build;
  rig.gape = kin ? kin.head(build).gape : GAPE;
  rig.lids = lids; // what its upper lids turn about (motion/animals/creature-eyes.js)
  rig.tongue = tongue; // the way it comes out (motion/animals/creature-tongue.js)
  if (kin) rig.belly = kin.belly(landmarks, build) * WITHERS;
  return { rig, joints, pupils: pupils.map(({ at, r }) => ({ at: at.map(v => v * WITHERS), r: r * WITHERS })) };
}

export { WITHERS, canineBodies, bodyOf as canineBodyOf, canineHeadWork, canineRig, canineWork };
