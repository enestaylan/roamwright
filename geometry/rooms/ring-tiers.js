/**
 * Tiers of benches round an open floor, as in a council's chamber, a lecture hall or a small theatre: broad steps that rise away from the middle, a
 * bench on each from aisle to aisle, and a panelled back behind the highest.
 *
 * ```js
 * import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
 * import { ringTiers } from 'roamwright/geometry/rooms/ring-tiers.js';
 *
 * const room = startRoom('chamber', { x: 0, z: 0 }),
 *   heightAt = ringTiers(room, { radius: 3, open: 0.7, aisles: [Math.PI] }); // open to the east, its aisle from the west
 * heightAt(-4, 1); // how high the floor is there, for whoever walks on it
 * ```
 *
 * @level place
 * @need tiers of benches round a floor, for a council, a lecture or a play
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { wrapRadians } from '../../math/numbers/periodic.js';
import { createHash } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { furnish } from './furnish.js';
import { barRound, panel } from './room-frame.js';

const BENCH = { high: 0.48, back: 0.47, closed: true },
  FROM_EDGE = 0.32; // metres from a tier's outer edge to the middle of its bench

/**
 * Lays the tiers round the room's middle. Bearings are radians from +x towards +z.
 *
 * @param {object} room The room, as `startRoom` gives it.
 * @param {object} [told]
 * @param {number} [told.radius=3] The open floor's, metres.
 * @param {number} [told.count=3] How many tiers, each `deep` (0.95) and `high` (0.4) metres.
 * @param {number} [told.deep=0.95]
 * @param {number} [told.high=0.4]
 * @param {number} [told.open=0] How far either side of +x is left without tiers.
 * @param {number[]} [told.aisles=[]] Bearings of the ways cut through them at the floor's height, each `aisle` (0.22) radians to either side.
 * @param {number} [told.aisle=0.22]
 * @param {number} [told.segments=44] How many pieces a ring is made of.
 * @param {number} [told.wood=0x6e4c30] The steps' sRGB hex; `trim`, 0x4a2e1c, that of the back's stiles and cap.
 * @param {number} [told.trim=0x4a2e1c]
 * @param {object} [told.bench] What each bench takes of the thing `curvedBench`.
 * @param {(i: number, j: number, salt: number) => number} [told.hash] The world's seeded hash, for the steps' tones.
 * @returns {(x: number, z: number) => number} How high the tiers stand over a point of the room, 0 beside them.
 */
export function ringTiers(
  room,
  {
    radius = 3,
    count = 3,
    deep = 0.95,
    high = 0.4,
    open = 0,
    aisles = [],
    aisle = 0.22,
    segments = 44,
    wood = 0x6e4c30,
    trim = 0x4a2e1c,
    bench = {},
    hash = createHash(),
  } = {},
) {
  const step = TAU / segments,
    outer = radius + count * deep,
    middles = Array.from({ length: segments }, (_, i) => -Math.PI + (i + 0.5) * step),
    isBuilt = bearing => Math.abs(bearing) >= open && !aisles.some(way => Math.abs(wrapRadians(bearing - way)) < aisle),
    laid = (reach, bearing, y, wide, tall, thick, color) =>
      panel(room.B.wood, room, Math.cos(bearing) * reach, y, Math.sin(bearing) * reach, wide, tall, thick, color, bearing, 0),
    oak = C(wood);
  // the steps, and the benches' ends, which nobody walks through
  for (let tier = 1; tier <= count; tier++) {
    const edge = radius + tier * deep;
    middles.forEach((bearing, i) => {
      if (!isBuilt(bearing)) return;
      laid(
        edge - deep / 2,
        bearing,
        0,
        2 * edge * Math.sin(step / 2) + 0.02,
        tier * high,
        deep,
        dim(oak, 0.85 + 0.15 * hash(i, tier, 7801)),
      );
      barRound(room, Math.cos(bearing) * (edge - FROM_EDGE), Math.sin(bearing) * (edge - FROM_EDGE), FROM_EDGE);
    });
  }
  // a bench along each unbroken stretch
  const runs = [];
  for (const bearing of middles.filter(isBuilt)) {
    const [from, to, last = runs.at(-1)] = [bearing - step / 2, bearing + step / 2];
    if (last && from - last.to < 0.01) last.to = to;
    else runs.push({ from, to });
  }
  for (let tier = 1; tier <= count; tier++)
    for (const { from, to } of runs)
      furnish(room, 'curvedBench', {
        y: tier * high,
        yaw: -Math.PI / 2 - (from + to) / 2,
        radius: radius + tier * deep - FROM_EDGE,
        arc: to - from - 0.02,
        bars: false,
        ...BENCH,
        ...bench,
      });
  // the back of the highest, seen from the hall behind it: a stile at each joint under a moulded cap
  const pale = dim(C(trim), 1.3),
    top = count * high,
    behind = outer + 0.01;
  middles.forEach(bearing => {
    const [before, after] = [isBuilt(bearing - step), isBuilt(bearing)];
    if (before || after) laid(behind, bearing - step / 2, 0.1, 0.07, top - 0.2, 0.03, pale);
    if (after) laid(behind, bearing, top - 0.08, 2 * behind * Math.sin(step / 2) + 0.03, 0.08, 0.06, pale);
  });
  return (x, z) => {
    const reach = Math.hypot(x, z);
    if (reach <= radius || reach >= outer) return 0;
    const at = Math.min(segments - 1, Math.floor((Math.atan2(z, x) + Math.PI) / step));
    return isBuilt(middles[at]) ? (Math.floor((reach - radius) / deep) + 1) * high : 0;
  };
}
