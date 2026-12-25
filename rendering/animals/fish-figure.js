/**
 * One great fish near the visitor, on a skeleton; a shoal of small ones is `rendering/animals/fish-shoal.js`.
 * @module
 */

import * as THREE from 'three';
import { geometryOf } from '../../geometry/builder/builder.js';
import { fishAtOnce, fishJoints } from '../../geometry/animals/fish-body.js';
import { swimmerRig } from '../../motion/animals/fish-swim.js';
import { createJointedFigure } from '../bodies/jointed-figure.js';

/**
 * A great fish on its skeleton: its near skin and its far one on the same bones, and the rig `swimFish` moves.
 *
 * @param {{ form: object, long: number, colours?: object }} fish What `fishKind` (geometry/animals/fish-kinds.js) gives: its form, its length in metres and
 *   what colours of its own it has.
 * @param {THREE.Material} material A bare hide (`surfaceMaterial({ skin: true, hide: true })`).
 * @param {[object, object]} [prepared] Its two skins as a worker made them (`fishWork`).
 * @returns {object} The jointed figure with its near mesh `hi`, its far one `lo` (hidden), and `rig`, which `swimFish` moves.
 */
export function createFishFigure({ form, long, colours }, material, prepared = fishAtOnce(form, colours)) {
  const low = new THREE.SkinnedMesh(geometryOf(prepared[0]), material),
    figure = createJointedFigure({ joints: fishJoints(form), geometry: geometryOf(prepared[1]), material, scale: long, others: [low] });
  low.visible = false;
  return { ...figure, hi: figure.mesh, lo: low, rig: swimmerRig(form, figure.bones, long) };
}
