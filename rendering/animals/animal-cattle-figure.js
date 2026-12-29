/**
 * Cattle, sheep and camels as figures that stand near the visitor: skinned meshes on a skeleton that a gait or a pose can move.
 *
 * ```js
 * const ox = buildCattleFigure({ build: 'ox' }, { material, skins: atOnce(cattleSkinsWork('ox', [1, 0])) });
 * scene.add(ox.group);
 * ```
 *
 * @level part
 * @need an ox, a sheep or a camel near the visitor that walks and grazes
 * @module
 */

import * as THREE from 'three';
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { cattleJoints, cattleSkinsWork } from '../../geometry/animals/cattle-body.js';
import { cattleBuild } from '../../geometry/animals/cattle-breeds.js';
import { CATTLE_HABITS } from '../../motion/animals/cattle-habits.js';
import { createSway } from '../../motion/animals/creature-sway.js';
import { BONE, bindRig, makeRig } from '../../motion/animals/quadruped-rig.js';
import { atOnce } from '../../runtime/frames/in-steps.js';

const DEAD_HEAD = -1.05, // how far a dead one's head is turned on its neck about its length, radians: a cow's horn then lies along the ground
  NECK_SHARE = [0.56, 0.25, 0.19], // how much of the way down to the grass each of the neck's three bones bends
  HANGING = 1.45, // radians down from level
  AT_GRASS = { cattle: 1.12, sheep: 1.15, goat: 1.2, bison: 1.3, camel: 0.95 }; // how steep the face is at the grass, radians from level

// The angles the neck's bones and the head are bent to by a beast whose lips are at the grass, from where its joints are.
function grazing(joints, muzzle, slope, kind) {
  const chain = [BONE.neck, BONE.neck2, BONE.neck3, BONE.head].map(bone => joints[bone]),
    link = (a, b) => [Math.hypot(b[1] - a[1], b[2] - a[2]), Math.atan2(a[1] - b[1], b[2] - a[2])], // how long, and how far down from level
    links = [link(chain[0], chain[1]), link(chain[1], chain[2]), link(chain[2], chain[3]), link(chain[3], muzzle)],
    face = AT_GRASS[kind] - slope,
    habits = CATTLE_HABITS[kind],
    bow = habits.graze.bow,
    bowed = bow * (chain[0][2] - joints[BONE.root][2]), // how far the forehand lets the neck's root down
    lipsAt = bend => {
      let y = chain[0][1] - bowed,
        turned = bow;
      for (let i = 0; i < 3; i++) {
        turned += bend * NECK_SHARE[i];
        y -= links[i][0] * Math.sin(links[i][1] + turned);
      }
      return y - links[3][0] * Math.sin(links[3][1] + face);
    };
  let low = 0,
    high = Math.min(2.7, HANGING - links[2][1] - bow); // no neck bends on past where it hangs straight down
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (lipsAt(mid) > 0.035 * chain[0][1]) low = mid;
    else high = mid;
  }
  return [low * NECK_SHARE[0], low * NECK_SHARE[1], face - low - bow, low * NECK_SHARE[2]];
}

/**
 * A beast of cattle (a cow, a sheep, a camel, or a world's own build) on its own skeleton: its near and its far skin for one mesh, and the rig
 * that moves it; `horsePose` (motion/animals/animal-bearing.js) gives it its bearing. The mesh has no material: a caller casts it
 * (rendering/animals/animal-cattle-cast.js, rendering/animals/animal-herd-cast.js) or gives it one.
 * @param {string} build Its build's name.
 * @param {object[]} skins `cattleSkinsWork`'s (geometry/animals/cattle-body.js), of the same build and options: a worker shapes them, or the page in steps.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options]
 * @param {boolean} [apart=false] Whether the far skin has a mesh of its own on the same bones, `farMesh`, for a figure that shows one or the other.
 * @returns {{ mesh: THREE.SkinnedMesh, farMesh: THREE.SkinnedMesh | null, rig: object, near: THREE.BufferGeometry, far: THREE.BufferGeometry, s: Float32Array, grazeBend: number[], deadHead: number, cud: boolean, sway: object, maneSide: number }}
 *   s: the channels of its bearing; grazeBend: how its neck and head bend to graze; deadHead: how far its head is turned when it lies dead, a
 *   build's own (`deadHead`) where its head or horns are not a cow's; cud: that it chews; sway:
 *   its breath and its shoulder blades (motion/animals/creature-sway.js).
 */
function rigCattle(build, skins, options = NO_ANIMAL_OPTIONS, apart = false) {
  const plan = cattleBuild(build, options),
    { joints, lids, feet, muzzle, height, slope } = cattleJoints(plan),
    rig = makeRig(joints, feet, CATTLE_HABITS[plan.kind]),
    near = geometryOf(skins[0]),
    far = skins[1] === skins[0] ? near : geometryOf(skins[1]),
    mesh = new THREE.SkinnedMesh(near),
    farMesh = apart ? new THREE.SkinnedMesh(far) : null;
  rig.lids = lids;
  bindRig(mesh, rig, farMesh ? [farMesh] : []);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.68, 0.08).multiplyScalar(height), 1.4 * height);
  return {
    mesh,
    farMesh,
    rig,
    near,
    far,
    s: new Float32Array(6),
    grazeBend: grazing(joints, muzzle, slope, plan.kind),
    deadHead: plan.deadHead ?? DEAD_HEAD,
    cud: true,
    sway: createSway(),
    maneSide: 1,
  };
}

/**
 * A beast shaped and put on its skeleton, in steps; `own` is its coat, as `cattleSkinsWork` (geometry/animals/cattle-body.js) takes it.
 *
 * @param {string | object} [build='cow'] A build by name, or a world's own.
 * @param {number[]} [detail=[2, 0]] How finely the near and the far skin are shaped.
 * @param {object} [options] As for `cattleSkinsWork`.
 * @returns {Generator<void, object>} Its value at the end is the beast, as `rigCattle` gives it.
 */
function* cattleWork(build = 'cow', detail = [2, 0], options = NO_ANIMAL_OPTIONS, own = {}) {
  return rigCattle(build, yield* cattleSkinsWork(build, detail, options, own), options);
}

/**
 * `cattleWork` done at once.
 *
 * @param {...any} of What {@link cattleWork} takes.
 * @returns {object} The beast on its skeleton.
 */
const buildCattle = (...of) => atOnce(cattleWork(...of));

/**
 * One of them for a film's cast (motion/acting/cattle-acting.js moves it): a near and a far mesh on one skeleton.
 *
 * @param {{ build: string | object, h?: number }} look Its build and its size against that build's.
 * @param {object} options
 * @param {THREE.Material} options.material What it is drawn with.
 * @param {[object, object]} options.skins Its near and its far skin's arrays (`cattleSkinsWork`).
 * @param {object} [options.kit] What the world tells the animal kit.
 * @param {number} [options.high=1.75] Metres one of size 1 stands.
 * @returns {object} The figure: its `group`, `hi` and `lo`, its `height` and `kind`, and `rig`, the beast (`H`) with how far each half of it is down.
 */
function buildCattleFigure(look, { material, skins, kit = NO_ANIMAL_OPTIONS, high = 1.75 }) {
  const beast = rigCattle(look.build, skins, kit),
    near = beast.mesh,
    far = new THREE.SkinnedMesh(beast.far, material),
    group = new THREE.Group();
  near.material = material;
  far.bind(near.skeleton, near.bindMatrix);
  far.castShadow = far.receiveShadow = true;
  far.boundingSphere = near.boundingSphere;
  far.visible = false;
  group.add(near, far);
  group.scale.setScalar(look.h || 1);
  return {
    ...{ group, hi: near, lo: far, armL: null, armR: null, height: high * (look.h || 1), kind: 'cattle' },
    rig: { H: beast, hind: 0, fore: 0, fling: 0 },
  };
}

export { buildCattle, buildCattleFigure, cattleWork, rigCattle };
