/**
 * Where the farmsteads of an open country stand, as plain numbers: of the sites its data gives, those that are dry, level and out of others' way, each
 * turned to the nearest road with a grassy track from its gate down to it. A world lays the tracks with its roads, keeps its meadow off the yards
 * and raises each yard (`planFarmyard`, farmyard-plan.js). Worker-safe.
 *
 * ```js
 * import { planFarmsteads } from 'roamwright/geometry/towns/farmstead-plan.js';
 *
 * const roads = [{ w: 5, pts: [[-300, 0], [300, 0]] }];
 * const { farms, tracks } = planFarmsteads([{ x: 40, z: 90 }], { roads, ground: () => 4, wet: () => false });
 * console.log(farms[0].angle, tracks[0].pts); // it looks down to the road
 * ```
 *
 * @level place
 * @need farms scattered over a country, each at the end of a track of its own
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { nearestOnRoads } from './road-index.js';

/**
 * How they lie: metres, and radians for `turn`.
 *
 * @type {Readonly<{ yard: number, gate: number, fromRoad: number, steep: number, turn: number, bend: number, track: object }>}
 */
export const FARMSTEAD_LAY = Object.freeze({
  yard: 13, // from a yard's middle to its walls' corners, about
  gate: 11.5, // from its middle to the gap in its wall the track leaves by
  fromRoad: 30, // a yard's middle keeps from a road
  steep: 0.12, // the steepest a yard's ground may fall, metres a metre across it
  turn: 0.18, // how far a yard may stand off square to its track
  bend: 14, // how far a track may bend aside, at most
  track: Object.freeze({ w: 2.6, crown: 0.55, fadeStart: 3 }), // narrower than a road, grass on its crown, fading in at the gate
});
const STRIDE = 4, // metres from one place looked at along a track to the next
  CORNERS = [
    [0, 0],
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

// Whether a yard may stand at (x, z): dry at its middle and its corners, and level enough across.
function lies(x, z, { ground, wet }, { yard, steep }) {
  if (CORNERS.some(([dx, dz]) => wet(x + dx * yard, z + dz * yard))) return false;
  const fall = Math.max(Math.abs(ground(x + yard, z) - ground(x - yard, z)), Math.abs(ground(x, z + yard) - ground(x, z - yard)));
  return fall / (2 * yard) < steep;
}

// A track's line from a yard's gate to the road, with one easy bend, or null where it would cross water.
function trackLine(gate, road, wet, widest, chance) {
  const [gx, gz] = gate,
    dx = road.x - gx,
    dz = road.z - gz,
    length = Math.hypot(dx, dz),
    bend = (chance() - 0.5) * Math.min(widest, length * 0.18);
  for (let t = 0; t <= 1; t += STRIDE / length) if (wet(gx + dx * t, gz + dz * t)) return null;
  return [gate, [gx + dx * 0.5 - (dz / length) * bend, gz + dz * 0.5 + (dx / length) * bend], [road.x, road.z]];
}

/**
 * Plans them, before the country's roads are laid.
 *
 * @template {{ x: number, z: number }} Site
 * @param {Site[]} sites Where each might stand, metres: one that cannot stand there is left out.
 * @param {object} country
 * @param {{ pts: number[][], w: number }[]} country.roads Its roads, as `road-index.js` takes them.
 * @param {(x: number, z: number) => number} country.ground The height of its ground, metres.
 * @param {(x: number, z: number) => boolean} country.wet Whether there is water, or too little shore to stand on.
 * @param {(site: Site) => boolean} [country.taken] Whether something else has a site already: a town, its paddocks, a hamlet.
 * @param {Partial<typeof FARMSTEAD_LAY>} [lay] Changes to how they lie.
 * @returns {{ farms: Array<{ x: number, z: number, angle: number }>, tracks: Array<{ pts: number[][], w: number }>, bare: Array<{ pts: number[][],
 *   w: number }> }} The yards, their fronts turned `angle` radians; the tracks to them, as roads; and the ground a meadow keeps off, as roads of no
 *   length.
 */
export function planFarmsteads(sites, { roads, ground, wet, taken = () => false }, lay = {}) {
  const shape = { ...FARMSTEAD_LAY, ...lay },
    farms = [],
    tracks = [],
    bare = [];
  sites.forEach((site, n) => {
    const { x, z } = site,
      chance = mulberry32(5303 + n * 97),
      road = nearestOnRoads(roads, x, z);
    if (!road || road.distance < shape.fromRoad || taken(site) || !lies(x, z, { ground, wet }, shape)) return;
    const angle = Math.atan2(road.x - x, road.z - z) + (chance() - 0.5) * 2 * shape.turn,
      gate = [x + Math.sin(angle) * shape.gate, z + Math.cos(angle) * shape.gate],
      pts = trackLine(gate, road, wet, shape.bend, chance);
    farms.push({ x, z, angle });
    bare.push({ pts: Array.from({ length: 2 }, () => [x, z]), w: 2 * shape.yard });
    if (pts) tracks.push({ ...shape.track, pts });
  });
  return { farms, tracks, bare };
}
