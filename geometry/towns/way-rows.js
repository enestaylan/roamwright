/**
 * Staggered lines of fittings, runs of hedge and gate furniture on measured street lines. Use furnishWays for loosely spaced street furniture that follows a flared kerb.
 *
 * ```js
 * import { staggeredFittings, hedgeRows, gateOnWay } from 'roamwright/geometry/towns/way-rows.js';
 * const street={line:[[0,0],[120,0]],width:7};
 * const seats=staggeredFittings(street,[{every:35,back:1,what:{kind:'bench'},beside:{kind:'bin'}}]);
 * const shrubs=hedgeRows([street],{back:2});
 * const gate=gateOnWay(street,{at:-15,booms:true});
 * ```
 *
 * @level place
 * @need benches with bins, alternating lamps, clipped hedges and a guarded gate along a street
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { kerbPlaces } from '../ground/kerb-rows.js';

const toRoad = ({ yaw, side }) => yaw + (side > 0 ? Math.PI : 0);

/**
 * @param {{line:number[][],width:number}} street Way to follow.
 * @param {{every:number,back:number,from?:number,what:object,beside?:object,offset?:number,stride?:number}[]} rows A fitting (what) every so many metres per side. Optional second fitting (beside) a given offset along the kerb every stride sites.
 * @param {object} [options] Clearances as for kerbPlaces.
 * @param {number} [options.phase=0] Which corner of the four-site pattern starts a row.
 * @param {object[]} [options.others] Ways to avoid.
 * @param {number} [options.clear=0] Metres to clear beyond their edges.
 * @param {Function} [options.isOpen] Whether a place is free.
 * @returns {object[]} One row at a time for buildFitting, facing the road.
 */
export function staggeredFittings(street, rows, { phase = 0, others, clear, isOpen } = {}) {
  const fittings = [];
  for (const { every, back, from, what, beside, offset = 1.7, stride = 2 } of rows) {
    let index = phase,
      count = 0;
    const paired = [];
    for (const site of kerbPlaces(street, { back, every: every / 2, from, others, clear, isOpen })) {
      const corner = index++ % 4;
      if (corner !== 0 && corner !== 3) continue;
      const { x, z, yaw } = site;
      fittings.push({ ...what, x, z, yaw: toRoad(site) });
      if (beside && count++ % stride === 0)
        paired.push({ ...beside, x: x + offset * Math.cos(yaw), z: z - offset * Math.sin(yaw), yaw: toRoad(site) });
    }
    fittings.push(...paired);
  }
  return fittings;
}

/**
 * @param {{line:number[][],width:number}[]} ways Centre lines.
 * @param {object} [options]
 * @param {number} [options.seed=1] Variation between stretches.
 * @param {number} [options.first=0] Index of the first way for a second group.
 * @param {number} [options.every=2.15] Length of a clipped section.
 * @param {number} [options.back=2.4] Metres outside the kerb.
 * @param {number[]} [options.size] Range of hedge scales.
 * @param {number} [options.bare=0.3] Fraction of long runs without planting.
 * @param {number} [options.run=38] Length over which height and cover stay the same.
 * @param {number} [options.gap=13] Length of breaks at drives.
 * @param {number} [options.open=0.12] Fraction left open for drives.
 * @param {Function} [options.planted] Which ways have hedges.
 * @param {object[]} [options.others] Ways to keep clear, by default the given ways.
 * @param {number} [options.clear=0] Metres beyond their edges.
 * @param {Function} [options.isOpen] Room for planting.
 * @returns {object[]} Sections with x,z, turn, size and shade from zero to one.
 */
export function hedgeRows(
  ways,
  {
    seed = 1,
    first = 0,
    every = 2.15,
    back = 2.4,
    size = [0.95, 1.25],
    bare = 0.3,
    run = 38,
    gap = 13,
    open = 0.12,
    planted = () => true,
    others = ways,
    clear,
    isOpen,
  } = {},
) {
  if (!(run > 0 && gap > 0)) throw new RangeError('Hedges need positive run and gap lengths');
  const chance = createHash(seed),
    [low, high] = size,
    hedges = [];
  ways.forEach((way, i) => {
    if (!planted(way)) return;
    const number = i + first;
    for (const { x, z, side, yaw, at } of kerbPlaces(way, { back, every, others, clear, isOpen })) {
      const section = Math.floor(at / run);
      if (chance(section, number, side) < bare || chance(Math.floor(at / gap), number, side + 5) < open) continue;
      hedges.push({ x, z, turn: yaw, size: low + (high - low) * chance(section, number, side + 9), shade: chance(x, z, 3) });
    }
  });
  return hedges;
}

/**
 * @param {{line:number[][],width:number}} street Approach to the gate.
 * @param {object} [options]
 * @param {number} [options.at=0] Metres from the start, negative to approach from the far end.
 * @param {number} [options.hut=1] Hut side looking in, right 1 or left -1.
 * @param {boolean} [options.booms=false] Barriers across both lanes.
 * @param {object} [options.wall] nameWall fitting with side, text and optional badge.
 * @param {number} [options.walk=1.7] Pavement width in metres.
 * @param {number} [options.hutBack=0.7] Hut setback behind pavement.
 * @param {number} [options.hutAlong=2.6] Hut distance beyond gate.
 * @param {number} [options.wallBack=0.9] Wall setback behind pavement.
 * @param {number} [options.boomBack=0.3] Barrier base distance behind kerb.
 * @param {number} [options.boomGap=0.35] Distance taken off half the road width for a barrier arm.
 * @param {number} [options.lift=1.2] Angle of raised arm in radians.
 * @returns {object[]} The hut, optional booms and name wall for buildFitting.
 */
export function gateOnWay(
  { line, width },
  {
    at = 0,
    hut = 1,
    booms = false,
    wall,
    walk = 1.7,
    hutBack = 0.7,
    hutAlong = 2.6,
    wallBack = 0.9,
    boomBack = 0.3,
    boomGap = 0.35,
    lift = 1.2,
  } = {},
) {
  const points = line.filter(([x, z], i) => !i || line[i - 1][0] !== x || line[i - 1][1] !== z);
  if (points.length < 2) throw new RangeError('A gate needs a street with distinct points');
  const ordered = at < 0 ? points.reverse() : points;
  let left = Math.abs(at),
    i = 1;
  const longOf = k => Math.hypot(ordered[k][0] - ordered[k - 1][0], ordered[k][1] - ordered[k - 1][1]);
  while (i < ordered.length - 1 && left > longOf(i)) left -= longOf(i++);
  const [[ax, az], [bx, bz]] = [ordered[i - 1], ordered[i]],
    [ux, uz] = [(bx - ax) / longOf(i), (bz - az) / longOf(i)],
    beside = (side, out, on = 0) => ({ x: ax + ux * (left + on) - uz * side * out, z: az + uz * (left + on) + ux * side * out }),
    inward = side => Math.atan2(-uz, ux) + (side > 0 ? Math.PI : 0);
  return [
    { kind: 'porterHut', ...beside(hut, width / 2 + walk + hutBack, hutAlong), yaw: inward(hut) },
    ...(booms ? [-1, 1] : []).map(side => ({
      kind: 'boom',
      long: width / 2 - boomGap,
      open: side === hut ? 0 : lift,
      ...beside(side, width / 2 + boomBack),
      yaw: Math.atan2(side * ux, side * uz),
    })),
    ...(wall ? [{ kind: 'nameWall', ...wall, ...beside(wall.side, width / 2 + walk + wallBack), yaw: inward(wall.side) }] : []),
  ];
}
