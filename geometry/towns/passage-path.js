/**
 * Shared centreline for a trench and the drift at its foot. Distances follow the
 * graded bed, before laying down loose stones and sills.
 *
 * ```js
 * const half = 1.3;
 * const lowered = createTrench({ stations: [{ x: 0, z: 0, floor: 0, tilt: 0.08, half }, { x: 0, z: 10, floor: -1.2, tilt: 0.08, half }], sills: [] });
 * const height = lowered(0.4, 6, 0, {}); // of ground that lay at 0
 * ```
 *
 * @level part
 * @need the ground opened where a trench runs down into it
 * @module
 */
import { createCentripetalProfile } from '../../math/plane/curve.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { nearestPathPoint, pathBox, pathSections } from '../ground/path-field.js';

/**
 * @typedef {object} PassageStation
 * @property {number} x
 * @property {number} z
 * @property {number} floor Elevation at the centre, in metres.
 * @property {number} [half=0.85] Half width of the bed in metres.
 * @property {number} [height=2.2] Crown above the bed in metres.
 * @property {number} [tilt=0] Rise per metre towards local +X, facing along the cut (+Z).
 * @property {boolean} [open=false] Dig an open trench from here to the next station.
 * @property {number} [depth=1.2] Height of the original plain above the bed in metres.
 *
 * @typedef {object} PassagePlan
 * @property {PassageStation[]} stations Through points in travel order. Leave room for the banks on the inside of a bend.
 * @property {number} [spacing=0.18] Target longitudinal sample spacing in metres.
 * @property {number} [batter=0.55] Horizontal run from the bed to the lip in metres.
 * @property {number} [bank=0.38] Height of spoil above the lip in metres.
 * @property {number} [spread=1.1] Width of each spoil bank in metres.
 */

/** Sample through every change of section. Interpolate profiles linearly so a sharp lintel
 * cannot cause the crown to undershoot the supplied height on either side.
 * @param {PassagePlan} plan
 */
export function passageFrames({ stations, spacing = 0.18, batter = 0.55, bank = 0.38, spread = 1.1 }) {
  if (!(stations.length >= 2 && spacing > 0 && batter > 0 && spread > 0 && bank >= 0)) throw new RangeError('Invalid passage dimensions');
  const points = stations.map(({ x, z, floor, half = 0.85, height = 2.2, tilt = 0, depth = 1.2 }) => {
    if (!(half > 0 && height > 0 && depth >= 0 && Number.isFinite(x + z + floor + half + height + tilt + depth)))
      throw new RangeError('Invalid passage station');
    return [x, z, floor, half, height, tilt, depth];
  });
  const curve = createCentripetalProfile(points);
  const frames = [];
  let distance = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i],
      next = points[i + 1],
      run = Math.hypot(next[0] - a[0], next[1] - a[1]);
    if (run < 1e-4) throw new RangeError('A passage needs a horizontal run');
    const n = Math.max(1, Math.ceil(Math.hypot(run, next[2] - a[2]) / spacing));
    // Parameter speed changes near knots. Grade by actual plan distance,
    // or even a straight ramp turns steeper at both its ends.
    const arc = new Float64Array(n + 1);
    let px = a[0],
      pz = a[1];
    for (let j = 1; j <= n; j++) {
      const x = curve(i, 0, j / n),
        z = curve(i, 1, j / n);
      arc[j] = arc[j - 1] + Math.hypot(x - px, z - pz);
      px = x;
      pz = z;
    }
    for (let j = 0; j < n + (i === points.length - 2 ? 1 : 0); j++) {
      const t = arc[j] / arc[n],
        x = curve(i, 0, j / n),
        z = curve(i, 1, j / n),
        floor = lerp(a[2], next[2], t);
      const last = frames.at(-1);
      if (last) distance += Math.hypot(x - last.x, z - last.z, floor - last.floor);
      frames.push({
        x,
        z,
        floor,
        distance,
        half: lerp(a[3], next[3], t),
        height: lerp(a[4], next[4], t),
        tilt: lerp(a[5], next[5], t),
        depth: lerp(a[6], next[6], t),
        open: !!stations[i].open,
        dx: 0,
        dz: 0,
      });
    }
  }
  orientFrames(frames);
  // A joining cut may bend immediately after the seam. Make its end
  // planes independent of curvature and tessellation on either side.
  for (const [f, a, b] of [
    [frames[0], stations[0], stations[1]],
    [frames.at(-1), stations.at(-2), stations.at(-1)],
  ]) {
    const run = Math.hypot(b.x - a.x, b.z - a.z);
    f.dx = (b.x - a.x) / run;
    f.dz = (b.z - a.z) / run;
  }
  return { frames, length: distance, batter, bank, spread };
}

/**
 * Works out which way a tunnel's cross-section stands at each point of its line: square to the way it goes, and upright.
 *
 * @param {object[]} frames The points of the line; each is given its frame.
 */
export function orientFrames(frames) {
  for (let i = 0; i < frames.length; i++) {
    const a = frames[Math.max(0, i - 1)],
      b = frames[Math.min(frames.length - 1, i + 1)];
    const run = Math.hypot(b.x - a.x, b.z - a.z);
    if (run < 1e-7) throw new RangeError('Separate opposing runs at a turn');
    frames[i].dx = (b.x - a.x) / run;
    frames[i].dz = (b.z - a.z) / run;
  }
}

/**
 * Piecewise linear, so the break lines of the fine bank mesh also define the terrain bake.
 *
 * @param {object} path The passage's line.
 * @param {number} outside Metres outside the trench's edge.
 * @param {number} depth How deep the trench is there, metres.
 * @returns {number} The height of the thrown-up earth, metres.
 */
export function spoilHeight(path, outside, depth) {
  if (outside <= path.batter) return (depth * outside) / path.batter;
  const t = (outside - path.batter) / path.spread;
  return depth + path.bank * Math.max(0, Math.min(t / 0.4, 1, (1 - t) / 0.4));
}

/**
 * Supply as the trench factory of createEarthworks. Prepare once per land
 * bake. Buried spans leave the surface above them intact.
 *
 * @param {PassagePlan} plan
 * @returns {(x: number, z: number, h: number, work: object) => number} The ground's height with the trench cut into it, from the
 *   height it had.
 */
export function createTrench(plan) {
  const path = passageFrames(plan),
    frames = path.frames;
  const line = frames.map(f => [f.x, f.z]);
  const reach = frames.reduce((m, f) => Math.max(m, f.half), 0) + path.batter + path.spread;
  const cut = { ...path, line, reach, box: pathBox(line), sections: pathSections(line) };
  const near = { d: 0, t: 0, side: 1 };
  return (x, z, h, work) => trenchHeight(cut, x, z, h, near, work);
}

function trenchHeight(path, x, z, height, near, work) {
  if (!nearestPathPoint(path, x, z, path.reach, near)) return height;
  const at = near.t * (path.frames.length - 1),
    i = Math.min(Math.floor(at), path.frames.length - 2);
  const a = path.frames[i],
    next = path.frames[i + 1],
    t = at - i;
  if (!a.open) return height;
  // The nearest point test has round caps. Stop at the actual end planes.
  if (
    (at === 0 && (x - a.x) * a.dx + (z - a.z) * a.dz < 0) ||
    (at === path.frames.length - 1 && (x - next.x) * next.dx + (z - next.z) * next.dz > 0)
  )
    return height;
  const half = lerp(a.half, next.half, t),
    outside = Math.max(0, near.d - half);
  const lip = path.batter + path.spread;
  if (outside >= lip) return height;
  const floor = lerp(a.floor, next.floor, t) - near.side * Math.min(near.d, half) * lerp(a.tilt, next.tilt, t);
  const bed = floor + spoilHeight(path, outside, lerp(a.depth, next.depth, t));
  const share = sstep(lip, lip - 0.4 * path.spread, outside);
  work.cut = Math.max(work.cut, clamp(1 - outside / path.batter, 0, 1));
  work.bare = Math.max(work.bare, share);
  return lerp(height, bed, share);
}

/** Sample a local travel frame by 3D arc length, clamped to the endpoints.
 * The floor is the underlying grade. Use the surface field for actual contacts.
 * @param {{frames: ReturnType<typeof passageFrames>['frames'],length:number}} path
 * @param {number} distance Metres along the cut
 * @param {object} [out] Reusable result
 */
export function passagePoint(path, distance, out = {}) {
  const frames = path.frames,
    at = clamp(distance, 0, path.length);
  let lo = 0,
    hi = frames.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].distance <= at) lo = mid;
    else hi = mid;
  }
  const a = frames[lo],
    next = frames[hi],
    t = (at - a.distance) / (next.distance - a.distance);
  out.x = lerp(a.x, next.x, t);
  out.z = lerp(a.z, next.z, t);
  out.floor = lerp(a.floor, next.floor, t);
  out.tilt = lerp(a.tilt, next.tilt, t);
  out.half = lerp(a.half, next.half, t);
  out.height = lerp(a.height, next.height, t);
  out.horizontal = Math.hypot(next.x - a.x, next.z - a.z) / (next.distance - a.distance);
  const dx = lerp(a.dx, next.dx, t),
    dz = lerp(a.dz, next.dz, t),
    scale = 1 / Math.hypot(dx, dz);
  out.dx = dx * scale;
  out.dz = dz * scale;
  return out;
}
