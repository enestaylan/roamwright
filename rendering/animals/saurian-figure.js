/**
 * A saurian as something to put in a scene: its far and near skins on one skeleton, and the state it is moved from.
 * The skins are geometry/animals/saurian-body.js's, the movement motion/animals/saurian-pose.js's.
 *
 * ```js
 * const beast = createSaurianFigure({ build: THEROPOD, manner: Object.values(SAURIAN_MANNERS)[0], prepared: atOnce(saurianSkins(THEROPOD, {})), material });
 * scene.add(beast.group);
 * ```
 *
 * @level whole
 * @need a dinosaur or a dragon on bones that walks and bites
 * @module
 */
import * as THREE from 'three';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { frontOf } from '../../geometry/animals/limbed-landmarks.js';
import { saurianSkins } from '../../geometry/animals/saurian-body.js';
import { saurianJoints } from '../../geometry/animals/saurian-landmarks.js';
import { bindCastMotion } from '../../motion/films/cast-rewind.js';
import { bindSaurian } from '../../motion/animals/saurian-binding.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { createJointedFigure } from '../bodies/jointed-figure.js';
import { wingFolds } from './wing-fold.js';

/**
 * A saurian as a figure on its skeleton, moved by `saurianPose` (motion/animals/saurian-pose.js) from its `rig`.
 * @param {object} o
 * @param {import('../../geometry/animals/saurian-landmarks.js').SaurianBuild} o.build @param {import('../../motion/animals/saurian-pose.js').SaurianManner} o.manner
 * @param {object} [o.colours] sRGB hex over the build's own. @param {Function} [o.dress] What it wears (`saurianWork`).
 * @param {[object, object]} [o.prepared] Its [far, near] skins as a worker made them.
 * @param {THREE.Material} o.material A bare hide (`surfaceMaterial({ skin: true, hide: true })`).
 * @param {number} [o.scale] @param {number} [o.height] Metres to the top of its head at size 1. @param {string} [o.kind]
 */
export function createSaurianFigure({ build, manner, colours, dress, prepared, material, scale = 1, height, kind = 'saurian' }) {
  const [farSkin, nearSkin] = prepared ?? atOnce(saurianSkins(build, { colours, dress })),
    joints = saurianJoints(build),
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
    state = bindSaurian(
      figure,
      joints,
      manner,
      build.hip,
      build.wing ? wingFolds({ joints, tips: build.wing.tips, hip: build.hip }) : null,
    );
  state.gape = build.head.gape;
  farMesh.visible = false;
  bindCastMotion(figure.group, state, state.gait);
  return { ...figure, hi: figure.mesh, lo: farMesh, armL: null, armR: null, rig: state, front: frontOf(build) };
}
