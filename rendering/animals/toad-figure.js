/**
 * One toad on its own skeleton, for a near view.
 *
 * ```js
 * const toad = createToadFigure({ h: 0.08 }, material);
 * scene.add(toad.group);
 * ```
 *
 * @level whole
 * @need a toad that squats, breathes and hops near the visitor
 * @module
 */

import * as THREE from 'three';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { toadAtOnce, toadColours, toadJoints } from '../../geometry/animals/toad-body.js';
import { createJointedFigure } from '../bodies/jointed-figure.js';

const TALL = 0.4; // the top of its eyes, in lengths of its body

/**
 * A toad as a figure on its skeleton, its near skin and its far one, moved by `toadPose` (motion/animals/toad-pose.js).
 *
 * @param {{ c1?: number, c2?: number, h?: number }} look Back and belly colours (sRGB hex) and its height in metres to the top of its
 *   eyes.
 * @param {THREE.Material} material A bare hide (`surfaceMaterial({ skin: true, hide: true })`).
 * @param {[object, object]} [prepared] Its two skins as a worker made them (`toadWork`).
 * @returns {object} Its `group`, its near mesh `hi`, its far one `lo` (hidden), and what moves it.
 */
export function createToadFigure(look, material, prepared = toadAtOnce(toadColours(look))) {
  const height = look.h ?? 0.05,
    low = new THREE.SkinnedMesh(geometryOf(prepared[0]), material),
    figure = createJointedFigure({
      joints: toadJoints(),
      geometry: geometryOf(prepared[1]),
      material,
      scale: height / TALL,
      others: [low],
    }),
    group = new THREE.Group();
  low.visible = false;
  group.add(figure.group);
  const rest = Object.fromEntries(Object.entries(figure.bones).map(([name, bone]) => [name, bone.position.clone()]));
  return {
    group,
    hi: figure.mesh,
    lo: low,
    armL: null,
    armR: null,
    height,
    kind: 'toad',
    rig: { bones: figure.bones, rest, length: height / TALL },
  };
}
