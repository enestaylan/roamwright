/**
 * What stands somewhere, however little of it is drawn just now. Level of detail hides a mesh, or fills it with other copies,
 * by where the camera is; whoever asks what another camera would meet there (shot-sight-set.js) asks here instead. Those that
 * hide things tell it once, as they make them; it keeps nothing alive.
 *
 * ```js
 * const copies = standingCopies(new THREE.Mesh(geometry)); // null: nothing noted, so what is drawn is all
 * ```
 *
 * @level matter
 * @need to know all that stands somewhere, though only a part of it is drawn now
 * @module
 */

const standing = new WeakMap(),
  farForms = new WeakSet();

/**
 * Tells of an object that is hidden, or drawn in part, by its distance from the camera.
 * @param {import('three').Object3D} object - A mesh of copies in its finest form, or anything shown whole or not at all.
 * @param {(() => Array<{ matrices: ArrayLike<number>, count: number }>) | null} [copiesOf=null] - All the copies it stands for, in one
 *   lot or more: rows of sixteen numbers in the object's own frame, and how many of them are there; null for an object that is no mesh
 *   of copies.
 */
export function noteStanding(object, copiesOf = null) {
  standing.set(object, copiesOf);
}

/**
 * Tells of a mesh that draws, from far off, what another mesh told of by {@link noteStanding} stands for.
 * @param {import('three').Object3D} object
 */
export function noteFarForm(object) {
  farForms.add(object);
}

/**
 * Whether an object is hidden only because the camera is far off or looks elsewhere.
 * @param {import('three').Object3D} object
 * @returns {boolean} True for one that {@link noteStanding} was told of, shown just now or not.
 */
export function standsUnseen(object) {
  return standing.has(object);
}

/**
 * All the copies a mesh stands for.
 * @param {import('three').Object3D} mesh
 * @returns {Array<{ matrices: ArrayLike<number>, count: number }> | null} The lots of them; null for a mesh whose own instances are all there is to it.
 */
export function standingCopies(mesh) {
  return standing.get(mesh)?.() ?? null;
}

/**
 * Whether a mesh is a far form of what another mesh stands for, so that it need not be asked as well.
 * @param {import('three').Object3D} object
 * @returns {boolean}
 */
export function isFarForm(object) {
  return farForms.has(object);
}
