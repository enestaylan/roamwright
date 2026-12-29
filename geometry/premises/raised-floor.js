/**
 * A part of a room that lies a few steps higher than the rest: a café behind a low wall, a dais, the front of a shop. Its top is of boards, its steps go up
 * before its edge, and where the edge stands free a low wall or none runs along it, open at the steps. Worker-safe.
 *
 * ```js
 * import { raisedFloor, readRaised } from 'roamwright/geometry/premises/raised-floor.js';
 * import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
 *
 * const room = startRoom('cafe', { x: 0, z: 0 }, { surfaces: ['wood', 'polished'] }),
 *   told = readRaised({ area: [1.2, 0, 8, 6], steps: [{ at: [1.2, 3], wide: 1.8 }] }),
 *   { floors, walls } = raisedFloor(room, told, [[[0, 0], [0, 6], [8, 6], [8, 0]]]);
 * ```
 *
 * @level part
 * @need a floor a few steps up within a room, with a low wall along its edge
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { C } from '../builder/primitives.js';
import { standing } from '../props/craft.js';
import { plankTop } from '../props/plank-top.js';
import { panelling } from '../props/shelf-parts.js';
import { timber } from '../props/timber.js';

const TREAD = 0.3, // metres of a step
  RISER = 0.17, // metres it climbs, about
  BOARD = 0.04, // metres of the boards of its top
  STRIP = 5, // metres of boards laid as one
  NEXT_TO = 0.35, // metres from an edge to a wall of the room within which nothing runs along it
  EASE = 0.012, // metres its edges are worn round by
  SHY = 0.004, // metres its low walls end before the corner
  LEAST = 0.3; // metres: a shorter piece of low wall is left out

/** What a raised floor is told, and what stands for what is not. */
export const RAISED = Object.freeze({
  high: 0.5,
  wood: 0x8a6440,
  side: 0x6d4e33,
  steps: Object.freeze([]),
  wall: Object.freeze({ high: 0.8, thick: 0.12, color: 0xd9d5ca, top: 0x6d4e33 }),
});

/**
 * @param {object} told
 * @param {number[]} told.area `[x0, z0, x1, z1]` of its top, metres, in the plan's frame.
 * @param {number} [told.high] How high it lies over the room's floor.
 * @param {{ at: number[], wide?: number, many?: number }[]} [told.steps] Where one goes up: a place on its edge, before which the steps lie; `many` of them, the top one the floor itself.
 * @param {{ high?: number, thick?: number, color?: number, top?: number } | null} [told.wall] What runs along its free edges; null for nothing.
 * @param {number} [told.wood] The colour of its boards; `side` that of its edge and its steps.
 * @param {number} [told.side]
 * @returns {object} The same with each step's `from`, `out` and `many` worked out.
 * @throws {Error} Where steps are told that lie on no edge of it.
 */
export function readRaised(told) {
  const own = { ...RAISED, ...told, wall: told.wall === null ? null : { ...RAISED.wall, ...told.wall } },
    [x0, z0, x1, z1] = own.area,
    steps = own.steps.map(({ at: [x, z], wide = 1.6, many = Math.max(1, Math.round(own.high / RISER)) }) => {
      const sides = [
          { off: Math.abs(x - x0), out: [-1, 0] },
          { off: Math.abs(x - x1), out: [1, 0] },
          { off: Math.abs(z - z0), out: [0, -1] },
          { off: Math.abs(z - z1), out: [0, 1] },
        ],
        { off, out } = sides.reduce((best, side) => (side.off < best.off ? side : best));
      if (off > 0.2) throw new Error(`raisedFloor: the steps at [${x}, ${z}] lie on no edge of its area [${own.area.join(', ')}]`);
      return { at: [x, z], wide, many, out };
    });
  return { ...own, steps };
}

// The four edges of an area, each with the way out and what of it is open for steps.
const edgesOf = ({ area: [x0, z0, x1, z1], steps }) =>
  [
    { from: [x0, z0], to: [x0, z1], out: [-1, 0] },
    { from: [x1, z0], to: [x1, z1], out: [1, 0] },
    { from: [x0, z0], to: [x1, z0], out: [0, -1] },
    { from: [x0, z1], to: [x1, z1], out: [0, 1] },
  ].map(edge => {
    const k = edge.out[0] ? 1 : 0; // which of x and z it goes along
    return {
      ...edge,
      k,
      gaps: steps
        .filter(({ out }) => out[0] === edge.out[0] && out[1] === edge.out[1])
        .map(({ at, wide }) => [at[k] - wide / 2, at[k] + wide / 2])
        .sort(([a], [b]) => a - b),
    };
  });

/**
 * Builds one into a room.
 *
 * @param {object} room The room, as `startRoom` gives it.
 * @param {ReturnType<typeof readRaised>} told
 * @param {number[][][]} within The room's floor within its walls: along these nothing stands at its edge.
 * @returns {{ floors: { x0: number, z0: number, x1: number, z1: number, high: number }[], walls: { x0: number, z0: number, x1: number, z1: number, high: number }[] }} What is walked on and what stops one, heights over the room's floor.
 */
export function raisedFloor(room, told, within) {
  const { area, high, wood, side, steps, wall } = told,
    [x0, z0, x1, z1] = area,
    shade = C(side),
    floors = [{ x0, z0, x1, z1, high }],
    walls = [],
    isIn = (x, z) => within.some(part => insidePolygon(part, x, z)),
    strips = Math.ceil((z1 - z0) / STRIP),
    // a length of it, its edges worn, along the longer way it lies
    box = (stuff, [a, b, c, d], low, tall, colour) => {
      const [x, y, z] = [room.O.x + (a + c) / 2, low + tall / 2, room.O.z + (b + d) / 2],
        [half, isAlong] = [Math.max(c - a, d - b) / 2, c - a > d - b],
        [from, to] = [-half, half].map(off => (isAlong ? [x + off, y, z] : [x, y, z + off]));
      timber(
        room.B[stuff],
        from,
        to,
        { wide: Math.min(c - a, d - b), thick: tall, across: isAlong ? [0, 0, 1] : [1, 0, 0], ease: room.detail ? 0 : EASE, end: 1 },
        colour,
      );
    };
  for (let i = 0; i < strips; i++) {
    const deep = (z1 - z0) / strips;
    plankTop(room.B, {
      ...{ at: standing(room.O.x + (x0 + x1) / 2, high, room.O.z + z0 + (i + 0.5) * deep), wide: x1 - x0, deep, thick: BOARD },
      ...{ wood, seed: i + 1, detail: room.detail },
    });
  }
  for (const { at, wide, many, out } of steps)
    for (let i = 1; i < many; i++) {
      const top = (high * (many - i)) / many,
        [near, far] = [(i - 1) * TREAD, i * TREAD],
        [px, pz] = out[0] ? [area[out[0] < 0 ? 0 : 2], at[1]] : [at[0], area[out[1] < 0 ? 1 : 3]],
        ends = [near, far].map(off => [px + out[0] * off, pz + out[1] * off]),
        [dx, dz] = out[0] ? [0, wide / 2] : [wide / 2, 0],
        step = [
          ...[Math.min(ends[0][0], ends[1][0]) - dx, Math.min(ends[0][1], ends[1][1]) - dz],
          ...[Math.max(ends[0][0], ends[1][0]) + dx, Math.max(ends[0][1], ends[1][1]) + dz],
        ];
      box('wood', step, 0, top, shade);
      floors.push({ x0: step[0], z0: step[1], x1: step[2], z1: step[3], high: top });
    }
  for (const { from, to, out, k, gaps } of edgesOf(told)) {
    const middle = [0, 1].map(axis => (from[axis] + to[axis]) / 2);
    if (!isIn(middle[0] + out[0] * NEXT_TO, middle[1] + out[1] * NEXT_TO)) continue;
    panelling(room.B, {
      at: standing(room.O.x + middle[0] + out[0] * 0.01, 0, room.O.z + middle[1] + out[1] * 0.01, Math.atan2(out[0], out[1])),
      ...{ wide: to[k] - from[k], high: high - BOARD, panelled: false, kick: 0, wood: side, detail: room.detail },
    });
    if (!wall) continue;
    let begins = from[k];
    for (const [a, b] of [...gaps, [to[k], to[k]]]) {
      const [low, tall] = [begins, a];
      begins = b;
      if (tall - low < LEAST) continue;
      const edge = from[1 - k],
        inward = edge - out[1 - k] * wall.thick,
        piece = more => {
          const [near, far] = [Math.min(edge, inward) - more, Math.max(edge, inward) + more];
          // where two meet at a corner, the end of each lies a hair within the side of the other
          return k ? [near, low + SHY, far, tall - SHY] : [low + SHY, near, tall - SHY, far];
        },
        [a0, b0, a1, b1] = piece(0);
      box('polished', [a0, b0, a1, b1], high, wall.high - 0.04, C(wall.color));
      box('wood', piece(0.03), high + wall.high - 0.04, 0.04, C(wall.top));
      walls.push({ x0: a0, z0: b0, x1: a1, z1: b1, high: high + wall.high });
    }
  }
  return { floors, walls };
}
