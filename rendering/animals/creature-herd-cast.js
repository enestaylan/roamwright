/**
 * A creature of any kind (geometry/animals/creature-kinds.js) cast for a herd (rendering/animals/animal-herd-cast.js): its skins posed as it stands, as it bends to
 * graze, as it lies down, and through one stride of its walk, whatever its count of legs. Worker-safe.
 *
 * ```js
 * const { herdLook } = createHerdSkins({ creatures: creatureHerd }), // whose herds are cast on the page
 *   { input } = herdLook('grazer');
 * const cast = creatureHerd(input, {}); // the work itself, in steps, as a worker does it
 * ```
 *
 * @level place
 * @need a herd of a creature of my own kind
 * @module
 */
import * as THREE from 'three';
import { breedKind } from '../../geometry/animals/breeds.js';
import { WITHERS } from '../../geometry/animals/canine-body.js';
import { familyFor } from '../../geometry/animals/creature-names.js';
import { creatureBuild, creatureManner, creatureSkin } from '../../geometry/animals/creature-kinds.js';
import { HORN } from '../../geometry/animals/horny-taper.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { BREEDS } from '../../geometry/animals/family-canine.js';
import { HIDE } from '../../geometry/animals/hide-tags.js';
import { limbedJoints } from '../../geometry/animals/limbed-landmarks.js';
import { canineHerd } from './animal-canine-cast.js';
import { herdWork } from './animal-herd-cast.js';
import { castBeast, closeRound, strideTo } from '../../motion/animals/animal-bearing.js';
import { crawlPhase } from '../../motion/animals/legless-pose.js';
import { limbedPose } from '../../motion/animals/limbed-pose.js';
import { bindLimbed } from '../../motion/animals/limbed-binding.js';
import { limbedFolds } from './wing-fold.js';

const WET = 1.35, // the tag of a wet eye
  PUPIL = 0.5, // how broad, of the eye's disc
  BLACK = 3, // its colour, of 255
  STEP = 1 / 120, // seconds a step of the cast
  TURN = 24, // steps between two yields
  SETTLE = 480, // steps to settle into its walk or its stand
  REST_POSES = 4, // after standing, in each of its rests
  LEVELS = [2, 1, 3]; // how finely a herd's near, far and finest skins are sculpted (`creatureSkin`)

// A bare hide told in the tags of a coat, which are all a herd's one material reads: its folds are in its shape and its markings in its colours, but no scale of it
// is drawn, and the pupil is painted on the eye.
function inCoatTags({ aHide, ...arrays }) {
  if (!aHide) return arrays;
  const aTag = new Float32Array(aHide.length / 4),
    color = arrays.color.slice(); // bytes, as the skin has them
  for (let i = 0; i < aTag.length; i++) {
    const [x, y, kind] = aHide.subarray(4 * i, 4 * i + 3),
      eye = Math.round(kind) === HIDE.eye;
    aTag[i] = eye ? WET : HORN;
    if (eye && Math.hypot(x, y) < PUPIL) color.fill(BLACK, 3 * i, 3 * i + 3);
  }
  return { ...arrays, color, aTag };
}

function* rigged({ creature, told }, finest, list) {
  const build = creatureBuild(creature, told, list),
    skins = [],
    levels = finest ? LEVELS : LEVELS.slice(0, 2);
  for (const level of levels) skins.push(geometryOf(inCoatTags(yield* creatureSkin(build, { level, finer: Math.max(...levels) }))));
  const mesh = new THREE.SkinnedMesh(skins[0]),
    joints = limbedJoints(build),
    manner = creatureManner(creature, build, list),
    bones = Object.fromEntries(Object.keys(joints).map(name => [name, new THREE.Bone()]));
  for (const [name, [at, parent]] of Object.entries(joints)) {
    const from = parent ? joints[parent][0] : [0, 0, 0];
    bones[name].position.set(...at.map((v, i) => v - from[i]));
    (parent ? bones[parent] : mesh).add(bones[name]);
  }
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(Object.values(bones)));
  return {
    mesh,
    skins,
    state: bindLimbed({ bones }, build, manner, limbedFolds(build, joints, manner)),
    at: { x: 0, y: 0, z: 0, yaw: 0, seed: 0.41 },
  };
}

// One put together from parts, or told whole.
function* partsHerd(input, list) {
  const { size = 1, speed, moments, rests, levels } = input,
    beast = yield* rigged(
      input,
      levels.some(level => level.skin === 2),
      list,
    ),
    { mesh, skins, state, at } = beast;
  let t = 0;
  const step = (ahead, act) => {
    at.z += ahead;
    limbedPose(state, at, act, { dt: STEP, t: (t += STEP), scale: 1, ground: null });
    mesh.updateMatrixWorld(true);
  };
  function* settle(ahead, act = {}) {
    for (let i = 0; i < SETTLE; i++) {
      if (i % TURN === 0) yield;
      step(ahead, act);
    }
  }
  // from standing to the full of what it does, at even shares of it
  function* restOf(rest, cast) {
    state.graze = state.rests = 0;
    state.gait.settle();
    at.z = 0;
    yield* settle(0);
    const series = [cast()],
      lies = rest === 'lie';
    for (let k = 1; k <= REST_POSES; k++) {
      if (lies) state.rests = k / REST_POSES;
      else state.graze = k / REST_POSES;
      limbedPose(state, at, {}, { dt: 0, t, scale: 1, ground: null });
      mesh.updateMatrixWorld(true);
      series.push(cast());
      yield;
    }
    state.graze = state.rests = 0;
    return series;
  }
  function* walkOf(cast) {
    // a gait goes by speed over the root of size
    const pace = speed / Math.sqrt(size),
      // how far it is through its stride, or through one bend of the way it winds
      phaseOf = () => (state.path ? crawlPhase(state) : state.gait.phase),
      rig = {
        get ph() {
          return phaseOf();
        },
      },
      frames = [];
    let turned = 0;
    const advance = () => {
      const phase = phaseOf();
      step(pace * STEP, {});
      turned += (phaseOf() - phase + 1) % 1;
    };
    yield* settle(pace * STEP);
    for (let i = 0; i < SETTLE; i++) advance();
    const stride = (pace * SETTLE * STEP) / turned;
    for (let k = 0; k < moments; k++) {
      strideTo(rig, k / moments, advance);
      frames.push(cast());
      yield;
    }
    strideTo(rig, 0, advance);
    closeRound(frames, cast());
    return { frames, stride, feet: null };
  }
  return {
    skins,
    rig: null,
    skin: k => castBeast({ mesh }, skins[k]),
    *frames(cast) {
      const series = [];
      for (const rest of rests ?? ['graze']) series.push(yield* restOf(rest, cast));
      return { rests: series, stands: series.map((_, i) => (rests ?? ['graze'])[i] !== 'lie'), walk: yield* walkOf(cast) };
    },
  };
}

// A source whose beast is as many times as large: in metres, where its skeleton is in units of its own.
function atSize(source, share) {
  const all = rows => rows.map(row => row.map(v => v * share));
  return {
    ...source,
    skin(k) {
      const geometry = source.skin(k),
        points = geometry.attributes.position.array;
      for (let i = 0; i < points.length; i++) points[i] *= share;
      return geometry;
    },
    *frames(cast) {
      const { walk, ...rest } = yield* source.frames(cast),
        { high, home, places, spans } = walk.feet,
        feet = { ...walk.feet, high: high * share, home: all(home), places: all(places), spans: all(spans) };
      return { ...rest, walk: { ...walk, stride: walk.stride * share, feet } };
    },
  };
}

/**
 * A creature for a herd, as `herdWork` asks for one: one of parts, or a dog and its kin. Horses and cattle come to it as a `build` (`herdLook` of crowd-herd.js).
 *
 * @param {object} input `creature`, its kind's name; `told`, what it is told (`creatureBuild`); `size`, its size against its kind's; `speed`, metres a second at
 *   that size; `moments` of its walk; `rests`, what it does at a halt (`'graze'`, `'lie'`); `levels`.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} options The world's own.
 * @returns {Generator<void, object>} Its value at the end: `skins`, `skin`, and the rests and the walk.
 */
export function* creatureHerd(input, options) {
  const kind = input.creature,
    family = familyFor(kind, options);
  if (family === 'fish')
    throw new Error(`"${kind}" is a fish: many of it are a shoal, \`createFishShoal\` of rendering/animals/fish-shoal.js`);
  if (family === 'insect')
    throw new Error(
      `Many of "${kind}" are a swarm or a crowd on foot: \`insectCrowd\` of geometry/animals/insect-kinds.js says how each is made`,
    );
  if (family === 'saurian') throw new Error(`"${kind}" is told whole for one actor and has no herd: a reptile of parts has one ("raptor")`);
  if (family === 'limbed') return yield* partsHerd(input, options?.kinds);
  const { look, high } = breedKind(kind, input.told, options, BREEDS),
    share = high / WITHERS;
  return atSize(yield* canineHerd({ ...input, look, size: input.size * share, rests: ['sniff', 'lie'] }, options), share);
}

/** A herd of any beast by its name, for the `loaders` of a world's worker and for its pool's `doOnPage`; `createHerdSkins({ run })` then asks for it. */
export const jobs = { 'herd poses': input => herdWork(input, undefined, creatureHerd) };
