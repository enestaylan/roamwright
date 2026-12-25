/**
 * Which way a body goes down where walls and furniture stand about it: on the side it was given, unless something too high to lie on
 * stands there within its length and nothing does on the other side.
 *
 * @level part
 * @module
 */
import { offTop, topsWithin } from '../../geometry/props/furniture-tops.js';
import { stepAhead } from './biped-lie-ground.js';

const ALONG = [0.3, 0.45, 0.6, 0.8, 1], // where along the body, from its feet, it is asked, as shares of its length,
  HALF = 0.12, // and how much room there is to be about its middle line, shares of its length
  LAIN_ON = 0.45, // metres over the floor up to which a body lies on a thing and not before it,
  UNDER = 0.35; // and how far over the floor a thing may begin and still be in a lying body's way

const _tops = [],
  _about = { x: 0, z: 0, reach: 0, low: 0, high: 0 },
  _off = { x: 0, z: 0, far: 0 };

// Whether one of the tops found stands in the way of a body that goes down along (dx, dz) from its feet.
function topAhead(x, z, dx, dz, length) {
  for (let i = 0; i < _tops.length; i++) {
    const it = _tops[i];
    if (offTop(it, x, z, _off).far < 0) continue; // the wagon or the bed they are in
    for (let k = 0; k < ALONG.length; k++) {
      const far = ALONG[k] * length;
      if (offTop(it, x + dx * far, z + dz * far, _off).far < HALF * length) return true;
    }
  }
  return false;
}

/**
 * The side a body goes down on, by the ground and by what stands on it.
 *
 * @param {object} a The figure: its feet `x`, `y`, `z` in metres, its `yaw`, and `fall`, the side it was given: `1` on its back,
 *   `-1` on its front.
 * @param {number} length Its length from head to heel, metres.
 * @param {?object[]} tops The tops of the place (geometry/props/furniture-tops.js), or none.
 * @param {(x: number, z: number) => number} ground The height of the ground it lies on.
 * @returns {number} `a.fall`, or `-a.fall` where only that side has room.
 */
export function sideWithRoom(a, length, tops, ground) {
  const { x, y, z, yaw, fall } = a;
  _tops.length = 0;
  if (tops?.length) {
    _about.x = x;
    _about.z = z;
    _about.reach = Math.min(2, length * (1 + HALF));
    _about.low = y + LAIN_ON;
    _about.high = y + UNDER;
    topsWithin(tops, _about, _tops);
  }
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw),
    blocked = side => stepAhead(ground, a, length, side) || topAhead(x, z, -side * sin, -side * cos, length);
  return blocked(fall) && !blocked(-fall) ? -fall : fall;
}
