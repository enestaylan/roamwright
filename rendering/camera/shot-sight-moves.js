/**
 * The moves a film's shot may make when it steps aside (shot-sight-solver.js): which there are, what they turn about, and how one is
 * laid on a camera. Lengths are metres, angles radians. Pure: no Three.js objects.
 *
 * ```js
 * const [least] = movesOf(SHOT_SIGHT_BOUNDS, 1);
 * applyShotAdjustment({ x: 0, y: 1.6, z: 5 }, { x: 0, y: 1.5, z: 0 }, least);
 * ```
 *
 * @level world
 * @need the small steps aside a camera may try, the least first
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

const DEG = Math.PI / 180;

/** The move that changes nothing. */
export const NO_MOVE = Object.freeze({ dYaw: 0, dY: 0, distScale: 1, pivot: null });

/**
 * Moves a camera as a shot's plan says, round the one the shot is about: the eye and what it looks at turn together, so whoever
 * stands at the pivot keeps their place in the picture.
 * @param {{ x: number, y: number, z: number }} eye - The camera's place, changed in place.
 * @param {{ x: number, y: number, z: number }} aim - What it looks at, changed in place unless it is the pivot itself.
 * @param {{ dYaw: number, dY: number, distScale: number, pivot?: number[] | null } | null | undefined} move - Radians round the
 *   pivot, metres up, and the share of the distance kept. `pivot` is where it stands before the camera as the shot is written:
 *   `[ahead, aside, over]` in metres; left out, it is what the camera looks at.
 * @param {number} [share=1] - How much of the move is made (a move that eases in).
 */
export function applyShotAdjustment(eye, aim, move, share = 1) {
  if (!move || share <= 0 || (move.dYaw === 0 && move.dY === 0 && move.distScale === 1)) return;
  const lookX = aim.x - eye.x,
    lookY = aim.y - eye.y,
    lookZ = aim.z - eye.z,
    reach = Math.hypot(lookX, lookY, lookZ) || 1,
    level = Math.hypot(lookX, lookZ) || 1e-6,
    [ahead, aside, over] = move.pivot ?? [reach, 0, 0];
  // the pivot from the eye: ahead of it, to its right, and over its line of sight
  const rightX = -lookZ / level,
    rightZ = lookX / level,
    on = ahead / reach - (over * lookY) / (reach * level),
    fromX = lookX * on + rightX * aside,
    fromY = (lookY * ahead + level * over) / reach,
    fromZ = lookZ * on + rightZ * aside,
    pivotX = eye.x + fromX,
    pivotY = eye.y + fromY,
    pivotZ = eye.z + fromZ;
  const flat = Math.hypot(fromX, fromZ),
    near = 1 + (move.distScale - 1) * share,
    up = -fromY * near + move.dY * share;
  let nearFlat = flat * near;
  // a camera that rises keeps its distance: it comes in over the ground by as much
  if (move.dY !== 0 && flat > 0.3) {
    const r = Math.hypot(flat, fromY) * near;
    if (Math.hypot(nearFlat, up) > r) nearFlat = Math.min(nearFlat, Math.sqrt(Math.max(flat * flat * 0.2, r * r - up * up)));
  }
  const tilt = move.dY !== 0 && flat > 0.3 ? Math.atan2(up, nearFlat) - Math.atan2(-fromY, flat) : 0,
    cos = Math.cos(move.dYaw * share),
    sin = Math.sin(move.dYaw * share),
    outX = flat > 1e-6 ? -fromX / flat : 1,
    outZ = flat > 1e-6 ? -fromZ / flat : 0;
  if (move.pivot) {
    const x = aim.x - pivotX,
      y = (aim.y - pivotY) * near,
      z = aim.z - pivotZ,
      out = (x * outX + z * outZ) * near,
      side = (z * outX - x * outZ) * near,
      tipped = out * Math.cos(tilt) - y * Math.sin(tilt),
      nowX = tipped * outX - side * outZ,
      nowZ = tipped * outZ + side * outX;
    aim.x = pivotX + nowX * cos - nowZ * sin;
    aim.y = pivotY + out * Math.sin(tilt) + y * Math.cos(tilt);
    aim.z = pivotZ + nowX * sin + nowZ * cos;
  }
  eye.x = pivotX + (outX * cos - outZ * sin) * nearFlat;
  eye.y = pivotY + up;
  eye.z = pivotZ + (outX * sin + outZ * cos) * nearFlat;
}

/** A move within its bounds, with what it costs the shot as it was written. */
function moveWithin(at, dYaw, dY, distScale) {
  const turned = clamp(dYaw, -at.turn, at.turn),
    lifted = clamp(dY, -at.lift, at.lift),
    near = clamp(distScale, at.nearest, 1);
  const share = (much, most) => (most > 0 ? much / most : 0),
    cost =
      share(Math.abs(turned), at.turn) +
      1.2 * share(Math.abs(lifted), at.lift) +
      1.4 * share(1 - near, 1 - at.nearest) +
      (lifted < 0 ? 0.02 : 0);
  return { dYaw: turned, dY: lifted, distScale: near, cost };
}

/**
 * The moves close to one: what the steps of `movesOf` leave out between them.
 * @param {{ dYaw: number, dY: number, distScale: number }} move
 * @param {{ turn: number, lift: number, nearest: number }} at - How far a shot may be moved.
 * @returns {Array<{ dYaw: number, dY: number, distScale: number, cost: number }>} The nearest first.
 */
export function movesBeside({ dYaw, dY, distScale }, at) {
  const moves = [];
  for (const deg of [0, 2, -2, 4, -4]) {
    for (const up of [0, 0.18, -0.18]) {
      for (const near of [1, 0.92, 1.08]) {
        if (deg || up || near !== 1) moves.push(moveWithin(at, dYaw + deg * DEG, dY + up, distScale * near));
      }
    }
  }
  return moves;
}

/**
 * The moves that may be tried, the smallest first.
 * @param {{ turn: number, lift: number, nearest: number }} at - How far a shot may be moved (`SHOT_SIGHT_BOUNDS`).
 * @param {number} side - 1 or -1: which is tried first of two that are as small.
 * @returns {Array<{ dYaw: number, dY: number, distScale: number, cost: number }>}
 */
export function movesOf(at, side) {
  const moves = [];
  const add = (deg, up, near) => {
    const move = moveWithin(at, deg * DEG, up, near);
    if (deg * side < 0) move.cost += 0.004;
    moves.push(move);
  };
  const both = (deg, dY, near) => {
    add(deg, dY, near);
    add(-deg, dY, near);
  };
  for (const deg of [3, 6, 10, 14, 18, 22, 28]) both(deg, 0, 1);
  for (const dY of [0.2, 0.45, 0.8, 1.15, 1.5]) {
    add(0, dY, 1);
    add(0, -dY, 1);
  }
  for (const near of [0.9, 0.8, at.nearest]) add(0, 0, near);
  for (const deg of [6, 12, 18, 28]) {
    for (const dY of [0.3, -0.3, 0.8, -0.8, 1.5]) both(deg, dY, 1);
    for (const near of [0.82, at.nearest]) both(deg, 0, near);
  }
  for (const near of [0.82, at.nearest]) for (const dY of [0.3, 0.8, 1.5, -0.3, -0.8]) add(0, dY, near);
  for (const deg of [12, 28]) for (const dY of [0.4, 0.9, 1.5, -0.4]) both(deg, dY, at.nearest);
  return moves.sort((a, b) => a.cost - b.cost);
}

/**
 * What a shot's camera may turn about, the first the better: what it looks at (null, or a point on its line of sight as far off as those
 * it is about when it looks further than `most`), then those who must stay in the picture, as `[ahead, aside, over]` before it.
 * @param {object[]} moments - Of the shot, as `solveShot` takes them.
 * @param {object[]} looks - The `lookFrom` of each.
 * @param {{ musts: object[][], abouts: object[][] }} who - Of each moment those who must stay in the picture, and all the shot is about.
 * @param {number} most - Metres ahead a pivot stands at the most.
 * @returns {Array<number[] | null>}
 */
export function pivotsOf(moments, looks, { musts, abouts }, most) {
  const sum = [0, 0, 0],
    from = [0, 0, 0];
  let shots = 0,
    reach = 0,
    off = 0,
    heads = 0;
  for (let k = 0; k < moments.length; k++) {
    const { eye, aim } = moments[k],
      { forward, right, up } = looks[k];
    reach = Math.max(reach, Math.hypot(aim[0] - eye[0], aim[1] - eye[1], aim[2] - eye[2]));
    for (const { kind, point } of abouts[k]) {
      if (kind !== 'head') continue;
      off += Math.hypot(point[0] - eye[0], point[1] - eye[1], point[2] - eye[2]);
      heads++;
    }
    if (musts[k].length) shots++;
    for (const { point } of musts[k]) {
      for (let i = 0; i < 3; i++) from[i] = point[i] - eye[i];
      [forward, right, up].forEach((axis, i) => (sum[i] += (from[0] * axis[0] + from[1] * axis[1] + from[2] * axis[2]) / musts[k].length));
    }
  }
  const first = reach > most ? [heads ? clamp(off / heads, 2.5, most) : most, 0, 0] : null;
  return shots ? [first, sum.map(v => v / shots)] : [first];
}
