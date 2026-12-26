/**
 * The tracks worn into the ground out of a town's gates by feet, hooves and carts (land-town-ground.js): a fan of them from a
 * point just out of the gate, or a gate's own, each leaving the way out along it where it says, as a path meets a road. Both
 * measure a place by how far `out` of the gate it lies and how far `across` the way out (positive to the left of it), and
 * wander each track a little by where the gate stands (`gu`, `gv` in its town's frame). Worker-safe.
 *
 * @level part
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';

/**
 * A track worn off a gate's way out: it leaves the way `from` metres out of the gate, bending away from it over about `bend`
 * metres (it meets the way along it, as a path meets a road) until it runs at `bearing` radians off straight out (positive to
 * the left of the way out, as a fan of tracks turns), and fades out `reach` metres from the gate.
 * @typedef {object} GateTrack
 * @property {number} bearing - Radians off straight out, once it has bent away.
 * @property {number} [from=0] - Metres out of the gate where it leaves the way.
 * @property {number} [bend=0] - Metres over which it bends away from the way.
 * @property {number} [reach] - Metres out of the gate where it has faded (the town ground's `trackReach`).
 */

// How far a place is off a track `off` metres to the side, 0..1: a band of trampled ground some paces wide, no narrower
// than a land bake's spacing.
const band = off => sstep(5.5, 2, off);
// How far a track wanders aside at `run` metres along it, the i-th of its gate's.
const wanderAt = (out, run, gu, gv, i) => 7 * Math.sin(out * 0.027 + gu * 0.11 + gv * 0.07 + i * 2.1) * sstep(10, 60, run);

/**
 * How far a place lies on one of a fan of tracks that leave a point 8 m out of a gate at the bearings `fan`, 0..1.
 * @param {number[]} fan - Radians off straight out of each track.
 * @param {number} out - Metres out of the gate along its way out.
 * @param {number} across - Metres across the way out, positive to its left.
 * @param {number} gu - Where the gate stands along its town's front, for the tracks' wandering.
 * @param {number} gv - And inland.
 * @param {number} reach - Metres out of the gate where the tracks have faded.
 * @returns {number}
 */
export function fanTracks(fan, out, across, gu, gv, reach) {
  if (out < 8 || out > reach) return 0;
  let on = 0;
  fan.forEach((bearing, i) => {
    on = Math.max(on, band(Math.abs(across - out * Math.tan(bearing) - wanderAt(out, out, gu, gv, i)) * Math.cos(bearing)));
  });
  return on * sstep(reach, reach * 0.55, out) * sstep(8, 22, out);
}

/**
 * How far a place lies on one of a gate's own tracks, 0..1: each leaves the way where it says, level with it there and
 * bending off to its bearing, so that it meets the way along it rather than at an angle.
 * @param {GateTrack[]} tracks - The gate's tracks.
 * @param {number} out - Metres out of the gate along its way out.
 * @param {number} across - Metres across the way out, positive to its left.
 * @param {number} gu - Where the gate stands along its town's front, for the tracks' wandering.
 * @param {number} gv - And inland.
 * @param {number} reach - Metres out of the gate where a track that does not say has faded.
 * @returns {number}
 */
export function ownTracks(tracks, out, across, gu, gv, reach) {
  let on = 0;
  tracks.forEach(({ bearing, from = 0, bend = 0, reach: end = reach }, i) => {
    const run = out - from;
    if (run < 0 || out > end) return;
    const away = (Math.tan(bearing) * run * run) / (run + bend || 1),
      off = Math.abs(across - away - wanderAt(out, run, gu, gv, i)) * Math.cos(bearing),
      fade = sstep(end, from + (end - from) * 0.55, out) * sstep(from + 4, from + 16, out);
    on = Math.max(on, band(off) * fade);
  });
  return on;
}
