/**
 * What rounds a junction: roads laid across one another meet in sharp corners, and here each corner gets the sweep a kerb has. Where the land between two roads runs
 * out in a point, its nose is cut back to a round one. The islands that the lanes leave between them are found too, to be paved. Worker-safe.
 *
 * ```js
 * import { junctionKerbs, trafficIslands } from 'roamwright/geometry/ground/junction-kerbs.js';
 *
 * const roads = [{ width: 7, line: [[-60, 0], [60, 0]] }, { width: 6, line: [[0, 60], [0, 0]] }, { width: 4.8, line: [[0, 40], [2, 22], [14, 7], [34, 0]] }];
 * const box = { x0: -70, z0: -70, size: 140 },
 *   asphalt = { surface: 'asphalt', rise: -0.13, group: 'road', edge: { width: 0.18, surface: 'granite' } };
 * const areas = [
 *   ...trafficIslands(roads, box).map(({ points }) => ({ points, surface: 'flags' })), // first the paving: the roads cut it off at their kerbs
 *   ...junctionKerbs(roads, box).map(({ points }) => ({ ...asphalt, points })),
 *   ...roads.map(road => ({ ...asphalt, ...road })),
 * ];
 * ```
 *
 * @level part
 * @need the rounded kerbs of a road junction, its slip lanes and traffic islands
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { traceZero } from './outline-measure.js';

const UNDER = 0.35, // metres an outline reaches under the roads beside it
  FOUND = 0.15, // metres from both kerbs at which a corner is looked for
  STRAIGHT = 0.2, // radians: two kerbs that differ less run on as one
  MARGIN = 8; // metres beyond the land looked at in which a road's middle still counts

/**
 * One road of a junction, as it is laid.
 * @typedef {object} JunctionRoad
 * @property {number[][]} line Its middle, `[x, z]` metres. One point alone is a round place, as the open middle of a crossroads.
 * @property {number} width Metres from kerb to kerb.
 */

/**
 * The square that is looked over.
 * @typedef {object} JunctionBox
 * @property {number} x0 Its least x, metres.
 * @property {number} z0 Its least z, metres.
 * @property {number} size Metres along each side.
 */

/**
 * One rounded corner, paved from the kerb's sweep to where the two roads meet.
 * @typedef {object} JunctionCorner
 * @property {number[][]} points The outline to pave. It reaches a little under both roads: give it their surface and their `group`, and no seam shows.
 * @property {number[][]} kerb The sweep alone, from one kerb to the other: for a line painted beside it, move its points away from the middle.
 * @property {number} x The middle of the sweep, on the land.
 * @property {number} z
 * @property {number} radius Metres of the sweep.
 * @property {number[]} ahead One unit long: from the middle to the tip that was cut off, so against the traffic at the nose of an island.
 * @property {boolean} isNose Whether the land behind is too narrow for a wide sweep: an island or a strip between two carriageways.
 */

/**
 * One island, enclosed by lanes on every side.
 * @typedef {object} TrafficIsland
 * @property {number[][]} points Its outline, reaching under the kerbs. Lay it before the roads.
 * @property {number} x Its innermost place.
 * @property {number} z
 * @property {number} depth Metres from there to the nearest kerb.
 */

// The stretches of a road that can matter to the box, as numbers in a row: ax, az, dx, dz and one over the square of their length.
function stretchesOf({ line, width }, { x0, z0, size }, reach = 0) {
  const over = MARGIN + reach + width / 2;
  const rows = line.length === 1 ? [...line[0], 0, 0, 0] : [];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1],
      [bx, bz] = line[i];
    if (Math.max(ax, bx) < x0 - over || Math.min(ax, bx) > x0 + size + over) continue;
    if (Math.max(az, bz) < z0 - over || Math.min(az, bz) > z0 + size + over) continue;
    const dx = bx - ax,
      dz = bz - az;
    if (dx || dz) rows.push(ax, az, dx, dz, 1 / (dx * dx + dz * dz));
  }
  return { rows, half: width / 2 };
}

// How far a place is from a road's kerb, less than nothing on the road, and the way straight off it.
function offRoad({ rows, half }, x, z) {
  let least = Infinity,
    ox = 0,
    oz = 0;
  for (let i = 0; i < rows.length; i += 5) {
    const px = x - rows[i],
      pz = z - rows[i + 1],
      share = clamp((px * rows[i + 2] + pz * rows[i + 3]) * rows[i + 4], 0, 1),
      qx = px - rows[i + 2] * share,
      qz = pz - rows[i + 3] * share,
      square = qx * qx + qz * qz;
    if (square < least) {
      least = square;
      ox = qx;
      oz = qz;
    }
  }
  const away = Math.sqrt(least) || 1e-9;
  return { off: away - half, ox: ox / away, oz: oz / away };
}

const landAt = (roads, x, z, but) =>
  roads.reduce((least, road) => (but?.includes(road) ? least : Math.min(least, offRoad(road, x, z).off)), Infinity);

// The place near `from` that lies `level` metres off both roads, or null where there is none.
function placeOff(a, b, level, from) {
  let { x, z } = from;
  for (let i = 0; i < 60; i++) {
    const p = offRoad(a, x, z),
      q = offRoad(b, x, z),
      e = level - p.off,
      f = level - q.off;
    if (Math.abs(e) + Math.abs(f) < 1e-3) return { x, z, p, q, level };
    const turn = p.ox * q.oz - p.oz * q.ox;
    if (Math.abs(turn) < 0.01) return null;
    const mx = (e * q.oz - f * p.oz) / turn,
      mz = (f * p.ox - e * q.ox) / turn,
      ease = Math.min(i < 20 ? 1 : 0.5, 2 / Math.hypot(mx, mz));
    x += mx * ease;
    z += mz * ease;
  }
  return null;
}

// Where the kerbs of two roads meet, looked for along both sides of each.
function meetings(roads, { x0, z0, size }) {
  const found = [];
  for (const a of roads)
    for (const side of [-1, 1]) {
      let last = null;
      for (let i = 0; i < a.rows.length; i += 5) {
        const [ax, az, dx, dz] = a.rows.slice(i, i + 4),
          long = Math.hypot(dx, dz);
        if (!long) continue; // the roads round it find its corners
        const steps = Math.ceil(long / 0.5),
          reach = (side * (a.half + FOUND)) / long;
        for (let k = 0; k <= steps; k++) {
          const x = ax + (dx * k) / steps - dz * reach,
            z = az + (dz * k) / steps + dx * reach;
          let nearest = null,
            off = Infinity;
          for (const b of roads) {
            if (b === a) continue;
            const there = offRoad(b, x, z).off;
            if (there < off) [off, nearest] = [there, b];
          }
          const now = { x, z, isOpen: off > FOUND, nearest };
          if (last && last.isOpen !== now.isOpen) {
            const [open, shut] = now.isOpen ? [now, last] : [last, now],
              place = placeOff(a, shut.nearest, FOUND, open);
            if (
              place &&
              Math.hypot(place.x - x, place.z - z) < 6 &&
              Math.min(place.x - x0, place.z - z0, x0 + size - place.x, z0 + size - place.z) > 0 &&
              landAt(roads, place.x, place.z, [a, shut.nearest]) > FOUND - 0.02 &&
              !found.some(other => Math.hypot(other.x - place.x, other.z - place.z) < 0.3)
            )
              found.push({ ...place, a, b: shut.nearest });
          }
          last = now;
        }
      }
    }
  return found;
}

/**
 * @param {JunctionRoad[]} roads Every road and lane of the junction. One that joins another ends on its middle line.
 * @param {JunctionBox} box Only the corners in here are rounded.
 * @param {object} [options]
 * @param {number} [options.corner=8] Metres of the sweep at a square corner of open land. A sharper corner has a smaller one, so that no more than this of either kerb is lost.
 * @param {number} [options.nose=0.6] Metres of the sweep at the tips of islands and medians, less where they are too narrow for it.
 * @param {number} [options.open=corner] Metres from the kerbs that a piece of land reaches somewhere if it is to have the wide sweeps. Ask for more where islands are large.
 * @returns {JunctionCorner[]}
 */
export function junctionKerbs(roads, box, { corner = 8, nose = 0.6, open = corner } = {}) {
  const laid = roads.map(road => stretchesOf(road, box, 2 * Math.max(corner, open))).filter(({ rows }) => rows.length);
  return meetings(laid, box).flatMap(first => {
    const { a: one, b: other, p, q } = first,
      between = Math.acos(clamp(p.ox * q.ox + p.oz * q.oz, -1, 1));
    if (between < STRAIGHT) return [];
    // Down to the tip. Two roads that only come close have none.
    const tip = placeOff(one, other, 0, first);
    if (!tip) return [];
    // Up between the two kerbs, as far as a wide sweep needs: another road in the way or a far kerb means a narrow piece of land.
    const levels = [first];
    let isNose = false;
    while (levels.at(-1).level < open && !isNose) {
      const last = levels.at(-1),
        level = Math.min(open, last.level + 0.15 + last.level * 0.12),
        next = placeOff(one, other, level, last);
      if (!next || landAt(laid, next.x, next.z, [one, other]) < level - 0.02) isNose = true;
      else levels.push(next);
    }
    const wide = levels.at(-1).level,
      radius = isNose ? Math.min(nose, 0.9 * wide) : clamp(corner / Math.tan(between / 2), Math.min(nose, corner), corner),
      below = levels.filter(({ level }) => level < radius - 0.02),
      middle = placeOff(one, other, radius, below.at(-1) ?? first);
    if (!middle) return [];
    const from = Math.atan2(-middle.p.oz, -middle.p.ox),
      turn = Math.atan2(Math.sin(Math.atan2(-middle.q.oz, -middle.q.ox) - from), Math.cos(Math.atan2(-middle.q.oz, -middle.q.ox) - from)),
      steps = Math.max(4, Math.ceil(Math.abs(turn) * Math.max(3, radius / 0.6))),
      sweep = Array.from({ length: steps + 1 }, (_, i) => {
        const angle = from + (turn * i) / steps;
        return [middle.x + Math.cos(angle) * radius, middle.z + Math.sin(angle) * radius];
      }),
      foot = ({ x, z, level }, { ox, oz }) => [x - ox * (level + UNDER), z - oz * (level + UNDER)],
      down = [middle, ...below.reverse(), tip],
      long = Math.hypot(tip.x - middle.x, tip.z - middle.z) || 1,
      ahead = [(tip.x - middle.x) / long, (tip.z - middle.z) / long];
    return [
      {
        points: [...sweep, ...down.map(place => foot(place, place.q)), ...down.reverse().map(place => foot(place, place.p))],
        kerb: sweep,
        ...{ x: middle.x, z: middle.z, radius, ahead, isNose },
      },
    ];
  });
}

/**
 * @param {JunctionRoad[]} roads Every road and lane of the junction.
 * @param {JunctionBox} box Islands are found where they lie in here whole.
 * @param {number} [step=1] Metres between the places that are looked at. A thinner island can be missed.
 * @returns {TrafficIsland[]} Large pieces of land inside a loop of roads are among them: tell them by their `depth`.
 */
export function trafficIslands(roads, box, step = 1) {
  const laid = roads.map(road => stretchesOf(road, box)).filter(({ rows }) => rows.length),
    land = (x, z) => landAt(laid, x, z);
  return traceZero((x, z) => land(x, z) + UNDER, box, step).flatMap(({ points, closed }) => {
    if (!closed || points.length < 4) return [];
    const xs = points.map(([x]) => x),
      zs = points.map(([, z]) => z),
      [left, right, top, foot] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
      // a thin island is looked over closely, a wide one no more often
      pace = Math.max(step / 2, Math.min(right - left, foot - top) / 40),
      best = { x: 0, z: 0, depth: 0 };
    for (let x = left + pace / 2; x < right; x += pace)
      for (let z = top + pace / 2; z < foot; z += pace) {
        const depth = land(x, z);
        if (depth > best.depth && insidePolygon(points, x, z)) Object.assign(best, { x, z, depth });
      }
    // the outer kerb of a ring of roads is a closed line as well, but the land lies outside it
    let inward = 0;
    points.forEach(([ax, az], i) => {
      const [bx, bz] = points[(i + 1) % points.length],
        long = Math.hypot(bx - ax, bz - az) || 1,
        [mx, mz] = [(ax + bx) / 2 - ((bz - az) / long) * 0.2, (az + bz) / 2 + ((bx - ax) / long) * 0.2];
      inward += insidePolygon(points, mx, mz) === land(mx, mz) > -UNDER ? 1 : -1;
    });
    return inward > 0 && best.depth > 0 ? [{ points, ...best }] : [];
  });
}
