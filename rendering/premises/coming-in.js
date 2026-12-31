/**
 * Has things come into view whole and at once with whoever rests at them: sent to the card and linked unseen, then dissolved in over half a second.
 *
 * @level place
 * @module
 */
import * as THREE from 'three';
import { nextFrameOrTurn } from '../../runtime/frames/frame-yield.js';
import { fadingOf } from '../materials/material-lod.js';

const isUnseen = ({ layers }) => Object.hasOwn(layers, 'test'); // until what it is drawn with is linked (rendering/loading/newcomers.js)

/**
 * @param {THREE.Mesh[]} meshes Just made, each with the material it is to wear, and not yet in the scene.
 * @param {object} o
 * @param {(mesh: THREE.Mesh) => void} o.add Adds one to the scene.
 * @param {((meshes: THREE.Mesh[]) => Promise<void> | undefined) | null} [o.toCard] Sends them to the card first. Where it returns nothing no frame is looked at yet, and they stand at once.
 * @param {ReturnType<import('../../motion/visitor/places-laid.js').createPlacesLaid> | null} [o.places] Where people wait for them.
 * @param {(share: { value: number } | null) => Promise<void> | void} [o.come] Told as they come, and by what share of them is drawn.
 * @param {boolean} [o.isAwaited] Whether somebody waits for them before they see any of it: they are there at once and whole.
 * @param {() => boolean} [o.isGone]
 * @returns {Promise<void>} Kept when they stand, before they are whole.
 */
export async function comeIn(meshes, { add, toCard = null, places = null, come = () => {}, isAwaited = false, isGone = () => false }) {
  for (const mesh of meshes) mesh.visible = false;
  const sent = meshes.length ? toCard?.(meshes) : null,
    share = sent && !isAwaited ? (places?.slot() ?? null) : null,
    own = meshes.map(({ material }) => material),
    stood = [];
  if (share)
    meshes.forEach((mesh, i) => {
      // what it wears in the end is linked along with what it comes in
      const later = new THREE.Mesh(mesh.geometry, own[i]);
      later.visible = false;
      stood.push(later);
      mesh.material = fadingOf(own[i], share);
    });
  for (const mesh of [...meshes, ...stood]) add(mesh);
  await sent;
  if (share || (sent && isAwaited)) while (!isGone() && [...meshes, ...stood].some(isUnseen)) await nextFrameOrTurn();
  if (isGone()) {
    if (share) places.free(share);
    return;
  }
  for (const mesh of meshes) mesh.visible = true;
  const whole = come(share);
  if (!share) return;
  void Promise.resolve(whole).then(() => {
    meshes.forEach((mesh, i) => (mesh.material = own[i]));
    for (const mesh of stood) mesh.removeFromParent();
    places.free(share);
  });
}
