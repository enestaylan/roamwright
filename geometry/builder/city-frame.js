/**
 * A smaller frame within that of a town's faces: whatever is made of several things that stand each its own way (bicycles at their stand, chairs about a table) is built one by one, each about
 * its own middle. Worker-safe.
 *
 * ```js
 * import { standTurned } from 'roamwright/geometry/builder/city-frame.js';
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 *
 * const faces = new CityFaces();
 * for (const u of [-1, 1]) standTurned(faces, { u, turn: u * 0.4 }, () => faces.slab([-0.2, 0.2], [0, 0.5], [-0.2, 0.2]));
 * ```
 *
 * @level matter
 * @need several things of a town's faces side by side, each turned its own way
 * @module
 */

/**
 * Builds something about a point of the frame, which is set back afterwards.
 *
 * @param {import('./city-surface.js').CityFaces} faces Its frame set.
 * @param {object} at
 * @param {number} [at.u=0] Metres along the frame. @param {number} [at.v=0] Metres up. @param {number} [at.out=0] Metres out.
 * @param {number} [at.turn=0] Radians: what looked out then looks more and more along the frame, at a quarter turn quite.
 * @param {() => void} build Adds its faces.
 */
export function standTurned(faces, { u = 0, v = 0, out = 0, turn = 0 }, build) {
  const { frame } = faces,
    { ax, az, nx, nz } = frame,
    [x, y, z] = faces.point(u, v, out),
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  faces.place({ x, y, z, ax: ax * cos - nx * sin, az: az * cos - nz * sin, nx: nx * cos + ax * sin, nz: nz * cos + az * sin }, faces.view);
  build();
  faces.place(frame, faces.view);
}
