/**
 * The camera of a film that tells none: it stands back far enough to have the whole cast in the picture, before the most of their faces,
 * and drifts a little. The closer shots (`createSceneCoverage`) then cut in to whoever does something.
 *
 * ```js
 * import { openMaster } from 'roamwright/rendering/camera/open-master.js';
 *
 * openMaster({ ann: { p: [-1, 0], face: [1, 0] }, bob: { p: [1, 0], face: [-1, 0] } }, 12);
 * // two rows of a film's camera: [second, x, y, z, lookX, lookY, lookZ]
 * ```
 * @level part
 * @need a camera for a film that says none
 * @module
 */
import { pointSegmentDistance } from '../../math/light/sight-rays.js';

const TAU = Math.PI * 2,
  WAYS = 12, // round the cast, tried from the best on
  VIEW = { least: 6.4, spread: 1.8, room: 4.2, up: 1.75, look: 1.15, rise: 0.12 }, // metres, and times how far apart they stand
  ASIDE = 0.45, // radians off the way most of them look: nobody is filmed square from the front
  NEARER = [1, 0.8, 0.62, 0.5], // of that distance, where there is no room for it
  APART = 0.14, // radians between two of them as the lens sees them, or one stands before the other
  CLEAR = 2.2, // metres it keeps from the ways they walk, or a back fills the picture
  DRIFT = 0.16; // radians round them in a whole film

/** The ways they go on foot or in the saddle, each from where they were: `[[east, 0, south], [east, 0, south]]`. */
function waysOf(cast, steps) {
  const at = new Map(Object.entries(cast).map(([id, { p }]) => [id, [p[0], 0, p[1]]])),
    ways = [];
  for (const [, verb, id, x, z] of steps) {
    if ((verb !== 'move' && verb !== 'back' && verb !== 'place') || !at.has(id) || !Number.isFinite(x) || !Number.isFinite(z)) continue;
    if (verb !== 'place') ways.push([at.get(id), [x, 0, z]]);
    at.set(id, [x, 0, z]);
  }
  return ways;
}

/**
 * @param {Record<string, { p: [number, number], face?: [number, number], yaw?: number, hide?: boolean }>} cast As the film tells it.
 * @param {number} seconds How long the film is.
 * @param {object} [options]
 * @param {(x: number, y: number, z: number) => boolean} [options.isBlocked] Whether the lens cannot stand at a point, metres from the film's place,
 *   or sees nobody from there.
 * @param {any[][]} [options.steps] The film's steps: it keeps out of the way of whoever moves.
 * @returns {number[][]} Two rows of a camera, metres from the film's place.
 */
export function openMaster(cast, seconds, { isBlocked = () => false, steps = [] } = {}) {
  const all = Object.values(cast),
    there = all.filter(one => !one.hide),
    seen = there.length ? there : all;
  let [x, z, east, south] = [0, 0, 0, 0];
  for (const { p, face, yaw = 0 } of seen) {
    x += p[0] / seen.length;
    z += p[1] / seen.length;
    const way = face ? Math.atan2(face[0] - p[0], face[1] - p[1]) : yaw;
    east += Math.sin(way);
    south += Math.cos(way);
  }
  const wide = Math.max(0, ...seen.map(({ p }) => Math.hypot(p[0] - x, p[1] - z))),
    far = Math.max(VIEW.least, wide * VIEW.spread + VIEW.room);
  // two who face one another look nowhere together: then the lens stands across the line between them
  const [first] = seen,
    together = Math.hypot(east, south) > 0.35 * seen.length,
    front = together ? Math.atan2(east, south) : first ? Math.atan2(first.p[0] - x, first.p[1] - z) + Math.PI / 2 : 0;
  const eye = (way, back) => [x + Math.sin(way) * far * back, VIEW.up + VIEW.rise * far * back, z + Math.cos(way) * far * back];
  const ways = waysOf(cast, steps),
    isInTheWay = (east, south) => ways.some(([from, to]) => pointSegmentDistance([east, 0, south], from, to) < CLEAR);
  const isBeforeAnother = (east, south) =>
    seen.some(({ p }, i) =>
      seen.slice(i + 1).some(({ p: q }) => {
        const [ax, az, bx, bz] = [p[0] - east, p[1] - south, q[0] - east, q[1] - south];
        return Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) < APART;
      }),
    );
  // the best way with room behind it for them all, from nearer by if need be; and one before another, or in their way,
  // only where there is no other
  let way = front + ASIDE,
    back = 0;
  for (const mayHide of [false, true])
    back ||= NEARER.find(share => {
      for (let k = 0; k < WAYS; k++) {
        way = front + ASIDE + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (TAU / WAYS);
        const [east, up, south] = eye(way, share);
        if (!mayHide && (isBeforeAnother(east, south) || isInTheWay(east, south))) continue;
        if (!isBlocked(east, up, south) && !isBlocked(...eye(way + DRIFT, share))) return true;
      }
      return false;
    });
  if (!back) [way, back] = [front + ASIDE, NEARER[0]];
  return [
    [0, ...eye(way, back), x, VIEW.look, z],
    [seconds, ...eye(way + DRIFT, back), x, VIEW.look, z],
  ];
}
