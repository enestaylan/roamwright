// On the research blocks only the exteriors and the way up to each door are open to the visitor.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { BUILDINGS, plans } from '../examples/bilkent/buildings.js';
import science, { around as scienceCourt } from '../examples/bilkent/buildings/sa.js';
import { closedPlans } from '../examples/bilkent/bodies.js';
import { GROUPS, RESEARCH_TREES } from '../examples/bilkent/data/planting.js';
import { RESEARCH_FURNITURE } from '../examples/bilkent/data/furniture.js';
import { furniture } from '../examples/bilkent/furnished.js';
import { flowersAt, ROUNDED } from '../examples/bilkent/things.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { PARKING, RESEARCH_PATHS, RESEARCH_ROWS } from '../examples/bilkent/data/map.js';
import { campusGround, crossings } from '../examples/bilkent/ground.js';
import { roadSheet, ROUND_ROADS } from '../examples/bilkent/outskirts.js';
import { BOOMS } from '../examples/bilkent/data/parking-barriers.js';
import { BAYS, PARKED_SHARE } from '../examples/bilkent/roads.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { heldHeights, workedHeights } from '../geometry/ground/ground-heights.js';
import { lineDistance } from '../geometry/ground/path-field.js';
import { carsInBays, solidsOfCars } from '../rendering/vehicles/street-traffic-view.js';
import { RESEARCH } from '../examples/bilkent/data/research.js';
import { HOUSES } from '../examples/bilkent/data/houses.js';
import { PAGES } from '../examples/bilkent/pages.js';
import { groups, places, views } from '../examples/bilkent/place.js';
import { researchVisitors } from '../examples/bilkent/life/research.js';
import { footNet, islandsOf } from '../motion/towns/foot-net.js';
import { createPlacePeople } from '../motion/towns/place-people.js';
import { entrances } from '../examples/bilkent/life/entrances.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { groundAround, layAround } from '../geometry/premises/around-house.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { standClosedHouses } from '../rendering/premises/closed-houses.js';
import { createPlaceAddresses } from '../runtime/pages/place-addresses.js';

test('the west steps of NANOTAM and the north steps of UNAM lead to the closed doors marked on the campus', () => {
  const closed = closedPlans(Object.keys(BUILDINGS));
  for (const [file, nx, nz] of [
    ['nanotam', -1, 0],
    ['su', 0, -1],
  ]) {
    const plan = RESEARCH[file],
      { at, turn, doors } = readBuilding(plan),
      [door] = doors,
      entry = entrances.find(({ house }) => house.file === file),
      flight = plan.around.flights[0];
    assert.ok(closed.includes(plan));
    assert.equal(doors.length, 1);
    assert.ok(door.isOuter && door.barred);
    assert.ok(door.nx * nx + door.nz * nz > 0.99);
    // The leaf is centred within the wall. The map runs along its outside face.
    const across = door.x + (nx * door.wall.thick) / 2,
      along = door.z + (nz * door.wall.thick) / 2,
      x = at[0] + across * Math.cos(turn) + along * Math.sin(turn),
      z = at[1] - across * Math.sin(turn) + along * Math.cos(turn);
    assert.ok(Math.hypot(x - entry.x, z - entry.z) < 0.1);
    assert.equal(flight.y1, door.y);
    for (const [u, w] of [flight.from, flight.to]) {
      assert.ok(Math.abs((u - door.x) * nz - (w - door.z) * nx) < 0.01);
      assert.ok((u - door.x) * nx + (w - door.z) * nz > 0);
    }
  }
});

test('the flue stands on its apron clear of the plant house, with equipment inside the walled yard', () => {
  const plan = RESEARCH.nanotam,
    { around, at, turn, y } = plan,
    { solids, things } = layAround(readBuilding(plan), around),
    { grades } = groundAround(plan, around),
    stack = things.find(row => row.thing === 'ventHood' && !row.hood),
    [[x, z]] = stack.places;
  assert.ok(stack.y + stack.high > 15);
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6,
      u = x + (Math.cos(angle) * stack.wide) / 2,
      v = z + (Math.sin(angle) * stack.wide) / 2,
      east = at[0] + u * Math.cos(turn) + v * Math.sin(turn),
      south = at[1] - u * Math.sin(turn) + v * Math.cos(turn);
    assert.ok(grades.some(grade => grade.y === y + stack.y && insidePolygon(grade.points, east, south)));
    assert.ok(!insidePolygon(plan.outline, u, v));
    assert.ok(!solids.some(solid => solid.y1 > stack.y && insidePolygon(solid.points, u, v)));
  }
  const plant = things.filter(row => row.thing === 'roofUnit' && row.y < 0);
  assert.equal(plant.length, 2);
  for (const unit of plant)
    for (const [east, south] of unit.places)
      assert.ok(solids.some(solid => solid.floor && solid.y1 === unit.y && insidePolygon(solid.points, east, south)));
});

test('both centres draw their facades, signs and roof fittings without rooms', async () => {
  const material = new THREE.MeshBasicMaterial(),
    kit = { outside: material, painted: material, inside: new Proxy({}, { get: () => material }), turns: { join: () => async () => {} } },
    camera = new THREE.PerspectiveCamera(),
    plans = Object.values(RESEARCH),
    row = standClosedHouses({ plans, kit, parent: new THREE.Group() });
  row.update(camera, Infinity);
  await row.settled();
  for (const { name } of plans) {
    const outside = row.group.getObjectByName('around ' + name),
      bounds = new THREE.Box3().setFromObject(outside);
    assert.ok(bounds.max.y > 24 && Number.isFinite(bounds.max.y), name);
    if (name === RESEARCH.nanotam.name) assert.ok(Math.abs(bounds.max.y - 30.76) < 0.01);
  }
  assert.equal(row.group.children.filter(child => child.name.startsWith('door ')).length, 0);
  row.dispose();
  material.dispose();
});

test('the science bridge ends against a closed panel without entering the lab block or the covered walk', () => {
  const plan = RESEARCH.su,
    building = readBuilding(plan),
    bridge = scienceCourt.bridges.find(row => row.name === 'to SU'),
    [x, z] = bridge.to,
    atEnd = offset => {
      const u = x * Math.cos(science.turn) + (z + offset) * Math.sin(science.turn) + science.at[0] - plan.at[0],
        v = -x * Math.sin(science.turn) + (z + offset) * Math.cos(science.turn) + science.at[1] - plan.at[1];
      return [u * Math.cos(plan.turn) - v * Math.sin(plan.turn), u * Math.sin(plan.turn) + v * Math.cos(plan.turn)];
    },
    low = science.y + bridge.y - plan.y,
    high = low + bridge.high;
  for (const shift of [-bridge.wide / 2, 0, bridge.wide / 2]) {
    const [east, south] = atEnd(shift);
    assert.ok(insidePolygon(plan.outline, east, south));
    assert.ok(!insidePolygon(plan.outline, east + 0.1, south));
    assert.ok(!plan.around.porches.some(porch => insidePolygon(porch.outline, east, south)));
    const face = building.fronts.find(
      ({ from, to, storeys }) => storeys.includes(0) && from[1] > south && to[1] < south && Math.abs(from[0] - east) < 0.1,
    );
    const along = face.from[1] - south;
    assert.ok(!face.holes.some(({ u0, u1, v0, v1 }) => u0 < along && u1 > along && v0 < high && v1 > low));
  }
});

test('the two roof levels support eight vents and the north walk is paved beneath its posts and pots', () => {
  const plan = RESEARCH.su,
    { around } = plan,
    { solids, things } = layAround(readBuilding(plan), around),
    [apron] = around.aprons,
    [shed, ...ribs] = around.porches,
    onDeck = (x, z, y) => solids.some(row => row.floor && Math.abs(row.y1 - y) < 1e-6 && insidePolygon(row.points, x, z)),
    vents = things.filter(row => row.thing === 'ventHood');
  assert.equal(vents.flatMap(row => row.places).length, 8);
  assert.equal(new Set(vents.map(row => row.y)).size, 2);
  for (const { y, places } of vents)
    for (const [x, z] of places) {
      assert.ok(insidePolygon(plan.storeys.at(-1).outline, x, z));
      assert.equal(onDeck(x, z, y), y > 24.01);
    }
  assert.equal(shed.y, apron.y);
  for (const [x, z] of shed.piers.places) {
    assert.ok(insidePolygon(apron.outline, x, z));
    assert.ok(insidePolygon(shed.outline, x, z));
    assert.ok(!insidePolygon(plan.outline, x, z));
  }
  for (const { at } of apron.covers) assert.ok(insidePolygon(apron.outline, ...at));
  for (const { y, places } of things.filter(row => row.thing === 'plantBowl'))
    for (const [x, z] of places) assert.ok(y === apron.y ? insidePolygon(apron.outline, x, z) : onDeck(x, z, y));
  for (const rib of ribs) {
    const [[x, z]] = rib.piers.places;
    if (rib.y > 0) assert.ok(onDeck(x, z, rib.y));
    assert.ok(onDeck(x, z, rib.y + rib.under + rib.thick));
  }
});

// the drives of the two centres; marked lanes elsewhere on the campus are not theirs
const isDrive = ({ hasCrossing, line }) => Boolean(hasCrossing) && line.every(([x, z]) => x < -80 && z < 300);

test('the west aisle and the drive around the garden connect to roads at both ends without crossing the entrance paving', () => {
  const drives = ROUND_ROADS.filter(isDrive),
    marked = crossings().filter(({ road }) => drives.includes(road)),
    { isOnRoad } = roadSheet();
  assert.equal(drives.length, 2);
  assert.equal(marked.length, 3);
  for (const drive of drives) {
    for (const end of [drive.line[0], drive.line.at(-1)])
      assert.ok(
        ROUND_ROADS.some(other => other !== drive && lineDistance(other.line, ...end) < 0.1),
        String(end),
      );
    assert.ok(marked.some(({ road }) => road === drive));
    for (const plan of Object.values(RESEARCH)) {
      for (const { points } of groundAround(plan, plan.around).grades)
        points.forEach(([ax, az], i) => {
          const [bx, bz] = points[(i + 1) % points.length];
          for (const t of [0, 0.25, 0.5, 0.75]) {
            const x = ax + (bx - ax) * t,
              z = az + (bz - az) * t;
            assert.ok(lineDistance(drive.line, x, z) > drive.width / 2, `${plan.name} pavement on a lane at ${x},${z}`);
          }
        });
    }
  }
  const boom = BOOMS.find(({ x, z }) => x < -185 && z > 170 && z < 180);
  assert.ok(boom && !isOnRoad(boom.x, boom.z));
  assert.ok(isOnRoad(boom.x + boom.ax * 2.5, boom.z + boom.az * 2.5));
});

// How far a car lies along the longest side of its strip: 1 is parallel, 0 is across.
const alongStrip = (strip, yaw) => {
  const sides = strip.map(([x, z], i) => [strip[(i + 1) % strip.length][0] - x, strip[(i + 1) % strip.length][1] - z]),
    [dx, dz] = sides.reduce((best, side) => (Math.hypot(...side) > Math.hypot(...best) ? side : best));
  return Math.abs(Math.sin(yaw) * dx + Math.cos(yaw) * dz) / Math.hypot(dx, dz);
};

test('each parking strip of the research blocks is a quarter to half full, with cars aligned to the angled and parallel rows', () => {
  const { isOnRoad } = roadSheet(),
    cars = carsInBays(BAYS, { heightAt: () => 0, seed: 5, taken: PARKED_SHARE }),
    strips = [...RESEARCH_ROWS].map(([line, { lot = PARKING.indexOf(line), slant }]) => ({ line, lot, slant }));
  for (const lot of new Set(strips.map(strip => strip.lot))) {
    const rows = strips.filter(strip => strip.lot === lot),
      bays = BAYS.filter(bay => bay.lot === lot),
      parked = cars.filter(car => bays.some(({ x, z }) => Math.hypot(x - car.x, z - car.z) < 0.5)),
      ratio = parked.length / bays.length;
    assert.ok(ratio >= 0.25 && ratio <= 0.5, `${lot}: ${parked.length} of ${bays.length}`);
    for (const { line, slant } of rows) {
      const strip = readMapLine(line),
        within = bays.filter(({ x, z }) => insidePolygon(strip, x, z));
      assert.ok(within.length, line);
      if (!slant)
        for (const { x, z, yaw } of within) assert.ok(alongStrip(strip, yaw) > 0.97, `${lot}: a car across its strip at ${x},${z}`);
    }
    for (const { x, z } of bays) assert.ok(ROUND_ROADS.every(road => lineDistance(road.line, x, z) > road.width / 2));
    if (rows[0].slant) assert.ok(bays.length >= 9 && bays.every(bay => bay.way[0] > 0.8 && bay.way[1] < -0.06));
    for (const { points } of solidsOfCars(parked))
      for (const [x, z] of points) assert.ok(isOnRoad(x, z), `${lot}: car off asphalt at ${x},${z}`);
  }
});

test('garden paths meet the aprons and both ends of the railed stair, across marked roads and clear of parked cars', () => {
  const ground = campusGround(plans),
    height = heldHeights(workedHeights(ground), ground.cell),
    walks = RESEARCH_PATHS.map(({ line, width }) => ({ line: readMapLine(line), width })),
    nearest = (x, z) => Math.min(...walks.map(({ line }) => lineDistance(line, x, z))),
    stair = ground.flights.find(({ from: [x, z], steps }) => steps && x < -100 && x > -110 && z > 175 && z < 185);
  assert.ok(stair?.rail && stair.cheeks && stair.steps === 7);
  assert.ok(Math.abs((stair.y0 - stair.y1) / stair.steps - 0.155) < 0.01);
  for (const [[x, z], y] of [
    [stair.from, stair.y0],
    [stair.to, stair.y1],
    [[-158.6, 179.8], 7],
    [[-160.4, 158.6], 7],
    [[-105, 122.7], 5.48],
    [[-181.3, 187.5], 13.49],
  ]) {
    assert.ok(nearest(x, z) < 0.05 && Math.abs(height(x, z) - y) < 0.05, `landing at ${x},${z}`);
  }
  for (const { x, z, road } of crossings()) if (isDrive(road)) assert.ok(nearest(x, z) < 0.1);
  for (const { x, z, yaw } of BAYS) {
    for (const along of [-2.2, 0, 2.2])
      for (const out of [-0.9, 0.9]) {
        const px = x + Math.sin(yaw) * along - Math.cos(yaw) * out,
          pz = z + Math.cos(yaw) * along + Math.sin(yaw) * out;
        for (const { line, width } of walks) assert.ok(lineDistance(line, px, pz) > width / 2, String([x, z]));
      }
  }
});

test('the entrance steps of AB rise from the paving before them', () => {
  const ground = campusGround(plans),
    land = layCountry(ground),
    { at } = plans.find(plan => plan.name === 'AB'),
    { from, to, y0 } = ground.flights.find(flight => Math.hypot(flight.from[0] - at[0], flight.from[1] - at[1]) < 4),
    long = Math.hypot(to[0] - from[0], to[1] - from[1]),
    before = from.map((value, i) => value - ((to[i] - value) / long) * 0.5);
  assert.ok(Math.abs(land.heightAt(...before) - y0) < 0.18, `${land.heightAt(...before)} before a foot at ${y0}`);
});

test('the research verges carry the ash trees, low lights and flower beds clear of paths, parking and driveways', () => {
  const ground = campusGround(plans),
    { surfaceAt } = layGround(ground),
    { isOnRoad } = roadSheet(),
    walks = RESEARCH_PATHS.map(({ line, width }) => ({ line: readMapLine(line), width })),
    isFree = (x, z) => ['grass', 'soil'].includes(surfaceAt(x, z)),
    planted = (x, z) => {
      assert.ok(!isOnRoad(x, z) && isFree(x, z), `${surfaceAt(x, z)} at ${x},${z}`);
      for (const { line, width } of walks) assert.ok(lineDistance(line, x, z) > width / 2, String([x, z]));
    },
    rows = furniture({ standing: ROUNDED, crossings: crossings(), surfaceAt, isFree }),
    lamps = rows.filter(row => row.kind === 'bollardLamp' && RESEARCH_FURNITURE.includes(row));
  assert.equal(lamps.filter(row => row.x < -175).length, 4);
  assert.ok(lamps.some(row => row.x > -150));
  assert.ok(rows.some(row => row.face === 'children' && row.x < -190 && row.z > 140 && row.z < 155));
  assert.ok(rows.some(row => row.face === 'parking' && row.x < -180 && row.z > 215 && row.z < 222));
  for (const item of RESEARCH_FURNITURE) {
    const { x, z } = item;
    assert.ok(rows.includes(item));
    planted(x, z);
    assert.ok(
      rows.every(row => row === item || Math.hypot(row.x - x, row.z - z) > 0.8),
      String([x, z]),
    );
  }
  const shrubs = GROUPS.filter(({ at }) => readMapLine(at).every(([x]) => x < -170));
  assert.ok(shrubs.length);
  for (const line of [...RESEARCH_TREES.map(([, , at]) => at), ...shrubs.map(({ at }) => at)])
    for (const [x, z] of readMapLine(line)) {
      planted(x, z);
      assert.ok(
        rows.every(row => Math.hypot(row.x - x, row.z - z) > 0.65),
        String([x, z]),
      );
    }
  const beds = flowersAt(() => 0).filter(({ points }) => points[0][0] < -170);
  assert.ok(beds.length >= 2);
  for (const { points } of beds) for (const [x, z] of points) planted(x, z);
  for (const { line, surface } of ground.areas) {
    if (surface !== 'marking' || !line) continue;
    const [[x, z]] = line;
    if (x < -191 || x > -179 || z < 169 || z > 215) continue;
    for (const point of line) assert.ok(isOnRoad(...point), String(point));
  }
});

test('research visitors stay on their own side of the building, clear of parked cars and closed entrances', () => {
  const { isOnRoad } = roadSheet(),
    wings = Object.values(RESEARCH).map(({ name }) => readMapLine(HOUSES.find(house => house.name === name).line)),
    cars = solidsOfCars(carsInBays(BAYS, { heightAt: () => 0, seed: 5, taken: PARKED_SHARE })),
    groups = researchVisitors(() => 0);
  assert.equal(groups.length, 2);
  for (const options of groups) {
    assert.equal(new Set(islandsOf(footNet(options.ways)).of).size, 1);
    for (const { x, z, yaw } of options.doors) {
      assert.equal(yaw, undefined);
      assert.ok(!isOnRoad(x, z), String([x, z]));
    }
    for (const { spots } of options.stays) for (const { x, z } of spots) assert.ok(!isOnRoad(x, z), String([x, z]));
    const people = createPlacePeople({ ...options, hour: 10 });
    assert.ok(people.told().staying > 0 && people.told().out > people.told().staying);
    for (let tick = 0; tick < 240; tick++) {
      people.update(0.1, 10);
      for (const { ax: x, az: z } of people.figures) {
        assert.ok(!wings.some(points => insidePolygon(points, x, z)), `in a research building at ${x},${z}`);
        assert.ok(!cars.some(({ points }) => insidePolygon(points, x, z)), `in a parked car at ${x},${z}`);
      }
    }
  }
});

test('both research pages look towards their own entrance from clear of the buildings and pedestrian routes', () => {
  const addresses = createPlaceAddresses([...places, ...groups]);
  for (const [file, slug] of [
    ['nanotam', 'nanotam'],
    ['su', 'unam-su'],
  ]) {
    const { name } = RESEARCH[file],
      place = addresses.find(`location/${slug}`),
      view = views.find(row => row.place === name),
      entry = entrances.find(row => row.house.file === file),
      [x, , z] = view.eye;
    assert.ok(PAGES.places.some(row => row.slug === slug));
    assert.equal(place.name, name);
    assert.ok(view.fly && Math.hypot(view.look[0] - entry.x, view.look[2] - entry.z) < 2.5);
    assert.ok(!HOUSES.some(({ line }) => insidePolygon(readMapLine(line), x, z)));
    for (const { ways } of researchVisitors(() => 0))
      for (const { line, width } of ways) assert.ok(lineDistance(line, x, z) > width / 2 + 2);
  }
});
