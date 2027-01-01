/**
 * Level rails between the side posts of adjoining flights at a turn or junction. The middle stays open, even when both flights have middle rails.
 * The same runs stop a walker at the edge. Worker-safe.
 *
 * ```js
 * import { flightsAlong, layFlight } from 'roamwright/geometry/ground/outdoor-flight.js';
 * import { layLandingRails } from 'roamwright/geometry/ground/landing-rails.js';
 *
 * const steps = [[0, 0, 0], [0, 1, 6], [6, 2, 6]];
 * for (const rail of [{}, { bars: 2, colour: 0x424745 }, { high: 0.7, every: 1, thick: 0.035 }]) {
 *   const stair = flightsAlong(steps, { width: 2, landing: 2.5, rail });
 *   layLandingRails(stair.map(row => layFlight(row)));
 * }
 * ```
 *
 * @level part
 * @need rails round the exposed sides of a stair landing
 * @module
 */
import { SURFACE } from '../builder/city-surface.js';
import { layTube, roundLine } from '../builder/city-tube.js';
import { paint } from '../builder/stuff.js';

/**
 * The strip a handrail stops a walker crossing.
 * @param {number[]} a One end in plan, metres. @param {number[]} b The other.
 * @returns {object} As `createSpaces().addSolids` takes it.
 */
export function railSolid(a, b) {
  return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, hx: Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, hz: 0.04, rot: Math.atan2(a[1] - b[1], b[0] - a[0]) }; // prettier-ignore
}

const WORLD = { x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 },
  ELBOW = 0.09; // meet the upright just below its rounded return

// Both ends look into the turn. The right post of one meets the left post of the other.
function runBetween(first, second, side) {
  const start = first.posts.get(side),
    end = second.posts.get(-side);
  if (!start || !end) return [];
  const {
      turn,
      out: [ax, az],
    } = first,
    [bx, bz] = second.out;
  if (side * (ax * bz - az * bx) <= 0) return [start, end];
  // Follow the outside corner. Bevel turns sharper than a right angle to keep the post on the stone.
  const reach = (side * Math.min(first.half, second.half)) / Math.max(1, 1 - ax * bx - az * bz);
  return [start, [turn[0] + (bz - az) * reach, turn[1] + (ax - bx) * reach], end];
}

function acrossLanding(first, second, side) {
  const points = runBetween(first, second, side);
  if (!points.length) return [];
  const { rail, turn, y } = first,
    { high, every, thick, bars, surface, colour } = rail,
    at = ([x, z], lift) => [x, y + lift, z],
    solids = points.slice(1).map((end, i) => railSolid(points[i], end));
  if (solids.some(part => part.hx < thick / 2)) return [];
  return [
    {
      middle: { x: turn[0], z: turn[1] },
      solids,
      build(faces) {
        faces.place(WORLD).use(SURFACE[surface], paint(faces, colour), 0.25);
        const grip = Math.min(high, second.rail.high) - ELBOW;
        for (let k = 0; k <= bars; k++) {
          const lift = grip * (1 - k / (bars + 1));
          layTube(
            faces,
            roundLine(
              points.map(point => at(point, lift)),
              ELBOW,
              0.85,
            ),
            thick * (k ? 0.3 : 0.5),
            { sides: 5, closed: false },
          );
        }
        for (let i = 0; i < solids.length; i++) {
          const count = Math.ceil((2 * solids[i].hx) / every);
          for (let k = i ? 0 : 1; k < count; k++) {
            const point = points[i].map((value, axis) => value + (points[i + 1][axis] - value) * (k / count));
            faces.bar(at(point, -0.015), at(point, grip), thick * 0.4);
          }
        }
      },
    },
  ];
}

/**
 * Pair the rails after the flights have been fitted against the surrounding roads. An unmatched end keeps its return.
 *
 * @param {object[]} stairs Flights as laid by `layFlight`. Those sharing a turn at the same height are joined.
 * @returns {{ middle: object, solids: object[], build: Function }[]} Guards as `layGround` takes them, one for each side with posts at both ends.
 */
export function layLandingRails(stairs) {
  const turns = new Map(),
    rails = [];
  for (const stair of stairs) {
    if (!stair.turns) continue;
    for (const end of stair.turns) {
      const key = end.turn.join(','),
        levels = turns.get(key) ?? turns.set(key, []).get(key);
      let same = levels.find(group => Math.abs(group[0].y - end.y) < 0.01);
      if (!same) levels.push((same = []));
      same.push(end);
    }
  }
  for (const levels of turns.values())
    for (const ends of levels) {
      if (ends.length < 2) continue;
      if (ends.length === 2 && !ends[0].walks?.length) {
        for (const side of [-1, 1]) rails.push(...acrossLanding(ends[0], ends[1], side));
        continue;
      }
      // Around a junction only neighbouring posts meet. An approach at walking level occupies an opening of its own.
      const { turn, walks = [] } = ends[0],
        mouths = [...ends, ...walks.map(([x, z]) => ({ out: [turn[0] - x, turn[1] - z] }))],
        angle = ({ out: [x, z] }) => Math.atan2(z, x);
      mouths.sort((left, right) => angle(left) - angle(right));
      mouths.forEach((first, index) => {
        const second = mouths[(index + 1) % mouths.length];
        if (first.posts && second.posts) rails.push(...acrossLanding(first, second, -1));
      });
    }
  return rails;
}
