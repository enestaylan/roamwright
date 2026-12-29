/**
 * Walking a stair that winds round a newel (the room kit's `spiralStair`): the height of the tread under a point and the
 * headroom over it, on the turn nearest the walker's feet, since every turn stands over the same ground in plan. The stair
 * rises clockwise seen from above (bearings growing from +x towards +z), as `spiralStair` lays it. Worker-safe.
 *
 * ```js
 * const stair = createSpiralWalk({ start: 0, rise: 4, turns: 3 });
 * const tread = stair.floor(1.4, 0.6, 4.2), // under feet that are 4.2 m up
 *   above = stair.overhead(1.4, 0.6, 4.2);
 * ```
 *
 * @level part
 * @need someone who walks up a winding stair and does not hit the turn above
 * @module
 */

const TAU = Math.PI * 2;

/**
 * @param {object} o
 * @param {number} [o.x] - The newel's middle in the room's frame (0, 0 if not given); `z` likewise.
 * @param {number} o.start - The bearing of the stair's foot, radians.
 * @param {number} o.rise - Metres climbed in one turn.
 * @param {number} o.turns - Turns.
 * @param {number} [o.underpass=1] - The share of the lowest turn after which a level entrance runs under the steps.
 * @param {number} [o.slab=0.42] - The thickness of the turn above, metres: the headroom under it is a turn's rise less this.
 * @param {number} [o.open=1] - The share of the last turn from which the head stands open over the stair (a hatch, a well).
 * @param {number} [o.over=2.6] - The headroom over the open head, metres.
 * @returns {{ head: number, along: (x: number, z: number) => number, floor: (x: number, z: number, feet: number) => number,
 *   overhead: (x: number, z: number, feet: number) => number }}
 */
export function createSpiralWalk({ x: cx = 0, z: cz = 0, start, rise, turns, underpass = 1, slab = 0.42, open = 1, over = 2.6 }) {
  const head = rise * turns;
  // Where along a turn (0 to 1 from the stair's foot) the bearing of (x, z) lies.
  function along(x, z) {
    const f = (Math.atan2(z - cz, x - cx) - start) / TAU;
    return f - Math.floor(f);
  }
  // The tread under (x, z) on the turn nearest the feet: a ramp along the treads, level at the foot past the underpass.
  function floor(x, z, feet) {
    const f = along(x, z),
      n = Math.max(0, Math.round(feet / rise - f));
    if (n === 0 && f > underpass && feet < (f * rise) / 2) return 0;
    return Math.min(head, (n + f) * rise);
  }
  // The height over that tread to what is over it: the turn above, more over the level foot, the open head at the top.
  function overhead(x, z, feet) {
    const f = along(x, z),
      y = floor(x, z, feet),
      n = Math.round(y / rise - f);
    if (y >= head - 0.01 || (n >= turns - 1 && f > open)) return head + over - y;
    if (y === 0 && f > underpass) return f * rise - slab;
    return Math.min(rise - slab, head - 0.22 - y);
  }
  return { head, along, floor, overhead };
}
