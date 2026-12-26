/**
 * Cattle and sheep as plain geometry, cast from a beast on its skeleton (rendering/animals/animal-cattle-figure.js) after a few moments of
 * standing or grazing, so that it stands as cattle stand: weight off a hind leg, ears and tail at rest. One model of each build is
 * made where it is first wanted (a worker casting a land's herds, or the page a little a frame), for each world's options: its near
 * skin for the beasts close by, its middle and its far one for the rest. Nothing here touches the page, so a worker can do all of it.
 *
 * ```js
 * const [cow] = castArrays({ build: 'cow', casts: [[true]] }); // one that grazes, as arrays, on the page or on a worker
 * ```
 *
 * @level part
 * @need cattle and sheep that stand still as cattle do, in one draw
 * @module
 */

import * as THREE from 'three';
import { NO_ANIMAL_OPTIONS, cachePerOptions } from '../../geometry/animals/animal-options.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { cattleSkinsWork } from '../../geometry/animals/cattle-body.js';
import { cattleWork } from './animal-cattle-figure.js';
import { castBeast, horsePose } from '../../motion/animals/animal-bearing.js';
import { BONE, LEGS } from '../../motion/animals/quadruped-rig.js';
import { atOnce } from '../../runtime/frames/in-steps.js';

const modelsOf = cachePerOptions(),
  // A dead beast is laid on its left side by whoever places it (rolled about its length, its right side up): its legs then go
  // out level over the ground, so the ones underneath lie a little bent towards it and the ones on top sag down onto them, and
  // its head is turned on its neck, so the horn beneath lies along the ground instead of through it. Radians about its length.
  DEAD = { under: -0.12, over: -0.5 },
  LENGTH = new THREE.Vector3(0, 0, 1), // the body's length, nose-wards
  _turn = new THREE.Quaternion();
function* cattleModel(build, options, own) {
  const key = own ? `${build} ${JSON.stringify(own)}` : build;
  return (modelsOf(options)[key] ??= { H: yield* cattleWork(build, [2, 0], options, own), mid: null });
}

function* skinForLod(entry, build, lod, options, own) {
  if (lod === 0) return entry.H.far;
  if (lod === 2) return entry.H.near;
  if (!entry.mid) {
    const [parts] = yield* cattleSkinsWork(build, [1, 1], options, own);
    entry.mid = geometryOf(parts);
  }
  return entry.mid;
}

/**
 * A beast of the build as one plain geometry, facing +z on y = 0, its head down at the grass or up.
 * @param {object} cattle Its model (`cattleModel`).
 * @param {boolean} grazing Its head down at the grass.
 * @param {THREE.BufferGeometry} skin The skin geometry for the requested detail level.
 * @param {boolean} fallen Dead, its legs loose, to be laid on its left side by whoever places it (rolled about its length).
 * @returns {THREE.BufferGeometry}
 */
function castCattle(cattle, grazing, skin, fallen) {
  cattle.graze = grazing ? 1 : 0;
  cattle.down = fallen ? 1 : 0;
  cattle.rig.px = null;
  cattle.rig.seed = grazing ? 3.1 : 7.3; // which leg it rests and where its ears are: the same on every visit
  cattle.mesh.updateMatrixWorld(true);
  for (let i = 0, t = grazing ? 17 : 41; i < 40; i++) horsePose(cattle, 0.1, (t += 0.1), 0);
  if (fallen) layOnSide(cattle.rig.bones, cattle.deadHead);
  const geo = castBeast(cattle, skin);
  cattle.down = 0;
  return geo;
}

function layOnSide(bones, head) {
  // each leg swung about the body's length at its top joint; the left legs (even) are the ones underneath
  LEGS.forEach((bone, k) => bones[bone].quaternion.premultiply(_turn.setFromAxisAngle(LENGTH, k % 2 ? DEAD.over : DEAD.under)));
  bones[BONE.head].quaternion.premultiply(_turn.setFromAxisAngle(LENGTH, head));
}

// The engine's static builder layout, by attribute name. The page binds the compact arrays
// without loading the skeleton or retaining an extra copy of their positions after upload.
const arraysOf = geo => Object.fromEntries(Object.entries(geo.attributes).map(([name, attribute]) => [name, attribute.array]));

/**
 * The casts of one build, each `[grazing, lod, fallen]`, as arrays by attribute name in the same order, in steps (runtime/frames/in-steps.js): a
 * worker's job, or the page's over its frames. Casts of one skin share its colours, which are the answer's own: a worker gives its answer
 * away, and the model it keeps for the next is not to go with it.
 * @param {{ build: string, casts: Array<[boolean, number?, boolean?]>, own?: { seed?: number, colour?: number } | null }} spec `lod` is 0 far, 1 middle, 2 full near.
 *   With `own` they are painted in that one coat (geometry/animals/cattle-body.js); without it their colours are the shares of a coat, for each beast of a herd to be painted its own as it is drawn.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options]
 */
function* castWork({ build, casts, own: coat = null }, options = NO_ANIMAL_OPTIONS) {
  const entry = yield* cattleModel(build, options, coat),
    { H: cattle } = entry,
    made = [],
    own = new Map(); // the model's arrays, and the answer's copy of each
  for (const [grazing, lod = 2, fallen = false] of casts) {
    const skinGeo = yield* skinForLod(entry, build, lod, options, coat),
      cast = arraysOf(castCattle(cattle, grazing, skinGeo, fallen)),
      skin = skinGeo.attributes;
    for (const name in cast) {
      const kept = cast[name];
      if (skin[name]?.array !== kept) continue;
      if (!own.has(kept)) own.set(kept, kept.slice());
      cast[name] = own.get(kept);
    }
    made.push(cast);
    yield;
  }
  return made;
}
/**
 * `castWork` done at once.
 *
 * @param {...any} of What `castWork` takes.
 */
const castArrays = (...of) => atOnce(castWork(...of));

export { castArrays, castWork };
