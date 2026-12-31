/**
 * Where ivy and creeper cover the walls of a house: along the walls it is told of it climbs from the ground in tongues that broaden as they rise and run together, up to the
 * eaves or over them, round the corners but into no room of a wing or a house that stands against it, thick in its middle and thin at its rim, with bare stems where it has died back, and leaves its windows and doors free. Worker-safe.
 *
 * ```js
 * const plan = { name: 'hall', outline: [[0, 0], [0, 12], [30, 12], [30, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [9, 0] }] } }, { height: 3.4, rooms: { name: 'loft' } }] };
 * const beds = coverFronts(readBuilding(plan), [{ along: [[0, 0], [0, 12]], full: 1 }], { groundAt: () => 0 });
 * createPlantBeds({ material: createSmallPlants().shrubBatchMaterial }).standRows(scene, beds);
 * ```
 *
 * @level part
 * @need a house whose walls lie under creeper, up to the eaves and round its windows
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { roomsOfHouses } from './houses-apart.js';

const STEP = [0.86, 0.78], // metres from one patch to the next, along the wall and up it
  ROUND = 0.62, // metres about the middle of a patch of size 1 that its leaves fill
  RIM = 1.1, // metres at the end of a wall over which it thins out
  CROWN = 1.3, // and below its top
  THICK = 0.6, // from how much of it on a thick patch stands,
  THIN = 0.2, // and a thin one
  STRAY = -0.06, // and single stems
  BULGE = 0.34, // metres the thickest of it stands before the wall besides its own depth
  OFF = 0.8, // metres a line told may lie from its wall
  LEAST = 0.42, // the smallest a patch is made to pass a window
  REACH = 1, // metres to either side that the leaves of a patch of size 1 come to
  LOOK = 0.2, // metres from one place beside it that is looked at to the next; so far the leaves may go into the thickness of a wall
  BEFORE = 0.12, // metres before its wall at which what stands beside a patch is looked for
  ALIKE = 0.93; // the cosine from which on two walls run the same way

/**
 * @typedef {object} CoveredWall
 * @property {number[][]} along Places at the foot of the walls it covers, one after another as one walks along them, `[x, z]` in the world; at each place between two others it goes round the corner.
 * @property {'ivy' | 'creeper'} [plant='ivy'] Dark and evergreen, or light and shed in winter.
 * @property {number} [full=0.5] How much of them it covers: 0 single tongues, 1 all of it.
 * @property {number} [tongue=4.5] Metres from one tongue to the next.
 * @property {number} [top=-0.3] Metres over the top of the wall it comes to; under nought it stays below.
 * @property {number} [from=0] Metres over the land at which it begins, where something stands before the foot of the wall.
 * @property {number} [over=0.2] How readily it grows across windows, 0 to 1.
 * @property {number} [dead=0.12] The share of it that is bare stems.
 * @property {number[]} [colour=[1, 1, 1]] What its greens are multiplied by, linear.
 */

/**
 * Lays the patches.
 *
 * @param {ReturnType<typeof import('./building-plan.js').readBuilding>} building Of it are read `at`, `y`, `turn`, `outline`, `rooms`, `beside` (`withNeighbours`), `storeys`, `grounded` (then a wall goes on down to the land under its lowest floor) and `fronts` with their windows.
 * @param {CoveredWall[]} walls
 * @param {object} options
 * @param {(x: number, z: number) => number} options.groundAt The height of the land, metres.
 * @param {number} [options.seed=1]
 * @returns {{ names: string[], rows: number[][] }[]} Beds for `createPlantBeds`: patches of `WALL_COVERS` (geometry/plants/wall-cover-kinds.js) by kind, each row `[x, y, z, size, turn, red, green, blue]`.
 * @throws {RangeError} Where no wall runs along what it is told.
 */
export function coverFronts(building, walls, { groundAt, seed = 1 }) {
  const beds = new Map(),
    isBuilt = builtAbout(building),
    fronts = frontsInWorld(building);
  walls.forEach((wall, i) => coverOne(wall, seed * 977 + i * 31));
  return [...beds].map(([names, rows]) => ({ names: names.split(' '), rows }));

  // How far leaves have room to the one side and the other of a place before a wall, metres: a wing or a house that stands out beside it ends them. Null where it is built on.
  function roomBeside([x, z], { ax, az, nx, nz }, y, most) {
    const isIn = off => isBuilt(x + nx * BEFORE + ax * off, z + nz * BEFORE + az * off, y - most / 2, y + most / 2),
      free = way => {
        for (let off = LOOK; off <= most; off += LOOK) if (isIn(way * off)) return off;
        return Infinity;
      };
    return isIn(0) ? null : [free(-1), free(1)];
  }

  function coverOne(told, own) {
    const {
        along,
        plant = 'ivy',
        full = 0.5,
        tongue = 4.5,
        top = -0.3,
        from: begin = 0,
        over = 0.2,
        dead = 0.12,
        colour = [1, 1, 1],
      } = told,
      chance = mulberry32(own),
      { fbm } = createNoise(own),
      sides = along.slice(1).map((to, i) => sideOf(fronts, along[i], to, building)),
      put = (kind, [x, y, z], size, turn, shade) => {
        const name = kind === 'bareStems' ? 'bareStems bareStems' : `${plant}${kind} ${plant}${kind}`;
        if (!beds.has(name)) beds.set(name, []);
        beds.get(name).push([x, y, z, size, turn, ...colour.map((v, k) => v * shade * (k ? 1 : 1 + 0.12 * (chance() - 0.4)))]);
      };
    let begins = 0; // metres along all of them, so that what grows round a corner is one
    sides.forEach((side, i) => {
      const { from, ax, az, nx, nz, length, turn, spans } = side,
        tongues = tonguesOf(length, { tongue, full, chance }),
        rim = u => Math.min(i ? Infinity : u, i + 1 < sides.length ? Infinity : length - u) / RIM,
        coverAt = (u, v, foot, high) => {
          const t = (v - foot) / high,
            rough = fbm((begins + u) / 2.3, v / 2.6, 3, 3) - 0.5,
            most = tongues.reduce((best, one) => Math.max(best, one(u, t)), full);
          return (
            most * (0.72 + 0.4 * full) +
            rough * lerp(1.1, 0.7, full) -
            0.8 * (1 - clamp(rim(u) + rough, 0, 1)) -
            1.1 * sstep(1 - CROWN / high, 1 + 0.25 / high, t + (rough * 1.4) / high)
          );
        };
      for (let row = 0, risen = 0; ; row++, risen += STEP[1]) {
        let isOver = true;
        for (let u = ((row % 2) * STEP[0]) / 2 + 0.2; u < length; u += STEP[0]) {
          let at = clamp(u + (chance() - 0.5) * 0.4, 0.15, length - 0.15),
            [x, z] = [from[0] + ax * at, from[1] + az * at];
          const foot = Math.max(groundAt(x + nx * 0.3, z + nz * 0.3) - building.y + begin, spans.lowest),
            v = foot + 0.3 + risen + (chance() - 0.5) * 0.3,
            high = spans.highest + top - foot;
          if (v > foot + high) continue;
          isOver = false;
          const span = spans.at(at, v);
          if (!span) continue;
          const cover = coverAt(at, v, foot, high);
          let size = lerp(0.8, 1.2, chance()),
            kind = cover > THICK ? 'Thick' : cover > THIN ? 'Thin' : 'bareStems';
          if (cover < STRAY || (cover < THIN && chance() < 0.55)) continue;
          if (cover < THIN) size *= 0.75;
          if (cover > THIN && fbm((begins + at) / 1.7 + 40, v / 3.4, 2, 9) < 0.18 + dead * 0.62) kind = 'bareStems';
          const beside = roomBeside([x, z], side, v, REACH * size);
          if (!beside) continue;
          // what would come through the wall beside it stands so much farther off, or is so much smaller
          const [left, right] = beside;
          size = Math.min(size, (left + right) / (2 * REACH));
          if (size < LEAST) continue;
          at += Math.max(0, REACH * size - left) - Math.max(0, REACH * size - right);
          [x, z] = [from[0] + ax * at, from[1] + az * at];
          const room = roomAt(span, at, v, over > 0 && cover > 1.1 - over * 0.8);
          if (room < ROUND * size) {
            size = room / ROUND;
            if (size < LEAST) continue;
            if (kind === 'Thick') kind = 'Thin';
          }
          const out =
            0.01 + (kind === 'Thick' ? BULGE * clamp(cover - THICK, 0, 1) * (0.4 + 1.2 * fbm((begins + at) / 1.9, v / 1.9 + 70, 2, 5)) : 0);
          put(
            kind,
            [x + nx * out, building.y + v, z + nz * out],
            size,
            turn + (chance() - 0.5) * 0.12,
            lerp(0.8, 1.16, fbm((begins + at) / 3, v / 3, 2, 13)),
          );
        }
        if (isOver) break;
      }
      const next = sides[i + 1];
      if (next && nx * next.ax + nz * next.az < -0.2) roundCorner(side, next, coverAt);
      begins += length;
    });

    // A corner that stands out: patches across it, or its edge would cut through the green as a line.
    function roundCorner(side, next, coverAt) {
      const [nx, nz] = [side.nx + next.nx, side.nz + next.nz],
        long = Math.hypot(nx, nz),
        [x, z] = [next.from[0] + (nx / long) * 0.03, next.from[1] + (nz / long) * 0.03],
        foot = Math.max(groundAt(x, z) - building.y + begin, side.spans.lowest),
        high = side.spans.highest + top - foot;
      for (let v = foot + 0.3; v < foot + high; v += STEP[1] * 0.9) {
        const cover = coverAt(side.length, v, foot, high),
          beside = roomBeside([x, z], { ax: nz / long, az: -nx / long, nx: nx / long, nz: nz / long }, v, REACH),
          room = beside ? Math.min(...beside) : 0;
        if (cover < THIN || room < LEAST) continue;
        put(
          cover > THICK ? 'Thick' : 'Thin',
          [x, building.y + v, z],
          Math.min(room / REACH, lerp(0.7, 1, chance())),
          Math.atan2(nx, nz),
          lerp(0.85, 1.1, chance()),
        );
      }
    }
  }
}

// The tongues it rises in along a wall: each says how much of it is at `u` metres along and `t` of the way up.
function tonguesOf(length, { tongue, full, chance }) {
  const many = Math.max(1, Math.round(length / tongue));
  return Array.from({ length: many }, (_, k) => {
    const middle = ((k + 0.5 + (chance() - 0.5) * 0.5) / many) * length,
      half = (length / many) * lerp(0.3, 0.62, Math.max(full, chance())),
      tall = lerp(lerp(0.55, 0.95, full), 1.05, chance()),
      lean = (chance() - 0.5) * 0.9;
    return (u, t) => {
      const up = t / tall,
        broad = half * (0.55 + 0.6 * sstep(0.05, 0.55, up)) * Math.sqrt(clamp(1 - ((up - 0.72) / 0.32) ** 2 * (up > 0.72), 0, 1));
      return broad > 0.05 ? clamp(1.25 * (1 - (Math.abs(u - middle - lean * t) / broad) ** 2), 0, 1) : 0;
    };
  });
}

// How far a patch may reach at a place of a wall before it meets a window or a door, metres.
function roomAt({ front, shift, turned }, u, v, isBold) {
  const own = turned ? shift - u : u + shift;
  return front.holes.reduce((least, { kind, u0, u1, v0, v1 }) => {
    if (kind === 'window' && isBold) return least;
    const [du, dv] = [Math.max(u0 - own, own - u1), Math.max(v0 - v, v - v1)],
      off = du > 0 && dv > 0 ? Math.hypot(du, dv) : Math.max(du, dv);
    return Math.min(least, off + (kind === 'window' ? 0.12 : -0.1));
  }, Infinity);
}

// Whether anything between two heights is built at a place of the world: a room of the house, or a house that stands against it. (A creeper keeps off the bodies of these: it need not know their rooms.)
function builtAbout(building) {
  const { at, y, turn, beside = [] } = building,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    rooms = roomsOfHouses([building]);
  return (x, z, low, high) => {
    if (rooms.at(x, z, y + low, y + high)) return true;
    const [dx, dz] = [x - at[0], z - at[1]],
      [px, pz] = [dx * cos - dz * sin, dx * sin + dz * cos];
    return beside.some(other => other.low < high && other.top > low && insidePolygon(other.outline, px, pz));
  };
}

// The fronts of a house where they stand, each with the way out of it.
function frontsInWorld({ at, turn, outline, storeys, fronts }) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    world = ([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos];
  return fronts.map(front => {
    const [from, to] = [world(front.from), world(front.to)],
      length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
      [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
      line = (storeys[front.storeys[0]]?.outline ?? outline).map(world),
      isLeft = insidePolygon(line, (from[0] + to[0]) / 2 + az * 0.05, (from[1] + to[1]) / 2 - ax * 0.05);
    return { front, from, length, ax, az, nx: isLeft ? -az : az, nz: isLeft ? ax : -ax };
  });
}

// The wall between two places: its line, its way out, and the fronts of all the storeys that stand on it.
function sideOf(fronts, foot, last, { name, grounded }) {
  const long = Math.hypot(last[0] - foot[0], last[1] - foot[1]),
    [dx, dz] = [(last[0] - foot[0]) / long, (last[1] - foot[1]) / long],
    onIt = fronts
      .map(each => {
        const along = dx * each.ax + dz * each.az,
          put = ([x, z]) => (x - each.from[0]) * each.ax + (z - each.from[1]) * each.az,
          off = ([x, z]) => (x - each.from[0]) * each.nx + (z - each.from[1]) * each.nz,
          ends = [put(foot), put(last)].sort((p, q) => p - q);
        return {
          ...each,
          along,
          off: Math.max(Math.abs(off(foot)), Math.abs(off(last))),
          shared: Math.min(ends[1], each.length) - Math.max(ends[0], 0),
        };
      })
      .filter(({ along, off, shared }) => Math.abs(along) > ALIKE && off < OFF && shared > 0.4);
  if (!onIt.length) throw new RangeError(`${name}: no wall runs from ${foot} to ${last}`);
  const { nx, nz, from, ax, az } = onIt.reduce((best, one) => (one.shared > best.shared ? one : best)),
    onWall = ([x, z]) => {
      const u = (x - from[0]) * ax + (z - from[1]) * az;
      return [from[0] + ax * u, from[1] + az * u];
    },
    [begin, end] = [onWall(foot), onWall(last)],
    length = Math.hypot(end[0] - begin[0], end[1] - begin[1]),
    way = [(end[0] - begin[0]) / length, (end[1] - begin[1]) / length],
    placed = onIt.map(each => ({
      ...each,
      turned: each.along < 0,
      shift: (begin[0] - each.from[0]) * each.ax + (begin[1] - each.from[1]) * each.az,
      low: each.front.levels[0],
      high: each.front.levels.at(-1),
    })),
    least = Math.min(...placed.map(({ low }) => low)),
    spans = {
      lowest: grounded ? -Infinity : least,
      highest: Math.max(...placed.map(({ high }) => high)),
      // the front of a place on it
      at: (u, v) =>
        placed.find(({ low, high, shift, turned, length: all }) => {
          const own = turned ? shift - u : u + shift;
          return own > 0 && own < all && (v >= low || (grounded && low === least)) && (v < high || high === spans.highest);
        }),
    };
  return { from: begin, ax: way[0], az: way[1], nx, nz, length, turn: Math.atan2(nx, nz), spans };
}
