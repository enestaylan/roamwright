/**
 * Whether an object of a scene is there now: what is hidden or taken down is not in anybody's way either.
 *
 * @level matter
 * @module
 */

/**
 * @param {import('three').Object3D | null} object - What is asked about.
 * @returns {boolean} Whether it and all it hangs under are shown, up to a scene. Distance and the camera do not count.
 */
export function standsInScene(object) {
  let top = null;
  for (let node = object; node; node = node.parent) {
    if (!node.visible) return false;
    top = node;
  }
  return top?.isScene === true;
}
