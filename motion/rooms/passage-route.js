/**
 * Contacts and routes over cuts made with buildPassage.
 *
 * ```js
 * const half = 1.3,
 *   cut = buildPassage({ stations: [{ x: 0, z: 0, floor: 0, half }, { x: 0, z: 10, floor: 1.2, half }] });
 * const way = createPassageRoute([createPassageSurface(cut)]);
 * ```
 *
 * @level place
 * @need somebody who crawls or walks through a tunnel, his hands on its floor
 * @module
 */
import { orientFrames, passagePoint } from '../../geometry/towns/passage-path.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { createTriangleHeightField } from '../solids/triangle-height-field.js';

// Reflect the underside into a floor. Reverse winding so only the inside
// of the arch is a support and bound the scratch space even for a long cut.
function ceilingField(positions) {
  const field = createTriangleHeightField({ cell: 0.4, firstFaces: 64, cliffSlope: -1, floorSlope: 0 });
  const chunk = new Float32Array(9 * 128);
  for (let start = 0; start < positions.length; start += chunk.length) {
    const count = Math.min(chunk.length, positions.length - start);
    for (let i = 0; i < count; i += 9) {
      for (let j = 0; j < 9; j += 3) {
        const k = start + i + 6 - j;
        chunk[i + j] = positions[k];
        chunk[i + j + 1] = -positions[k + 1];
        chunk[i + j + 2] = positions[k + 2];
      }
    }
    field.add(chunk.subarray(0, count));
  }
  field.seal();
  return field;
}

/**
 * Index one cut before uploading its parts. Multiple routes can share this
 * surface without keeping the vertex buffers. Banks are outside the walkable bed.
 *
 * @param {ReturnType<import('../../geometry/towns/passage-cut.js').buildPassage>} cut
 * @returns {{ frames: object[], length: number, ground: Function, cover: Function }} The passage's line, and the heights of its floor
 *   and its roof.
 */
export function createPassageSurface({ frames, length, bed, vault }) {
  const ground = createTriangleHeightField({ cell: 0.4, cliffSlope: -1, firstFaces: bed.position.length / 9, floorSlope: 0 });
  ground.add(bed.position);
  ground.seal();
  const cover = ceilingField(vault.position);
  return { frames, length, ground, cover };
}

// A broad chamber can open onto two narrower mouths. Turn towards the
// selected one inside the chamber. Only its travel frames change, leaving
// the bed, its contact field and the other route untouched.
function approach(cut, next) {
  const a = cut.frames.at(-1),
    to = next.frames[0];
  const dx = to.x - a.x,
    dz = to.z - a.z;
  const side = dx * a.dz - dz * a.dx,
    forward = dx * a.dx + dz * a.dz;
  if (
    Math.hypot(forward, a.floor + side * a.tilt - to.floor, a.tilt - to.tilt, a.dx - to.dx, a.dz - to.dz) > 1e-4 ||
    Math.abs(side) + to.half > a.half + 1e-4
  )
    throw new RangeError('Disconnected passage beds');
  if (Math.abs(side) < 1e-5) return cut;
  const start = Math.max(0, cut.length - Math.abs(side) * 4);
  let length = 0;
  const frames = [];
  for (const frame of cut.frames) {
    const shift = side * sstep(start, cut.length, frame.distance);
    const x = frame.x + shift * frame.dz,
      z = frame.z - shift * frame.dx,
      floor = frame.floor + shift * frame.tilt;
    const last = frames.at(-1);
    if (last) length += Math.hypot(x - last.x, z - last.z, floor - last.floor);
    frames.push({ ...frame, x, z, floor, half: frame.half - Math.abs(shift), distance: length });
  }
  orientFrames(frames);
  frames.at(-1).dx = to.dx;
  frames.at(-1).dz = to.dz;
  return { frames, length };
}

/**
 * @typedef {object} PassageBody
 * @property {number} height Required overhead clearance in metres.
 * @property {number} [half=0.25] Half width.
 * @property {number} [front=0.2] Reach ahead of the centre.
 * @property {number} [back=0.2] Reach behind. Backing up leaves the head facing forward.
 * @property {number} [step=0.18] Highest obstacle above the graded floor.
 * @property {number} [offset=0] Lateral displacement towards local +X.
 * @property {number} [turn=0] Pivot in radians relative to the route.
 *
 * Select connected cuts in travel order. Branch by giving each route the
 * same approach followed by a different exit. Join on a straight section
 * with the exit bed inside the preceding mouth. Keep vertically stacked paths on separate routes.
 *
 * sample(distance, out) reads the centre and direction for a camera or a
 * traveller. groundAt and ceilingAt report elevations, respectively -Infinity
 * off the bed and Infinity in the open. clearance measures the least headroom
 * over an oriented footprint, or -Infinity at a wall or impassable step.
 * trace(from, to, body) walks the intervening space even on a direct seek.
 * Use these footprint sweeps at layout time, caching stops for playback.
 *
 * @param {ReturnType<typeof createPassageSurface>[]} cuts
 */
export function createPassageRoute(cuts) {
  if (!cuts.length) throw new RangeError('A route needs a passage');
  let length = 0;
  const ends = new Float64Array(cuts.length);
  const paths = cuts.map((cut, i) => (cuts[i + 1] ? approach(cut, cuts[i + 1]) : cut));
  for (let i = 0; i < cuts.length; i++) {
    length += paths[i].length;
    ends[i] = length;
  }
  function groundAt(x, z) {
    let y = -Infinity;
    for (let i = 0; i < cuts.length; i++) y = Math.max(y, cuts[i].ground.at(x, z, Infinity));
    return y;
  }
  function ceilingAt(x, z) {
    let y = Infinity;
    for (let i = 0; i < cuts.length; i++) y = Math.min(y, -cuts[i].cover.at(x, z, Infinity));
    return y;
  }
  function frameAt(distance, out) {
    let i = 0;
    while (i < cuts.length - 1 && ends[i] < distance) i++;
    passagePoint(paths[i], distance - (i ? ends[i - 1] : 0), out);
  }
  function sample(distance, out = {}) {
    frameAt(distance, out);
    out.yaw = Math.atan2(out.dx, out.dz);
    out.ground = groundAt(out.x, out.z);
    out.ceiling = ceilingAt(out.x, out.z);
    return out;
  }

  const frame = {},
    grade = {};
  function clearance(distance, { half = 0.25, front = 0.2, back = 0.2, step = 0.18, offset = 0, turn = 0 }) {
    frameAt(distance, frame);
    const yaw = Math.atan2(frame.dx, frame.dz) + turn,
      dx = Math.sin(yaw),
      dz = Math.cos(yaw);
    const x = frame.x + frame.dz * offset,
      z = frame.z - frame.dx * offset;
    // The spine bridges dips in the bed. Use the chord between supports
    // as well as the local floor so a hollow cannot hide a low crown.
    const rear = groundAt(x - dx * back, z - dz * back);
    const fore = groundAt(x + dx * front, z + dz * front);
    if (rear === -Infinity || fore === -Infinity) return -Infinity;
    const slope = (fore - rear) / (front + back || 1);
    const behind = Math.ceil(back / 0.09),
      ahead = Math.ceil(front / 0.09),
      cols = Math.max(1, Math.ceil(half / 0.12));
    let free = Infinity;
    for (let i = -behind; i <= ahead; i++) {
      const forward = i < 0 ? (i * back) / behind : i > 0 ? (i * front) / ahead : 0;
      const support = rear + slope * (forward + back);
      for (let j = -cols; j <= cols; j++) {
        const across = (half * j) / cols;
        const px = x + dx * forward + dz * across,
          pz = z + dz * forward - dx * across;
        const y = groundAt(px, pz);
        if (y === -Infinity) return -Infinity;
        const along = (px - frame.x) * frame.dx + (pz - frame.z) * frame.dz;
        frameAt(distance + along / frame.horizontal, grade);
        const lateral = (px - grade.x) * grade.dz - (pz - grade.z) * grade.dx;
        if (Math.abs(lateral) > grade.half || y - grade.floor - grade.tilt * lateral > step + 1e-5) return -Infinity;
        const space = ceilingAt(px, pz) - Math.max(y, support);
        if (space <= 0) return -Infinity;
        free = Math.min(free, space);
      }
    }
    return free;
  }
  function trace(from, to, body) {
    let safe = clamp(from, 0, length);
    const start = safe,
      travel = clamp(to, 0, length) - start;
    const steps = Math.max(1, Math.ceil(Math.abs(travel) / 0.04));
    for (let i = 0; i <= steps; i++) {
      const at = start + (travel * i) / steps;
      if (clearance(at, body) < body.height) break;
      safe = at;
    }
    return safe;
  }
  return { length, sample, groundAt, ceilingAt, clearance, trace };
}
