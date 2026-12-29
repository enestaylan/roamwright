/**
 * A room in the making, and the placing helpers every room builder shares: a room is laid out in its own frame (metres east
 * along x and south along z of its origin, y up from its floor) into one geometry builder per surface, and gathers as it is
 * laid out what bars a walker's way and what its baked light is worked out from (windows, lamps and the boxes that block
 * light). The surfaces, the openings, the lights and the furniture of `createRoomKit` all build into such a room.
 *
 * ```js
 * const room = startRoom('cell', { x: 20, z: 5 });
 * put(room.B.wood, room, 1.2, 0, 0.4, 0.5, 0.45, 0.5, [0.14, 0.07, 0.03]); // a stool half a metre wide, by the room's own metres
 * bar(room, 1.2, 0.4, 0.25, 0.25); // which nobody walks through
 * ```
 *
 * @level part
 * @need a thing of my own set in a room, against its wall or in its way
 * @module
 */

import { GB } from '../builder/builder.js';
import { furnitureTop } from '../props/furniture-tops.js';
import { TRS } from '../builder/primitives.js';

/**
 * The surfaces a room is built of, one geometry builder each, by the material it is drawn with: `stone`, `rock` (the living
 * rock a passage is cut through), `wood`, `plaster`,
 * `cloth`, `metal`, `polished` (polished stone), `glass` (a window's panes, lit by the sky beyond) and `flame` (a flame's or
 * a globe's glow, drawn unlit).
 */
export const ROOM_SURFACES = Object.freeze(['stone', 'rock', 'wood', 'plaster', 'cloth', 'metal', 'polished', 'glass', 'flame']);

/**
 * Starts a room: its builders by surface, and the lists its builders fill as it is laid out.
 *
 * The room's lists: `solid` (what a walker cannot pass: `{ x, z, hx, hz, rot }` boxes and `{ x, z, r }` circles), `windows`
 * (`{ x, y, z, w, h, nx, ny, nz, weight }`: the middle of an opening the sky's light comes in by, its size and the direction it
 * faces into the room), `lamps` (`{ x, y, z, r, g, b, power, range }`: a flame or a hearth), `occluders` (`{ x, y, z, hx, hy,
 * hz, ry }`: a box that blocks light, y its middle), `fireboxes` (where a hearth's smoke is held under its mantel), `doors`
 * (each leaf hung in a doorway, as `motion/rooms/door-swing.js` takes a door, with the part of each builder that is the leaf),
 * `wallSpans` (where each wall runs, the room's extent), `tops` (where its furniture has its tops, `geometry/props/furniture-tops.js`) and `maxTopY` (the highest point a wall or ceiling reaches, metres). Every point
 * noted is in world coordinates (the origin added).
 *
 * @param {string} id - The room's id, which its sites and its dust are keyed by.
 * @param {{ x: number, z: number }} origin - Where the room's frame stands in the world, metres.
 * @param {object} [options]
 * @param {object} [options.group] - The group the room's meshes go into, where the caller adds meshes of its own before the room
 * is finished; the room's finishing makes one if none is given.
 * @param {readonly string[]} [options.surfaces] - The surfaces it has a builder for ({@link ROOM_SURFACES}).
 * @param {number} [options.detail=0] - How coarse the things set down in it are made (`furnish`): 0 for a room the camera comes near
 * them in, 1 for one they are seen across, 2 for a crowd of them.
 * @param {number | null} [options.coarse=null] - How coarse a second form of all its things is, built beside the first into `coarse.B`, for who sees them from the
 * far end of a wide room; null for none.
 * @returns {object} The room: `{ id, O, g, detail, solid, fireboxes, windows, lamps, occluders, doors, wallSpans, tops, seats, maxTopY, B }`, `seats` where one can sit (`furnish`), `B` its
 * builders by surface.
 */
export function startRoom(id, origin, { group = null, surfaces = ROOM_SURFACES, detail = 0, coarse = null } = {}) {
  const buildersFor = () => Object.fromEntries(surfaces.map(surface => [surface, new GB()]));
  return {
    id,
    O: origin,
    g: group,
    detail,
    solid: [],
    fireboxes: [],
    windows: [],
    lamps: [],
    occluders: [],
    doors: [],
    wallSpans: [],
    tops: [],
    seats: [],
    maxTopY: 3,
    B: buildersFor(),
    coarse: coarse === null ? null : { detail: coarse, B: buildersFor() },
  };
}

/**
 * The builders of a room's forms, the fine one first: what is built into a room by hand and not by `furnish` goes into each.
 *
 * @param {object} room Of `startRoom`.
 * @returns {Record<string, GB>[]} One set of builders by surface, or two.
 */
export const formsOf = room => (room.coarse ? [room.B, room.coarse.B] : [room.B]);

/**
 * A point turned by yaw about (x, z): u along the thing's width, v along its depth.
 * @returns {number[]} [x, z]
 */
export const turn = (x, z, yaw, u, v) => [x + u * Math.cos(yaw) + v * Math.sin(yaw), z - u * Math.sin(yaw) + v * Math.cos(yaw)];

/**
 * A box in the room's frame: (x, z) its middle, y its foot; sizes in metres, turned by ry, rx, rz radians; col a linear colour.
 *
 * @param {import('../builder/builder.js').GB} gb The builder.
 * @param {object} R The room, whose middle and turn everything here is set in.
 * @param {number} sx Its size, metres; `sy` and `sz` likewise.
 * @param {number} sy
 * @param {number} sz
 */
export const put = (gb, R, x, y, z, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) =>
  gb.box(R.O.x + x, y, R.O.z + z, sx, sy, sz, col, ry, rx, rz);

/**
 * A unit shape (`geo`, as `createUnitShapes` makes them) in the room's frame, scaled by sx, sy, sz and turned by ry, rx, rz.
 *
 * @param {import('../builder/builder.js').GB} gb The builder.
 * @param {object} R The room, whose middle and turn everything here is set in.
 * @param {number[]} col Linear colour.
 * @param {number} x Metres along the room's own x; `z` likewise, `y` up.
 * @param {number} y
 * @param {number} z
 */
export const shape = (gb, R, geo, col, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) =>
  gb.add(geo, col, TRS(R.O.x + x, y, R.O.z + z, sx, sy, sz, ry, rx, rz));

/**
 * Notes a box that blocks the room's baked light, in the room's frame: (x, z) its middle, y its foot, sy its height, ry its turn.
 *
 * @param {object} R The room, whose middle and turn everything here is set in.
 * @param {number} sx Its size, metres; `sy` and `sz` likewise.
 * @param {number} sz
 */
export const occludeRoom = (R, x, y, z, sx, sy, sz, ry = 0) =>
  R.occluders.push({ x: R.O.x + x, y: y + sy * 0.5, z: R.O.z + z, hx: sx * 0.5, hy: sy * 0.5, hz: sz * 0.5, ry });

/**
 * Notes a box a walker cannot pass, in the room's frame: hx, hz its half sizes, turned by rot radians.
 *
 * @param {object} R The room, whose middle and turn everything here is set in.
 * @param {number} x Metres along the room's own x; `z` likewise, `y` up.
 * @param {number} z
 */
export const bar = (R, x, z, hx, hz, rot = 0) => R.solid.push({ x: R.O.x + x, z: R.O.z + z, hx, hz, rot });

/**
 * Notes a circle a walker cannot pass, in the room's frame, r its radius in metres.
 *
 * @param {object} R The room, whose middle and turn everything here is set in.
 * @param {number} x Metres along the room's own x; `z` likewise, `y` up.
 * @param {number} z
 */
export const barRound = (R, x, z, r) => R.solid.push({ x: R.O.x + x, z: R.O.z + z, r });

/**
 * Notes a piece of furniture's top, in the room's frame, for people to keep out of and to lay their arms on. A room laid out
 * without a list of them has none.
 *
 * @param {object} R The room, whose middle and turn everything here is set in.
 * @param {object} at Its middle, half sizes, turn, height and underside, as furnitureTop's (geometry/props/furniture-tops.js) takes them.
 * @returns {number | undefined} How many the room has now.
 */
export const topRoom = (R, at) => R.tops?.push(furnitureTop({ ...at, x: R.O.x + at.x, z: R.O.z + at.z }));

/**
 * A wall's frame: the wall runs from a to b (`[x, z]` in the room's frame, along its inner face) with the room on its right.
 * A point on it is s metres along it from a and d metres out from its face into the room (`onWall`).
 * @param {number[]} a - Where the wall starts.
 * @param {number[]} b - Where it ends.
 * @param {number} [base] - The height of its foot, metres.
 * @returns {{ a: number[], len: number, ux: number, uz: number, nx: number, nz: number, ry: number, y: number }} Its length,
 * the unit vector along it, the one into the room, its turn about the vertical and its foot's height.
 */
export function wallFrame(a, b, base = 0) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]),
    ux = (b[0] - a[0]) / len,
    uz = (b[1] - a[1]) / len;
  return { a, len, ux, uz, nx: -uz, nz: ux, ry: -Math.atan2(uz, ux), y: base };
}

/**
 * The point s metres along a wall (`wallFrame`) and d metres out from its face, as `[x, z]` in the room's frame.
 *
 * @param {object} W The wall (`wallFrame`).
 * @returns {[number, number]} The point.
 */
export const onWall = (W, s, d) => [W.a[0] + W.ux * s + W.nx * d, W.a[1] + W.uz * s + W.nz * d];

/**
 * A box set against a wall: s along it, d out from its face (to the box's middle), y its foot over the wall's; `long` along the
 * wall, h high, `deep` out from it, tilted by `tilt` radians about the wall's line.
 *
 * @param {import('../builder/builder.js').GB} gb The builder.
 * @param {object} R The room, whose middle and turn everything here is set in.
 * @param {object} W The wall (`wallFrame`).
 * @param {number[]} col Linear colour.
 */
export function wallBox(gb, R, W, s, d, y, long, h, deep, col, tilt = 0) {
  const [x, z] = onWall(W, s, d);
  put(gb, R, x, W.y + y, z, long, h, deep, col, W.ry, tilt);
}

/**
 * A panel of a curved surface (a dome's coffer, a ring of steps): its foot's middle at (x, y, z), facing out along the bearing
 * `th` (about the vertical, from +x towards +z) and tilted up by `ph`; sx across, sy up the curve, `deep` through it.
 *
 * @param {import('../builder/builder.js').GB} gb The builder.
 * @param {object} R The room, whose middle and turn everything here is set in.
 * @param {number[]} col Linear colour.
 */
export const panel = (gb, R, x, y, z, sx, sy, deep, col, th, ph) => put(gb, R, x, y, z, sx, sy, deep, col, Math.PI / 2 - th, -ph);
