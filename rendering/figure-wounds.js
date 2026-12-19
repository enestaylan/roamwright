/**
 * Wounds on a figure: where something struck the body (a shaft, a blade), blood shows at the point and runs down from it,
 * darkening what it lies on. Each is a point in the figure's built space (the `vL` of the garment shader, in metres) with a
 * size, kept on the actor as `wounds`: a flat array of `WOUNDS` points (`x, y, z, size`; a size of 0 is an empty place) that
 * the figure's draw hands to its material's `uActorWounds` beside its wear (figure-skeleton.js, garment-material.js).
 * @module
 */

import * as THREE from 'three';

/** Wounds a figure keeps at once; the next takes the place of the first. */
const WOUNDS = 6;
const DEFAULT_SIZE = 0.1; // metres, as the figure was built: the stain's reach round the point it struck
const _skin = new THREE.Matrix4(),
  _world = new THREE.Matrix4(),
  _I = new THREE.Matrix4(),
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
    .applyMatrix4(mesh.bindMatrix ?? _I)
    .applyMatrix4(_skin)
    .applyMatrix4(mesh.bindMatrixInverse ?? _I);
  const place = nextPlace.get(actor) ?? 0;
  nextPlace.set(actor, (place + 1) % WOUNDS);
  wounds[place * 4] = _point.x;
  wounds[place * 4 + 1] = _point.y;
  wounds[place * 4 + 2] = _point.z;
  wounds[place * 4 + 3] = size;
  return true;
}

export { WOUNDS };
