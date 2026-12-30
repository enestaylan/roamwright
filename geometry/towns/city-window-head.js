/**
 * The heads of the windows of a house of today, flat or round, and what stands over them: a stone across, a border, a small roof on
 * brackets, a gable. Worker-safe.
 *
 * @level part
 * @module
 */

import { SIDE } from '../builder/city-surface.js';

/** The stone round a window: how `broad` it is and how far `out` it stands, metres. */
export const BORDER = Object.freeze({ broad: 0.16, out: 0.05 });
const KEYSTONE = { half: 0.1, high: 0.3, out: 0.09 };
const STEPS = { near: 8, plain: 4 }; // straight pieces of a round head

/**
 * How high the round of a window's head rises over its springing.
 *
 * @param {{ u0: number, u1: number }} opening The window's hole.
 * @param {number} arch 0 for a flat head, 1 for half a circle.
 * @returns {number} Metres.
 */
export const archRise = ({ u0, u1 }, arch) => ((u1 - u0) / 2) * arch;

// Points `[u, v]` along a round head from its left springing to its right, moved outward by `off`.
function curve({ u0, u1, v1 }, rise, steps, off = 0) {
  const middle = (u0 + u1) / 2,
    half = (u1 - u0) / 2;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = Math.PI * (1 - i / steps);
    return [middle + (half + off) * Math.cos(angle), v1 - rise + (rise + off) * Math.sin(angle)];
  });
}

// A band between two lines of points, looking out of the wall.
function band(walls, below, above, out) {
  for (let i = 0; i + 1 < below.length; i++)
    walls.face([
      [...below[i], out],
      [...below[i + 1], out],
      [...above[i], out],
      [...above[i + 1], out],
    ]);
}

/**
 * Closes the corners of a hole whose head is round: the wall over the curve, and the curve's own under side back to the pane. The wall's
 * material is set by who calls.
 *
 * @param {import('../builder/city-surface.js').CityFaces} walls What it is added to; its `shade` is lowered for the under side and set again.
 * @param {{ u0: number, u1: number, v1: number }} opening The hole, square, up to the crown of its head.
 * @param {number} rise How high the round is ({@link archRise}).
 * @param {{ near: boolean, back?: number, out?: number }} how `near`: whether it is seen from near; `back`: how deep the pane sits, below nought, none if
 *   not given; `out`: where the wall's face is, metres out of the wall.
 */
export function roundHead(walls, opening, rise, { near, back, out = 0 }) {
  const round = curve(opening, rise, near ? STEPS.near : STEPS.plain);
  band(
    walls,
    round,
    round.map(([u]) => [u, opening.v1]),
    out,
  );
  if (back === undefined) return;
  const { shade } = walls;
  walls.shade = shade * 0.7;
  for (let i = 0; i + 1 < round.length; i++) {
    const [a, b] = [round[i], round[i + 1]];
    walls.face([
      [...a, back],
      [...b, back],
      [...a, out],
      [...b, out],
    ]);
  }
  walls.shade = shade;
}

/**
 * The part of a window's frame that follows its round head.
 *
 * @param {import('../builder/city-surface.js').CityFaces} walls What it is added to, its material set.
 * @param {{ u0: number, u1: number, v1: number }} opening The hole.
 * @param {number} rise How high the round is.
 * @param {{ near: boolean, out: number, broad: number }} how `out`: where the frame's face is; `broad`: its breadth, metres.
 */
export function roundFrame(walls, opening, rise, { near, out, broad }) {
  const steps = near ? STEPS.near : STEPS.plain;
  band(walls, curve(opening, rise, steps, -broad), curve(opening, rise, steps), out);
}

function border(walls, opening, rise, near) {
  const { u0, u1, v0, v1 } = opening,
    { broad, out } = BORDER,
    sides = near ? SIDE.noBack : SIDE.front,
    top = rise ? v1 - rise : v1 + broad;
  walls.slab([u0 - broad, u0], [v0, top], [0, out], sides);
  walls.slab([u1, u1 + broad], [v0, top], [0, out], sides);
  if (!rise) {
    walls.slab([u0, u1], [v1, v1 + broad], [0, out], near ? SIDE.front + SIDE.top + SIDE.bottom : SIDE.front);
    return;
  }
  const steps = near ? STEPS.near : STEPS.plain,
    inner = curve(opening, rise, steps),
    outer = curve(opening, rise, steps, broad);
  band(walls, inner, outer, out);
  if (!near) return;
  for (let i = 0; i < steps; i++)
    walls.face([
      [...outer[i], out],
      [...outer[i + 1], out],
      [...outer[i], 0],
      [...outer[i + 1], 0],
    ]);
  const middle = (u0 + u1) / 2;
  walls.slab([middle - KEYSTONE.half, middle + KEYSTONE.half], [v1 - 0.03, v1 + KEYSTONE.high], [0, KEYSTONE.out], SIDE.noBack);
}

// A shelf of stone on two brackets, with a low gable on it if asked.
function shelf(walls, { u0, u1, v1 }, near, gable) {
  const [left, right] = [u0 - 0.28, u1 + 0.28];
  walls.slab([left, right], [v1 + 0.3, v1 + 0.42], [0, 0.24], SIDE.noBack);
  if (near) for (const u of [u0 - 0.14, u1 + 0.06]) walls.slab([u, u + 0.09], [v1 + 0.02, v1 + 0.3], [0, 0.16], SIDE.noBack);
  if (!gable) return;
  const middle = (left + right) / 2,
    foot = v1 + 0.42,
    crown = foot + (right - left) * 0.2;
  walls.face([
    [left, foot, 0.12],
    [right, foot, 0.12],
    [middle, crown, 0.12],
    [middle, crown, 0.12],
  ]);
  for (const [from, to] of [
    [
      [left, foot],
      [middle, crown],
    ],
    [
      [middle, crown],
      [right, foot],
    ],
  ]) {
    const lift = 0.09;
    walls.face([
      [from[0], from[1], 0.24],
      [to[0], to[1], 0.24],
      [from[0], from[1] + lift, 0.24],
      [to[0], to[1] + lift, 0.24],
    ]);
    walls.face([
      [from[0], from[1] + lift, 0.24],
      [to[0], to[1] + lift, 0.24],
      [from[0], from[1] + lift, 0],
      [to[0], to[1] + lift, 0],
    ]);
    if (near)
      walls.face([
        [from[0], from[1], 0.12],
        [to[0], to[1], 0.12],
        [from[0], from[1], 0.24],
        [to[0], to[1], 0.24],
      ]);
  }
}

/**
 * What stands over a window. The trim's material is set by who calls.
 *
 * @param {import('../builder/city-surface.js').CityFaces} walls What it is added to.
 * @param {{ u0: number, u1: number, v0: number, v1: number }} opening The window's hole.
 * @param {'lintel' | 'surround' | 'hood' | 'pediment' | 'none'} over A stone across, a border all round, a small roof on brackets or that
 *   with a gable.
 * @param {{ near: boolean, rise?: number }} how `near`: whether it is seen from near; `rise`: how high the head's round is.
 */
export function crownWindow(walls, opening, over, { near, rise = 0 }) {
  const { u0, u1, v1 } = opening;
  if (over === 'lintel' && rise) border(walls, { ...opening, v0: v1 - rise - 0.01 }, rise, near);
  else if (over === 'lintel') walls.slab([u0 - 0.12, u1 + 0.12], [v1, v1 + 0.24], [0, 0.03], near ? SIDE.noBack : SIDE.front);
  if (over === 'surround' || over === 'hood' || over === 'pediment') border(walls, opening, rise, near);
  if (over === 'hood' || over === 'pediment') shelf(walls, opening, near, over === 'pediment');
}
