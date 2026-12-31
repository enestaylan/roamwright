/**
 * Whether anybody in a building of rooms sees out of it where there is no window: looks from every room and through every doorway of a plan, each followed to the first face that is
 * drawn there. One that goes through a wall, a floor or a ceiling of the plan before it meets a face has found a hole.
 */
import { insidePolygon } from '../math/plane/polygon.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { floorOf } from '../geometry/premises/building-solids.js';

const CELL = 1.5, // metres of the grid the faces are sorted into
  EYE = 1.6,
  STOOP = 0.15, // metres the eye keeps under a ceiling
  SLACK = 0.06, // metres a face may stand behind the line of its wall
  FAR = 160,
  HAIR = 0.004, // metres to either side at which a hole is still there
  SEAM = 2e-4, // the share of a face by which a look may pass beside it, for numbers are not exact
  AROUND = 48, // looks round about from the middle of a room,
  HEIGHTS = [-0.7, -0.25, 0, 0.3, 0.8]; // and how steeply

// The front faces of all rooms as triangles, sorted into an upright grid.
function facesOf(building) {
  const grid = new Map(),
    points = [];
  for (const cell of building.cells) {
    if (cell.isSky) continue;
    const { faces, panes } = buildCell(building, cell);
    for (const { position, faces: count } of [faces, panes])
      for (let i = 0; i < count; i++) {
        const at = k => position.subarray((i * 4 + k) * 3, (i * 4 + k) * 3 + 3);
        for (const [a, b, c] of [
          [0, 1, 2],
          [2, 1, 3],
        ]) {
          // prettier-ignore
          const [p, q, r] = [at(a), at(b), at(c)],
            [e, f] = [q, r].map(v => [v[0] - p[0], v[1] - p[1], v[2] - p[2]]),
            n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
            [x0, x1, z0, z1] = [Math.min(p[0], q[0], r[0]), Math.max(p[0], q[0], r[0]), Math.min(p[2], q[2], r[2]), Math.max(p[2], q[2], r[2])].map(v => Math.floor(v / CELL)); // prettier-ignore
          if (Math.max(Math.hypot(...e), Math.hypot(...f)) < 0.03) continue; // a crumb of a rail's end, not what a look ends on
          const number = points.length / 12;
          points.push(...p, ...e, ...f, ...n);
          for (let x = x0; x <= x1; x++)
            for (let z = z0; z <= z1; z++) {
              const key = x * 4096 + z;
              if (!grid.has(key)) grid.set(key, []);
              grid.get(key).push(number);
            }
        }
      }
  }
  return { grid, points: Float64Array.from(points) };
}

// How far a look goes until it meets the front of a face, metres: through the grid from square to square.
function meets({ grid, points }, from, way, far = FAR) {
  let best = far,
    [x, z] = [from[0], from[2]].map(v => Math.floor(v / CELL));
  const [sx, sz] = [way[0], way[2]].map(v => (v > 0 ? 1 : -1)),
    next = (cell, start, step, along) => (Math.abs(along) < 1e-9 ? Infinity : ((cell + (step > 0 ? 1 : 0)) * CELL - start) / along),
    [everyX, everyZ] = [way[0], way[2]].map(v => (Math.abs(v) < 1e-9 ? Infinity : CELL / Math.abs(v)));
  let [tx, tz] = [next(x, from[0], sx, way[0]), next(z, from[2], sz, way[2])];
  for (let t = 0; t <= best; ) {
    for (const number of grid.get(x * 4096 + z) ?? []) {
      const i = number * 12,
        [nx, ny, nz] = [points[i + 9], points[i + 10], points[i + 11]],
        against = nx * way[0] + ny * way[1] + nz * way[2];
      if (against >= -1e-9) continue; // one sees through the back of a face
      const [ox, oy, oz] = [from[0] - points[i], from[1] - points[i + 1], from[2] - points[i + 2]],
        dist = -(nx * ox + ny * oy + nz * oz) / against;
      if (dist < 0 || dist >= best) continue;
      const [hx, hy, hz] = [ox + way[0] * dist, oy + way[1] * dist, oz + way[2] * dist],
        [ex, ey, ez, fx, fy, fz] = points.subarray(i + 3, i + 9),
        long = nx * nx + ny * ny + nz * nz,
        u = ((hy * fz - hz * fy) * nx + (hz * fx - hx * fz) * ny + (hx * fy - hy * fx) * nz) / long,
        v = ((ey * hz - ez * hy) * nx + (ez * hx - ex * hz) * ny + (ex * hy - ey * hx) * nz) / long;
      if (u >= -SEAM && v >= -SEAM && u + v <= 1 + SEAM) best = dist;
    }
    if (tx < tz) [t, x, tx] = [tx, x + sx, tx + everyX];
    else [t, z, tz] = [tz, z + sz, tz + everyZ];
    if (t === Infinity) break;
  }
  return best;
}

// Where a look comes to a line of the plan that lies `deep` metres within a wall's: how far off, how far along the wall and how high.
function comesTo(wall, from, way, deep) {
  const [ax, az] = [(wall.to[0] - wall.from[0]) / wall.length, (wall.to[1] - wall.from[1]) / wall.length],
    turn = way[0] * az - way[2] * ax;
  if (Math.abs(turn) < 1e-9) return null;
  const [dx, dz] = [wall.from[0] + az * deep - from[0], wall.from[1] - ax * deep - from[2]],
    dist = (dx * az - dz * ax) / turn;
  return { dist, u: (dx * way[2] - dz * way[0]) / turn, y: from[1] + way[1] * dist };
}

// Where a look first goes through what the plan says is shut: a wall beside its openings, or an outer wall's doorway without a door. By a pane it ends (`isEnd`).
function crossesWall(building, from, way, limit) {
  let first = null;
  for (const wall of building.walls) {
    if (wall.kind !== 'outer' && wall.kind !== 'wall') continue;
    const met = comesTo(wall, from, way, 0),
      isOuter = wall.kind === 'outer';
    if (!met) continue;
    // a pane sits within the thickness of an outer wall, and how the wall looks beyond it is the outside's
    let ends = met;
    const hole = wall.holes.find(({ u0, u1, v0, v1, kind, sunk = 0.18 }) => {
      ends = isOuter ? comesTo(wall, from, way, kind === 'window' ? sunk : wall.thick / 2) : met;
      return ends.u > u0 - 0.02 && ends.u < u1 + 0.02 && ends.y > v0 - 0.02 && ends.y < v1 + 0.02;
    });
    if (hole && !isOuter) continue;
    if (!hole) ends = met;
    const { dist, u, y } = ends;
    if (dist < 0.02 || met.dist < 0.02 || dist + (hole ? 0 : SLACK) >= limit || (first && first.dist < dist)) continue;
    if (!hole && (u < 0 || u > wall.length || y < wall.y || y > wall.y + wall.height)) continue;
    const leads = hole?.door?.kind === 'open' ? hole.door : null;
    first = { dist, u, y, wall, at: [from[0] + way[0] * dist, from[2] + way[2] * dist], isEnd: Boolean(hole) && !leads, leads };
  }
  return first;
}

function crossesFloor(building, floors, from, way, limit) {
  if (Math.abs(way[1]) < 1e-6) return null;
  let first = null;
  for (const { y, room, pieces } of floors) {
    const dist = (y - from[1]) / way[1];
    if (dist < 0.02 || dist + 0.45 / Math.abs(way[1]) >= limit || (first && first.dist < dist)) continue;
    const at = [from[0] + way[0] * dist, from[2] + way[2] * dist];
    if (pieces.some(piece => insidePolygon(piece, ...at))) first = { dist, y, at, room };
  }
  return first;
}

/**
 * Whether a room is a porch or a passage that stands open to the air: from it, and from the rooms one goes on to without a door, doors with leaves lead into the house, or they lie open to a
 * court; and none of them has a stair. A hall with a doorway left open is none: its stairs go up into the house.
 */
function openPlaces(building) {
  const { rooms, walls, stairs } = building,
    leafless = ({ kind, door }) => kind !== 'window' && (!door || door.kind === 'open'),
    known = new Map();
  return start => {
    if (known.has(start)) return known.get(start);
    const group = new Set([start]);
    let isOutdoors = false; // a door with a leaf leads on into the house, or it is a roof over the side of a court
    for (const id of group)
      for (const { a, b, kind, side, holes } of walls) {
        if ((a !== id && b !== id) || b === null || b === undefined) continue;
        const other = a === id ? b : a;
        if (rooms[other].isSky) {
          isOutdoors ||= side === 'open';
          continue;
        }
        if (kind === 'open' || kind === 'arches' || holes.some(leafless)) group.add(other);
        else isOutdoors ||= holes.some(({ kind: hole }) => hole !== 'window');
      }
    const isPorch = isOutdoors && !stairs.some(({ room, above }) => group.has(room) || group.has(above));
    for (const id of group) known.set(id, isPorch);
    return isPorch;
  };
}

/**
 * @param {ReturnType<import('../geometry/premises/building-plan.js').readBuilding>} building
 * @param {{ leadsOn?: (door: object) => boolean }} [o] Which doorways without a door lead straight into the house beside.
 * @returns {{ from: number[], room: string, storey: number, at: number[], what: string }[]} One for each place a look goes out at.
 */
export function looksOut(building, { leadsOn = () => false } = {}) {
  const drawn = facesOf(building),
    isPorch = openPlaces(building),
    // someone under a sloping roof stoops
    eyeIn = (room, x, z) => Math.min(room.y + EYE, room.lid ? room.lid.at(x, z) - STOOP : Infinity),
    floors = building.rooms.filter(room => !room.over && !room.isSky).map(room => ({ y: room.y, room, pieces: floorOf(room) })),
    found = new Map();
  const skylights = building.rooms.filter(room => room.isOpenAbove || room.rooflights.length),
    // where a look that meets nothing leaves by a glass roof, whose panes stand outside
    byRoof = (from, dir) =>
      dir[1] > 0 &&
      skylights.some(({ y, height, round }) => {
        const dist = (y + height - from[1]) / dir[1];
        return dist > 0 && round.some(loop => insidePolygon(loop, from[0] + dir[0] * dist, from[2] + dir[2] * dist));
      });
  function faultOf(from, dir) {
    const limit = meets(drawn, from, dir),
      wall = crossesWall(building, from, dir, limit),
      isEnd = wall && (wall.isEnd || (wall.leads && (leadsOn(wall.leads) || isPorch(wall.wall.a)))),
      floor = crossesFloor(building, floors, from, dir, isEnd ? Math.min(limit, wall.dist) : limit);
    if (wall && !isEnd && (!floor || wall.dist < floor.dist)) {
      const { a, b } = wall.wall;
      return { at: [...wall.at, wall.y], what: `${wall.leads ? 'no door in' : 'through'} the wall ${building.rooms[a].name}|${b === null ? 'out' : building.rooms[b].name}` }; // prettier-ignore
    }
    if (floor) return { at: [...floor.at, floor.y], what: `through the floor of ${floor.room.name}` };
    return !wall && limit >= FAR && !byRoof(from, dir) ? { at: [from[0], from[2], from[1]], what: 'into nothing' } : null;
  }
  const look = (room, from, way) => {
    const long = Math.hypot(...way);
    if (long < 1e-6) return;
    const dir = way.map(v => v / long),
      fault = faultOf(from, dir);
    if (!fault) return;
    // a crack no wider than a hair, where two faces meet, is none
    const flat = Math.hypot(dir[0], dir[2]) || 1,
      beside = [-1, 1].some(side =>
        faultOf([from[0] - (dir[2] / flat) * HAIR * side, from[1], from[2] + (dir[0] / flat) * HAIR * side], dir),
      );
    if (!beside) return;
    const key = `${room.storey} ${fault.what} ${fault.at.map(v => Math.round(v))}`;
    if (!found.has(key)) found.set(key, { ...fault, dir, from, room: room.name, storey: room.storey, many: 0 });
    found.get(key).many++;
  };
  for (const room of building.rooms) {
    if (room.isSky || room.over) continue;
    const pieces = floorOf(room),
      isIn = (x, z) => pieces.some(piece => insidePolygon(piece, x, z)),
      eyes = pieces
        .map(piece => [0, 1].map(k => piece.reduce((sum, p) => sum + p[k], 0) / piece.length))
        .filter(([x, z]) => isIn(x, z) && isClear(building, room, x, z))
        .slice(0, 6);
    for (const [x, z] of eyes) {
      const from = [x, eyeIn(room, x, z), z];
      for (let i = 0; i < AROUND; i++)
        for (const up of HEIGHTS)
          look(room, from, [Math.sin(((i + 0.37) / AROUND) * Math.PI * 2), up, Math.cos(((i + 0.37) / AROUND) * Math.PI * 2)]);
    }
    // through each door of the room, from a step before it and from its corners
    for (const wall of building.walls) {
      if (wall.a !== room.id && wall.b !== room.id) continue;
      for (const { u0, u1, v0, v1, kind } of wall.holes) {
        if (kind === 'window') continue;
        const [ax, az] = [(wall.to[0] - wall.from[0]) / wall.length, (wall.to[1] - wall.from[1]) / wall.length],
          side = wall.a === room.id ? -1 : 1,
          on = (u, out) => [wall.from[0] + ax * u - az * out * side * -1, wall.from[1] + az * u + ax * out * side * -1];
        for (const [u, out] of [
          [(u0 + u1) / 2, 1],
          [u0 - 0.6, 0.7],
          [u1 + 0.6, 0.7],
          [(u0 + u1) / 2, 2.6],
        ]) {
          // prettier-ignore
          const [x, z] = on(u, -out);
          if (!isIn(x, z) || !isClear(building, room, x, z)) continue;
          const eye = eyeIn(room, x, z);
          for (const a of [0.04, 0.27, 0.5, 0.73, 0.96])
            for (const h of [0.05, 0.3, 0.6, 0.92]) {
              const [px, pz] = on(u0 + (u1 - u0) * a, 0);
              look(room, [x, eye, z], [px - x, v0 + (v1 - v0) * h - eye, pz - z]);
            }
        }
      }
    }
  }
  return [...found.values()];
}

// Whether somebody can stand there: not in the thickness of a wall.
function isClear(building, room, x, z) {
  return building.walls.every(wall => {
    if (wall.a !== room.id && wall.b !== room.id) return true;
    const [ax, az] = [(wall.to[0] - wall.from[0]) / wall.length, (wall.to[1] - wall.from[1]) / wall.length],
      along = Math.max(0, Math.min(wall.length, (x - wall.from[0]) * ax + (z - wall.from[1]) * az));
    return Math.hypot(x - wall.from[0] - ax * along, z - wall.from[1] - az * along) > 0.42;
  });
}
