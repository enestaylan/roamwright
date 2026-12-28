/**
 * The wall of a house of today by itself: pierced for its windows, in the house's own stuffs, and what room lies behind each window.
 * Worker-safe.
 *
 * @level part
 * @module
 */

import { ROOM } from '../builder/city-surface.js';

const CURTAINS = [
  [0.72, 0.69, 0.62],
  [0.62, 0.6, 0.56],
  [0.5, 0.42, 0.3],
  [0.35, 0.4, 0.44],
  [0.55, 0.3, 0.24],
  [0.3, 0.36, 0.28],
];

/**
 * A stretch of wall with holes in it, one above no other.
 *
 * @param {import('../builder/city-surface.js').CityFaces} walls What it is added to, its frame and material set.
 * @param {number[]} across The stretch's left and right, metres.
 * @param {number[]} up Its foot and top.
 * @param {Array<{ u0: number, u1: number, v0: number, v1: number }>} holes From left to right.
 * @param {number} [drip=0] How dirty the wall is under each hole, 0 to 1.
 */
export function pierceWall(walls, [u0, u1], [v0, v1], holes, drip = 0) {
  let left = u0;
  for (const hole of holes) {
    walls.panel(left, v0, hole.u0, v1);
    walls.drip = drip;
    walls.panel(hole.u0, v0, hole.u1, hole.v0);
    walls.drip = 0;
    walls.panel(hole.u0, hole.v1, hole.u1, v1);
    left = hole.u1;
  }
  walls.panel(left, v0, u1, v1);
}

/**
 * Goes on with the material, the colour and the wear of the house's wall.
 *
 * @param {{ walls: import('../builder/city-surface.js').CityFaces, dress: object }} work The faces that are drawn, and how the house is dressed.
 */
export const useWall = ({ walls, dress }) => walls.use(dress.wall.surface, dress.wall.colour, dress.wear, dress.seed);
/**
 * Goes on with those of the house's trim.
 *
 * @param {{ walls: import('../builder/city-surface.js').CityFaces, dress: object }} work The faces that are drawn, and how the house is dressed.
 */
export const useTrim = ({ walls, dress }) => walls.use(dress.trim.surface, dress.trim.colour, dress.wear, dress.seed);

/**
 * The room behind a place on a front, and what hangs in its window.
 *
 * @param {object} work The house that is built: its `style`, its `dress`, its draws by `chance`.
 * @param {import('./city-facade.js').HouseWall} wall The front. @param {object} plan How it is divided (`divideFront`).
 * @param {number} storey Which row, from below. @param {number} bay Which window of it, from the left.
 * @returns {object} The room, as the glass takes it.
 */
export function roomAt(work, wall, plan, storey, bay) {
  const { style, dress, chance } = work,
    salt = wall.side * 8,
    office = style.uses[0] === 'office' || style.uses[0] === 'works',
    curtain = CURTAINS[Math.floor(chance(storey, bay, salt + 1) * CURTAINS.length)];
  return {
    kind: office ? ROOM.office : ROOM.home,
    u: plan.bays[bay],
    v: plan.floors[storey],
    width: plan.bay,
    height: plan.storey,
    seed: Math.floor(chance(storey, bay, salt + 2) * 256),
    colour: curtain.map(n => n * (0.8 + (dress.seed % 7) / 20)),
  };
}

/**
 * The part of a front that stands out from it or back, as walls of its own: its front and its two cheeks.
 *
 * @param {{ frame: object }} wall The front.
 * @param {number} u0 The part's left, metres along the front.
 * @param {number} u1 Its right.
 * @param {number} out How far it stands out, metres; below nought back.
 * @returns {{ front: object, left: object, right: object }} The frame of each, as `CityFaces.place` takes it.
 */
export function standOut({ frame }, u0, u1, out) {
  const at = (u, o) => ({ x: frame.x + frame.ax * u + frame.nx * o, z: frame.z + frame.az * u + frame.nz * o });
  return {
    front: { ...frame, ...at(u0, out) },
    left: { ...frame, ...at(u0, 0), ax: frame.nx, az: frame.nz, nx: -frame.ax, nz: -frame.az },
    right: { ...frame, ...at(u1, out), ax: -frame.nx, az: -frame.nz, nx: frame.ax, nz: frame.az },
  };
}
