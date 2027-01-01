// The ground of the campus is whole: no look falls through it, its roads and kerbs run round, and nothing that is not asphalt lies on a road.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layFlight } from '../geometry/ground/outdoor-flight.js';
import { footOfDoor } from '../geometry/ground/fitted-ways.js';
import { heldHeights } from '../geometry/ground/ground-heights.js';
import { lineDistance } from '../geometry/ground/path-field.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { groundAround, layAround } from '../geometry/premises/around-house.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { closedSquares } from '../geometry/premises/closed-squares.js';
import { doorsOut } from '../geometry/premises/doors-out.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { insidePolygon, stretchCrossing } from '../math/plane/polygon.js';
import { turnedAbout } from '../math/plane/turned.js';
import { closedBody, closedPlans } from '../examples/bilkent/bodies.js';
import { BUILDINGS, laidPlans, plans } from '../examples/bilkent/buildings.js';
import { HOUSES } from '../examples/bilkent/data/houses.js';
import { DEAN_PARK, MOWN_GROVE, PARKING, PATHS, STEPS, WOODS } from '../examples/bilkent/data/map.js';
import { UPPER_COURT } from '../examples/bilkent/data/food-terrace.js';
import { BENCHES } from '../examples/bilkent/things.js';
import { WALK_POSTS } from '../examples/bilkent/data/promenade.js';
import { LEVELS, bareLand } from '../examples/bilkent/levels.js';
import { STAFF_HOUSES, staffAreas } from '../examples/bilkent/staff-quarter.js';
import { poolHouse } from '../examples/bilkent/dorms/sports-hall.js';
import { SLOPE } from '../examples/bilkent/dorms/crossings.js';
import { campusGround, crossings } from '../examples/bilkent/ground.js';
import { kerbSides } from '../examples/bilkent/road-looks.js';
import { PLAIN, roadSheet, ROUND_ROADS } from '../examples/bilkent/outskirts.js';
import { startRoads } from '../examples/bilkent/life/roads.js';
import { BAYS } from '../examples/bilkent/roads.js';
import { solidBox } from '../motion/solids/solid-field.js';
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

test('the ground nearest to the square stays within the opening geometry budget', t => {
  // Some 150,000 as it is laid now: half are the land and its roads, the rest the marks, the pavements, the paved islands and every kerb. Count faces rather than time a busy machine.
  // As much land as 48 squares of 48 metres hold, however large those are that it is laid in.
  const area = 48 ** 3,
    budget = 172000;
  let [faces, laid, i] = [0, 0, 0];
  while (laid < area) {
    const { x0, z0, x1, z1 } = land.tiles[i],
      size = (x1 - x0) * (z1 - z0);
    faces += land.buildTile(i++).faces * Math.min(1, (area - laid) / size);
    laid += size;
  }
  assert.ok(i <= land.first);
  t.diagnostic(`${faces} faces in the first ${area} square metres`);
  assert.ok(faces <= budget, `${faces} faces, budget ${budget}`);
});

test('car parks lie about level, but for the narrow ones along a steep road', t => {
  const STEEP = 0.08,
    LARGE = 400, // square metres
    ALONG_A_FALL = '254,-156', // the road through it falls eight metres on its way
    steep = [];
  let [area, over] = [0, 0];
  for (const points of PARKING.map(line => readMapLine(line))) {
    const [xs, zs] = [0, 1].map(axis => points.map(point => point[axis])),
      falls = [];
    let [east, south] = [0, 0];
    for (let x = Math.min(...xs) + 0.5; x < Math.max(...xs); x++)
      for (let z = Math.min(...zs) + 0.5; z < Math.max(...zs); z++) {
        const beside = [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]; // prettier-ignore
        if (!beside.every(([a, b]) => insidePolygon(points, a, b))) continue;
        const [e, w, s, n] = beside.map(([a, b]) => land.worked(a, b));
        falls.push(Math.hypot(e - w, s - n) / 2);
        east += x;
        south += z;
      }
    area += falls.length;
    over += falls.filter(fall => fall > STEEP).length;
    falls.sort((a, b) => a - b);
    const at = [east, south].map(sum => Math.round(sum / falls.length)).join();
    if (falls.length > LARGE && falls[falls.length >> 1] > STEEP + 0.005 && at !== ALONG_A_FALL) steep.push(at);
  }
  assert.deepEqual(steep, []);
  t.diagnostic(`${over} of ${area} interior samples exceed ${STEEP * 100} % across ${PARKING.length} lots`);
  // as the land lies a quarter of it would be steeper
  assert.ok(over / area < 0.09, `${((over / area) * 100).toFixed(1)} % of the lots is steep`);
});

test('the kerb of a car park runs even, whatever walk passes it at another height', () => {
  const REACH = 3, // metres either way
    drawn = heldHeights(land.worked, ground.cell);
  let [count, uneven] = [0, 0];
  for (const points of PARKING.map(line => readMapLine(line)))
    points.forEach(([x0, z0], i) => {
      const [x1, z1] = points[(i + 1) % points.length],
        long = Math.hypot(x1 - x0, z1 - z0),
        yAt = d => drawn(x0 + ((x1 - x0) * d) / long, z0 + ((z1 - z0) * d) / long);
      for (let d = REACH; d < long - REACH; d++) {
        const off = Math.abs(yAt(d) - (yAt(d - REACH) + yAt(d + REACH)) / 2);
        count++;
        if (off > 0.08) uneven++;
        assert.ok(off < 0.6, `${told([x0 + ((x1 - x0) * d) / long, z0 + ((z1 - z0) * d) / long])}: ${off.toFixed(2)}`);
      }
    });
  assert.ok(uneven / count < 0.02, `${((uneven / count) * 100).toFixed(1)} % of ${count}`);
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
  const drives = staffAreas().filter(area => area.surface === 'setts'),
    pavements = [...drives, ...kerbSides().walks];
  assert.ok(drives.length && pavements.length > drives.length);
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

test('no path to a door of the staff runs through a house', () => {
  const houses = [...STAFF_HOUSES.map(({ line }) => readMapLine(line)), ...PLAIN.map(({ points }) => points)],
    through = STAFF_HOUSES.filter(({ path }) =>
      readMapLine(path)
        .slice(1)
        .some(([x, z], i, all) => {
          const [x0, z0] = i ? all[i - 1] : readMapLine(path)[0],
            steps = Math.ceil(Math.hypot(x - x0, z - z0) * 2);
          return Array.from({ length: steps }, (_, k) => (k + 1) / steps).some(share =>
            houses.some(points => insidePolygon(points, x0 + (x - x0) * share, z0 + (z - z0) * share)),
          );
        }),
    );
  assert.deepEqual(
    through.map(({ door }) => door),
    [],
  );
});

test('the concrete footways follow the paved side through the northern bends', () => {
  // Ask the finished land. The staff drives used to cover these walks and the opposite verges alike.
  for (const [x, z] of [
    [118.06, -466.72],
    [144.52, -436.49], // 1598 by the shed and the turn to the market
    [60.35, -380.68],
    [96.2, -345.99],
    [102.73, -350.07], // 1609 from the grove to both sides of the junction
    [37.86, -474.19],
    [90.26, -672.28], // 1610 under the pines and by the parking terrace
  ]) {
    const walk = land.areaAt(x, z);
    assert.equal(walk.surface, 'flags', told([x, z]));
    assert.equal(walk.seed, 4, told([x, z]));
    assert.ok(walk.width >= 1.5 && walk.width < 2, told([x, z]));
  }
  for (const [x, z] of [
    [111.38, -462.9],
    [63.75, -387.59],
    [43.45, -468.89],
  ])
    assert.equal(land.surfaceAt(x, z), 'grass', told([x, z]));
  // The side street meets only the far kerb. Its end cannot cut the walk on this side.
  for (let d = -2; d <= 2; d += 0.25) {
    const x = 58.52 - 0.69 * d,
      z = -495.94 + 0.725 * d;
    assert.equal(land.surfaceAt(x, z), 'flags', told([x, z]));
  }
  assert.equal(land.surfaceAt(87.65, -665.04), 'asphalt');
  assert.equal(land.areaAt(-23, -470).seed, 7); // the western median
  assert.equal(land.surfaceAt(75.24, -455.74), 'setts');
  // The island before the west door of EE is a bed in a stone kerb (north/25): no walk runs over it, and the road passes on both sides.
  assert.equal(land.surfaceAt(109.42, -337.01), 'soil');
  for (const x of [107, 112]) assert.equal(land.surfaceAt(x, -336), 'asphalt', told([x, -336]));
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

// On a climb the inner edge of a hairpin lies at another point of the slope than its outer one.
const HAIRPIN = 6; // metres, the radius
test('every road lies level from kerb to kerb, and none has a hump', () => {
  const [tilted, humps] = [[], []];
  for (const { line, width } of ROUND_ROADS) {
    const across = width / 2 - 0.3,
      heights = [], // a metre apart
      ways = [],
      places = [];
    let skip = 0;
    for (let i = 1; i < line.length; i++) {
      const [[x0, z0], [x1, z1]] = [line[i - 1], line[i]],
        long = Math.hypot(x1 - x0, z1 - z0),
        way = [(x1 - x0) / long, (z1 - z0) / long];
      for (; skip < long; skip++) {
        const place = [x0 + way[0] * skip, z0 + way[1] * skip];
        places.push(place);
        ways.push(way);
        heights.push(land.heightAt(...place));
      }
      skip -= long;
    }
    places.forEach(([x, z], i) => {
      const [dx, dz] = ways[i],
        [from, to] = [ways[Math.max(0, i - 3)], ways[Math.min(ways.length - 1, i + 3)]],
        turn = Math.abs(Math.atan2(from[0] * to[1] - from[1] * to[0], from[0] * to[0] + from[1] * to[1])),
        side = off => land.heightAt(x - dz * off, z + dx * off),
        slope = Math.abs(side(across) - side(-across)) / (2 * across);
      if (slope > (turn > 6 / HAIRPIN ? 0.1 : 0.06)) tilted.push(`${told([x, z])}: ${(slope * 100).toFixed(1)} %`);
      if (i < 4 || i + 4 >= heights.length) return;
      const hump = Math.abs(heights[i] - (heights[i - 4] + heights[i + 4]) / 2);
      if (hump > 0.15) humps.push(`${told([x, z])}: ${hump.toFixed(2)} m`);
    });
  }
  assert.deepEqual([tilted, humps], [[], []]);
});

test('the pool landing clears the bend across the full width of the steps', () => {
  const at = turnedAbout(...poolHouse.at, poolHouse.turn),
    {
      aprons,
      flights: [stair],
    } = poolHouse.around,
    landing = aprons.find(a => a.y === stair.y0),
    [, [x0, z0], [x1, z1]] = landing.outline;
  assert.ok(stair.from[0] - Math.max(x0, x1) >= 1);
  assert.ok(z1 - z0 >= stair.width - 1e-6);
  for (let i = 0; i <= 30; i++) {
    const x = x0 + (i / 30) * (x1 - x0),
      z = z0 + (i / 30) * (z1 - z0);
    assert.ok(!isOnRoad(...at(x, z)), told(at(x, z)));
    assert.ok(isOnRoad(...at(x - 0.15, z)), 'the landing must meet the kerb');
  }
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
  const drains = ground.areas.filter(area => area.surface === 'drain' && area.line && area.line[0][1] > 150);
  assert.equal(drains.length, 3);
  for (const {
    line: [[ax, az], [bx, bz]],
  } of drains) {
    for (const [x, z, out, high] of [
      [ax, az, -1, 0.15],
      [bx, bz, 1, 0.6],
    ]) {
      const beside = x + out * 0.09,
        rise = land.heightAt(beside, z) - land.bareAt(x - out * 0.03, z);
      assert.equal(land.surfaceAt(beside, z), 'grass', told([x, z]));
      assert.ok(Math.abs(rise - high) < 0.05, `${told([x, z])}: ${rise}`);
    }
    for (const t of [0.03, 0.25, 0.5, 0.75, 0.97]) {
      const x = ax + (bx - ax) * t,
        z = az + (bz - az) * t;
      assert.equal(land.surfaceAt(x, z), 'drain', told([x, z]));
      for (const side of [-0.18, 0.18]) assert.ok(Math.abs(land.heightAt(x, z + side) - land.heightAt(x, z)) < 0.025, told([x, z]));
    }
  }
});

test('the four bench recesses beside the rill open flush onto the paving', () => {
  const recesses = BENCHES.filter(({ x, z }) => x > -40 && x < -26 && z > 68 && z < 95);
  assert.equal(recesses.length, 4);
  const walk = LEVELS.find(({ name }) => name === 'walk');
  for (const { x, z } of recesses)
    for (const dz of [-0.7, 0, 0.7])
      for (let i = -2; i <= 11; i++) {
        const u = x + (x < -33 ? 1 : -1) * i * 0.1;
        assert.equal(land.surfaceAt(u, z + dz), 'setts', told([u, z + dz]));
        assert.equal(land.heightAt(u, z + dz), walk.y, told([u, z + dz]));
      }
});

test('the promenade keeps every lamp clear of the coping and the side paths open', () => {
  const posts = readMapLine(WALK_POSTS);
  assert.equal(posts.length, 6);
  for (const [x, z] of posts) {
    assert.equal(land.surfaceAt(x, z), 'concrete', told([x, z]));
    for (const dx of [-0.3, 0.3]) {
      assert.equal(land.surfaceAt(x + dx, z), 'grass', told([x, z]));
      assert.ok(Math.abs(land.heightAt(x + dx, z) - land.bareAt(x + dx, z)) < 0.02, told([x, z]));
    }
  }
  for (const [ax, az, bx, bz] of [
    [-34, 190.6, -25.4, 191],
    [-25.8, 200.4, -17, 200.8],
    [-35, 234.55, -27.2, 234.8],
  ]) {
    for (let i = 0; i <= 32; i++) {
      const x = ax + ((bx - ax) * i) / 32,
        z = az + ((bz - az) * i) / 32;
      assert.equal(land.surfaceAt(x, z), 'setts', told([x, z]));
      assert.equal(land.heightAt(x, z), land.bareAt(x, z), told([x, z]));
    }
  }
  // Slabs go round the science fountain to a pale border, and the fans of setts begin past it (south-middle/14, 15).
  for (const x of [-25, -23, -22.1]) assert.equal(land.surfaceAt(x, 132), 'granite', told([x, 132]));
  for (const x of [-21, -18]) {
    assert.equal(land.surfaceAt(x, 132), 'setts', told([x, 132]));
    assert.equal(land.areaAt(x, 132).seed, 4, told([x, 132]));
  }
  assert.equal(land.surfaceAt(-33.3, 92.4), 'drain');
  const walk = STEPS.filter(row => row.promenade).map(row => readMapLine(row.line)),
    // Grading can move either end up to four metres away from the road.
    flights = ground.flights.filter(
      ({ cheeks, from, to }) => cheeks?.cap && walk.some(line => Math.min(lineDistance(line, ...from), lineDistance(line, ...to)) <= 4),
    );
  assert.equal(flights.length, 12);
  for (const { cheeks, treadColour, colour, rail } of flights) {
    assert.ok(cheeks.cap.high < cheeks.rise && cheeks.cap.out > 0);
    assert.ok(treadColour > colour && rail.at.includes(0.5));
  }
});

test('every exposed campus stair has two cheeks and rails, with a middle rail over five metres', () => {
  const stairs = ground.flights.filter(row => !row.isRamp && row.widthTo === undefined && !row.asBuilt);
  assert.ok(stairs.length > 100);
  // only a photograph takes a stair out of the rule, and it says which
  for (const { asBuilt, rail } of ground.flights)
    if (asBuilt !== undefined) assert.ok(/^[a-z-]+\/\d+/.test(asBuilt) && rail.at.length > 0, asBuilt);
  for (const flight of stairs) {
    const label = told(flight.from);
    assert.ok(flight.cheeks?.width > 0 && flight.cheeks.rise > 0, label);
    assert.deepEqual(flight.cheeks.sides, [-1, 1], label);
    for (const at of flight.width > 5 ? [0, 0.5, 1] : [0, 1]) assert.ok(flight.rail.at.includes(at), label);
  }
  for (const plan of plans)
    for (const row of plan.around?.flights ?? [])
      if (row.round) {
        assert.deepEqual(row.rail.at, [0, 0.5, 1]);
        assert.deepEqual(row.cheeks.sides, [-1, 1]);
      }
});

test('Marmara’s two flights keep every tread and both cheeks clear of the paving and troughs', () => {
  const plan = plans.find(row => row.name === 'Marmara Yemekhanesi'),
    { flights } = groundAround(plan, plan.around),
    boxes = plan.around.things
      .filter(row => row.thing === 'planter')
      .flatMap(({ box, places }) =>
        places.map(([x, z, angle]) =>
          solidBox({ x: x + plan.at[0], z: z + plan.at[1], angle, hx: box.wide / 2, hz: box.deep / 2, y0: 0, y1: 1 }),
        ),
      );
  assert.equal(flights.length, 2);
  for (const flight of flights) {
    const stair = layFlight(flight);
    for (const { points, y } of stair.treads()) {
      const [x, z] = points[0].map((v, i) => (v + points[2][i]) / 2);
      assert.ok(Math.abs(land.heightAt(x, z) - y) < 0.005, told([x, z]));
    }
    for (const {
      outline: [a, b, c, d],
      topAt,
    } of stair.walls) {
      for (let i = 0; i <= flight.steps * 2; i++) {
        const u = i / (2 * flight.steps);
        for (const [start, end] of [
          [a, b],
          [d, c],
        ]) {
          const [x, z] = start.map((v, k) => v + (end[k] - v) * u);
          assert.ok(land.heightAt(x, z) <= topAt(x, z) + 0.005, 'buried cheek at ' + told([x, z]));
          assert.ok(
            boxes.every(box => box.distance(x, 0.5, z) > 0.03),
            'trough at ' + told([x, z]),
          );
        }
      }
    }
  }
});

test('both edges of the flags at AB meet the bank all the way from the granite to the flue', () => {
  const ab = plans.find(plan => plan.name === 'AB'),
    at = turnedAbout(...ab.at, ab.turn),
    y = (x, z) => land.heightAt(...at(x, z));
  for (const [start, end] of [
    [-22.32, -22.58],
    [-20.69, -21.58],
  ]) {
    for (let z = 23; z < 34.3; z += 0.25) {
      const x = start + ((end - start) * (z - 22.95)) / (34.3 - 22.95),
        drop = Math.abs(y(x - 0.01, z) - y(x + 0.01, z));
      assert.ok(drop < 0.01, `${drop} m across the edge at ${told(at(x, z))}`);
    }
  }
  for (const x of [-22.25, -21.5, -20.75]) assert.ok(Math.abs(y(x, 22.94) - y(x, 22.96)) < 0.005, told(at(x, 22.95)));
});

test('a stone bed flanks each end of the seven grey steps at the red corner of AB', () => {
  const { flight, point } = approachAt(-182.86, 129.72);
  assert.equal(flight.steps, 7);
  // The landing doubles back behind the south bed. Check the whole turn, right up to the red screen.
  for (const south of [6.45, 7.15, 7.77, 8])
    for (const east of [0.4, 1.4, 2.5, 3.75, 4.99]) {
      const corner = point(-south / flight.width, -east);
      assert.equal(land.areaAt(...corner)?.surface, 'granite', told(corner));
      assert.ok(Math.abs(land.heightAt(...corner) - flight.y1) < 0.005, told(corner));
    }
  for (const side of [-1, 1]) {
    const bed = land.areaAt(...point(side * 0.92, -1.2));
    assert.equal(bed.surface, 'soil');
    assert.deepEqual(bed.edge.cap, flight.cheeks.cap);
    assert.ok(bed.edge.rise >= 0.4);
    for (const q of [0.46, 0]) {
      const [x, z] = point(side * q, 0.5);
      assert.ok(Math.abs(land.heightAt(x, z) - flight.y0) < 0.01);
    }
  }
});

test('the west stair above the car park has level turns clear of both roads', () => {
  const west = ground.flights.filter(({ from: [x, z], isRamp }) => !isRamp && x < -94 && x > -120 && z > 230 && z < 254);
  assert.ok(west.length >= 5);
  const rails = land.solids
    .filter(({ x, z }) => x < -94 && x > -120 && z > 230 && z < 254)
    .map(row => solidBox({ ...row, angle: row.rot, y0: 0, y1: 25 }));
  const clearance = (x, z) => Math.min(...rails.map(solid => solid.distance(x, 10, z)));
  for (const { from, to, turnFrom, y0, width } of west) {
    assert.ok(Math.abs(from[0] - to[0]) < 0.01 || Math.abs(from[1] - to[1]) < 0.01);
    if (turnFrom) {
      assert.ok(Math.abs(land.heightAt(...turnFrom) - y0) < 0.01, told(turnFrom));
      assert.ok(!isOnRoad(...turnFrom));
      const [x, z] = turnFrom,
        reach = width / 2 - 0.06;
      assert.ok(clearance(x, z) > 1, told(turnFrom));
      // At each right angle two edges are guarded and two lead to the next steps.
      const distances = [clearance(x - reach, z), clearance(x + reach, z), clearance(x, z - reach), clearance(x, z + reach)];
      assert.equal(distances.filter(distance => distance < 0).length, 2, told(turnFrom));
      assert.equal(distances.filter(distance => distance > 1).length, 2, told(turnFrom));
    }
  }
});

test('both ends of the stair from the west road to the car park are paved all the way to the kerb', () => {
  const flight = ground.flights.find(({ from: [x, z] }) => Math.hypot(x + 172, z - 306) < 1);
  assert.ok(flight);
  const { from, to, width } = flight,
    run = Math.hypot(from[0] - to[0], from[1] - to[1]),
    along = (to[0] - from[0]) / run,
    across = (to[1] - from[1]) / run;
  for (const side of [-1, 1]) {
    const [x, z] = side < 0 ? from : to;
    for (const off of [-0.45, 0, 0.45]) {
      let met = false;
      for (let d = 0.05; d < 3; d += 0.1) {
        const px = x + side * d * along - off * width * across,
          pz = z + side * d * across + off * width * along;
        const road = isOnRoad(px, pz);
        met ||= road;
        const { surface, group } = land.areaAt(px, pz);
        if (road) assert.ok((group === 'road' && surface === 'asphalt') || (group === 'marks' && surface === 'marking'), told([px, pz]));
        else {
          assert.equal(group, 'paving', told([px, pz]));
          assert.equal(surface, side < 0 ? 'asphalt' : 'granite', told([px, pz]));
        }
      }
      assert.ok(met, told([x, z]));
    }
  }
});

function approachAt(a, b) {
  const flight = ground.flights.find(({ from: [x, z] }) => Math.hypot(x - a, z - b) < 0.15);
  assert.ok(flight, told([a, b]));
  const {
      from: [x, z],
      to: [u, v],
      width,
    } = flight,
    run = Math.hypot(x - u, z - v),
    dx = (x - u) / run,
    dz = (z - v) / run;
  return { flight, point: (q, d) => [x + d * dx - q * width * dz, z + d * dz + q * width * dx] };
}

test('the west path of the prayer house meets the stair level and stays paved around its turn', () => {
  // The door is measured at mid-wall. The two treads start at the outside edge of its paving.
  const plan = plans.find(plan => plan.name === 'Mescit'),
    door = doorsOut(plan).find(({ nx }) => nx < -0.9);
  assert.ok(door);
  const apron = footOfDoor(door, groundAround(plan, plan.around).areas),
    run = 2 * 0.3;
  const {
    flight: { y0 },
    point,
  } = approachAt(apron.x + run * door.nx, apron.z + run * door.nz);
  for (const q of [-0.42, 0, 0.42]) {
    for (let d = 0.01; d <= 4; d += 0.05) {
      const [a, b] = point(q, d);
      if (isOnRoad(a, b)) break;
      assert.equal(land.areaAt(a, b)?.group, 'paving', told([a, b]));
      if (d < 1.2) assert.ok(Math.abs(land.heightAt(a, b) - y0) < 0.015, told([a, b]));
    }
  }
});

test('paved courts stay within three per cent all the way from walls to steps', t => {
  // A slab can cover only part of a court. Measure the laid triangles between slabs as well, including the last half metre at their edges.
  const hard = new Set(['setts', 'flags', 'granite', 'concrete', 'precast', 'stone', 'brick']),
    paving = a => a?.points && hard.has(a.surface) && !a.meet && !a.crown && !a.stepAt,
    slabs = ground.areas.filter(a => paving(a) && Number.isFinite(a.y)),
    steep = [];
  let spans = 0,
    courts = 0,
    worst = 0;
  for (const { points, y, name } of [...LEVELS, ...slabs]) {
    const [xs, zs] = [0, 1].map(axis => points.map(point => point[axis])),
      right = Math.max(...xs),
      bottom = Math.max(...zs),
      before = spans;
    function at(x, z) {
      if (!insidePolygon(points, x, z)) return;
      const a = land.areaAt(x, z);
      // A step, raised bed, kerb or another floor ends a run of paving.
      if (paving(a) && (a.y === undefined || Math.abs(a.y - y) < 0.001)) return land.bareAt(x, z);
    }
    for (let x = Math.min(...xs); x < right; x += 0.5)
      for (let z = Math.min(...zs); z < bottom; z += 0.5) {
        const here = at(x, z);
        if (here === undefined) continue;
        for (const next of [at(x + 0.5, z), at(x, z + 0.5)]) {
          if (next === undefined) continue;
          const slope = Math.abs(here - next) * 2;
          spans++;
          worst = Math.max(slope, worst);
          if (slope > 0.030001 && steep.length < 10) steep.push(`${name ?? 'paving'} ${told([x, z])} ${(slope * 100).toFixed(1)}%`);
        }
      }
    if (before !== spans) courts++;
  }
  t.diagnostic(`${courts} paved areas, ${spans} half metres, steepest ${(worst * 100).toFixed(2)}%`);
  assert.ok(courts > 100);
  assert.deepEqual(steep, []);
});

test('the whole bottom step of the art school stands clear of the upper court', () => {
  const school = plans.find(plan => plan.name.endsWith('(FF)')),
    { flights } = groundAround(school, school.around),
    bottom = flights.filter(f => f.widthTo !== undefined && f.steps === 5);
  assert.ok(bottom.length > 10);
  for (const {
    from: [x, z],
    to: [a, b],
    y0,
    y1,
    steps,
  } of bottom) {
    const run = Math.hypot(x - a, z - b),
      at = d => land.heightAt(x + ((x - a) * d) / run, z + ((z - b) * d) / run);
    assert.ok(Math.abs(y0 - UPPER_COURT) < 0.001);
    assert.ok(Math.abs(at(-0.15) - (y0 + (y1 - y0) / steps)) < 0.001, told([x, z]));
    for (let d = 0.125; d <= 5; d += 0.25) assert.ok(Math.abs(at(d) - UPPER_COURT) < 0.001, told([x, z]));
  }
});

test('the square stays level across the edge of the café seating', () => {
  // Cross the outside row of tables from the walk. A level slab alone can leave a raised edge underfoot.
  for (let z = 96; z <= 107; z += 0.5) {
    for (let x = -19.5; x <= -16; x += 0.25) {
      assert.equal(land.areaAt(x, z)?.surface, 'setts', told([x, z]));
      assert.ok(Math.abs(land.heightAt(x, z) - 2.67) < 0.015, told([x, z]));
    }
  }
});

test('the planted walk rises in short and long flights with the panel grid reaching each step', () => {
  const stairs = ground.flights
    .filter(({ from: [x, z], isRamp }) => !isRamp && x > -30 && x < -21 && z > 180 && z < 248)
    .sort((a, b) => a.from[1] - b.from[1]);
  assert.deepEqual(
    stairs.map(s => s.steps),
    [3, 12, 3, 10, 4],
  );
  const walk = land.areaAt(-25, 169);
  for (const {
    from: [x, z],
    to: [u, v],
    steps,
    width,
    cheeks,
    y0,
    y1,
  } of stairs) {
    const tread = Math.hypot(x - u, z - v) / steps;
    assert.ok(tread > 0.32 && tread < 0.38 && width > 7, told([x, z]));
    assert.ok(Math.abs((y0 - y1) / steps - 0.155) < 0.005, told([x, z]));
    assert.equal(cheeks.rise, 0.6);
    for (const [a, b, h] of [
      [x, z + 0.2, y0],
      [u, v - 0.2, y1],
    ]) {
      const area = land.areaAt(a, b);
      assert.equal(area.surface, 'setts', told([a, b]));
      assert.equal(area.seed, walk.seed);
      assert.equal(area.turn, walk.turn);
      assert.ok(Math.abs(land.heightAt(a, b) - h) < 0.015, told([a, b]));
    }
  }
});

test('the G forecourt stays paved from its eight steps to the avenue without a second stair', () => {
  const {
    flight: { width, steps, y0 },
    point,
  } = approachAt(118.4, 71.4);
  assert.equal(steps, 8);
  assert.equal(width, 9.6);
  for (const q of [-0.4, 0, 0.4]) {
    let y = y0,
      d = 0.02;
    for (; d < 5.9; d += 0.05) {
      const [a, b] = point(q, d);
      if (isOnRoad(a, b)) break;
      const area = land.areaAt(a, b),
        high = land.heightAt(a, b);
      assert.ok(!area.stepAt && ['stone', 'granite'].includes(area.surface), told([a, b]));
      assert.ok(Math.abs(high - y) < 0.007, told([a, b]));
      y = high;
    }
    assert.ok(d > 5 && d < 5.9, `kerb at ${d}`);
  }
});

test('the upper corners of both sunken FD entries start on paving', () => {
  for (const [a, b] of [
    [34.1, 312.2],
    [24.1, 328.9],
  ]) {
    const {
      flight: { y0 },
      point,
    } = approachAt(a, b);
    for (const q of [-0.4, 0, 0.4]) {
      const [px, pz] = point(q, 0.02);
      assert.ok(['setts', 'granite'].includes(land.surfaceAt(px, pz)), told([px, pz]));
      assert.ok(Math.abs(land.heightAt(px, pz) - y0) < 0.015, told([px, pz]));
    }
  }
});

test('the walks to the dormitories and sports ground meet the road across their width', t => {
  // Intersect the original map with the kerb lines independently of the fitted aprons.
  const [x0, z0, x1, z1] = SLOPE,
    here = ([x, z]) => x >= x0 && x <= x1 && z >= z0 && z <= z1,
    paths = PATHS.map(({ line, width }) => ({ line: readMapLine(line), width })).filter(({ line }) => line.some(here)),
    edges = kerbs.flatMap(line => line.flatMap((b, i) => (here(b) ? [[line.at(i - 1), b]] : [])));
  let count = 0,
    worst = 0;
  function check(x, z, dx, dz, half, begin, end) {
    for (const offset of [-half, 0, half]) {
      let last;
      for (let k = begin; k <= end; k++) {
        const a = x + (dx * k) / 50 - dz * offset,
          b = z + (dz * k) / 50 + dx * offset,
          y = land.heightAt(a, b);
        if (last !== undefined) {
          const step = Math.abs(y - last);
          assert.ok(step <= 0.02, `${told([x, z])} step of ${step} at ${a},${b}`);
          worst = Math.max(worst, step);
        }
        last = y;
      }
    }
  }
  for (const { line, width } of paths)
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i];
      for (const [c, d] of edges) {
        const hit = stretchCrossing(a, b, c, d);
        if (!hit || !here(hit.at)) continue;
        const length = Math.hypot(d[0] - c[0], d[1] - c[1]),
          dx = (c[1] - d[1]) / length,
          dz = (d[0] - c[0]) / length;
        // Along the edge of the field the path touches the road almost parallel to it.
        if (Math.abs((b[0] - a[0]) * dx + (b[1] - a[1]) * dz) < 0.5 * Math.hypot(b[0] - a[0], b[1] - a[1])) continue;
        const [x, z] = hit.at,
          sign = isOnRoad(x + 0.1 * dx, z + 0.1 * dz) ? -1 : 1;
        check(x, z, sign * dx, sign * dz, width / 2 - 0.1, -30, 100);
        count++;
      }
    }
  assert.ok(count >= 30, `${count} approaches`);
  // where a walk of the map goes over: those between two pavements are looked at in bilkent-crossings
  const marked = crossings().filter(({ x, z }) => here([x, z]) && paths.some(({ line }) => lineDistance(line, x, z) < 1));
  assert.ok(marked.length >= 3);
  for (const {
    x,
    z,
    over: [dx, dz],
    half,
  } of marked) {
    const n = Math.ceil((half + 2.3) * 50);
    check(x, z, dx, dz, 1.15, -n, n);
  }
  t.diagnostic(`${count} approaches plus ${marked.length} marked lines, greatest change over 2 cm ${(worst * 1000).toFixed(2)} mm`);
});

test('northern verges change from cut grass to straw and bare needles at the actual walk edges', () => {
  for (const [x, z, rough] of [
    [104.02, -352.06, true], // 1609, before the house drive
    [152.33, -420.56, true], // market scrub
    [143.47, -440.03, false], // opposite, under ash
    [114.66, -547.1, false], // 1610 staff gardens
    [34.17, -476.32, false], // fork under pine
    [52.58, -475.38, false],
  ]) {
    const area = land.areaAt(x, z),
      at = told([x, z]);
    assert.equal(area.surface, 'grass', at);
    assert.ok(area.covered && ground.cover.at(x, z, [])[0] > 0.85, at);
    assert.equal(ground.cover.unmownAt(x, z) > 0.4, rough, at);
  }
  // At the back of the walk the paving must not cover the granite rim.
  assert.equal(land.areaAt(104.36, -349.6).edge.surface, 'granite');
  const lawn = land.areaAt(93.85, -345.69);
  assert.equal(lawn.surface, 'grass');
  assert.ok(!lawn.covered && ground.cover.unmownAt(93.85, -345.69) === 0);
  assert.equal(land.surfaceAt(99.03, -358.91), 'asphalt');
  assert.equal(land.surfaceAt(105.04, -536.74), 'unpaved');
});

test('the litter under uncut woods takes the colour of its soft margin', () => {
  for (const line of WOODS) {
    if (line === MOWN_GROVE) continue;
    const [[x, z]] = readMapLine(line),
      bed = ground.areas.find(area => area.surface === 'grass' && area.points?.[0][0] === x && area.points[0][1] === z);
    assert.ok(bed?.covered, told([x, z]));
  }
});

test('Solid terraces keep clear of grass, stair cheeks and banks across their whole footprint', () => {
  let tested = 0;
  for (const { points, y, open } of ground.holes) {
    if (open) continue;
    const xs = points.map(([x]) => x),
      zs = points.map(([, z]) => z);
    const right = Math.max(...xs),
      end = Math.max(...zs);
    for (let x = Math.min(...xs) + 0.04; x < right; x += 0.13) {
      for (let z = Math.min(...zs) + 0.04; z < end; z += 0.13) {
        if (!insidePolygon(points, x, z)) continue;
        const high = land.heightAt(x, z);
        if (high > y + 0.01 || land.growsAt(x, z))
          assert.fail(`terrace at ${told([x, z])} has land at ${high}, expected at most ${y + 0.01}`);
        tested++;
      }
    }
  }
  assert.ok(tested > 20000, `only ${tested} terrace samples`);
});

test('the way under the coffee house landing stays open from stair to stair', () => {
  const ff = laidPlans.find(plan => plan.name.endsWith('(FF)')),
    bridge = ff.around.decks.find(deck => deck.open?.some(([x, z]) => x === 18 && z === 23.6)),
    underside = ff.y + bridge.y - bridge.thick;
  const countAt = x => ground.flights.find(({ from }) => from[0] === x && Math.abs(from[1] - 370.7) < 0.2)?.steps;
  assert.equal(countAt(-3.2), 4);
  assert.equal(countAt(3.2), 12);
  // Include the radius of a walker on the last tread before the overhang.
  for (let x = -5.98; x <= 3.1; x += 0.05) {
    for (const offset of [-0.8, 0, 0.8]) {
      const z = 370.69 + x * 0.03 + offset,
        clear = underside - land.heightAt(x, z);
      assert.ok(clear >= 2, `only ${clear} m under the landing at ${told([x, z])}`);
    }
  }
});
