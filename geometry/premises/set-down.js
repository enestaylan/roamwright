/**
 * Sets faces that were built in a house's own frame where the house stands, in place: arrays that a worker sends need no matrix of the page's then.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 *
 * const faces = new CityFaces();
 * setDown(faces, { at: [30, -12], y: 2, turn: 0.4 }).parts(); // in the world
 * ```
 *
 * @level part
 * @module
 */
// (one that was rounded up in both its parts is a little too long, and past 127 a wall would face the other way)
const whole = value => Math.max(-127, Math.min(127, Math.round(value)));

/**
 * @template T
 * @param {T & { position: Float32Array, normal: Int8Array, faces: number }} body As `CityFaces` has them: four corners to a face.
 * @param {{ at: number[], y: number, turn: number }} house
 * @returns {T} The same.
 */
export function setDown(body, { at: [x, z], y, turn }) {
  const { position, normal, faces } = body,
    corners = faces * 4;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let i = 0; i < corners * 3; i += 3) {
    const [u, w] = [position[i], position[i + 2]];
    position[i] = x + u * cos + w * sin;
    position[i + 1] += y;
    position[i + 2] = z - u * sin + w * cos;
  }
  if (turn)
    for (let i = 0; i < corners * 4; i += 4) {
      const [u, w] = [normal[i], normal[i + 2]];
      normal[i] = whole(u * cos + w * sin);
      normal[i + 2] = whole(w * cos - u * sin);
    }
  return body;
}
