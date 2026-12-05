import * as THREE from 'three';
import { NO_ANIMAL_OPTIONS, cachePerOptions } from '../geometry/animal-options.js';
import { buildCattle } from '../rendering/animal-cattle-figure.js';
import { castBeast, horsePose } from './animal-bearing.js';
import { BONE, LEGS } from './quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  Cattle and sheep as plain geometry, cast from a beast on its skeleton (rendering/animal-cattle-figure.js) after a few moments of standing or
//  grazing, so that it stands as cattle stand: weight off a hind leg, ears and tail at rest. One model of each build is made
//  where it is first wanted (the page, or a worker casting a land's herds), for each world's options: its near skin for the beasts close
//  by, its far one for the rest. Nothing here touches the page, so a worker can do all of it.
// ════════════════════════════════════════════════════════════════════════
const modelsOf = cachePerOptions(),
  // A dead beast is laid on its left side by whoever places it (rolled about its length, its right side up): its legs then go
  // out level over the ground, so the ones underneath lie a little bent towards it and the ones on top sag down onto them, and
  // its head is turned on its neck, so the horn beneath lies along the ground instead of through it. Radians about its length.
  DEAD = { under: -0.12, over: -0.5, head: -1.05 },
  LENGTH = new THREE.Vector3(0, 0, 1), // the body's length, nose-wards
  _turn = new THREE.Quaternion();
const cattleModel = (build, options) => (modelsOf(options)[build] ??= buildCattle(build, [2, 0], options));

/**
 * A beast of the build as one plain geometry, facing +z on y = 0, its head down at the grass or up.
 * @param {boolean} grazing Its head down at the grass.
 * @param {boolean} far The lighter copy.
 * @param {string} build Its build's name (`buildCattle`).
 * @param {boolean} [fallen] Dead, its legs loose, to be laid on its left side by whoever places it (rolled about its length).
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options]
 * @returns {THREE.BufferGeometry}
 */
function castCattle(grazing, far, build, fallen = false, options = NO_ANIMAL_OPTIONS) {
  const H = cattleModel(build, options);
  H.graze = grazing ? 1 : 0;
  H.down = fallen ? 1 : 0;
  H.rig.px = null;
  H.rig.seed = grazing ? 3.1 : 7.3; // which leg it rests and where its ears are: the same on every visit
  H.mesh.updateMatrixWorld(true);
  for (let i = 0, t = grazing ? 17 : 41; i < 40; i++) horsePose(H, 0.1, (t += 0.1), 0);
  if (fallen) layOnSide(H.rig.bones);
  const geo = castBeast(H, far ? H.far : H.near);
  H.down = 0;
  return geo;
}

function layOnSide(bones) {
  // each leg swung about the body's length at its top joint; the left legs (even) are the ones underneath
  LEGS.forEach((bone, k) => bones[bone].quaternion.premultiply(_turn.setFromAxisAngle(LENGTH, k % 2 ? DEAD.over : DEAD.under)));
  bones[BONE.head].quaternion.premultiply(_turn.setFromAxisAngle(LENGTH, DEAD.head));
}

// The engine's static builder layout, by attribute name. The page binds the compact arrays
// without loading the skeleton or retaining an extra copy of their positions after upload.
const arraysOf = geo => Object.fromEntries(Object.entries(geo.attributes).map(([name, attribute]) => [name, attribute.array]));

/**
 * A worker's job: the casts of one build, each [grazing, far], as arrays by attribute name in the same order. Casts of one skin
 * share its colours.
 * @param {{ build: string, casts: boolean[][] }} spec
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options]
 */
const castArrays = ({ build, casts }, options = NO_ANIMAL_OPTIONS) =>
  casts.map(([grazing, far]) => arraysOf(castCattle(grazing, far, build, false, options)));

export { castArrays, castCattle };
