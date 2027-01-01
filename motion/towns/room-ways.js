/**
 * Paths from door to door through rooms. Adjacent rooms use the same clear gap in a shared open wall. A room can give its own aisles.
 *
 * ```js
 * const { linesFor, finish } = createRoomWays({ building: { walls: [], doors: [] } });
 * const box = { x: 4, z: 3, yaw: 0, wide: 8, deep: 6, doors: [[0, 3]] };
 * const [path] = linesFor({ room: { id: 0 }, boxes: [box] });
 * path.into(2, 2); // from the path to a seat
 * const ways = finish();
 * ```
 *
 * @level part
 * @need indoor walking lines for a corridor, a furnished room or a hall with its own aisles
 * @module
 */
import { createFootRoutes, footNet, islandsOf, joinWays } from './foot-net.js';
import { createBrinkWays } from './round-brinks.js';

/** Metres kept clear beside a walking line and round a small obstacle. */
export const WALK_CLEARANCE = 0.32;
const WALL = 0.5, // metres from a wall along which one walks
  AISLE = 1.5, // metres broad a line told for a shop is, for two with trolleys
  SQUEEZE = 0.16, // metres kept clear where there is no room for more: past the rail of a stair to a door
  THIN = 0.06, // metres between two places of a way at which a wall is felt for
  ON_IT = 0.05, // metres from a line within which a door lies on it
  [HEAD_FROM, HEAD_TO] = [0.15, 1.35]; // metres into a room from the head of its rows over which the way from there goes, longer than two places at which ways meet

// The same gap for both rooms. A fitted front across an open side can put its door well off centre.
function gapOf({ from, to }, field, put, floor) {
  const length = lengthOf([from, to]),
    point = t => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t],
    clear = t => field.clear(...put(...point(t)), floor, WALK_CLEARANCE);
  if (!field || clear(0.5)) return point(0.5);
  const count = Math.ceil(length / 0.15);
  for (let i = 1; i < count / 2; i++) {
    for (const side of [-1, 1]) {
      const at = step => 0.5 + (side * step) / count;
      if (!clear(at(i))) continue;
      let end = i;
      while (end + 1 < count / 2 && clear(at(end + 1))) end++;
      return point(at((i + end) / 2));
    }
  }
  return null;
}

// The line one walks along in a box of a room, with a tap to each of its doors: down the middle of a corridor, before the furniture of a room that has some,
// and behind those who pray in rows: nobody passes before them.
function waysOfBox({ x, z, yaw, wide, deep, doors: hung }, isFurnished, open, praying) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    doors = [...hung, ...open.map(([px, pz]) => [(px - x) * cos - (pz - z) * sin, (px - x) * sin + (pz - z) * cos])],
    out = ([u, v]) => [x + u * cos + v * sin, z - u * sin + v * cos],
    isAcross = isFurnished || wide >= deep,
    half = (isAcross ? wide : deep) / 2 - WALL,
    level = isFurnished ? (praying && Math.cos(praying.yaw - yaw) > 0 ? -1 : 1) * (deep / 2 - WALL) : 0,
    on = at => (isAcross ? [at, level] : [level, at]),
    clamped = v => Math.max(-half, Math.min(half, v)),
    taps = doors.map(([u, v]) => ({ door: [u, v], at: clamped(isAcross ? u : v) })),
    stops = [...new Set([-half, half, ...taps.map(({ at }) => at)])].sort((a, b) => a - b),
    line = stops.map(at => out(on(at)));
  return {
    line,
    width: Math.max(0.8, Math.min(isFurnished ? 1 : 4, (isAcross ? deep : wide) - 0.4)),
    taps: taps.map(({ door, at }) => [out(on(at)), out(door)]),
    // from there, along the side wall and in between the rows
    into: (px, pz) => {
      const [dx, dz] = [px - x, pz - z],
        [u, v] = [dx * cos - dz * sin, dx * sin + dz * cos],
        side = (u < 0 ? -1 : 1) * (wide / 2 - WALL * 0.7);
      return isFurnished ? [out([side, level]), out([side, v])] : [];
    },
  };
}

// The place on a line nearest to another place.
const nearestOn = (line, [x, z]) =>
  line.slice(1).reduce((best, [bx, bz], i) => {
    const [ax, az] = line[i],
      [dx, dz] = [bx - ax, bz - az],
      share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
      at = [ax + dx * share, az + dz * share];
    return Math.hypot(at[0] - x, at[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? at : best;
  }, line[0]);

/**
 * @param {{x: number, z: number, ax: number, az: number, ways?: {off: number}[]}} door The door and the direction along its wall.
 * @returns {number[][]} Where one goes through in plan metres, in the middle or at each doorway of a glass front.
 */
export const passagesOf = ({ x, z, ax, az, ways = [{ off: 0 }] }) => ways.map(({ off }) => [x + ax * off, z + az * off]);

// The lines a row tells one walks along in its room, each door joined to the nearest of them.
function waysAlong(lines, doors, width) {
  const near = spot =>
    lines.map(line => nearestOn(line, spot)).reduce((best, at) => (lengthOf([at, spot]) < lengthOf([best, spot]) ? at : best));
  return lines.map((line, i) => ({
    ...{ line, width, taps: i ? [] : doors.map(door => [near(door), door]).filter(tap => lengthOf(tap) > ON_IT) },
    into: (x, z) => [near([x, z])],
  }));
}

// The points of two lines that are next to one another.
const shortest = (one, other) =>
  one.flatMap(from => other.map(to => [from, to])).reduce((best, pair) => (lengthOf(pair) < lengthOf(best) ? pair : best));
const lengthOf = ([[ax, az], [bx, bz]]) => Math.hypot(ax - bx, az - bz);

// Lines told of one room that no way joins, as those before a row of tills and the one behind it: the shortest way from each to the first, past what stands between.
function linksBetween(lines, ways, isOpen) {
  if (lines.length < 2) return [];
  const net = footNet(ways),
    { nearest } = createFootRoutes(net),
    islands = islandsOf(net),
    parts = new Map();
  for (const line of lines) {
    const island = islands.of[nearest(...line[0]).link];
    parts.set(island, [...(parts.get(island) ?? []), ...line]);
  }
  const [joined, ...others] = parts.values();
  return others.flatMap(points => {
    const link = points
      .flatMap(from => joined.map(to => [from, to]))
      .sort((a, b) => lengthOf(a) - lengthOf(b))
      .find(pair => isOpenAlong(pair, isOpen));
    if (link) joined.push(...points);
    return link ? [{ line: link, width: 1 }] : [];
  });
}
function isOpenAlong([[ax, az], [bx, bz]], isOpen, every = WALK_CLEARANCE) {
  const count = Math.ceil(Math.hypot(bx - ax, bz - az) / every);
  return Array.from({ length: count + 1 }, (_, i) => i / Math.max(1, count)).every(t => isOpen(ax + (bx - ax) * t, az + (bz - az) * t));
}

// The same lines where the floor has brinks: what would go over one goes round it, and one comes to a seat by an aisle. What no way leads to stays as it is, but nothing goes through a wall: a line
// is broken off there, `others` its shorter pieces, and a door behind it is left to the ways on its own side.
const roundOf = brinks => way => (brinks.isOpen(way) ? way : (brinks.between(way[0], way.at(-1)) ?? way));
const longOf = line => line.slice(1).reduce((sum, point, i) => sum + lengthOf([line[i], point]), 0);
function piecesOf(line, brinks, round) {
  const stops = line.map(brinks.standAt),
    pieces = [[stops[0]]];
  for (let i = 1; i < stops.length; i++) {
    const way = round([stops[i - 1], stops[i]]);
    if (brinks.isWalled(way)) pieces.push([stops[i]]);
    else pieces.at(-1).push(...way.slice(1));
  }
  return pieces.sort((a, b) => longOf(b) - longOf(a));
}
const roundBrinks = (lines, brinks, round, heads) =>
  lines.map(({ line, taps, into, ...more }) => {
    const [own, ...others] = piecesOf(line, brinks, round),
      from = [own, ...heads];
    return {
      ...more,
      line: own,
      others: others.filter(({ length }) => length > 1),
      taps: taps.map(([on, door]) => round([brinks.standAt(on), door])).filter(tap => !brinks.isWalled(tap)),
      into(x, z) {
        const points = into(x, z);
        return brinks.isOpen([...points, [x, z]]) ? points : (brinks.upTo(from, [x, z]) ?? points);
      },
    };
  });

/**
 * @param {object} o
 * @param {{walls: object[], doors: object[]}} o.building Walls and doors of a read building.
 * @param {(x: number, z: number) => number[]} [o.put] From plan metres to world metres, unchanged by default.
 * @param {ReturnType<typeof import('../solids/prism-field.js').createPrismField> | null} [o.field] Obstacles in world metres.
 * @param {number} [o.floor=0] Storey height in world metres.
 * @param {ReturnType<typeof import('../solids/prism-field.js').createPrismField> | null} [o.house] The walls, columns and rails of the house in world metres, at their own heights.
 * @param {(x: number, z: number) => number} [o.heightAt] What one walks on, in world metres; the floor unless told. In rooms told with the pieces of their floor as `within` ways go round every
 *   brink and through no wall.
 * @returns {{linesFor: (room: {room: {id: number}, boxes: object[], isPassage?: boolean, praying?: {yaw: number}, along?: number[][][] | null, isShop?: boolean, within?: number[][][], heads?: number[][][]}) => {line: number[][], width: number, taps: number[][][], into: (x: number, z: number) => number[][]}[], finish: () => {line: number[][], width: number}[]}}
 *   Call `linesFor` once per room, with its `boxesOfRoom`. It returns lines and approaches in plan metres. A passage uses the middle, a hall with `praying` the back of the rows (yaw in radians).
 *   `along` gives the lines outright, wider for a shop. `heads`, `[[x, z], [nx, nz]]` in plan metres, are where one comes on to the rows of a room with brinks from elsewhere, a gate in a gallery's
 *   rail, and the way in, into the room: a short way leads on from each, and whoever sits higher up than the floor's own way reaches comes from there. Call `finish` once to connect the aisles and
 *   return the ways in world metres, joined (`joinWays`).
 */
export function createRoomWays({ building, put = (x, z) => [x, z], field = null, floor = 0, heightAt = () => floor, house = null }) {
  const ways = [],
    toldLines = [],
    openings = new Map();
  // (what stands in a room is told from the floor of the storey up, its walls where they are)
  const hasRoom = (x, z, spare = WALK_CLEARANCE) =>
      (!field || field.clear(x, z, floor, spare)) && (!house || house.clear(x, z, heightAt(x, z), spare)),
    isFree = (x, z) => hasRoom(...put(x, z)),
    isTight = (x, z) => hasRoom(...put(x, z), SQUEEZE),
    isWall = (x, z) => !!house && !house.clear(x, z, heightAt(x, z), 0.01),
    isShut = (x, z) => isWall(...put(x, z)),
    join = () => joinWays(ways, { isOpen: (from, to) => isOpenAlong([from, to], (x, z) => !isWall(x, z), THIN) });
  function linesFor({ room, boxes, isPassage, praying, along, isShop, within, heads = [] }) {
    const open = [];
    for (const wall of building.walls) {
      if (wall.kind !== 'open' || wall.falls || (wall.a !== room.id && wall.b !== room.id)) continue;
      if (!openings.has(wall)) openings.set(wall, gapOf(wall, field, put, floor));
      const gap = openings.get(wall);
      if (gap) open.push(gap);
    }
    const hung = along && building.doors.filter(({ a, b }) => a === room.id || b === room.id).flatMap(passagesOf),
      level = along
        ? waysAlong(along, [...hung, ...open], isShop ? AISLE : 1)
        : boxes.slice(0, isPassage ? 3 : 1).map((box, i) => waysOfBox(box, !isPassage, i ? [] : open, praying)),
      brinks = within && createBrinkWays({ within, heightAt: (x, z) => heightAt(...put(x, z)), isFree, isTight, isShut }),
      round = brinks ? roundOf(brinks) : way => way,
      comings = heads
        .map(([[x, z], [nx, nz]]) => [HEAD_FROM, HEAD_TO].map(t => [x + nx * t, z + nz * t]))
        .filter(line => !brinks || brinks.isOpen(line)),
      lines = brinks ? roundBrinks(level, brinks, round, comings) : level;
    for (const line of comings) ways.push({ line: line.map(([px, pz]) => put(px, pz)), width: 1 });
    if (along) toldLines.push(lines.map(({ line }) => line.map(([px, pz]) => put(px, pz))));
    lines.forEach(({ line, others = [], width, taps }, i) => {
      for (const piece of [line, ...others]) if (piece.length > 1) ways.push({ line: piece.map(([px, pz]) => put(px, pz)), width });
      // (a room of two boxes: its doors are reached from the larger, and the others from there)
      const links = i && !along ? [round(shortest(line, lines[0].line))] : taps;
      for (const link of links) ways.push({ line: link.map(([px, pz]) => put(px, pz)), width: 1 });
    });
    return lines;
  }
  function finish() {
    for (const lines of toldLines) ways.push(...linksBetween(lines, join(), (x, z) => hasRoom(x, z)));
    return join();
  }
  return { linesFor, finish };
}
