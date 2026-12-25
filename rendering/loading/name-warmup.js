/**
 * A hidden name of each kind (one that shrinks with distance, as over a person, and one that does not, as over a place), so that both of
 * their programs and pipelines are made with the rest while a page starts, and not on the frame the first name is seen.
 *
 * ```js
 * for (const name of namesToWarm()) scene.add(name);
 * ```
 *
 * @level page
 * @need names over people and places that cost no frame when the first is seen
 * @module
 */
import * as THREE from 'three';

/**
 * @returns {THREE.Sprite[]} To be put where the names are drawn: never seen, marked `userData.warmWhenEmpty` for the warm-up.
 */
export function namesToWarm() {
  const map = new THREE.Texture();
  map.colorSpace = THREE.SRGBColorSpace;
  return [true, false].map(sizeAttenuation => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, sizeAttenuation }));
    sprite.visible = false;
    sprite.frustumCulled = false;
    sprite.userData.warmWhenEmpty = true;
    return sprite;
  });
}
