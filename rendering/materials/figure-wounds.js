/**
 * Wounds on a figure: where something struck the body (a shaft, a blade), blood shows at the point and runs down from it,
 * darkening what it lies on. Each is a point in the figure's built space (the `vL` of the garment shader, in metres) with a
 * size, kept on the actor as `wounds`: a flat array of `WOUNDS` points (`x, y, z, size`; a size of 0 is an empty place) that
 * the figure's draw hands to its material's `uActorWounds` beside its wear (figure-skeleton.js, garment-material.js).
 * Also the figure material's side of it: the uniforms, the held-item varying and the clearing of a still cast's.
 *
 * ```js
 * const uniforms = figureStateUniforms(); // what a figure's material reads its wounds from
 * clearFigureState(uniforms);
 * ```
 *
 * @level part
 * @need blood on a figure where an arrow or a blade struck
 * @module
 */

import * as THREE from 'three';
import { ITEM_L, ITEM_R } from '../../geometry/bodies/figure-bones.js';

/** Wounds a figure keeps at once; the next takes the place of the first. */
const WOUNDS = 6;
const DEFAULT_SIZE = 0.1; // metres, as the figure was built: the stain's reach round the point it struck
const _skin = new THREE.Matrix4(),
  _world = new THREE.Matrix4(),
  _unmoved = new THREE.Matrix4(),
  _point = new THREE.Vector3(),
  nextPlace = new WeakMap();

/**
 * Records that something struck an actor at a point of the world. The point is taken onto the bone of the trunk it was
 * nearest, so the stain turns with the chest; a limb posed away from where it was built takes none.
 * @param {object} actor An actor with the figure's `wounds`, its meshes (`hi`, else `lo`) and its trunk's bone (`chest`, else `pelvis`).
 * @param {number} x Where it struck, in the world.
 * @param {number} y
 * @param {number} z
 * @param {number} [size=0.1] The stain's reach at the point, in metres as the figure was built.
 * @returns {boolean} False when the actor has no figure to take it.
 */
export function addFigureWound(actor, x, y, z, size = DEFAULT_SIZE) {
  const wounds = actor?.wounds,
    mesh = actor?.hi?.skeleton ? actor.hi : actor?.lo,
    skeleton = mesh?.skeleton,
    bone = actor?.chest ?? actor?.pelvis;
  if (!wounds || !skeleton || !bone) return false;
  const index = skeleton.bones.indexOf(bone);
  if (index < 0) return false;
  // A skinned vertex is drawn at bindMatrixInverse * bone * bindMatrix * built (in the mesh's space, as of its last draw): the
  // point goes back the same way, from the world into the mesh, out of the bone's pose and out of the bind, so the stain lies
  // where the shaft went in and goes wherever the trunk does.
  _skin.fromArray(skeleton.boneMatrices, index * 16).invert();
  _world.copy(mesh.matrixWorld).invert();
  _point
    .set(x, y, z)
    .applyMatrix4(_world)
    .applyMatrix4(mesh.bindMatrix ?? _unmoved)
    .applyMatrix4(_skin)
    .applyMatrix4(mesh.bindMatrixInverse ?? _unmoved);
  const place = nextPlace.get(actor) ?? 0;
  nextPlace.set(actor, (place + 1) % WOUNDS);
  wounds[place * 4] = _point.x;
  wounds[place * 4 + 1] = _point.y;
  wounds[place * 4 + 2] = _point.z;
  wounds[place * 4 + 3] = size;
  return true;
}

export { WOUNDS };

/**
 * The uniforms a figure drawn as itself hands its material beside its wear: its wounds (`uActorWounds`) and the tint of what it
 * holds while that burns (`uActorBurn`, rgb and how much), as the material declares them (surface-material.js).
 * @returns {{ uActorWounds: { value: Float32Array }, uActorBurn: { value: THREE.Vector4 } }}
 */
export function figureStateUniforms() {
  return { uActorWounds: { value: new Float32Array(4 * WOUNDS) }, uActorBurn: { value: new THREE.Vector4(0, 0, 0, 0) } };
}

/**
 * Clears those uniforms (a still cast's bodies are drawn clean).
 * @param {{ uActorWounds?: { value: Float32Array }, uActorBurn?: { value: THREE.Vector4 } } | null | undefined} state
 */
export function clearFigureState(state) {
  state?.uActorWounds?.value.fill(0);
  state?.uActorBurn?.value.set(0, 0, 0, 0);
}

/** The varying a held item's vertices set: 1 where they follow an item bone, else 0. */
export const HELD_VARYING = '\nvarying float vHeld;';

/** What is held is told by the bone its vertices follow; a mesh that is not skinned (a still cast) holds nothing. */
export const HELD_ASSIGN = `
#ifdef USE_SKINNING
        vHeld = (skinIndex.x == ${ITEM_R}.0 || skinIndex.x == ${ITEM_L}.0) ? 1.0 : 0.0;
#else
        vHeld = 0.0;
#endif`;
