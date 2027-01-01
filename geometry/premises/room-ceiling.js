/**
 * The ceiling of a building's room before it is built: how much of the room lies within its walls, which of its ceiling is solid, and where its
 * lamps hang. Whoever hangs a thing of their own there (a projector, a fan, a banner) asks the same. Worker-safe.
 *
 * ```js
 * const building = readBuilding({
 *   name: 'Reading room',
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'hall', lamps: { every: 2, size: [1.5, 0.18] }, doors: [{ at: [6, 8], wide: 1.8 }] } }],
 * });
 * const [hall] = building.rooms,
 *   panels = ceilingParts(building, hall); // solid ceiling, clear of the stair and roof lights
 * lampPlaces(hall, panels);
 * const { lamps, floors } = buildCell(building, building.cells[0]);
 * lightAtTables(lamps, panels, hall.y);
 * lampsOverRows(lamps, hall.y, fitRoom(building, hall, floors.get(hall.id)).solids);
 * // A square panel, a row of battens, or a little recessed light.
 * for (const size of [[0.6, 0.6], [0.16, 1.8], 0.15]) lampPlaces({ lamps: { size, every: 2 } }, panels);
 * ```
 *
 * @level part
 * @need where the lamps of a room hang, or where its ceiling is free for a thing of my own
 * @module
 */
import { convexParts, cutBy } from '../../math/plane/polygon-cut.js';
import { boxOf } from '../../math/plane/shared-edges.js';
import { nearestOnLine } from '../../math/plane/along-line.js';
import { lampsOnLevel } from '../../math/light/interior-bake.js';
import { insidePolygon, polygonArea, polygonCentre } from '../../math/plane/polygon.js';
import { ceilingOver, columnsOf } from './building-solids.js';
import { innerWalls } from './inner-walls.js';

const WORKTOP = 0.8, // metres over the floor
  LAMP = [1.26, 0.36], // metres across the casing of a flat lamp
  FREE = 0.12, // metres from the casing of a flat lamp to a wall
  farFrom = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az);

// What of a room's floor lies in the room itself. Where the plan narrows to less than a wall is thick, the face of that wall lies past the room's open side, in the
// next one: two floors and two ceilings would lie there in one plane.
function inItself(pieces, parts) {
  const beyond = parts.reduce((left, part) => left.flatMap(piece => cutBy(piece, part).outside), pieces);
  if (beyond.reduce((sum, piece) => sum + polygonArea(piece), 0) < 1e-3) return pieces;
  return pieces.flatMap(piece => parts.map(part => cutBy(piece, part).inside).filter(Boolean));
}

/**
 * What of a room lies within the faces of its walls.
 *
 * @param {ReturnType<typeof import('./inner-walls.js').innerWalls>} lines The pieces of its walls, a ring of them round the room and one round each thing that stands free in it.
 * @param {object} room One of a building's rooms.
 * @returns {{ outer: number[][], within: number[][][] }} The ring of its outer walls' faces, and its floor as convex pieces, in the plan's frame.
 */
export function insideWalls(lines, room) {
  const loops = lines.map(line => line.flatMap(({ inner }) => inner).filter((p, i, all) => farFrom(p, all.at(i - 1)) > 0.002)),
    outer = loops.reduce((best, loop) => (polygonArea(loop) > polygonArea(best) ? loop : best)),
    within = inItself(
      loops
        .filter(loop => loop !== outer)
        .flatMap(loop => convexParts(loop))
        .reduce((list, hole) => list.flatMap(part => cutBy(part, hole).outside), convexParts(outer)),
      room.parts,
    );
  return { outer, within };
}

/**
 * The solid parts of a room's ceiling, excluding wells, lanterns, roof lights and openings to the next storey.
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @param {object} room One of its rooms.
 * @param {number[][][]} [within] Its floor within the walls when already known.
 * @returns {number[][][]} Convex pieces in the plan's frame.
 */
export function ceilingParts(building, room, within) {
  if (room.isOpenAbove) return [];
  return ceilingOver(building, room, within ?? insideWalls(innerWalls(building, room), room).within);
}

/**
 * Where the flat lamps of a room hang: a grid under each piece of its ceiling.
 *
 * @param {{ lamps: { every: number | number[], size?: number | number[], rim?: { out: number, deep: number, colour: number } }, told?: object, lid?: { at: Function } }} room Of `readBuilding`, one that has lamps. `every` is how far apart they hang, metres, or how far along x and along z; `size` is a diameter or fixed extents along x and z, metres.
 *   A round lamp may have a metal `rim` within its diameter. Without a size the longer side follows the longer side of each piece of ceiling.
 * @param {number[][][]} covered What of it has a ceiling, as convex pieces.
 * @returns {{ x: number, z: number, long: number, wide: number, high?: number }[]} The middle and size along x and z, metres. Under a slope, `high` is the height of the casing's top above the building's ground floor.
 */
export function lampPlaces(room, covered) {
  const { every, size: asked } = room.lamps,
    [alongX, alongZ] = [every].flat().length > 1 ? every : [every, every],
    size = typeof asked === 'number' ? [asked, asked] : asked,
    columns = room.told?.columns ? columnsOf(room) : [],
    hung = [];
  if (size !== undefined && (!Array.isArray(size) || size.length !== 2 || size.some(side => !Number.isFinite(side) || side <= 0)))
    throw new RangeError('A ceiling lamp needs a positive diameter or two positive dimensions in metres');
  const { rim } = room.lamps;
  if (rim && !(typeof asked === 'number' && rim.out > 0 && rim.out * 2 < asked && rim.deep > 0))
    throw new RangeError('A rim needs a round lamp with room for its glass and positive rim dimensions');
  for (const part of [...covered].sort((a, b) => polygonArea(b) - polygonArea(a))) {
    const [xs, zs] = [part.map(p => p[0]), part.map(p => p[1])],
      [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
      [across, down] = [Math.max(1, Math.round((x1 - x0) / alongX)), Math.max(1, Math.round((z1 - z0) / alongZ))],
      usual = size ?? (x1 - x0 > z1 - z0 ? LAMP : [LAMP[1], LAMP[0]]);
    if (x1 - x0 < 0.6 || z1 - z0 < 0.6) continue;
    for (let i = 0; i < across; i++)
      for (let k = 0; k < down; k++) {
        const spot = [x0 + ((x1 - x0) * (i + 0.5)) / across, z0 + ((z1 - z0) * (k + 0.5)) / down];
        if (!convexHas(part, ...spot, size)) continue;
        const place = size ? { x: spot[0], z: spot[1], long: usual[0], wide: usual[1] } : clearOfWalls(part, covered, columns, spot, usual);
        if (!place) continue;
        const { x, z, long, wide } = place;
        if (columns.some(post => isUnder(post, place))) continue;
        if (
          hung.some(
            lamp =>
              Math.hypot(lamp.x - x, lamp.z - z) < Math.min(alongX, alongZ) * 0.6 ||
              (size && Math.abs(lamp.x - x) * 2 < long + lamp.long && Math.abs(lamp.z - z) * 2 < wide + lamp.wide),
          )
        )
          continue;
        hung.push(place);
      }
  }
  // the grid may miss a narrow slanting room altogether: it has one lamp in its middle
  if (!hung.length && !size && covered.length) {
    const widest = covered.reduce((best, part) => (polygonArea(part) > polygonArea(best) ? part : best)),
      only = clearOfWalls(widest, covered, columns, middleOf(widest), LAMP);
    if (only) hung.push(only);
  }
  // A level fitting meets a slope at its lowest corner. Reserve the same height for the casing and its light.
  const highAt = ({ x, z, long, wide }) =>
    Math.min(...[-1, 1].flatMap(u => [-1, 1].map(w => room.lid.at(x + (u * long) / 2, z + (w * wide) / 2))));
  return hung.map(place => ({ ...place, high: room.lid ? highAt(place) : undefined }));
}

const middleOf = part => [0, 1].map(axis => part.reduce((sum, p) => sum + p[axis], 0) / part.length);

// Where a lamp of no told size hangs whole under the ceiling, `FREE` from every wall: at its spot of the grid, or as little as it takes nearer to the middle of
// its piece, turned if need be. Where it is too narrow for that a small square one hangs, close to the wall if it must; in a sliver none.
function clearOfWalls(part, covered, columns, [x, z], usual) {
  const middle = middleOf(part);
  for (const [long, wide, free = FREE] of [usual, [usual[1], usual[0]], [LAMP[1], LAMP[1]], [LAMP[1], LAMP[1], 0.01]])
    for (let share = 0; share <= 1; share += 0.1) {
      const at = [x + (middle[0] - x) * share, z + (middle[1] - z) * share],
        isWhole = [-1, 1].every(u =>
          [-1, 1].every(w => covered.some(piece => convexHas(piece, at[0] + u * (long / 2 + free), at[1] + w * (wide / 2 + free)))),
        );
      const place = { x: at[0], z: at[1], long, wide };
      if (isWhole && !columns.some(post => isUnder(post, place))) return place;
    }
  return null;
}

// Whether a column stands where a lamp would hang.
const isUnder = (post, { x, z, long, wide }) => Math.abs(post.x - x) * 2 < long + post.wide && Math.abs(post.z - z) * 2 < wide + post.wide;

// The corner nearest each edge must still be under the ceiling, even beside an angled skylight.
const convexHas = (part, x, z, size) =>
  part.every(([ax, az], i) => {
    const [bx, bz] = part[(i + 1) % part.length];
    const inset = size ? (Math.abs(bz - az) * size[0] + Math.abs(bx - ax) * size[1]) / 2 : 0;
    return (bz - az) * (x - ax) - (bx - ax) * (z - az) >= inset;
  });

/**
 * Mean direct light at desk height on a flat floor, for setting the power of a grid before the room is furnished.
 * @param {object[]} lamps Ceiling lights of the room.
 * @param {number[][][]} covered The parts below the ceiling, as for `lampPlaces`.
 * @param {number} floor Height of the lowest floor under the grid, in metres.
 * @returns {number}
 */
export function lightAtTables(lamps, covered, floor) {
  const y = floor + WORKTOP;
  let [sum, many] = [0, 0];
  for (const part of covered) {
    const [x, z] = polygonCentre(part);
    for (const [ax, az] of part)
      for (const share of [0.15, 0.45, 0.75]) {
        sum += ((lampsOnLevel(lamps, x + (ax - x) * share, y, z + (az - z) * share) * polygonArea(part)) / part.length) * share;
        many += (polygonArea(part) / part.length) * share;
      }
  }
  return Math.max(1e-3, sum / (many || 1));
}

/**
 * Balance the ceiling grid after fitting a tiered hall. A shallow rake leaves the light even enough. When a desk
 * gains more than a stop, ease the grid towards its original light at each panel's foot. Measure the whole grid
 * before changing any lamp so the result is independent of the order the panels were hung.
 *
 * @param {object[]} lamps The ceiling lights from `buildCell`, without lamps in the furniture.
 * @param {number} floor Height of the hall's lowest floor, in metres.
 * @param {object[]} solids The prisms of `fitRoom`. Only walkable floors count.
 * @returns {object[]} Lights for the bake. The original grid stays available for the next furnishing.
 */
export function lampsOverRows(lamps, floor, solids) {
  const steps = solids
      .filter(solid => solid.floor && solid.y1 > floor)
      .map(({ points, y1 }) => ({ ...boxOf(points), edge: [...points, points[0]], y: y1 + WORKTOP }))
      .sort((a, b) => b.y - a.y),
    gains = [],
    base = floor + WORKTOP;
  let peak = 1;
  for (const { x, y, z } of lamps) {
    // A panel beside an aisle can be closer to the desk across it than to the landing directly below.
    let nearest = y - base,
      top = base,
      px = x,
      pz = z;
    for (const step of steps) {
      if (y - step.y >= nearest) break;
      if (step.y >= y) continue;
      const dx = Math.max(step.x0 - x, x - step.x1, 0),
        dz = Math.max(step.z0 - z, z - step.z1, 0);
      if (dx * dx + dz * dz + (y - step.y) ** 2 >= nearest * nearest) continue;
      const point = insidePolygon(step.edge, x, z) ? { x, z, away: 0 } : nearestOnLine(step.edge, x, z),
        distance = Math.hypot(y - step.y, point.away);
      if (distance >= nearest) continue;
      nearest = distance;
      top = step.y;
      px = point.x;
      pz = point.z;
    }
    const level = top > base ? lampsOnLevel(lamps, px, base, pz) : 0,
      gain = level > 0 ? Math.max(1, lampsOnLevel(lamps, px, top, pz) / level) : 1;
    gains.push(gain);
    peak = Math.max(peak, gain);
  }
  const share = Math.min(1, (peak - 2) / 0.5); // ease in over half a unit of gain
  if (share <= 0) return lamps;
  return lamps.map((lamp, i) => (gains[i] === 1 ? lamp : { ...lamp, power: lamp.power * (1 - share + share / gains[i]) }));
}
