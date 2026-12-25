/**
 * A camera over a flat drawing: where it looks, how close, a frame round some points, a zoom about the pointer, a flight between two views.
 * It knows nothing of what is drawn, so a graph, a tree, a timeline or a small map can each stand under one.
 *
 * ```js
 * import { createGraphCamera, frameGraph, zoomGraphAt } from 'roamwright/runtime/graph/graph-camera.js';
 *
 * const camera = createGraphCamera();
 * frameGraph(camera, { across: [0, 100], down: [0, 50], indices: [0, 1], width: 640, height: 360 });
 * camera.fitScale = camera.scale; // the whole of it
 * zoomGraphAt(camera, 2, { px: 320, py: 180, width: 640, height: 360 }); // twice as close, the middle staying where it is
 * ```
 *
 * @module
 * @level page
 * @need to move over a drawing and come closer to a part of it
 */

/**
 * A camera over the graph's plane: the point at the view's centre and the pixels a layout unit takes.
 *
 * @returns {{ x: number, y: number, scale: number, fitScale: number }}
 */
export function createGraphCamera() {
  return { x: 0, y: 0, scale: 1, fitScale: 1 };
}

/**
 * Frames a set of points in a view: the camera's centre on their box and its scale to fit them with a margin.
 *
 * @param {{ x: number, y: number, scale: number }} camera The camera, changed in place.
 * @param {object} options
 * @param {ArrayLike<number>} options.across The points' x.
 * @param {ArrayLike<number>} options.down The points' y.
 * @param {Iterable<number>} options.indices Which points.
 * @param {number} options.width The view's width, in CSS pixels.
 * @param {number} options.height Its height.
 * @param {number} [options.margin=40] Pixels kept clear at each edge.
 * @param {number} [options.most=Infinity] The largest scale (one or two points are not blown up to fill the view).
 * @param {number} [options.keep=1] The share of the points framed on each axis, the farthest on either side left out (below 1, a few
 *   strays at the end of long links do not shrink the whole to a corner).
 * @returns {typeof camera}
 */
export function frameGraph(camera, { across, down, indices, width, height, margin = 40, most = Infinity, keep = 1 }) {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  const list = [...indices];
  const left = keep < 1 ? Math.floor((list.length * (1 - keep)) / 2) : 0;
  if (left > 0) {
    const sortedX = list.map(i => across[i]).sort((a, b) => a - b),
      sortedY = list.map(i => down[i]).sort((a, b) => a - b);
    [minX, maxX] = [sortedX[left], sortedX[list.length - 1 - left]];
    [minY, maxY] = [sortedY[left], sortedY[list.length - 1 - left]];
  } else
    for (const i of list) {
      if (across[i] < minX) minX = across[i];
      if (across[i] > maxX) maxX = across[i];
      if (down[i] < minY) minY = down[i];
      if (down[i] > maxY) maxY = down[i];
    }
  if (!(minX <= maxX)) return camera;
  camera.x = (minX + maxX) / 2;
  camera.y = (minY + maxY) / 2;
  const spanX = Math.max(maxX - minX, 1e-6),
    spanY = Math.max(maxY - minY, 1e-6);
  camera.scale = Math.min(most, Math.max(1e-6, (width - 2 * margin) / spanX), Math.max(1e-6, (height - 2 * margin) / spanY));
  return camera;
}

/**
 * Zooms the camera by `factor` about a point of the view, which stays where it is on screen.
 *
 * @param {{ x: number, y: number, scale: number, fitScale: number }} camera Changed in place.
 * @param {number} factor Above 1 zooms in.
 * @param {object} options
 * @param {number} options.px The point's x in the view, in CSS pixels from its left.
 * @param {number} options.py Its y, from the top.
 * @param {number} options.width The view's width.
 * @param {number} options.height Its height.
 * @param {number} [options.least=0.5] The smallest zoom, times the fitted scale.
 * @param {number} [options.most=24] The largest.
 */
export function zoomGraphAt(camera, factor, { px, py, width, height, least = 0.5, most = 24 }) {
  const scale = Math.min(camera.fitScale * most, Math.max(camera.fitScale * least, camera.scale * factor));
  const wx = camera.x + (px - width / 2) / camera.scale,
    wy = camera.y + (py - height / 2) / camera.scale;
  camera.scale = scale;
  camera.x = wx - (px - width / 2) / scale;
  camera.y = wy - (py - height / 2) / scale;
}

/**
 * The camera between two views at `t` (0 to 1), eased in and out, its scale moved evenly in proportion (a zoom reads as steady).
 *
 * @param {{ x: number, y: number, scale: number }} out Written in place.
 * @param {{ x: number, y: number, scale: number }} from
 * @param {{ x: number, y: number, scale: number }} to
 * @param {number} t
 */
export function blendGraphCamera(out, from, to, t) {
  const eased = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  out.x = from.x + (to.x - from.x) * eased;
  out.y = from.y + (to.y - from.y) * eased;
  out.scale = from.scale * Math.pow(to.scale / from.scale, eased);
}

/**
 * A node's radius on screen: its own radius grows with the zoom, more slowly than the plane, so a close view parts the nodes.
 *
 * @param {number} radius The node's radius at the fitted view, in CSS pixels.
 * @param {{ scale: number, fitScale: number }} camera
 * @returns {number}
 */
export function screenRadius(radius, camera) {
  return Math.max(1.5, radius * Math.sqrt(camera.scale / camera.fitScale));
}
