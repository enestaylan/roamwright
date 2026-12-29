/**
 * A beast of cattle (a cow, an ox, a sheep, a goat, a bison, a camel: geometry/animals/cattle-breeds.js), its body sculpted as one skin from its build
 * (cattle-anatomy.js) and what is laid on it: its eyes, ears and horns, its long hair, a caravan's load. Arithmetic only, so a pool's workers can
 * build it ahead of need. rendering/animals/animal-cattle-figure.js puts it on its skeleton.
 *
 * ```js
 * const [near, far] = atOnce(cattleSkinsWork('cow', [1, 0]));
 * const shape = geometryOf(near);
 * ```
 *
 * @level part
 * @need the body of a cow, a sheep, a goat or a camel made on a worker, near and far
 * @module
 */

import * as THREE from 'three';
import { BONE, LEGS, MANE_BONES } from '../../motion/animals/quadruped-rig.js';
import { NO_ANIMAL_OPTIONS, animalNoise } from './animal-options.js';
import { GB } from '../builder/builder.js';
import { cattlePlan } from './cattle-anatomy.js';
import { PALE, cattleBuild } from './cattle-breeds.js';
import { cattleCoat, cattleHide } from './cattle-coat.js';
import { cattleEyes, cattleFace } from './cattle-face.js';
import { hangEyes } from './creature-eye.js';
import { cattleHeadFrame, cattleHeadPlace, cattleLandmarks, tailLine } from './cattle-landmarks.js';
import { BLANKET, cattlePack } from './cattle-pack.js';
import { headMarks } from './cattle-head-marks.js';
import { COATS, coatBySeed } from './coat-breeds.js';
import { paintColours } from './coat-paint.js';
import { restOf, shareColours } from './coat-shares.js';
import { createBodyStore, withSkin } from './creature-body.js';
import { creatureLocks } from './creature-locks.js';
import { C } from '../builder/primitives.js';

const TRIANGLES = [680, 4200, 13000], // of the skin at each detail, far to near
  COARSE = [1.65, 1.25],
  LOCKS = [0, 0.08, 0.75], // how many of a build's tufts of hair each has,
  THICKER = [1, 2.2, 1]; // and how much wider they are

// What a build's shape is made of: its colours, its horns and its ears are laid on it.
const SHAPE = [
  ...[
    'kind',
    'girth',
    'muscle',
    'bone',
    'joint',
    'rump',
    'bony',
    'neck',
    'crest',
    'dewlap',
    'head',
    'tail',
    'udder',
    'hump',
    'wool',
    'pads',
  ],
  ...['neckLine', 'slope'],
];
/** The sculpted body of a build, kept as `createBodyStore` keeps it: its skins as every beast of cattle wears them, before hair and colour. */
const bodyOf = createBodyStore({
  plan: cattlePlan,
  key: p => JSON.stringify(SHAPE.map(name => p[name])),
  triangles: TRIANGLES,
  coarse: COARSE,
});

/** The withers of a build in metres (a bison's hump, a camel's shoulder). */
const heightOf = (p, A) => A.kind.metres * p.size;

/**
 * One version of a beast's mesh, as `GB.parts` gives it, at the origin with its nose to +z.
 * @param {string} build
 * @param {number} detail The detail: 0 far, 1 between, 2 near.
 * @param {number} beside The detail of the finer version it is worn with.
 * @param {import('./animal-options.js').AnimalKitOptions} options
 * @param {object | null} worn The coat it is painted in (`coatBySeed`), or none for the shares of one.
 * @returns {Generator<void, object>} In steps (runtime/frames/in-steps.js): a build's first beast is sculpted, which is long work.
 */
function* cattlePart(build, detail, beside, options, worn) {
  const animal = cattleBuild(build, options),
    { field, landmarks: A, skin } = bodyOf(animal),
    sculpted = yield* skin(detail, beside),
    coat = cattleCoat(animal, animalNoise(options), animal.packed ? (options.camelPack?.blanket ?? BLANKET) : null),
    hide = cattleHide(animal, A, cattleHeadPlace(A), coat, detail > 0),
    height = heightOf(animal, A),
    builder = new GB();
  builder.sk = [];
  builder.sk2 = [];
  builder.skw = [];
  builder.tg = [];
  builder.M = new THREE.Matrix4().makeScale(height, height, height);
  yield;
  cattleFace(builder, { build: animal, landmarks: A, coat, detail, head: cattleHeadFrame(A), field, hide });
  yield;
  const count = Math.round((animal.hair?.locks ?? 0) * LOCKS[detail]);
  if (count)
    yield* creatureLocks(builder, sculpted, {
      count,
      steps: detail > 1 ? 2 : 1,
      seed: 3,
      grow(at, n, out) {
        hide.grow(at, n, out);
        out.half *= THICKER[detail];
      },
      lay: hide.lay,
      colour: hide.colour,
      wool: !!animal.wool,
      scale: height,
    });
  yield;
  if (animal.packed) cattlePack(builder, field, detail, options.camelPack);
  const parts = yield* withSkin(sculpted, hide.at, height, builder.parts(true));
  yield;
  shareColours(parts, height, hide.reachOf, hide.partOf);
  yield;
  if (worn) yield* paintColours(parts, height, worn, hide.partOf);
  else parts.aRest = restOf(parts, height, hide.partOf);
  return parts;
}

/**
 * The coats a herd of a build goes in, as `wearCoat` (geometry/animals/coat-breeds.js) takes them: its rows, and the colour its beasts' own are laid over.
 * @param {string} build
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 */
function cattleCoats(build, options = NO_ANIMAL_OPTIONS) {
  const p = cattleBuild(build, options),
    rows = p.coats ?? p.kind;
  return { rows: Array.isArray(rows) ? rows : COATS[rows], body: p.coat.body ?? PALE };
}

/**
 * The two skins of a beast, [near, far], as `geometryOf` (geometry/builder/builder.js) takes them, in steps (runtime/frames/in-steps.js).
 * @param {string} [build] Its build's name (`cattleBuild`).
 * @param {number[]} [detail] The two skins' levels of detail.
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 * @param {{ seed?: number, colour?: number } | null} [own] The coat of a beast drawn by itself: its seed among its kind's, and its body's colour
 *   (sRGB hex) where that is chosen. Null for a skin many beasts wear, each to be painted its own coat as it is drawn (coat-shares.js).
 */
function* cattleSkinsWork(build = 'cow', detail = [2, 0], options = NO_ANIMAL_OPTIONS, own = {}) {
  const { rows } = cattleCoats(build, options),
    worn = own && coatBySeed(rows, own.seed ?? 1, own.colour === undefined ? null : C(own.colour)),
    near = yield* cattlePart(build, detail[0], detail[0], options, worn);
  return [near, detail[1] === detail[0] ? near : yield* cattlePart(build, detail[1], detail[0], options, worn)];
}

/**
 * The bones' joints and the feet of a build, in metres, as `makeRig` (motion/animals/quadruped-rig.js) takes them, and where the end of its muzzle
 * is; `lids`, what its eyes are set by (`setEyes`, motion/animals/creature-eyes.js).
 *
 * @param {object} build The animal's build.
 */
function cattleJoints(build) {
  const A = cattleLandmarks(build),
    height = heightOf(build, A),
    at = (x, q) => [x * height, q[0] * height, q[1] * height],
    head = cattleHeadFrame(A),
    onHead = (...place) => head(...place).map(v => v * height),
    marks = headMarks(build),
    middle = (A.hoof[1] + A.hindHoof[1]) / 2,
    back = A.kind.trunk[Math.floor(A.kind.trunk.length / 2)][1] - 0.1,
    joints = [];
  joints[BONE.root] = at(0, [back, middle]);
  joints[BONE.hips] = at(0, [back, middle - 0.08]);
  joints[BONE.chest] = at(0, [back, middle + 0.07]);
  joints[BONE.neck] = at(0, A.neckAt(0.02, build.pads ? 0 : 0.055)); // near the top line, which stays taut from the withers as the head goes down
  joints[BONE.neck2] = at(0, A.neckAt(0.36));
  joints[BONE.neck3] = at(0, A.neckAt(0.68));
  joints[BONE.head] = at(0, A.neckAt(0.98));
  joints[BONE.jaw] = onHead(0, -0.1, 0.22);
  joints[BONE.earL] = onHead(-0.11, 0, 0.1);
  joints[BONE.earR] = onHead(0.11, 0, 0.1);
  joints[BONE.lip] = onHead(0, -0.05, 0.8);
  joints[BONE.ribs] = at(0, [0.72, middle + 0.14]);
  joints[BONE.crest] = at(0, [1, A.blade[1]]);
  for (let i = 0; i < MANE_BONES; i++) joints[BONE.mane + i] = joints[BONE.neck]; // a mane's, which cattle have none of
  joints[BONE.forelock] = joints[BONE.head];
  const lids = hangEyes(joints, cattleEyes(build, A, head), place => place.map(v => v * height));
  [-1, 1].forEach((s, i) => {
    const f = LEGS[i],
      h = LEGS[i + 2];
    joints[s < 0 ? BONE.scapulaL : BONE.scapula] = at(s * A.sx * 0.7, A.blade);
    [A.shoulder, A.elbow, A.knee, A.fetlock].forEach((q, j) => (joints[f + j] = at(s * A.sx, q)));
    [A.hip, A.stifle, A.hock, A.hindFetlock].forEach((q, j) => (joints[h + j] = at(s * A.hx, q)));
  });
  const tail = tailLine(A, build),
    end = tail.length - 1;
  [BONE.tail, BONE.tail + 1, BONE.tail + 2, BONE.tail4].forEach((bone, i) => {
    joints[bone] = at(0, tail[Math.min(end, i + 1)]);
  });
  return {
    joints,
    lids,
    feet: [at(-A.sx, A.hoof), at(A.sx, A.hoof), at(-A.hx, A.hindHoof), at(A.hx, A.hindHoof)],
    muzzle: onHead(0, marks.mouth[0], marks.mouth[1] + 0.02),
    height,
    slope: A.slope,
  };
}

export { bodyOf as cattleBodyOf, cattleCoats, cattleJoints, cattleSkinsWork };
