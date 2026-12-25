/**
 * What stands near a camera's lines of sight, for shot-sight-solver.js: found once for a moment and a target, wherever the camera may
 * step to; and whether it would stand too near to somebody.
 *
 * @level world
 * @module
 */
import { createSightRay, pointSegmentDistance, rayAabb } from '../../math/light/sight-rays.js';

const _line = createSightRay();

/**
 * The line of sight from a camera to a point.
 * @param {number[]} eye - The camera's place.
 * @param {number[]} point
 * @returns {import('../../math/light/sight-rays.js').SightRay} One record, written over by the next call.
 */
export function lineTo(eye, point) {
  const x = point[0] - eye[0],
    y = point[1] - eye[1],
    z = point[2] - eye[2],
    long = Math.hypot(x, y, z) || 1;
  return Object.assign(_line, { x: eye[0], y: eye[1], z: eye[2], dx: x / long, dy: y / long, dz: z / long, from: 0, to: long, spread: 0 });
}

/**
 * Of the obstacles of a moment those near the line from its camera to a target, wherever the camera may stand within `out` metres
 * of its place, a thing that moves by itself `beside` metres further off as well: what else stands about is never asked again.
 * @param {{ eye: number[], obstacles: object[] }} moment - One of `solveShot`'s: where its camera stands, and what stands about.
 * @param {object} target - Of `targetsOf`.
 * @param {{ out: number, beside: number }} room
 * @returns {object[]}
 */
export function nearLine({ eye, obstacles }, target, { out, beside }) {
  const { point } = target,
    long = Math.hypot(point[0] - eye[0], point[1] - eye[1], point[2] - eye[2]),
    pad = out + (target.kind === 'aim' ? 0.1 + long * 0.06 : 0.2 + 0.1 * (target.large ?? 1));
  const line = lineTo(eye, point);
  return obstacles.filter(o => !o.box || rayAabb(line, o.box, 0, o.moves ? pad + beside : pad) >= 0);
}

/**
 * Whether a lens would stand too close to a body, and closer than it stood.
 * @param {{ parts: Array<{ part: string, a: number[], b: number[], radius: number }>, box?: number[] }} o - The body.
 * @param {number[]} was - Where the lens stood.
 * @param {number[]} from - Where it would stand.
 * @param {{ bodyRoom: number, mountRoom: number }} at - The room it keeps to anybody, and to a horse, metres.
 * @returns {boolean}
 */
export function tooClose(o, was, from, at) {
  const b = o.box,
    room = at.mountRoom;
  if (b && (from[0] < b[0] - room || from[0] > b[3] + room || from[1] < b[1] - room || from[1] > b[4] + room)) return false;
  if (b && (from[2] < b[2] - room || from[2] > b[5] + room)) return false;
  for (const { part, a, b: end, radius } of o.parts) {
    const least = part === 'mount' ? at.mountRoom : Math.max(at.bodyRoom, radius + 0.16),
      now = pointSegmentDistance(from, a, end);
    if (now < least && now < pointSegmentDistance(was, a, end)) return true;
  }
  return false;
}
