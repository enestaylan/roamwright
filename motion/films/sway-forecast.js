/**
 * How far what somebody does moves their trunk and arms off the pose they are in: an act (a bow, a reach down, a start back) or a blow, for
 * scene-forecast.js and whoever lays it over a body's shape (pose-shapes.js).
 * Metres at full size and radians.
 *
 * @level world
 * @module
 */
import { HAS_LEFT, HAS_RIGHT } from '../people/figure-act-moments.js';
import { BEND, FL, FR, LA, LEAN, LY, LZ, RA, RY, RZ, SHIFT, SINK, TWIST } from '../people/gesture-parts.js';

// The arms' parts of an act, each how far the upper arm swings, goes out and turns, how far the elbow bends, and how far the act has the arm.
const RIGHT_ARM = [RA, RZ, RY, FR, HAS_RIGHT],
  LEFT_ARM = [LA, LZ, LY, FL, HAS_LEFT],
  TRUNK_PARTS = 5;
/**
 * How many numbers a sway is kept in: how far the body leans from its feet and bends at its hips, sinks, goes ahead and turns, then the
 * right arm's and the left arm's.
 */
export const SWAY_PARTS = TRUNK_PARTS + RIGHT_ARM.length + LEFT_ARM.length;
const FELT = 0.02; // a sway less than this in every part is none

/**
 * Writes what an act and a blow under way make of a body into `out` from `o` on.
 * @param {ArrayLike<number> | null} act - The act's parts now, as `actOf` gives them (figure-acts.js).
 * @param {{ w: number, lean: number, sink: number, shift: number, tw: number } | null | undefined} blow - A fight's record of it
 *   (melee-state.js), felt as far as its `w` says.
 * @param {Float32Array} out
 * @param {number} [o=0]
 */
export function keepSway(act, blow, out, o = 0) {
  const felt = blow?.w || 0;
  out[o] = (act?.[LEAN] ?? 0) + felt * (blow?.lean || 0);
  out[o + 1] = act?.[BEND] ?? 0;
  out[o + 2] = (act?.[SINK] ?? 0) + felt * (blow?.sink || 0);
  out[o + 3] = (act?.[SHIFT] ?? 0) + felt * (blow?.shift || 0);
  out[o + 4] = (act?.[TWIST] ?? 0) + felt * (blow?.tw || 0);
  let k = o + TRUNK_PARTS;
  for (const arm of [RIGHT_ARM, LEFT_ARM]) for (const part of arm) out[k++] = act?.[part] ?? 0;
}

/**
 * The sway kept from `before` to `after` of the way `u` between them.
 * @param {Float32Array} kept
 * @param {number} before
 * @param {number} after
 * @param {number} u - 0 to 1.
 * @returns {{ lean: number, bend: number, sink: number, shift: number, twist: number, right: number[], left: number[] } | null} `right`
 *   and `left` are the arms': radians the upper arm swings, goes out and turns and the elbow bends, and the share of the arm the act has.
 *   Null when there is nothing worth seeing.
 */
export function swayAt(kept, before, after, u) {
  const part = k => kept[before + k] + (kept[after + k] - kept[before + k]) * u,
    armFrom = k => LEFT_ARM.map((_, i) => part(k + i)),
    sway = { lean: part(0), bend: part(1), sink: part(2), shift: part(3), twist: part(4) },
    right = armFrom(TRUNK_PARTS),
    left = armFrom(TRUNK_PARTS + RIGHT_ARM.length);
  return [...Object.values(sway), right[4], left[4]].some(v => Math.abs(v) > FELT) ? { ...sway, right, left } : null;
}
