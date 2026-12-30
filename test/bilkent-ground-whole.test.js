// The ground of the campus is whole: no look falls through it, its roads and kerbs run round, and nothing that is not asphalt lies on a road.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { lineDistance } from '../geometry/ground/path-field.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { layAround } from '../geometry/premises/around-house.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { closedSquares } from '../geometry/premises/closed-squares.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { closedBody, closedPlans } from '../examples/bilkent/bodies.js';
import { BUILDINGS, laidPlans, plans } from '../examples/bilkent/buildings.js';
import { HOUSES } from '../examples/bilkent/data/houses.js';
import { DEAN_PARK } from '../examples/bilkent/data/map.js';
import { bareLand } from '../examples/bilkent/levels.js';
import { STAFF_HOUSES, staffAreas } from '../examples/bilkent/staff-quarter.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { roadSheet, ROUND_ROADS } from '../examples/bilkent/outskirts.js';
import { startRoads } from '../examples/bilkent/life/roads.js';
import { BAYS } from '../examples/bilkent/roads.js';
import { createSight } from './seen-ground.js';

const ground = campusGround(laidPlans),
  land = layCountry(ground),
  { kerbs, isOnRoad } = roadSheet(),
  told = ([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`;

// Bends that are no part of a round one: more than a few degrees at once, and tighter than any stone is cut.
const TURN = 0.16, // radians
  TIGHT = 0.15; // metres, the radius
function kinks(line, closed) {
  return line.flatMap((point, i) => {
    if (!closed && (!i || i === line.length - 1)) return [];
    const [before, after] = [line.at(i - 1), line[(i + 1) % line.length]],
      [ax, az, bx, bz] = [point[0] - before[0], point[1] - before[1], after[0] - point[0], after[1] - point[1]],
      turn = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)),
      // a bend's pieces are alike; beside a long straight one the short one counts
      long = Math.min(Math.hypot(ax, az), Math.hypot(bx, bz));
    return turn > TURN && (turn > 0.32 || long / turn < TIGHT) ? [`${told(point)}: ${turn.toFixed(2)}`] : [];
  });
}

test('the ground nearest to the square stays within the opening geometry budget', () => {
  // The land itself took 117,216 faces round the square; the lines, arrows, humps and kept bays painted on its roads, the pavements, the paved islands and the grit at the foot of every kerb take some 49,000 more. Count faces
  // rather than time a busy machine.
  // As much land as 48 squares of 48 metres hold, however large those are that it is laid in.
  const area = 48 ** 3,
    budget = 220000;
  let [faces, laid, i] = [0, 0, 0];
  while (laid < area) {
    const { x0, z0, x1, z1 } = land.tiles[i],
      size = (x1 - x0) * (z1 - z0);
    faces += land.buildTile(i++).faces * Math.min(1, (area - laid) / size);
    laid += size;
  }
  assert.ok(i <= land.first);
  assert.ok(faces <= budget, `${faces} faces, budget ${budget}`);
});

test('the bank clears the ground floor glazing of the two houses by the market', () => {
  for (const row of HOUSES.filter(house => house.isInCorner)) {
    const plan = closedBody(row, bareLand),
      building = readBuilding(plan);
    let count = 0;
    for (const { from, to, length, holes } of building.fronts) {
      for (const { kind, u0, u1, v0, storey } of holes) {
        if (kind !== 'window' || storey !== plan.cellars) continue;
        for (const u of [u0, (u0 + u1) / 2, u1]) {
          const x = plan.at[0] + from[0] + ((to[0] - from[0]) * u) / length,
            z = plan.at[1] + from[1] + ((to[1] - from[1]) * u) / length,
            clear = plan.y + v0 - land.heightAt(x, z);
          assert.ok(clear > 0.05, plan.name + ' sill ' + told([x, z]) + ' clears the bank by ' + clear);
          count++;
        }
      }
    }
    assert.ok(count > 0, plan.name);
  }
});

test('the pavements of the staff quarter go clear of every house', () => {
  const pavements = staffAreas().filter(area => area.surface === 'setts');
  assert.ok(pavements.length);
  for (const { line } of STAFF_HOUSES) {
    const ring = readMapLine(line);
    for (const [i, [x, z]] of ring.entries()) {
      const [x0, z0] = ring.at(i - 1),
        steps = Math.ceil(Math.hypot(x - x0, z - z0) * 2);
      for (let k = 0; k < steps; k++) {
        const a = x0 + ((x - x0) * k) / steps,
          b = z0 + ((z - z0) * k) / steps;
        for (const road of pavements) if (lineDistance(road.line, a, b) < road.width / 2) assert.fail('pavement at ' + told([a, b]));
      }
    }
  }
});

test('the car park opposite the market holds the road level to its eastern edge', () => {
  for (const z of [-400, -390, -380, -370]) {
    const rise = land.heightAt(217, z) - land.heightAt(207, z);
    assert.ok(Math.abs(rise) < 0.3, `market terrace at ${z} rises ${rise} m in 10 m`);
  }
});

test('the bays in the recess of the student deans lie level, and their driveway comes down to them evenly', () => {
  const lot = readMapLine(DEAN_PARK),
    bays = BAYS.filter(({ x, z }) => insidePolygon(lot, x, z));
  assert.ok(bays.length >= 3, `${bays.length} bays`);
  for (const {
    x,
    z,
    way: [a, b],
  } of bays) {
    const at = (along, aside) => land.heightAt(x + a * along - b * aside, z + b * along + a * aside);
    for (const v of [-0.8, 0, 0.8]) assert.ok(Math.abs(at(-2, v) - at(2, v)) / 4 < 0.05, `along the bay at ${told([x, z])}`);
    for (const u of [-1.4, 0, 1.4]) assert.ok(Math.abs(at(u, -0.75) - at(u, 0.75)) / 1.5 < 0.05, `across the bay at ${told([x, z])}`);
  }
  for (let x = 92; x < 124; x++) {
    const slope = Math.abs(land.heightAt(x + 1, -360) - land.heightAt(x, -360));
    // the street's junction lies level first; a ramp for cars may fall one in seven
    assert.ok(slope < (x < 98 ? 0.2 : 0.145), `the driveway at ${x} has a slope of ${slope}`);
  }
});

test('every road and every kerb runs round its bends', () => {
  assert.deepEqual(
    ROUND_ROADS.flatMap(({ line }) => kinks(line, false)),
    [],
  );
  assert.deepEqual(
    kerbs.flatMap(line => kinks(line, true)),
    [],
  );
});

test('a kerb has asphalt on one side and none on the other, all the way round', () => {
  const wrong = [];
  for (const line of kerbs)
    line.forEach((to, i) => {
      const from = line.at(i - 1),
        long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      if (long < 0.05) return;
      const [x, z] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2],
        [nx, nz] = [(-(to[1] - from[1]) / long) * 0.12, ((to[0] - from[0]) / long) * 0.12];
      if (isOnRoad(x + nx, z + nz) === isOnRoad(x - nx, z - nz)) wrong.push(told([x, z]));
    });
  assert.deepEqual(wrong, []);
});

test('no steps, no path, no bed and no house lies on a road', () => {
  const found = new Map(),
    ONE = 0.5; // metres from look to look
  let looks = 0;
  for (const { line, width, isLane } of ROUND_ROADS)
    for (let i = 1; i < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
        long = Math.hypot(bx - ax, bz - az),
        half = width / 2 - 0.1;
      for (let u = 0; u < long; u += ONE)
        for (let v = -half; v <= half; v += ONE) {
          const [x, z] = [ax + ((bx - ax) * u - (bz - az) * v) / long, az + ((bz - az) * u + (bx - ax) * v) / long],
            isRoad = isOnRoad(x, z),
            area = land.areaAt(x, z);
          // an island may take of a road's side, and never its middle
          if (!isRoad && Math.abs(v) > half * 0.6) continue;
          looks++;
          if (isRoad && (area?.group === 'road' || ['marking', 'metal', 'concrete'].includes(area?.surface))) continue; // its lines, and the iron of its drains
          if (isLane && area?.surface === 'soil') continue; // a tree's square between the cars
          const key = area?.isHole ? 'a house' : area?.stepAt ? 'steps' : (area?.surface ?? 'the land');
          found.set(key, [...(found.get(key) ?? []), told([x, z])]);
        }
    }
  assert.ok(looks > 500000, `${looks} places`);
  assert.deepEqual(
    [...found].map(([key, places]) => `${key}: ${places.length} at ${places.slice(0, 3).join(' ')}`),
    [],
  );
});

test('whoever drives keeps on the asphalt, and no car stands on the grass', () => {
  const off = [],
    { traffic, buses, update } = startRoads(() => 0);
  let [looks, over] = [0, 0];
  for (let second = 0; second < 400; second++) {
    for (let i = 0; i < 10; i++) update(0.1);
    for (const { x, z, yaw, length, width } of [...traffic.bodies, ...buses]) {
      if (!isOnRoad(x, z)) off.push(told([x, z]));
      const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
      for (const [along, side] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        const [u, v] = [along * length * 0.35, side * width * 0.4];
        looks++;
        if (!isOnRoad(x + dx * u + dz * v, z + dz * u - dx * v)) over++;
      }
    }
  }
  // a wheel over the kerb in a tight turn now and then, no more
  assert.ok(over < looks * 0.004, `${over} of ${looks} wheels`);
  for (const { x, z } of BAYS) if (!isOnRoad(x, z)) off.push(told([x, z]));
  assert.deepEqual(off, []);
});

test('wherever one stands and looks down on the campus, something is there', () => {
  const sight = createSight(),
    box = { x0: -520, x1: 620, z0: -560, z1: 480 },
    PAST = 10, // metres within its border: beyond that nothing is built here to look at
    ROUND = 60; // metres about it whose tiles are built too: a flight of steps lies in the one of its middle
  land.tiles.forEach((tile, i) => {
    if (tile.x1 > box.x0 - ROUND && tile.x0 < box.x1 + ROUND && tile.z1 > box.z0 - ROUND && tile.z0 < box.z1 + ROUND)
      sight.add(land.buildTile(i), 'the ground');
  });
  const doors = [];
  for (const plan of laidPlans) {
    const building = readBuilding(plan),
      isOpen = plans.includes(plan), // the walls of one that is shut stand among the closed ones
      [cos, sin] = [Math.cos(building.turn), Math.sin(building.turn)],
      { at, y } = building,
      toWorld = ([u, up, v]) => [at[0] + u * cos + v * sin, y + up, at[1] - u * sin + v * cos],
      { faces, painted } = isOpen ? buildOutside(building) : {},
      [stone, paint] = [new CityFaces(), new CityFaces()];
    layAround(building, plan.around ?? {}).build(stone, paint);
    for (const part of [faces, painted, stone, paint].filter(Boolean)) sight.add(part.parts?.() ?? part, building.name, toWorld);
    for (const door of building.doors.filter(({ isOuter }) => isOuter)) {
      const [x, , z] = toWorld([door.x, 0, door.z]);
      doors.push({
        ...{ x, z, half: door.opening.wide / 2 + 0.25, y0: y + door.y - 0.35, y1: y + door.y + door.opening.high + 0.3 },
        ...{ ax: door.ax * cos + door.az * sin, az: -door.ax * sin + door.az * cos },
      });
    }
  }
  for (const { walls, panes } of closedSquares(closedPlans(Object.keys(BUILDINGS))))
    for (const part of [walls, panes]) if (part) sight.add(part, 'a house');
  // through a door one looks into rooms, which are not built here
  const byDoor = ([px, py, pz], [wx, wy, wz]) =>
    doors.some(({ x, z, ax, az, half, y0, y1 }) => {
      const over = wx * -az + wz * ax;
      if (Math.abs(over) < 1e-6) return false;
      const far = ((x - px) * -az + (z - pz) * ax) / over,
        high = py + wy * far;
      return far > -0.5 && far < 12 && Math.abs((px + wx * far - x) * ax + (pz + wz * far - z) * az) < half && high > y0 && high < y1;
    });
  const rooms = ground.holes.filter(({ open }) => open).map(({ points }) => points),
    places = new Map(),
    HALF = 0.5; // metres between two places
  const near = (x, z, reach) => {
    for (let i = Math.round((x - reach) / HALF); i <= Math.round((x + reach) / HALF); i++)
      for (let j = Math.round((z - reach) / HALF); j <= Math.round((z + reach) / HALF); j++)
        places.set(i * 65536 + j, [i * HALF + 0.013, j * HALF + 0.017]);
  };
  const along = (line, reach) =>
    line.forEach((to, i) => {
      if (!i) return;
      const from = line[i - 1],
        count = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]));
      for (let k = 0; k <= count; k++) near(from[0] + ((to[0] - from[0]) * k) / count, from[1] + ((to[1] - from[1]) * k) / count, reach);
    });
  for (const { from, to, width = 2 } of ground.flights) along([from, to], width / 2 + 2);
  for (const { points } of [...ground.holes, ...ground.basins]) if (points) along([...points, points[0]], 2.5);
  for (let x = box.x0; x < box.x1; x += 2) for (let z = box.z0; z < box.z1; z += 2) near(x, z, 0.1);
  const slant = Math.SQRT1_2,
    ways = [[0, -1, 0], [slant, -slant, 0], [-slant, -slant, 0], [0, -slant, slant], [0, -slant, -slant]], // prettier-ignore
    // a look may run just between two faces that meet; one of a hole's looks does not
    beside = [[0, 0], [0.02, 0.013], [-0.017, 0.02]], // prettier-ignore
    IN_WALL = [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]], // prettier-ignore
    bad = [];
  let looks = 0;
  for (const [x, z] of places.values()) {
    if (x < box.x0 + PAST || x > box.x1 - PAST || z < box.z0 + PAST || z > box.z1 - PAST) continue;
    // nobody stands in a wall
    if (rooms.some(points => IN_WALL.some(([dx, dz]) => insidePolygon(points, x + dx, z + dz)))) continue;
    const y = land.heightAt(x, z) + 1.6;
    looks++;
    if (ways.some(way => beside.every(([dx, dz]) => !sight.look([x + dx, y, z + dz], way)) && !byDoor([x, y, z], way))) bad.push([x, z]);
  }
  assert.ok(looks > 300000, `${looks} places`);
  assert.deepEqual(bad.map(told), []);
});

test('the grid runs down the promenade and turns below the statue, with cast covers clear of the treads', () => {
  const walk = land.areaAt(-17, 277),
    square = land.areaAt(-29, 22);
  assert.equal(walk.surface, 'setts');
  assert.equal(ground.fans[walk.seed - 4].pattern, 'quarters');
  assert.equal(square.seed, walk.seed);
  assert.ok(Math.abs(square.turn - walk.turn - Math.PI / 4) < 1e-6);
  const drains = ground.areas.filter(area => area.surface === 'drain' && area.line[0][1] > 150);
  assert.equal(drains.length, 3);
  for (const {
    line: [[ax, az], [bx, bz]],
  } of drains) {
    for (const t of [0.03, 0.25, 0.5, 0.75, 0.97]) {
      const x = ax + (bx - ax) * t,
        z = az + (bz - az) * t;
      assert.equal(land.surfaceAt(x, z), 'drain', told([x, z]));
      for (const side of [-0.18, 0.18]) assert.ok(Math.abs(land.heightAt(x, z + side) - land.heightAt(x, z)) < 0.025, told([x, z]));
    }
  }
});
