/**
 * Where a loose stone may lie on uneven ground, and how: on a slope it leans with the ground and is sunk until no side of its foot
 * stands clear, and on a face too steep to hold it, or on the brow of a drop, it does not lie at all. Asked for while stones are being
 * strewn, before anything is built; stones already built are let down by `settleStones` (geometry/stones/stone-rest.js).
 *
 * ```js
 * const lie = { sink: 0, slopeX: 0, slopeZ: 0 };
 * if (seatStone(groundAt, { x: 4, z: 9, size: 0.6 }, lie)) into.box(4, groundAt(4, 9) - lie.sink, 9, 0.6, 0.4, 0.5, [0.4, 0.38, 0.35]);
 * ```
 *
 * @level part
 * @need whether a loose stone can lie at a place on a slope, and how deep and how far tilted
 * @module
 */

/** How loose stones lie, for {@link seatStone}. */
export const STONE_SEAT = Object.freeze({
  /** The steepest ground that holds a stone, as rise for a metre: a little over the slope rubble comes to rest at. */
  holds: 0.84,
  /** How much of a stone's lean is the ground's own: a stone lies a little flatter than its slope, its uphill side banked in. */
  leans: 0.85,
  /** Where round the stone its ground is asked for, a share of its size across. */
  reach: 0.55,
  /** The least metres off that is: the ground is drawn no finer, so a small stone stands on the slope about it. */
  least: 1.5,
  /** The most a stone is let down for a side that stands clear, a share of its size: past that it hangs over a drop. */
  deepest: 0.5,
  /** How much deeper a stone sits on a slope, a share of its size for a metre's rise in a metre. */
  banked: 0.22,
});

/**
 * How a stone lies on its ground.
 *
 * @param {(x: number, z: number) => number} groundAt - The ground's height at a point.
 * @param {{ x: number, z: number, size: number }} stone - Its middle and its size across, metres.
 * @param {{ sink: number, slopeX: number, slopeZ: number }} out - Written: metres to let it down from the ground at its middle, and the
 *   slope it leans with, as rise for a metre along each axis.
 * @param {typeof STONE_SEAT} [seat]
 * @returns {boolean} False where no stone can lie: `out` is not to be read then.
 */
export function seatStone(groundAt, { x, z, size }, out, seat = STONE_SEAT) {
  const reach = Math.max(seat.least, size * seat.reach),
    under = groundAt(x, z),
    east = groundAt(x + reach, z) - under,
    west = groundAt(x - reach, z) - under,
    south = groundAt(x, z + reach) - under,
    north = groundAt(x, z - reach) - under,
    slopeX = (east - west) / (2 * reach),
    slopeZ = (south - north) / (2 * reach),
    steep = Math.hypot(slopeX, slopeZ);
  // a side alone may be the edge of a drop the two sides' mean hides
  const drop = Math.max(-east, -west, -south, -north) / reach;
  if (!(steep <= seat.holds) || !(drop <= seat.holds * 1.25)) return false;
  // how far each side of its foot stands clear of the ground, the foot leaning with it, over the stone's own half width
  const half = (size * 0.5) / reach,
    alongX = slopeX * seat.leans * reach,
    alongZ = slopeZ * seat.leans * reach,
    clear = Math.max(0, alongX - east, -alongX - west, alongZ - south, -alongZ - north) * half;
  if (clear > size * seat.deepest) return false;
  out.sink = clear + steep * seat.banked * size;
  out.slopeX = slopeX * seat.leans;
  out.slopeZ = slopeZ * seat.leans;
  return true;
}
