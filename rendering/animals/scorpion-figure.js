/**
 * One scorpion on its own skeleton, for a near view.
 * @module
 */

import * as THREE from 'three';
import { geometryOf } from '../../geometry/builder/builder.js';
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
