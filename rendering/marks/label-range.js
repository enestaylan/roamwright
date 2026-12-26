/**
 * From how far a name over somebody or something can be read, and which of several is the nearest.
 *
 * ```js
 * const names = createLabelRange(30, 60);
 * ```
 *
 * @level matter
 * @need a name that is read near by and fades far off
 * @module
 */

import { Vector3 } from 'three';
import { sstep } from '../../math/numbers/scalar.js';

/**
 * Fade world labels between two camera distances, in world units.
 *
 * @param {number} near Within this many metres a label is whole.
 * @param {number} far From here on it is gone.
 * @returns {object} `opacity(distance, limit)`, 0 to 1; and `selection()`, which finds the nearest member of a group in view each
 *   frame.
 */
export function createLabelRange(near, far) {
  if (!(near >= 0 && near < far && Number.isFinite(far))) throw new RangeError('Label distances must satisfy 0 <= near < far');
  const screen = new Vector3();

  // A subject may have a shorter reading range with the same relative fade.
  function opacity(distance, limit = far) {
    const end = Math.min(limit, far);
    return end > 0 ? sstep(end, end * (near / far), distance) : 0;
  }

  /** One selection per group. Offer members as they are positioned for the current frame. */
  function selection() {
    let lastFrame,
      nearestSq = Infinity;
    return {
      // Rank by the subject's position and test the label's attachment point against the camera frustum.
      // The caller keeps the accepted subject. A tie retains the first one offered.
      accept(frame, camera, x, y, z, labelY = y) {
        const eye = camera.matrixWorld.elements;
        const dx = x - eye[12],
          dy = y - eye[13],
          dz = z - eye[14];
        const squared = dx * dx + dy * dy + dz * dz;
        if (squared >= far * far || (frame === lastFrame && squared >= nearestSq)) return false;
        screen.set(x, labelY, z).project(camera);
        if (Math.abs(screen.x) >= 1 || Math.abs(screen.y) >= 1 || Math.abs(screen.z) >= 1) return false;
        lastFrame = frame;
        nearestSq = squared;
        return true;
      },
      distance(frame) {
        return frame === lastFrame ? Math.sqrt(nearestSq) : Infinity;
      },
    };
  }
  return { far, opacity, selection };
}
