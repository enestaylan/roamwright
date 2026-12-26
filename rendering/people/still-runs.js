/**
 * What a draw of resting bodies shows and keeps (cast-still.js): the runs of the bodies in it that are shown, and the arrays let go once
 * the GPU has them.
 *
 * @level part
 * @module
 */

import { releaseArray } from '../../geometry/meshes/geometry-view.js';

/** The arrays of a body that are let go once they are baked. */
export const SKINNING = new Set(['position', 'normal', 'skinIndex', 'skinWeight']);

/** The part's draw cut into runs of the bodies shown (they lie in the index in the order they were baked). */
export function runs(part) {
  const geometry = part.mesh.geometry;
  geometry.clearGroups();
  let start = -1,
    end = -1;
  for (const slot of part.slots) {
    if (!slot.shown) continue;
    if (slot.i0 === end) end += slot.corners;
    else {
      if (start >= 0) geometry.addGroup(start, end - start, 0);
      start = slot.i0;
      end = slot.i0 + slot.corners;
    }
  }
  if (start >= 0) geometry.addGroup(start, end - start, 0);
  // a sealed draw not yet on the GPU is drawn empty, wherever it stands, until it is (and its arrays go)
  if (part.uploading && start < 0) geometry.addGroup(0, 0, 0);
  part.mesh.frustumCulled = !part.uploading;
  part.mesh.visible = part.shown > 0 || !!part.uploading;
}

/** Lets go of the page's copy of a far body that is drawn from the GPU and baked (its bounds worked out first, while it can be).
 *
 * @param {import('three').SkinnedMesh} [lo] The far body.
 */
export function release(lo) {
  if (!lo?.userData.drawn) return;
  const geometry = lo.geometry;
  if (!geometry.boundingBox && geometry.attributes.position?.array) geometry.computeBoundingBox();
  if (!geometry.boundingSphere && geometry.attributes.position?.array) geometry.computeBoundingSphere();
  for (const name of SKINNING) {
    const attribute = geometry.attributes[name];
    if (attribute?.array) releaseArray.call(attribute);
  }
}
