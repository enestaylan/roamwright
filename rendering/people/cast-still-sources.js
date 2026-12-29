/**
 * What a still cast (rendering/people/cast-still.js) bakes besides a far body's own arrays: a lighter body as the workers built it, and a
 * rider's horse, its far skin held from the horse's raising until it is baked and both its skins let go after.
 *
 * @level whole
 * @module
 */

import * as THREE from 'three';
import { releaseArray } from '../../geometry/meshes/geometry-view.js';

/**
 * An attribute of its own on the same array: the GPU's upload lets go of the body's, not of this
 *
 * @param {THREE.BufferAttribute} attribute The attribute to stand beside.
 * @returns {THREE.BufferAttribute} The new one; the numbers are shared, not copied.
 */
export const detached = attribute => new THREE.BufferAttribute(attribute.array, attribute.itemSize, attribute.normalized);

/**
 * A horse's far skin laid out as its rider's body is (a skin of its own skeleton, its points unindexed), held until baked; which of
 * its skins have been drawn is noted, so their arrays may go once it is baked. Null if it cannot be.
 *
 * @param {object} horse The horse, as `rigHorse` made it.
 * @param {Array<[string, THREE.BufferAttribute]>} others The attributes it has to match, by name: only bodies of one layout go in one
 *   draw.
 * @returns {object | null} What the baking reads, or null.
 */
export function horseOf(horse, others) {
  const at = horse.far?.attributes;
  if (!horse.mesh?.skeleton || !at?.position?.array || !at.normal?.array || !at.skinIndex?.array || !at.skinWeight?.array) return null;
  if (others.some(([name, kept]) => at[name]?.array?.constructor !== kept.array.constructor || at[name].itemSize !== kept.itemSize))
    return null;
  const mesh = horse.mesh,
    before = mesh.onBeforeRender;
  mesh.userData.drawnSkins ??= new Set();
  mesh.onBeforeRender = function (...args) {
    mesh.userData.drawnSkins.add(mesh.geometry);
    return before.apply(this, args);
  };
  return {
    mesh,
    H: horse,
    position: detached(at.position),
    normal: detached(at.normal),
    skinIndex: detached(at.skinIndex),
    skinWeight: detached(at.skinWeight),
    index: horse.far.index?.array ?? null,
    others: others.map(([name, kept]) => ({ name, array: at[name].array, size: kept.itemSize, normalized: kept.normalized })),
  };
}

/**
 * The horse the actor sits, drawn: what its baked body must have been baked with.
 *
 * @param {object} actor The rider.
 * @returns {object | null} The horse, or null on foot or while the horse is hidden.
 */
export const ridden = actor => (actor.mount?.H.mesh?.visible ? actor.mount.H : null);

/**
 * Lets go of a baked horse's skins on the page: those the GPU holds at once, the others as it takes them. Its bounds are its
 * mesh's own sphere (rendering/animals/animal-horse-figure.js), so no points need stay.
 */
export function releaseHorse(horse) {
  const drawnSkins = horse.mesh.userData.drawnSkins;
  for (const geometry of new Set([horse.H.near, horse.H.far])) {
    if (!geometry) continue;
    const onCard = drawnSkins?.has(geometry);
    for (const name in geometry.attributes) {
      const attribute = geometry.attributes[name];
      if (!attribute.array) continue;
      if (onCard) releaseArray.call(attribute);
      else attribute.onUpload(releaseArray);
    }
  }
}

/**
 * A lighter body's arrays laid out as the far one's are (the same skeleton's bones), or null if they cannot be.
 *
 * @param {Record<string, ArrayBufferView>} parts The lighter body's arrays by attribute, and `index`.
 * @param {Array<[string, THREE.BufferAttribute]>} others The attributes it has to match, by name.
 */
export function lighterOf(parts, others) {
  if (!(parts?.position instanceof Float32Array) || !parts.normal || !parts.skinIndex || !parts.skinWeight || !parts.index) return null;
  const vertices = parts.position.length / 3,
    attribute = (name, array) =>
      new THREE.BufferAttribute(array, array.length / vertices, name !== 'skinIndex' && !(array instanceof Float32Array));
  if (others.some(([name, kept]) => parts[name]?.constructor !== kept.array.constructor || parts[name].length / vertices !== kept.itemSize))
    return null;
  return {
    position: attribute('position', parts.position),
    normal: attribute('normal', parts.normal),
    skinIndex: attribute('skinIndex', parts.skinIndex),
    skinWeight: attribute('skinWeight', parts.skinWeight),
    index: parts.index,
    others: others.map(([name, kept]) => ({ name, array: parts[name], size: kept.itemSize, normalized: kept.normalized })),
  };
}
