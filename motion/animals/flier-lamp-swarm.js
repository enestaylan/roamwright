/**
 * Night-time insect swarms orbiting the nearest light points (street lamps, lanterns, torches) within reach of the viewer.
 * Worker-safe arithmetic only (no Three.js dependency) and zero per-frame allocations.
 *
 * ```js
 * const anchors = new Float32Array(12 * 3),
 *   moths = { mesh: new THREE.Group(), update() {}, glow: new THREE.Color() }; // a page's own is `createSwarm`'s, given these anchors
 * const tick = createLampSwarmFlight({ swarm: moths, anchors, points: [{ x: 0, y: 4, z: 0 }, { x: 18, y: 4, z: 2 }] });
 * tick(eye.x, eye.y, eye.z, seconds, 1); // each frame, by night
 * ```
 *
 * @level place
 * @need moths round the lamps at night
 * @module
 */

/**
 * Picks up to `count` nearest points within `reach` metres of `(cx, cy, cz)`, ordered nearest first, and writes their
 * lowered anchor coordinates `(x, y - drop, z)` into `anchors` (wrapping slots modulo `found` when fewer than `count` points
 * lie in range). Returns how many points were found within `reach`.
 *
 * @param {number} cx Viewer x coordinate in metres.
 * @param {number} cy Viewer y coordinate in metres.
 * @param {number} cz Viewer z coordinate in metres.
 * @param {Array<{ x: number, y: number, z: number }>} points Candidate light positions.
 * @param {object} options
 * @param {number} options.count Maximum number of active anchor slots.
 * @param {number} options.reach Maximum 3D distance in metres from the viewer.
 * @param {number} [options.drop=0.12] Vertical offset below each point in metres (e.g. from lamp head to lantern panes).
 * @param {Float32Array} options.anchors Destination anchor buffer (`length >= count * 3`).
 * @param {Int32Array} options.near Scratch index buffer (`length >= count`).
 * @param {Float32Array} options.nearD Scratch squared-distance buffer (`length >= count`).
 * @returns {number} Number of points found within `reach`.
 */
export function pickNearestAnchors(cx, cy, cz, points, { count, reach, drop = 0.12, anchors, near, nearD }) {
  const reachSq = reach * reach;
  let found = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i],
      squared = (p.x - cx) ** 2 + (p.y - cy) ** 2 + (p.z - cz) ** 2;
    if (squared > reachSq || (found === count && squared >= nearD[count - 1])) continue;
    let k = Math.min(found, count - 1);
    while (k > 0 && nearD[k - 1] > squared) {
      near[k] = near[k - 1];
      nearD[k] = nearD[k - 1];
      k--;
    }
    near[k] = i;
    nearD[k] = squared;
    if (found < count) found++;
  }
  if (!points.length) return 0;
  // Each slot past the lights found shares the nearest ones again so the whole swarm stays busy around the active lanterns.
  for (let k = 0; k < count; k++) {
    const point = points[near[found ? k % found : 0]];
    anchors[k * 3] = point.x;
    anchors[k * 3 + 1] = point.y - drop;
    anchors[k * 3 + 2] = point.z;
  }
  return found;
}

/**
 * Per-frame controller for a swarm hovering around the nearest lit lamps at night: hides during daylight, periodically refits
 * its anchor buffer to the nearest light points within `reach`, scales the swarm's caught lamp glow by darkness, and advances
 * the swarm's motion. Zero per-frame allocations.
 *
 * @param {object} options
 * @param {{ mesh: { visible: boolean }, update: (t: number) => void, glow: { setRGB: (r: number, g: number, b: number) => unknown } }} options.swarm
 *   Hover swarm created by `createSwarm`.
 * @param {Float32Array} options.anchors Anchor buffer shared with `swarm` (`count * 3` floats).
 * @param {Array<{ x: number, y: number, z: number }> | (() => Array<{ x: number, y: number, z: number }>)} options.points
 *   Light positions (or a getter returning the live array).
 * @param {number} [options.count=12] Maximum number of lit anchors served at once.
 * @param {number} [options.reach=60] Metres from the viewer within which lamps carry a swarm.
 * @param {number} [options.refit=0.5] Seconds between re-selecting the nearest lamps.
 * @param {number} [options.dark=0.3] Minimum night factor (`0..1`) before the swarm appears.
 * @param {number} [options.drop=0.12] Metres below each lamp point that the swarm orbits.
 * @param {number} [options.glow=1.1] Share of the lamp tint caught by each flier at full night.
 * @param {[number, number, number]} [options.tint=[1, 0.85, 0.55]] Linear RGB lamp colour.
 * @returns {(cx: number, cy: number, cz: number, t: number, night: number) => void}
 */
export function createLampSwarmFlight({
  swarm,
  anchors,
  points,
  count = 12,
  reach = 60,
  refit = 0.5,
  dark = 0.3,
  drop = 0.12,
  glow = 1.1,
  tint = [1, 0.85, 0.55],
}) {
  const near = new Int32Array(count),
    nearD = new Float32Array(count),
    pickOpts = { count, reach, drop, anchors, near, nearD };
  let lastRefit = -1;

  return function updateLampSwarm(cx, cy, cz, t, night) {
    const list = typeof points === 'function' ? points() : points;
    if (night < dark || !list.length) {
      swarm.mesh.visible = false;
      return;
    }
    if (t - lastRefit > refit || t < lastRefit) {
      lastRefit = t;
      swarm.mesh.visible = pickNearestAnchors(cx, cy, cz, list, pickOpts) > 0;
    }
    if (!swarm.mesh.visible) return;
    const scale = glow * night;
    swarm.glow.setRGB(tint[0] * scale, tint[1] * scale, tint[2] * scale);
    swarm.update(t);
  };
}
