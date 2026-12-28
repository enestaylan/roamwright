/**
 * The ground under a walker's feet: its height kept from frame to frame, and the treads of the stair it is on.
 *
 * @level part
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';

const GROUND_KEPT = 0.04, // metres a foot's spot may move before the ground under it is looked up again
  GROUND_SHIFT = 0.002, // metres the body's own ground may shift (a heaving deck, a lift) before all four spots look up again
  PAST_EDGE = 0.045, // metres an ankle is set down past a step's edge, and toes short of one: a stride is not foreseen to the centimetre
  SHORT_OF_EDGE = 0.02,
  EDGE_HALVINGS = 4, // times the ground under a foot is halved to find a step's edge: to about a centimetre
  GROUND_FRESH = 30; // and lookups it is kept for at most, so that a floor raised under someone standing still is found

/**
 * @param {object} options
 * @param {{ stairSlope: number, treadRange: [number, number], stairMemory: number, groundResponse: number[],
 *   edgePace: [number, number], edgeSlope: number, toes: number }} options.foot - The rig's feet.
 * @param {(x: number, z: number) => number} options.ground - The surface's height (metres) at (x, z).
 * @returns {{ footLevel: function(number, number, number, number, number): number, groundUnder: function(object, number, number, number): number, clearOfEdge: function(object, number, number, number, number): number,
 *   treadStep: function(object, number, number): number,
 *   stairSeen: function(object, number): void }}
 */
export function createFootGround({ foot, ground }) {
  // The ground at (x, z) under foot k (0 left, 1 right; 2 and 3 under their toes) of actor a, looked up again only once the foot
  // has moved, the deck under the actor has shifted, or now and then: a planted or standing foot keeps its height on still ground
  // without garbage, while tracking a rolling or heaving deck on every frame (a.footGround: x, z, y and lookups since for each of
  // the four spots, plus slot 16 holding the actor's own ground height at the last refresh). A foot in soft ground (a.sinkIn,
  // metres: snow, mud) treads that far under its surface, so that the legs go down into it rather than walking on top.
  function groundUnder(actor, k, x, z) {
    const kept = actor.footGround || (actor.footGround = new Float64Array(17).fill(NaN)),
      i = k * 4;
    if (k === 0 && !(Math.abs(actor.y - kept[16]) <= GROUND_SHIFT)) {
      kept[3] = kept[7] = kept[11] = kept[15] = GROUND_FRESH;
      kept[16] = actor.y;
    }
    if (!(Math.abs(x - kept[i]) <= GROUND_KEPT && Math.abs(z - kept[i + 1]) <= GROUND_KEPT && kept[i + 3] < GROUND_FRESH)) {
      kept[i] = x;
      kept[i + 1] = z;
      kept[i + 2] = ground(x, z) - (actor.sinkIn || 0);
      kept[i + 3] = 0;
    }
    kept[i + 3]++;
    return kept[i + 2];
  }
  // A step's length on a stair: one tread, as far as actor a is on one (kept with the feet: how far on a stair, its tread in
  // metres, and the seconds since an edge of it was seen); `len` otherwise, the walk's own, which a stair's is never longer than.
  function treadStep(actor, len, h) {
    const feet = actor.feet;
    return feet && feet[13] > 0.01 ? lerp(len, Math.min(len, feet[14] / h), feet[13]) : len;
  }
  // Notes a step's edge of `riser` metres seen under a foot: on a climb or a descent it is a stair's, whose tread is the riser
  // over the slope walked.
  function stairSeen(actor, riser) {
    const steep = Math.abs(actor.slope),
      feet = actor.feet;
    if (steep < foot.stairSlope) return;
    feet[14] += (clamp(riser / steep, foot.treadRange[0], foot.treadRange[1]) - feet[14]) * 0.25;
    feet[15] = foot.stairMemory;
  }
  // The ground a foot goes by, from what it was: over an edge no faster than a body falls or climbs (foot.edgePace, metres a
  // second), or than a slope of one and a half takes someone going `pace` over it.
  function footLevel(was, now, air, dt, pace) {
    if (Number.isNaN(was)) return now;
    const slope = 1.5 * pace,
      step = (now - was) * Math.min(1, dt * foot.groundResponse[air < 0.004 ? 0 : 1]);
    return was + clamp(step, -dt * Math.max(slope, foot.edgePace[0]), dt * Math.max(slope, foot.edgePace[1]));
  }
  // How far on (metres; less is back) a foot about to come down at (x, z), its toes the way (sin, cos), is to be set for them not to
  // go through the riser of a stair or a kerb: up onto the next tread when its edge is under the ankle's half of the foot, or
  // short of the edge.
  function offRiser(x, z, sin, cos, h) {
    const reach = foot.toes * h,
      level = ground(x, z),
      rise = ground(x + sin * reach, z + cos * reach) - level;
    if (rise < reach * foot.edgeSlope) return 0;
    let below = 0,
      above = reach;
    for (let k = 0; k < EDGE_HALVINGS; k++) {
      const at = (below + above) / 2;
      if (ground(x + sin * at, z + cos * at) - level > rise / 2) above = at;
      else below = at;
    }
    return above < reach / 2 ? above + PAST_EDGE : below - reach - SHORT_OF_EDGE;
  }
  // How far on foot i of actor a, about to come down `on` metres ahead of the body, is to be set to be clear of a step's edge, in the
  // figure's own units. mirror: 1, or -1 for one whose left and right are changed over.
  function clearOfEdge(actor, i, on, mirror, size) {
    const feet = actor.feet,
      sin = Math.sin(actor.yaw),
      cos = Math.cos(actor.yaw),
      out = mirror * (i ? actor.lx + feet[19] : feet[18] - actor.lx) * size;
    return offRiser(actor.x + sin * on + cos * out, actor.z + cos * on - sin * out, sin, cos, size) / size;
  }
  return { clearOfEdge, footLevel, groundUnder, stairSeen, treadStep };
}
