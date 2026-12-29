/**
 * The body of a horse, a mule or an ass: its builds, its skin near and far, and the joints it moves by.
 *
 * ```js
 * const horse = horseGeometry(0x6a4630, { build: 'draughtHorse', tack: false });
 * ```
 *
 * @level whole
 * @need a horse or a mule that stands still, saddled or in harness, as one shape
 * @module
 */

import * as THREE from 'three';
import { C } from '../builder/primitives.js';
import { GB } from '../builder/builder.js';
import { geometryOf } from '../meshes/geometry-view.js';
import { indexParts } from '../meshes/index-parts.js';
import { NO_ANIMAL_OPTIONS, animalNoise } from './animal-options.js';
import { face, horseEyes } from './animal-horse-face.js';
import { coatAt, coatOf, horsePlaces, sharedCoat } from './animal-horse-coat.js';
import { hair } from './animal-horse-hair.js';
import { bard, tackUp } from './animal-horse-tack.js';
import { restOf, shareColours } from './coat-shares.js';
import { bonesAt, createBodyStore, hideOn, withSkin } from './creature-body.js';
import { WITHERS, horseBuild } from './horse-breeds.js';
import { hangEyes } from './creature-eye.js';
import { horsePlan } from './horse-anatomy.js';
import { headFrame, headPlace, manePivots } from './horse-landmarks.js';
import { cattlePack } from './cattle-pack.js';
import { BONE, LEGS } from '../../motion/animals/quadruped-rig.js';
import { atOnce } from '../../runtime/frames/in-steps.js';

// A horse: its body sculpted as one skin (horse-anatomy.js, creature-skin.js), and what is laid on it: its eyes and ears, its long hair, its tack.
// The skeleton faces +z with hooves at y=0. Workers build these arrays before the renderer attaches them to the bones.

/** How high the saddle's seat is, in withers heights. */
const SEAT = 1.02;

/**
 * How a horse's legs go, and its gaits (motion/animals/quadruped-gaits.js), held to those measured in horses (tools/beast-gaits.cjs): a walk of four beats, a trot
 * on the diagonals, a canter of three beats, a gallop of four with one flight. Weight comes sooner and stays longer on the forelegs, which carry more of it.
 */
const HABITS = {
  fore: { heel4: 0.85, fold4: 0.72, sink: 0.2, glide: 0.2, behind: -0.04, ease: 0.97 },
  // paired: the stifle and hock bend together, the cannon kept about parallel to the thigh, which swings at most thigh radians
  // forward of its rest (motion/animals/quadruped-legs.js)
  hind: { heel3: 0, fold3: 0.45, heel4: 0.6, fold4: 0.6, sink: 0.18, glide: 0, behind: -0.1, paired: true, thigh: 0.55, ease: 0.97 },
  // Keep the shoulder low enough for the first forefoot to take weight at full reach.
  crouch: 0.04,
  gaits: [
    {
      name: 'walk',
      falls: [0.25, 0.75, 0, 0.5],
      keys: [
        [0.08, 0.6, [0.82, 0.8], [-0.01, -0.02], [0.05, 0.034], [0.8, 0.4], 0.02],
        [0.3, 0.98, [0.69, 0.63], [-0.02, -0.045], [0.065, 0.041], [1, 0.42], 0.02],
        [0.5, 1.3, [0.64, 0.58], [-0.025, -0.055], [0.075, 0.047], [1.1, 0.5], 0.02],
        [0.66, 1.5, [0.61, 0.56], [-0.025, -0.055], [0.08, 0.052], [1.15, 0.55], 0.02],
      ],
    },
    {
      name: 'trot',
      falls: [0.5, 0, 0, 0.5],
      keys: [
        [0.58, 1.55, [0.5, 0.45], [0.035, 0.035], [0.06, 0.035], [1.15, 0.58], 0.02],
        [0.9, 1.95, [0.45, 0.41], [0.065, 0.065], [0.07, 0.04], [1.22, 0.6], 0.02],
        [1.3, 2.35, [0.36, 0.355], [0.08, 0.08], [0.09, 0.058], [1.3, 0.85], 0.03],
        [1.5, 2.5, [0.34, 0.34], [0.08, 0.08], [0.1, 0.065], [1.35, 0.9], 0.03],
      ],
    },
    {
      name: 'canter',
      falls: [0.28, 0.56, 0, 0.28],
      keys: [
        [1.25, 2.3, [0.36, 0.37], [0.08, 0.08], [0.117, 0.07], [1.35, 0.9], 0.05],
        [1.65, 2.7, [0.3, 0.31], [0.085, 0.085], [0.133, 0.084], [1.4, 1], 0.06],
        [2.4, 3.4, [0.26, 0.27], [0.08, 0.08], [0.156, 0.112], [1.5, 1.15], 0.08],
      ],
    },
    {
      name: 'gallop',
      falls: [0.38, 0.52, 0, 0.12],
      keys: [
        [2.2, 3.3, [0.26, 0.27], [0.08, 0.08], [0.17, 0.12], [1.5, 1.15], 0.09],
        [2.9, 4.1, [0.22, 0.23], [0.07, 0.07], [0.187, 0.135], [1.6, 1.25], 0.105],
        [3.9, 4.9, [0.19, 0.2], [0.06, 0.06], [0.204, 0.15], [1.6, 1.25], 0.1],
      ],
    },
  ],
};

/**
 * The bones' joints and the hooves, in metres. A bone its creature does without is left out of the skeleton (motion/animals/quadruped-rig.js).
 *
 * @param {object} landmarks The places on its body (`horseLandmarks`), as [up, ahead].
 * @param {object} build The animal's build.
 * @param {number} size Metres in one of the build's lengths.
 * @returns {{ joints: number[][], lids: object[] | undefined, feet: number[][] }} The joints by number, what its eyes are set by (`hangEyes`), and the four
 *   hooves.
 */
function jointsAt(landmarks, build, size) {
  const at = (x, q) => [x * size, q[0] * size, q[1] * size],
    head = headFrame(landmarks, build),
    onHead = (...place) => head(...place).map(v => v * size),
    neckAt = u => [
      landmarks.neck[0] + (landmarks.poll[0] - landmarks.neck[0]) * u,
      landmarks.neck[1] + (landmarks.poll[1] - landmarks.neck[1]) * u,
    ],
    joints = [];
  joints[BONE.root] = at(0, [0.88, -0.04]);
  joints[BONE.hips] = at(0, [0.9, -0.11]);
  joints[BONE.chest] = at(0, [0.88, 0.02]);
  joints[BONE.neck] = at(0, neckAt(0.02));
  joints[BONE.neck2] = at(0, neckAt(0.36));
  joints[BONE.neck3] = at(0, neckAt(0.68));
  joints[BONE.head] = at(0, neckAt(0.98));
  joints[BONE.jaw] = onHead(0, -0.03, 0.1);
  joints[BONE.earL] = onHead(-0.031, 0.024, 0.004);
  joints[BONE.earR] = onHead(0.031, 0.024, 0.004);
  joints[BONE.lip] = onHead(0, -0.02, 0.33);
  joints[BONE.forelock] = onHead(0, 0.06, 0.02);
  const lids = hangEyes(joints, horseEyes(build, head), place => place.map(v => v * size));
  manePivots(landmarks, build).forEach((pivot, i) => {
    joints[BONE.mane + i] = at(0, pivot);
  });
  joints[BONE.ribs] = at(0, [0.76, 0.1]);
  [-1, 1].forEach((side, i) => {
    const f = LEGS[i],
      h = LEGS[i + 2];
    joints[side < 0 ? BONE.scapulaL : BONE.scapula] = at(side * landmarks.sx * 0.7, landmarks.blade);
    joints[f] = at(side * landmarks.sx, landmarks.shoulder);
    joints[f + 1] = at(side * landmarks.sx, landmarks.elbow);
    joints[f + 2] = at(side * landmarks.sx, landmarks.knee);
    joints[f + 3] = at(side * landmarks.sx, landmarks.fetlock);
    joints[h] = at(side * landmarks.hx, landmarks.hip);
    joints[h + 1] = at(side * landmarks.hx, landmarks.stifle);
    joints[h + 2] = at(side * landmarks.hx, landmarks.hock);
    joints[h + 3] = at(side * landmarks.hx, landmarks.hindFetlock);
  });
  const [y, z] = landmarks.dock;
  joints[BONE.tail] = at(0, [y - 0.02, z + 0.02]);
  joints[BONE.tail + 1] = at(0, [y - 0.13, z - 0.05]);
  joints[BONE.tail + 2] = at(0, [y - 0.3, z - 0.055]);
  joints[BONE.tail4] = at(0, [y - 0.48, z - 0.055]);
  joints[BONE.crest] = at(0, landmarks.hands); // the horse has no crest to raise: this bone carries the reins' ends, in the rider's hands
  return {
    joints,
    lids,
    feet: [
      at(-landmarks.sx, landmarks.hoof),
      at(landmarks.sx, landmarks.hoof),
      at(-landmarks.hx, landmarks.hindHoof),
      at(landmarks.hx, landmarks.hindHoof),
    ],
  };
}

// How many triangles a horse's skin has at each detail (0 far, 1 between, 2 near), its hair and its tack beside them.
const TRIANGLES = [800, 4200, 14000],
  COARSE = [1.4, 1.25]; // how much wider than its plan's the net of the lighter two is, and the near one's

/** The sculpted body of a build, kept as `createBodyStore` keeps it: its skins as every horse wears them, before hair and colour. */
const bodyOf = createBodyStore({
  plan: horsePlan,
  key: p => JSON.stringify([p.girth, p.bone, p.neck, p.head, p.chest ?? 1, p.withered ?? 0, p.face ?? 0]),
  triangles: TRIANGLES,
  coarse: COARSE,
});

/**
 * The arrays of one version of a horse's skinned mesh, as `GeometryBuilder.parts` gives them (positions, normals, colours, tags,
 * bone indices and weights), standing at the origin with its nose to +z.
 * @param {number | number[] | 'shared'} hex Its coat's colour (sRGB hex, or linear [r, g, b]); 'shared' for a skin a herd wears, each horse in
 *   its own coat (`horseCoats`).
 * @param {object} options
 * @param {import('./animal-options.js').AnimalKitOptions} [options.kit] The world's noise for a grey's dapples.
 * @param {number} options.cloth The saddle cloth's colour (sRGB hex).
 * @param {boolean} options.tack Saddled and bridled.
 * @param {object} options.build Its build (`horseBuild` of horse-breeds.js).
 * @param {number} options.detail Its detail: 0 far, 1 between, 2 near.
 * @param {boolean | number} options.marked White socks, blaze or smaller facial markings from its colour. A number selects a seed.
 * @param {number | null} [options.barding] A warhorse's armour, its plates' colour (sRGB hex): crupper, peytral, crinet and chanfron; null
 *   for none.
 * @param {number} [options.beside] The detail of the finer version it is worn with, which it is then thinned from.
 * @returns {Generator<void, object>} In steps (runtime/frames/in-steps.js): a build's first horse is sculpted, which is long work.
 */
function* horseWork(hex, { cloth, tack, build, detail, marked, kit = NO_ANIMAL_OPTIONS, barding = null, beside = detail }) {
  const builder = new GB(),
    scale = WITHERS * build.size,
    { field, landmarks, skin } = bodyOf(build),
    sculpted = yield* skin(detail, beside),
    head = headFrame(landmarks, build),
    coat = {
      ...(hex === 'shared' ? sharedCoat() : coatOf(hex, marked)),
      mealy: build.mealy,
      upright: build.upright,
      withered: build.withered,
      fbm: animalNoise(kit).fbm,
    };
  if (build.hairColour != null && !coat.shared) coat.hair = C(build.hairColour);
  const hide = { at: coatAt(coat, headPlace(landmarks, build), detail > 1) };
  builder.sk = [];
  builder.sk2 = [];
  builder.skw = [];
  builder.tg = [];
  builder.M = new THREE.Matrix4().makeScale(scale, scale, scale);
  yield* face(builder, { build, coat, detail, head, field, skin: hideOn(hide, field) });
  yield* hair(builder, {
    field,
    landmarks,
    build,
    coat,
    detail,
    head,
    barded: barding !== null && barding !== undefined,
    grows: at => bonesAt(sculpted, at),
  });
  yield;
  if (build.packed) cattlePack(builder, field, detail, kit.camelPack);
  else if (tack) tackUp(builder, { field, landmarks, build, cloth: C(cloth), detail, head });
  if (barding !== null && barding !== undefined) bard(builder, { field, landmarks, build, metal: C(barding), detail, head });
  yield;
  const parts = yield* withSkin(sculpted, hide.at, scale, builder.parts(true));
  if (coat.shared) {
    const { partOf, reachOf } = horsePlaces(headPlace(landmarks, build));
    shareColours(parts, scale, reachOf, partOf);
    parts.aRest = restOf(parts, scale, partOf);
  }
  return parts;
}
/**
 * `horseWork` done at once.
 *
 * @param {number | number[] | 'shared'} hex Its coat's colour, as `horseWork` takes it.
 * @param {object} how Its options: the rest of what `horseWork` takes.
 * @returns {object} The arrays.
 */
const horseParts = (hex, how) => atOnce(horseWork(hex, how));

/**
 * A rider's horse, in steps (runtime/frames/in-steps.js), near and far, as a figure's look gives it: the arrays of both skins (`horseParts` at detail 2 and 0), saddled
 * and bridled unless the look rides it bareback, and barded when the look names its barding's colour.
 * @param {{ horse: number | number[], saddle: number, steed?: string, bareback?: boolean, barding?: number }} look The coat's
 *   colour, the saddle cloth's, the build, whether it is ridden with no saddle or bridle, and the barding's colour.
 * @param {import('./animal-options.js').AnimalKitOptions} [options]
 */
function* riderHorseWork(look, options = NO_ANIMAL_OPTIONS) {
  const skins = [];
  for (const q of [2, 0])
    skins.push(
      yield* horseWork(look.horse, {
        cloth: look.saddle,
        tack: !look.bareback,
        build: horseBuild(look.steed, options),
        detail: q,
        marked: true,
        kit: options,
        barding: look.barding ?? null,
        beside: 2,
      }),
    );
  return skins;
}

/**
 * A horse standing, as one plain indexed geometry with no markings of its own: for a picket line or a team in harness, which a
 * crowd draws many times over.
 * @param {number | number[]} hex Its coat's colour.
 * @param {object} options
 * @param {import('./animal-options.js').AnimalKitOptions} [options.kit]
 * @param {number} [options.cloth] The saddle cloth's colour (sRGB hex).
 * @param {boolean} [options.tack] Saddled and bridled.
 * @param {string} [options.build] Its build's name (`horseBuild` of horse-breeds.js).
 * @param {number} [options.lod=2] Level of detail: 0 far, 1 middle, 2 full near.
 */
function horseGeometry(hex, { cloth = 0x6a2a26, tack = true, build = 'horse', lod = 2, kit = NO_ANIMAL_OPTIONS } = {}) {
  return geometryOf(indexParts(horseParts(hex, { cloth, tack, build: horseBuild(build, kit), detail: lod, marked: false, kit })));
}

export { HABITS, SEAT, bodyOf as horseBodyOf, horseGeometry, horseParts, horseWork, jointsAt, riderHorseWork };
