/**
 * A limbed beast as something to put in a scene: its far and near skins on one skeleton, and the state it is moved from. The skins are
 * geometry/animals/limbed-body.js's, the movement motion/animals/limbed-pose.js's.
 *
 * ```js
 * const beast = createLimbedFigure({ build: PROWLER, manner: LIMBED_MANNERS.prowler, prepared: atOnce(limbedSkins(PROWLER, {})), material });
 * scene.add(beast.group);
 * ```
 *
 * @level whole
 * @need a monster with arms and claws, on bones that a film can move
 * @module
 */
import * as THREE from 'three';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { limbedSkins } from '../../geometry/animals/limbed-body.js';
import { frontOf, limbedJoints } from '../../geometry/animals/limbed-landmarks.js';
import { bindCastMotion } from '../../motion/films/cast-rewind.js';
import { bindLimbed } from '../../motion/animals/limbed-binding.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { createJointedFigure } from '../bodies/jointed-figure.js';
import { limbedFolds } from './wing-fold.js';

/**
 * A limbed beast as a figure on its skeleton, moved by `limbedPose` from its `rig`.
 *
 * @param {object} o
 * @param {import('../../geometry/animals/limbed-landmarks.js').LimbedBuild} o.build The beast as numbers.
 * @param {import('../../motion/animals/limbed-pose.js').LimbedManner} o.manner How it moves.
 * @param {object} [o.colours] sRGB hex over the build's own.
 * @param {Function} [o.dress] What it wears (`limbedWork`).
 * @param {[object, object]} [o.prepared] Its [far, near] skins as a worker made them; made here if not given.
 * @param {THREE.Material} o.material A bare hide (`surfaceMaterial({ skin: true, hide: true })`).
 * @param {number} [o.scale=1] The group's scale.
 * @param {number} [o.height] Metres to the top of its head at size 1, from the build if not given.
 * @param {string} [o.kind='limbed'] The figure's kind, handed back.
 * @returns {object} What `createJointedFigure` gives, with `hi` and `lo`, the near and the far skin, its `front` (melee-reach.js), and `rig`, the state `limbedPose` moves.
 */
export function createLimbedFigure({ build, manner, colours, dress, prepared, material, scale = 1, height, kind = 'limbed' }) {
  const [farSkin, nearSkin] = prepared ?? atOnce(limbedSkins(build, { colours, dress })),
    joints = limbedJoints(build),
    farMesh = new THREE.SkinnedMesh(geometryOf(farSkin), material),
    figure = createJointedFigure({
      joints,
      geometry: geometryOf(nearSkin),
      material,
      scale,
      height: (height ?? build.joints.poll[0] * build.hip * 1.1) * scale,
      kind,
      others: [farMesh],
    }),
    state = bindLimbed(figure, build, manner, limbedFolds(build, joints, manner));
  farMesh.visible = false;
  bindCastMotion(figure.group, state, state.gait);
  return { ...figure, hi: figure.mesh, lo: farMesh, armL: null, armR: null, rig: state, front: frontOf(build) };
}
