/**
 * How a square rig is trimmed: how far her yards are braced round for the wind she has, where a point of a yard or of the sail under
 * it lies then, and which way that sail bellies. Used by the rig (ship-rig.js) and by whoever stands on a yard. Bow to -z, metres.
 *
 * ```js
 * const spec = { ...SHIP_PRESETS.cog, brace: braceFor(0, { x: 1, z: -1 }) }; // the wind over her port quarter
 * ```
 *
 * @level part
 * @need yards braced round to the wind, as a crew would trim them
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { createHash } from '../../math/numbers/random.js';

const QUARTERING = 0.3, // radians her yards are braced round where nothing is said: a fair wind over her port quarter
  SHARPEST = 0.62, // the furthest they come round before the lee yardarm fouls the shrouds
  TWIST = 0.07, // how much squarer each yard is braced than the one under it: the wind aloft blows from further aft
  WRECKED = Object.freeze({ brace: 0.42, tilt: 0.1 }), // how far the yards of a ship in rags hang out of true, either way
  WAYS = createHash(271);

/**
 * How far to brace her yards round for a wind.
 *
 * @param {number} heading - Which way she heads, radians: the turn about y of a ship whose bow is to -z.
 * @param {{ x: number, z: number }} wind - The way it blows, of any length.
 * @returns {number} A spec's `brace`, radians: above 0 with the starboard yardarms hauled aft, for a wind over her port side.
 */
export function braceFor(heading, { x, z }) {
  const c = Math.cos(heading),
    s = Math.sin(heading),
    aside = c * x - s * z,
    ahead = -(s * x + c * z);
  // a sail does best halfway between the wind's way and the ship's
  return clamp(Math.atan2(aside, ahead) / 2, -SHARPEST, SHARPEST);
}

/**
 * Where a point of a yard lies, braced round its mast. A spec's `brace` turns every yard; those of a ship in rags (`spec.rags`), with
 * nobody left to trim them, each hang their own way.
 *
 * @param {object} spec - The vessel.
 * @param {{ z: number }} mast - One of her square-rigged masts.
 * @param {number} [tier=0] - Which yard of it, from the lowest.
 * @returns {{ way: number, place: (across: number, y: number, ahead?: number) => number[] }} `way` is the way her sail bellies there,
 *   radians from ahead toward starboard; place(across, y, ahead) the point [x, y, z] so far to starboard along the yard, at that
 *   height and so far before the mast's middle.
 */
export function yardTrim(spec, mast, tier = 0) {
  const adrift = salt => (spec.rags ? WAYS(Math.round(mast.z * 3), tier, salt) * 2 - 1 : 0),
    brace = spec.brace ?? (spec.rags ? WRECKED.brace * adrift(1) : QUARTERING),
    way = Math.sign(brace) * Math.max(0, Math.abs(brace) - TWIST * tier),
    tilt = WRECKED.tilt * adrift(2),
    c = Math.cos(way),
    s = Math.sin(way);
  return {
    way,
    place: (across, y, ahead = 0) => [across * c + ahead * s, y + across * tilt, mast.z + across * s - ahead * c],
  };
}
