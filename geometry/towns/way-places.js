/**
 * Places beside roads and paths, for what stands there one by one: the nearest spot of any way, a spot behind its kerb that looks at whoever passes, and the nearest free one round a place a
 * map or a photograph gives only roughly. Rows that go on along a way are set out by `furnishWays` (furnished-ways.js). Worker-safe.
 *
 * ```js
 * import { besideWay, roomNear } from 'roamwright/geometry/towns/way-places.js';
 *
 * const ways = [{ line: [[0, 0], [80, 0]], width: 7 }],
 *   stop = besideWay(ways, [30, 9], { back: 3 }), // 3 m behind the kerb, looking at the road
 *   [x, z] = roomNear([50, 2], (px, pz) => Math.abs(pz) > 4); // the nearest place off the road
 * ```
 *
 * @level part
 * @need a bus shelter or a sign behind the kerb of the nearest road, the nearest spot on a road, room for something near a place
 * @module
 */

const FLARE = 5, // metres past its own edge within which a road's kerb is looked for
  STEP = 0.1; // by which it is

/**
 * The nearest place on any of these ways.
 *
 * @param {{ line: number[][], width?: number }[]} ways @param {number[]} place `[x, z]`, metres. @param {number} [reach=6] Farther from a way's middle than so many metres none is found.
 * @returns {{ x: number, z: number, way: number[], over: number[], half: number, away: number, road: object } | null} The place on the middle of the way, `way` how it runs there and `over` to the
 *   right of that, one long; `half` its breadth, how far `away` it is, and the way itself as `road`.
 */
export function nearestOnWays(ways, [x, z], reach = 6) {
  let best = null;
  for (const road of ways)
    road.line.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = road.line[i],
        long = Math.hypot(bx - ax, bz - az) || 1,
        [ux, uz] = [(bx - ax) / long, (bz - az) / long],
        along = Math.max(0, Math.min(long, (x - ax) * ux + (z - az) * uz)),
        [px, pz] = [ax + ux * along, az + uz * along],
        away = Math.hypot(x - px, z - pz);
      if (away < reach && (!best || away < best.away))
        best = { away, x: px, z: pz, way: [ux, uz], over: [-uz, ux], half: (road.width ?? 6) / 2, road };
    });
  return best;
}

/**
 * A place behind the kerb of the nearest way, on the side a given place lies on.
 *
 * @param {{ line: number[][], width?: number }[]} ways @param {number[]} place `[x, z]`, metres.
 * @param {object} [o]
 * @param {number} [o.back=0.5] Metres behind the kerb.
 * @param {number} [o.reach=14] How far off the way may be, metres.
 * @param {((x: number, z: number) => boolean) | null} [o.isOnRoad] Whether a place is driven on: the kerb is then looked for; else the way is as broad as it says.
 * @returns {{ x: number, z: number, ax: number, az: number } | null} As `buildFitting` takes it, looking at the way; null where there is none, or no kerb.
 */
export function besideWay(ways, place, { back = 0.5, reach = 14, isOnRoad = null } = {}) {
  const here = nearestOnWays(ways, place, reach);
  if (!here) return null;
  const hand = (place[0] - here.x) * here.over[0] + (place[1] - here.z) * here.over[1] < 0 ? -1 : 1,
    out = [here.over[0] * hand, here.over[1] * hand];
  let off = here.half;
  if (isOnRoad) {
    off -= 0.5;
    while (off < here.half + FLARE && isOnRoad(here.x + out[0] * off, here.z + out[1] * off)) off += STEP;
    if (off >= here.half + FLARE) return null;
  }
  return { x: here.x + out[0] * (off + back), z: here.z + out[1] * (off + back), ax: -out[1], az: out[0] };
}

/**
 * The nearest place where something may stand, ring by ring round one.
 *
 * @param {number[]} place `[x, z]`, metres. @param {(x: number, z: number) => boolean} isRoom Whether it may stand there. @param {number} [reach=7] How far off at most, metres.
 * @returns {number[] | null} `[x, z]`, or null where there is no room.
 */
export function roomNear([x, z], isRoom, reach = 7) {
  for (let r = 0; r <= reach; r += 0.5) {
    const count = Math.max(1, Math.round(r * 8));
    for (let k = 0; k < count; k++) {
      const turn = (k / count) * Math.PI * 2,
        at = [x + Math.cos(turn) * r, z + Math.sin(turn) * r];
      if (isRoom(...at)) return at;
    }
  }
  return null;
}
