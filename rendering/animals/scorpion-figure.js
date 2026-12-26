/**
 * One scorpion on its own skeleton, for a near view.
 *
 * ```js
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { createScorpionFigure } from 'roamwright/rendering/animals/scorpion-figure.js';
 *
 * scene.add(createScorpionFigure({ length: 0.1, shell: 0x715336, plate: 0x866941, legs: 0x9f7844, seam: 0x55432c }, creatureMaterial(true)).group);
 * ```
 *
 * @level whole
 * @need one scorpion close up, or two locked together
 * @module
 */

import * as THREE from 'three';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { scorpionBody, scorpionLayout } from '../../geometry/animals/scorpion.js';
import { scorpionGait } from '../../motion/animals/scorpion-gait.js';
import { createJointedFigure } from '../bodies/jointed-figure.js';

/**
 * A scorpion on its skeleton: its near and its far skin on the same bones, and the step that walks it.
 *
 * @param {object} form See geometry/animals/scorpion.js; its `length` in metres is what one of the body's own lengths is drawn at.
 * @param {THREE.Material} material A bare hide (`surfaceMaterial({ skin: true, hide: true })`).
 * @param {[object, object]} [prepared] Its far and its near skin as a worker made them.
 * @returns {object} The jointed figure with its near mesh `hi`, its far one `lo` (hidden), and `step`, which walks it.
 */
export function createScorpionFigure(form, material, prepared = [scorpionBody(form, true), scorpionBody(form)]) {
  const layout = scorpionLayout(form),
    low = new THREE.SkinnedMesh(geometryOf(prepared[0]), material),
    figure = createJointedFigure({ joints: layout.joints, geometry: geometryOf(prepared[1]), material, scale: form.length, others: [low] });
  low.visible = false;
  return { ...figure, hi: figure.mesh, lo: low, step: scorpionGait(layout, figure.bones) };
}

const LOCKED = [0, 0.077, -0.026]; // where the upper of two rides on the lower, in the body's own lengths

/**
 * A scorpion for a film's cast (motion/acting/scorpion-acting.js moves it), or two locked together, the one on the back of the other.
 *
 * @param {object} form As for `createScorpionFigure`, with its `height` in metres.
 * @param {object} options
 * @param {THREE.Material} options.material A bare hide.
 * @param {[object, object]} [options.prepared] Its far and its near skin.
 * @param {boolean} [options.paired=false] Whether they are two.
 * @param {string} [options.kind='scorpion'] What the cast calls it.
 * @returns {object} The figure: its `group`, `hi` and `lo`, each of all that is shown at that distance, its `height` and `kind`, and `rig`.
 */
export function createScorpionActor(form, { material, prepared, paired = false, kind = 'scorpion' }) {
  const lower = createScorpionFigure(form, material, prepared ?? undefined),
    group = new THREE.Group(),
    near = new THREE.Group(),
    afar = new THREE.Group(),
    rig = { step: lower.step, upper: null, x: null, z: 0, length: form.length };
  // one parent for each distance hides both of them; their bones live under their near meshes and go on moving
  group.add(lower.group);
  lower.group.add(near, afar);
  near.add(lower.hi);
  afar.add(lower.lo);
  afar.visible = false;
  lower.lo.visible = true;
  if (paired) {
    const layout = scorpionLayout(form),
      far = new THREE.SkinnedMesh(lower.lo.geometry, material),
      upper = createJointedFigure({ joints: layout.joints, geometry: lower.hi.geometry, material, others: [far] });
    upper.mesh.position.set(...LOCKED);
    far.position.copy(upper.mesh.position);
    near.add(upper.mesh);
    afar.add(far);
    rig.upper = scorpionGait(layout, upper.bones);
  }
  return { group, kind, height: form.height + (paired ? LOCKED[1] * form.length : 0), hi: near, lo: afar, rig };
}
