/**
 * What of a building stands in the way of whoever walks or flies, and what bears them: its floors, walls, stairs, rails and roof as upright prisms
 * (`createPrismField`, motion/solids/prism-field.js), with nothing in its doorways. Worker-safe.
 *
 * ```js
 * const plan = {
 *   name: 'Reading room',
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 * };
 * const field = createPrismField(buildingSolids(readBuilding(plan)));
 * spaces.addOverhead(field); // walkers
 * spaces.solids.add(field); // flyers
 * ```
 *
 * @level part
 * @need the floors, walls and stairs of a building with rooms, to walk on and be stopped by
 * @module
 */
import { cutBy } from '../../math/plane/polygon-cut.js';
import { barrelHeight } from './barrel-roof.js';
import { roofSpan } from './roof-span.js';
import { barrelSolids } from './barrel-lantern.js';
import { roundHallLantern } from './hall-lantern.js';
import { roundRoofLights } from './roof-lights.js';
import { FOOTING, SLAB, ceilingOf } from './plan-rooms.js';
import { leaningSolids } from './leaning-fronts.js';
import { archesIn } from './plan-walls.js';
import { crownOver } from './front-plan.js';
import { slopingSides, standsOverRoof } from './pitched-roof.js';
import { raisedWalls, roofHeight, slopeSolids } from './sloped-roof.js';
import { railsOfStairs } from './stair-rails.js';
import { facesRound, wallFrom } from './stair-well.js';
import { drumWalls } from '../props/revolving-parts.js';

const RAIL_THICK = 0.07,
  SOFFIT = 0.3, // metres of stuff under a stair's steps
  PARAPET = 0.9,
  AT_WALL = 0.2,
  AT_GATE = 0.5, // metres from a rail within which a stair arrives at it
  ROOF_STEP = 0.35; // metres of height between two layers of a pitched roof

const offset = ({ from, to, length }, u, out) => {
  const [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  return [from[0] + ax * u - az * out, from[1] + az * u + ax * out];
};
// The ground plan of a stretch of wall, from `in` to `out` metres off its line, counter-clockwise.
const IN_WALL = 0.03; // metres a rail goes into the wall it ends at

const strip = (line, u0, u1, inner, outer) => [
  offset(line, u0, inner),
  offset(line, u0, outer),
  offset(line, u1, outer),
  offset(line, u1, inner),
];

/**
 * The rails of a building: where a floor ends over a drop.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @returns {{ from: number[], to: number[], length: number, y: number, room: number }[]} The drop to the right of each, `room` the one it stands in.
 */
export function railsOf(building) {
  const { rooms, walls, stairs } = building;
  const rails = walls
    .filter(wall => wall.falls)
    .map(({ a, b, from, to, length, y, gates }) =>
      rooms[a].over ? { from: to, to: from, length, y, gates, room: b, before: a } : { from, to, length, y, gates, room: a, before: b },
    );
  for (const stair of stairs) {
    const room = rooms[stair.above];
    if (room.over || !stair.rail || !stair.round) continue; // of the others `stairRails` has it
    const { hole } = stair,
      faces = facesRound(building, room);
    // round the hole with it to the right
    [...hole].reverse().forEach((from, i, round) => {
      const to = round[(i + 1) % round.length],
        length = Math.hypot(to[0] - from[0], to[1] - from[1]),
        out = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length],
        // a side along a wall needs none
        atWall = [1, -1].some(
          way =>
            wallFrom(
              faces,
              [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2],
              out.map(value => value * way),
            ) < AT_WALL,
        );
      if (!atWall) rails.push({ from, to, length, y: room.y, room: room.id });
    });
  }
  const free = rails.map(rail => betweenWalls(rail, walls));
  // where one arrives by a stair the way is free: over the whole side of its hole, or by its own breadth at a gallery's edge
  const gates = stairs.map(({ above, gate, mouth }) => ({ y: rooms[above].y, ends: rooms[above].over ? gate : mouth }));
  return free.flatMap(({ gates: told = [], ...rail }) =>
    [...gates, ...told.map(ends => ({ y: rail.y, ends }))].reduce(
      (left, { y, ends }) => (y === rail.y ? left.flatMap(each => withoutGate(each, ends)) : left),
      [rail],
    ),
  );
}

// A rail that comes to the outside of the house ends within the wall there, not in the plane one sees from the street.
function betweenWalls(rail, walls) {
  const { from, to, length, y } = rail,
    [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
    [first, last] = [from, to].map(end =>
      Math.max(
        0,
        ...walls
          .filter(wall => wall.kind === 'outer' && wall.y < y + 1 && wall.y + wall.height > y + 0.01)
          .map(wall => {
            const [wx, wz] = [(wall.to[0] - wall.from[0]) / wall.length, (wall.to[1] - wall.from[1]) / wall.length],
              [px, pz] = [end[0] - wall.from[0], end[1] - wall.from[1]],
              square = Math.abs(ax * wz - az * wx),
              along = px * wx + pz * wz;
            return square > 0.3 && Math.abs(px * wz - pz * wx) < 0.02 && along > -0.02 && along < wall.length + 0.02
              ? (wall.thick - IN_WALL) / square
              : 0;
          }),
      ),
    );
  if (!(first || last) || first + last > length - 0.1) return rail;
  const at = u => [from[0] + ax * u, from[1] + az * u];
  return { ...rail, from: at(first), to: at(length - last), length: length - first - last };
}

// What is left of a rail beside a way through it.
function withoutGate(rail, ends) {
  const { from, to, length } = rail,
    [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
    [a, b] = ends.map(([x, z]) => ({ u: (x - from[0]) * ax + (z - from[1]) * az, off: Math.abs((z - from[1]) * ax - (x - from[0]) * az) }));
  if (a.off > AT_GATE || b.off > AT_GATE) return [rail];
  const [low, high] = [Math.min(a.u, b.u), Math.max(a.u, b.u)];
  if (high < 0.05 || low > length - 0.05) return [rail];
  const at = u => [from[0] + ax * u, from[1] + az * u];
  return [[0, low], [high, length]].filter(([u0, u1]) => u1 - u0 > 0.15).map(([u0, u1]) => ({ ...rail, from: at(u0), to: at(u1), length: u1 - u0 })); // prettier-ignore
}

/**
 * The floor of a room without the holes of its stairs, as convex pieces.
 *
 * @param {object} room Of `readBuilding`.
 * @param {number[][][]} [parts] In place of its own, what lies within its walls.
 * @param {number[][][]} [holes] In place of those of its floor.
 * @returns {number[][][]}
 */
export const floorOf = (room, parts = room.parts, holes = room.holes.flatMap(({ pieces }) => pieces)) =>
  holes.reduce((list, hole) => list.flatMap(part => cutBy(part, hole).outside), parts);

/**
 * The solid ceiling over a room, before trimming its edges to the inside of the walls.
 * A flyer below a dropped ceiling meets the same openings as the light above it.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @param {object} room One of its rooms.
 * @param {number[][][]} [parts] Convex pieces within the walls, or the whole room by default.
 * @returns {number[][][]} Convex pieces, metres in the plan.
 */
export function ceilingOver(building, room, parts = room.parts) {
  if (room.isOpenAbove) return [];
  const above = building.rooms.filter(each => each.under === room),
    holes = [...room.wells.flatMap(({ pieces }) => pieces), ...above.flatMap(({ parts }) => parts)];
  return roundHallLantern(roundRoofLights(floorOf(room, parts, holes), room.rooflights), room.lantern);
}

// A wall of arches: its piers, and what stands under and over its openings.
function piersOf(wall, add) {
  const { y, height, thick, length } = wall,
    put = (u0, u1, v0, v1) =>
      v1 - v0 > 0.05 && u1 - u0 > 0.01 && add({ points: strip(wall, u0, u1, -thick / 2, thick / 2), y0: y + v0, y1: y + v1 });
  let left = 0;
  for (const { u0, u1, tiers } of archesIn(wall)) {
    put(left, u0, 0, height);
    let low = 0;
    for (const { v0, v1 } of tiers) {
      put(u0, u1, low, v0);
      low = v1;
    }
    put(u0, u1, low, height);
    left = u1;
  }
  put(left, length, 0, height);
}

// The steps of a flight, each a prism to stand on.
function flightSolids(flight, add, moving) {
  const { from, to, y0, y1, width, steps } = flight,
    length = Math.hypot(to[0] - from[0], to[1] - from[1]),
    line = { from, to, length },
    rise = (y1 - y0) / steps,
    tread = length / steps;
  for (let i = 0; i < steps; i++) {
    const top = y0 + rise * (i + 1),
      [u0, u1] = [tread * i, tread * (i + 1)];
    add({ points: strip(line, u0, u1, -width / 2, width / 2), y0: Math.max(y0 - SLAB, top - rise - SOFFIT), y1: top, floor: true });
    // A moving stair has its own balustrades on each lane, including between two lanes.
    if (moving)
      for (const side of [-1, 1]) {
        const edge = (side * (width - moving.side)) / 2;
        add({
          points: strip(line, u0, u1, edge - moving.side / 2, edge + moving.side / 2),
          y0: top - rise,
          y1: top + (moving.rail ?? 0.95),
        });
      }
  }
}

// A roof that slopes from the edges of a convex outline, or from its two long ones alone, as layers that may be stood on.
function pitchedSolids(outline, roof, y, add) {
  if (roof.kind === 'gabled' || roof.kind === 'barrel') {
    const {
        corners: [from, to],
        long: length,
        wide,
      } = roofSpan(outline, roof.along),
      curved = roof.kind === 'barrel',
      rise = roof.rise ?? (curved ? 1.5 : (wide * roof.slope) / 2),
      count = Math.max(1, Math.ceil(rise / ROOF_STEP));
    for (let i = 0; i < count; i++) {
      const off = (wide * i) / (2 * count),
        middle = off + wide / (4 * count),
        up = curved ? barrelHeight(middle, wide, rise) : (2 * middle * rise) / wide;
      add({ points: strip({ from, to, length }, 0, length, off - wide, -off), y0: y - SLAB, y1: y + up, floor: true });
    }
    return;
  }
  const isSloping = slopingSides(outline, roof),
    sides = outline
      .map((from, i) => {
        const to = outline[(i + 1) % outline.length],
          length = Math.hypot(to[0] - from[0], to[1] - from[1]);
        return { from, to, length };
      })
      .filter((_, i) => isSloping[i]);
  for (let layer = 0; layer < 60; layer++) {
    const inwards = ((layer + 0.5) * ROOF_STEP) / roof.slope;
    let left = outline;
    for (const side of sides) {
      // the half of the plan that lies so far within this side
      const far = strip(side, -1e3, side.length + 1e3, -1e3, -inwards);
      left = left && cutBy(left, far).inside;
    }
    if (!left) return;
    add({ points: left, y0: y + layer * ROOF_STEP - 0.05, y1: y + (layer + 1) * ROOF_STEP, floor: true });
  }
}

/**
 * Places a plan's prisms in the world, including fittings added after the house stands.
 *
 * @param {{ at: number[], y: number, turn: number }} building As read by `readBuilding`.
 * @returns {(prism: object) => object} Use `solids.map(placePrism(building))` for the prisms of `layAround`.
 */
export function placePrism({ at, y, turn }) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return ({ points, y0, y1, ...more }) => ({
    points: points.map(([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos]),
    y0: y0 + y,
    y1: y1 + y,
    ...more,
  });
}

/**
 * All that stands, as prisms.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building With `grounded`, each wing has a footing at its own lowest floor. Of it are read `rooms`, `walls`, `stairs`, `doors`, `fronts`, `storeys` and `base` (the height of its lowest floor), and where it stands: `at`, `y`, `turn`.
 * @returns {{ points: number[][], y0: number, y1: number, floor?: boolean }[]} In the world.
 */
export function buildingSolids(building) {
  const { rooms, walls, stairs, doors, fronts, storeys, roof, base, grounded } = building,
    place = placePrism(building),
    solids = [],
    add = prism => solids.push(place(prism));
  for (const room of rooms) {
    const lid = ceilingOf(room);
    if (!room.isSky && !room.lid && lid < room.height - SLAB)
      for (const points of ceilingOver(building, room)) add({ points, y0: room.y + lid, y1: room.y + room.height - SLAB });
    if (room.over) continue;
    for (const points of room.court?.rim ?? floorOf(room)) add({ points, y0: room.y - SLAB, y1: room.y, floor: true });
    for (const approach of room.approaches ?? []) {
      approach.floors.forEach(add);
      approach.rails.forEach(add);
    }
    if (room.court) {
      room.court.floors.forEach(add);
      room.court.rails.forEach(add);
    }
  }
  const isSloped = roof.kind === 'sloped',
    lastTop = storeys.at(-1).y + storeys.at(-1).height,
    // a wall under a slope ends with it
    endOf = wall => {
      const top = wall.y + wall.height;
      if (!isSloped || top < lastTop - 0.01) return top;
      const over = [0, 0.5, 1].map(share => roofHeight(roof, ...offset(wall, wall.length * share, 0))).filter(high => high !== null);
      return over.length ? Math.min(top, Math.max(...over) - 0.1) : top;
    };
  for (const wall of walls) {
    if (wall.kind === 'open') continue;
    if (wall.kind === 'arches') {
      piersOf(wall, add);
      continue;
    }
    const [inner, outer] = wall.kind === 'outer' ? [-wall.thick, 0] : [-wall.thick / 2, wall.thick / 2],
      end = wall.kind === 'outer' ? 0 : wall.thick / 2, // it reaches into the walls it meets
      doorways = wall.doors
        .filter(door => !door.barred)
        .flatMap(({ u, y: sill, opening, glazed, high, ways: places }) =>
          places.map(({ off, wide }) => {
            const half = (glazed ? wide : opening.wide) / 2;
            return { u0: u + off - half, u1: u + off + half, v0: sill, v1: sill + (glazed ? high : opening.high) };
          }),
        ),
      ways = [...doorways, ...wall.holes.filter(hole => hole.kind === 'way')].sort((a, b) => a.u0 - b.u0),
      isLowest = wall.kind === 'outer' && (wall.y === base || (grounded && wall.y === storeys[wall.front.storeys[0]].y)),
      [low, high] = [wall.y - (isLowest ? FOOTING : wall.kind === 'outer' ? SLAB : 0), endOf(wall)];
    let left = -end;
    for (const { u0, u1, v0 = wall.y, v1 } of ways) {
      if (u0 > left) add({ points: strip(wall, left, u0, inner, outer), y0: low, y1: high });
      add({ points: strip(wall, u0, u1, inner, outer), y0: v1, y1: high });
      if (v0 > wall.y + 0.05 || isLowest) add({ points: strip(wall, u0, u1, inner, outer), y0: low, y1: v0 });
      left = u1;
    }
    add({ points: strip(wall, left, wall.length + end, inner, outer), y0: low, y1: high });
  }
  for (const door of doors) {
    if (door.kind !== 'revolving') continue;
    for (const [x0, z0, x1, z1] of drumWalls({ radius: door.radius + 0.03, piece: 0.4 })) {
      const place = (px, pz) => [door.x + door.ax * px + door.nx * pz, door.z + door.az * px + door.nz * pz],
        [from, to] = [place(x0, z0), place(x1, z1)],
        line = { from, to, length: Math.hypot(to[0] - from[0], to[1] - from[1]) };
      add({ points: strip(line, 0, line.length, -0.03, 0.03), y0: door.y, y1: door.y + door.high + 0.35 });
    }
  }
  for (const { flights, landing, round, moving, treads = [], strings = [], storey } of stairs) {
    if (round) {
      const { steps, high, waist = 0.16, parapet = 0.72 } = round,
        foot = storeys[storey].y,
        topOf = i => foot + (high * ((i % steps) + 1)) / steps;
      treads.forEach((points, i) => add({ points, y0: Math.max(foot - SLAB, topOf(i) - waist - high / steps), y1: topOf(i), floor: true }));
      strings.forEach((points, i) => add({ points, y0: Math.max(foot, topOf(i) - waist - high / steps), y1: topOf(i) + parapet }));
    }
    for (const flight of flights) flightSolids(flight, add, moving);
    if (landing) add({ points: landing.points, y0: landing.y - SOFFIT, y1: landing.y, floor: true });
  }
  for (const { from, to, y0, y1 } of railsOfStairs(building).flatMap(({ guards }) => guards))
    add({ points: strip({ from, to, length: Math.hypot(to[0] - from[0], to[1] - from[1]) }, 0, Math.hypot(to[0] - from[0], to[1] - from[1]), -RAIL_THICK / 2, RAIL_THICK / 2), y0, y1 }); // prettier-ignore
  for (const { from, to, length, y: foot } of railsOf(building))
    add({ points: strip({ from, to, length }, 0, length, -RAIL_THICK, 0), y0: foot - 0.05, y1: foot + 1 });
  for (const room of rooms) for (const each of columnsOf(room)) add({ points: each.points, y0: room.y, y1: room.y + room.height });
  // over the last storey, and over what of a storey the next one leaves free
  for (const storey of storeys) {
    if (isSloped && storey.index === storeys.length - 1) {
      slopeSolids(roof, add);
      continue;
    }
    for (const { lantern } of storey.rooms) if (lantern?.barrel) barrelSolids(lantern, add);
    const top = storey.y + storey.height,
      over = storeys[storey.index + 1],
      pitches = roof.hasPitches && !over ? roof.parts : [];
    for (const piece of pitches) pitchedSolids(piece, roof, top, add);
    for (const points of pitches.reduce((list, by) => list.flatMap(part => cutBy(part, by).outside), openTop(storey, over)))
      add({ points, y0: top - SLAB, y1: top, floor: true });
  }
  leaningSolids(fronts, add);
  for (const front of fronts) {
    const { kind = 'parapet', high = PARAPET } = crownOver(front) ?? {},
      raised = raisedWalls(roof, front);
    for (const { from, to, high: under } of raised) add({ points: strip(front, from, to, -0.25, 0), y0: front.levels.at(-1), y1: under });
    if (raised.length) continue;
    const isUnderRoof = !roof.parapet && (roof.hasPitches || isSloped) && !(roof.kind === 'pitched' && standsOverRoof(front));
    if (kind !== 'parapet' || (isUnderRoof && front.storeys.includes(storeys.length - 1))) continue;
    for (const { from, to } of front.bare)
      add({ points: strip(front, from, to, -0.25, 0), y0: front.levels.at(-1), y1: front.levels.at(-1) + high });
  }
  return solids;
}

/**
 * What of a storey's rooms nothing is built over, as convex pieces: where its flat roof lies. A room that says its ceiling is open has none.
 *
 * @param {object} storey @param {object} [over] The next one, if there is one.
 * @returns {number[][][]}
 */
export function openTop(storey, over) {
  const cover = over ? over.rooms.flatMap(room => room.parts) : [];
  return storey.rooms
    .filter(room => !room.isSky && !room.isOpenAbove)
    .flatMap(room => floorOf(room, room.parts, room.lantern?.barrel ? [...cover, room.lantern.hole] : cover));
}

/**
 * Where the columns of a room stand.
 *
 * @param {object} room Of `readBuilding`.
 * @returns {{ x: number, z: number, wide: number, round: boolean, points: number[][], told: object }[]}
 */
export function columnsOf(room) {
  const told = room.told.columns;
  if (!told || room.over) return [];
  const { every = [6, 6], wide = 0.45, round = false } = told,
    all = room.parts.flat(),
    [x0, x1] = [Math.min(...all.map(p => p[0])), Math.max(...all.map(p => p[0]))],
    [z0, z1] = [Math.min(...all.map(p => p[1])), Math.max(...all.map(p => p[1]))],
    row = (low, high, step) => {
      const count = Math.max(0, Math.round((high - low) / step) - 1);
      return Array.from({ length: count }, (_, i) => low + ((high - low) * (i + 1)) / (count + 1));
    },
    places = told.at ?? row(x0, x1, every[0]).flatMap(x => row(z0, z1, every[1]).map(z => [x, z])),
    half = wide / 2;
  return places.map(([x, z]) => ({ x, z, wide, round, told, points: [[x - half, z - half], [x - half, z + half], [x + half, z + half], [x + half, z - half]] })); // prettier-ignore
}
