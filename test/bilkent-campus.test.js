// The campus of examples/bilkent as a whole: every building's file has its place on it, its floors meet the ground at their doors, the levels are those
// of the square, and the closed bodies stand where the map has them.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';

import { closedBody } from '../examples/bilkent/bodies.js';
import { BUILDINGS, laidPlans, plans } from '../examples/bilkent/buildings.js';
import { groundOf } from '../examples/bilkent/center/place.js';
import { loadingDoors } from '../examples/bilkent/center/service.js';
import { centerGrounds } from '../examples/bilkent/center/grounds.js';
import { PLAIN, RAISED } from '../examples/bilkent/outskirts.js';
import { HOUSES } from '../examples/bilkent/data/houses.js';
import { CAFE_WALK } from '../examples/bilkent/dorms/life.js';
import { COMPANY } from '../examples/bilkent/graduate-company.js';
import { campusGround, crossings } from '../examples/bilkent/ground.js';
import { doorsOut, leadsOn } from '../geometry/premises/doors-out.js';
import { LEVELS } from '../examples/bilkent/levels.js';
import { addressedPlaces } from '../rendering/world/world-places.js';
import { addressSlug, createPlaceAddresses } from '../runtime/pages/place-addresses.js';
import { groups, places, spots, views } from '../examples/bilkent/place.js';
import { PAGES } from '../examples/bilkent/pages.js';
import { STATUE } from '../examples/bilkent/square.js';
import { FLOODS, ROUNDED } from '../examples/bilkent/things.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { FOOTING } from '../geometry/premises/plan-rooms.js';
import { along, wayThrough } from '../math/plane/ways.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { carsInBays, solidsOfCars } from '../rendering/vehicles/street-traffic-view.js';
import { PLACE_FIELDS } from '../rendering/maps/place-kinds.js';
import { checkWholeRows } from '../runtime/kinds/check-rows.js';

const groundPlan = campusGround(laidPlans),
  campus = layCountry(groundPlan),
  // It stands by files of its own (examples/bilkent/odeon/) in place of a body, and its doors open on the stone those lay.
  OF_ITSELF = 'odeon';

test('every building has its file and replaces a mapped body on campus', () => {
  const files = readdirSync(new URL('../examples/bilkent/buildings/', import.meta.url)).map(name => name.replace(/\.js$/, '')),
    bodies = [...HOUSES, ...PLAIN.filter(({ way }) => RAISED.has(way))];
  assert.deepEqual(files.sort(), Object.keys(BUILDINGS).sort());
  assert.deepEqual(files.filter(name => !name.startsWith(OF_ITSELF) && !bodies.some(({ file }) => file === name)), [], 'without a mapped body'); // prettier-ignore
});

test('the mosque has one name on the map, its door, the garden view and the English page', () => {
  const name = 'Doğramacızade Ali Paşa Camii',
    marked = places.filter(place => place.name === name),
    plan = BUILDINGS.mosque.default,
    page = PAGES.places.find(({ native }) => native === name);
  assert.equal(plan.name, name);
  assert.equal(BUILDINGS.mosque.around.things.find(({ thing }) => thing === 'wallName').text, name.toLocaleUpperCase('tr'));
  assert.ok(RAISED.has(6288828));
  assert.equal(PLAIN.find(({ way }) => way === 6288828).file, 'mosque');
  assert.equal(marked.length, 1);
  assert.equal(marked[0].called, 'Doğramacızade Ali Paşa Mosque');
  assert.equal(page.name, marked[0].called);
  assert.equal(page.slug, addressSlug(page.name));
  assert.equal(views.find(row => row.name === 'mosque').place, name);
  assert.ok(campus.areaAt(...plan.at).isBare, 'only the hall floor covers its footprint');
});

test('Ankuva replaces its mapped shell and has one address from the arch to all four doors', () => {
  const { name } = BUILDINGS.ankuva.default,
    plan = plans.find(row => row.name === name),
    mapped = PLAIN.find(row => row.way === 267154216),
    addresses = createPlaceAddresses([...places, ...groups]),
    pages = PAGES.places.filter(row => row.native === name),
    mark = addresses.find('location/ankuva-shopping-center'),
    view = views.find(row => row.place === name),
    [ex, , ez] = view.eye;
  assert.equal(mapped.file, 'ankuva');
  assert.ok(RAISED.has(mapped.way));
  assert.equal(mark.name, name);
  assert.equal(pages.length, 1);
  assert.equal(mark.called, pages[0].name);
  assert.equal(addresses.slugOf(mark), pages[0].slug);
  assert.equal(addresses.at(ex, ez), mark);
  assert.ok(view.fly && !insidePolygon(mapped.points, ex, ez));
  assert.equal(campus.surfaceAt(ex, ez), 'flags');
  assert.ok(campus.areaAt(mark.x, mark.z).isBare);
  const building = readBuilding(plan),
    doors = doorsOut(plan, { houses: plans, building });
  assert.deepEqual(
    building.lifts[0].stops.map(({ door }) => door.y),
    building.storeys.map(row => row.y),
  );
  assert.equal(doors.length, 4);
  for (const { x, y, z, nx, nz } of doors) {
    assert.equal(addresses.at(x, z), mark);
    for (const step of [0.5, 1, 2, 4, 8]) {
      const ground = campus.heightAt(x + step * nx, z + step * nz);
      assert.ok(Math.abs(ground - y) < 0.05, `door at ${x}, ${z}, ${step} m out is ${ground - y} m off`);
    }
  }
  const { x, z, nx, nz } = doors.find(door => Math.abs(door.x - view.look[0]) < 1);
  assert.ok(Math.abs((ex - x) * nz - (ez - z) * nx) < 0.25);
  assert.ok(Math.abs((view.look[0] - x) * nz - (view.look[2] - z) * nx) < 0.25);
});

test('the whole Center footprint, including the annex, stays clear of trees and plain buildings', () => {
  const outline = BUILDINGS.center.default.outline.map(([x, z]) => groundOf.onMap(x, z));
  for (const { x, z } of centerGrounds.trees) assert.ok(!insidePolygon(outline, x, z), `tree at ${x}, ${z}`);
  for (const { way, points } of PLAIN) {
    if (RAISED.has(way)) continue;
    assert.ok(!points.some(([x, z]) => insidePolygon(outline, x, z)), `overlapping way ${way}`);
  }
});

test('every marked space in the Center car park is available to the cars, clear of the crossing and trolley return', () => {
  const { areas } = centerGrounds,
    bays = centerGrounds.bays.filter(bay => bay.lot === 'center'),
    lot = areas.find(({ surface, points }) => surface === 'asphalt' && points).points,
    stripes = areas
      .filter(({ surface, line }) => surface === 'marking' && line && insidePolygon(lot, ...line[0]))
      .map(({ line: [[left, z], [right, end]] }) => {
        assert.equal(z, end);
        assert.ok(Math.abs(Math.abs(left - right) - 5) < 0.001);
        return { x: (left + right) / 2, z };
      }),
    spaces = stripes.filter(({ x, z }) => stripes.some(other => other.x === x && Math.abs(other.z - z - 2.55) < 0.001));
  assert.equal(spaces.length, 211);
  assert.equal(spaces.length, bays.length);
  for (const { x, z } of spaces)
    assert.ok(
      bays.some(bay => Math.abs(bay.z - z - 1.275) < 0.001 && Math.abs(bay.x - x) < 0.001),
      `no cars beside ${x}, ${z}`,
    );
  for (const { x, z, yaw } of bays) {
    assert.ok(Math.abs(Math.cos(yaw)) < 0.001);
    assert.ok(x < 796 || x > 806 || z > -1562, 'crossing');
    assert.ok(Math.abs(x - 815.75) > 2.55 || Math.abs(z + 1555.3) > 2.5, 'trolley return');
    for (const dx of [-2.5, 2.5])
      for (const dz of [-1.275, 1.275]) assert.ok(insidePolygon(lot, x + dx, z + dz), `off the asphalt at ${x}, ${z}`);
  }
});

test('both malls share the parked cars across four lots with room around the trees and lamps', () => {
  const { bays, taken, trees, lamps, benches } = centerGrounds,
    cars = carsInBays(bays, { heightAt: campus.heightAt, seed: 5, taken }),
    lots = Map.groupBy(bays, bay => bay.lot);
  assert.equal(lots.size, 4);
  assert.equal(cars.length, 81);
  for (const { points } of solidsOfCars(cars))
    for (const [x, z] of points) assert.ok(['asphalt', 'marking'].includes(campus.surfaceAt(x, z)), `car over the kerb at ${x}, ${z}`);
  for (const [name, spaces] of lots) {
    const parked = cars.filter(({ x, z }) => spaces.some(bay => Math.hypot(bay.x - x, bay.z - z) < 0.6));
    assert.ok(parked.length >= 0.25 * spaces.length && parked.length <= 0.4 * spaces.length, name);
    for (const { x, z, yaw } of spaces) {
      assert.equal(campus.surfaceAt(x, z), 'asphalt', name);
      // Include empty bays. The side of a parked car can reach a path or a bed even when its centre is clear.
      for (const u of [-0.98, 0.98])
        for (const v of [-2.45, 2.45]) {
          const surface = campus.surfaceAt(x + v * Math.sin(yaw) + u * Math.cos(yaw), z + v * Math.cos(yaw) - u * Math.sin(yaw));
          assert.ok(['asphalt', 'marking'].includes(surface), `${name} bay at ${x}, ${z} over ${surface}`);
        }
    }
  }
  for (const { x, z } of [...trees, ...lamps, ...benches]) assert.equal(campus.surfaceAt(x, z), 'grass', [x, z].join());
});

test('the two drives round the planted loop, the angled ranks and the way to the crossing stay open', () => {
  const road = (x, z) => assert.equal(campus.surfaceAt(x, z), 'asphalt', `drive at ${x}, ${z}`);
  for (let z = -1523; z <= -1483; z++) {
    assert.equal(campus.surfaceAt(638.5, z), 'grass');
    for (const x of [627.4, 649.4]) for (const dx of [-2.85, 0, 2.85]) road(x + dx, z);
  }
  for (let x = 553; x < 598; x++) for (const dz of [-8.2, 8.2]) road(x, -1658 - ((x - 554) * 1.5) / 43.6 + dz);
  for (let x = 696; x <= 755; x++) road(x, -1548);
  for (let x = 756; x <= 798; x++) for (const z of [-1537, -1534, -1532]) road(x, z);
  for (let x = 760; x <= 905; x += 4) road(x, -1726);
  for (let z = -1559; z < -1507; z++) {
    assert.equal(campus.surfaceAt(803, z), 'setts');
    if (z < -1539 || z > -1530) assert.equal(campus.surfaceAt(769, z), 'setts');
  }
  for (let i = 0; i < 8; i++) assert.equal(campus.surfaceAt(799 + i * 0.95, -1566.8), 'marking');
  for (const { surface, line } of centerGrounds.areas) {
    if (surface !== 'marking' || !line) continue;
    const [[x, z], [u, v]] = line;
    for (const t of [0.01, 0.5, 0.99])
      assert.equal(campus.surfaceAt(x + (u - x) * t, z + (v - z) * t), 'marking', `buried divider at ${x}, ${z}`);
  }
});

test('the crossing has two dropped kerbs and each loading shutter opens onto paving all the way to the drive', () => {
  for (const x of [801.5, 803, 804.5])
    for (let z = -1577; z < -1556; z += 0.1) {
      assert.notEqual(campus.surfaceAt(x, z), 'grass');
      assert.ok(Math.abs(campus.heightAt(x, z) - campus.heightAt(x, z - 0.1)) < 0.03, `lip at ${x}, ${z}`);
    }
  for (const { thing, places } of loadingDoors) {
    if (thing !== 'shopFront') continue;
    for (const [u, v, facing] of places) {
      let distance = 1;
      for (; distance <= 13; distance += 0.5) {
        const at = groundOf.onMap(u + distance * Math.sin(facing), v + distance * Math.cos(facing));
        const surface = campus.surfaceAt(...at);
        if (surface === 'asphalt') break;
        assert.equal(surface, 'setts', `gap at ${at}`);
      }
      assert.ok(distance <= 13, `no drive before shutter at ${u}, ${v}`);
    }
  }
});

test('both malls meet the road and the west lawn on level landings with a rail on each side', () => {
  const steps = groundPlan.flights.filter(
    ({ from: [x, z] }) => (x > 480 && x < 515 && Math.abs(z + 1538) < 1) || (x > 658 && x < 680 && Math.abs(z + 1579) < 1),
  );
  assert.equal(steps.length, 5);
  for (const { from, to, y0, y1, rail } of steps) {
    const outward = Math.sign(to[0] - from[0]) * 0.1;
    assert.deepEqual(rail.at, [0, 1]);
    assert.ok(Math.abs(campus.heightAt(from[0] - outward, from[1]) - y0) < 0.02);
    assert.ok(Math.abs(campus.heightAt(to[0] + outward, to[1]) - y1) < 0.02);
  }
  const street = campus.heightAt(670, -1579);
  for (let x = 663; x < 678; x += 0.1) assert.ok(Math.abs(campus.heightAt(x, -1579) - street) < 0.03, 'kerb at ' + x);
  for (const start of [665, 671]) {
    const across = Array.from({ length: 50 }, (_, i) => campus.surfaceAt(start + i / 10, -1579));
    assert.ok(across.filter(surface => surface === 'marking').length > 10, 'zebra on each carriageway');
  }
  for (const [x, z] of [
    [694, -1481],
    [698, -1479],
    [689, -1476],
  ])
    assert.equal(campus.areaAt(x, z)?.group, 'paving', 'gap inside the splitter island');
});

test('the page takes every place that has a name', () => {
  assert.equal(checkWholeRows('createWorld', 'places', places, PLACE_FIELDS), places);
});

test('the square lies at nought, the terraces over it, and one stands on the ground at every view', () => {
  for (const { points, y, name } of LEVELS) {
    const [x, z] = points.reduce(([a, b], point) => [a + point[0] / points.length, b + point[1] / points.length], [0, 0]);
    if (insidePolygon(points, x, z)) assert.ok(Math.abs(campus.heightAt(x, z) - y) < 1, `${name}: ${campus.heightAt(x, z)}`);
  }
  assert.equal(campus.heightAt(-28, 14), 0);
  const { x, z, free } = spots['statue-man'];
  assert.ok(x < STATUE.x && free >= 2.1);
  assert.equal(campus.surfaceAt(x, z + 1), 'setts');
  assert.equal(campus.surfaceAt(x, z + 1.3), 'granite');
  for (const [a, b] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.5], [0, -0.7]]) assert.equal(campus.heightAt(x + a, z + b), 0); // prettier-ignore
  for (const { name, eye, fly } of views) {
    const inside = HOUSES.find(({ line }) => insidePolygon(readMapLine(line), eye[0], eye[2]));
    assert.ok(fly || !inside, `${name} is seen from inside ${inside?.name}`);
  }
});

test('the steps rise between two grass fans with pale ribs, curved kerbs and a level pool rim', () => {
  const { x, y, z } = STATUE;
  for (const [at, up] of [
    [25.8, 0],
    [26.08, 0.16],
    [26.43, 0.32],
    [26.8, y],
    [z, y],
  ]) {
    assert.equal(campus.heightAt(x, at), up);
    assert.equal(campus.growsAt(x, at), false);
  }
  for (const side of [-1, 1]) {
    for (const [d, at] of [
      [2.4, 26.7],
      [2.4, 27.7],
      [2.45, 28.67],
      [1.3, 29.05],
    ]) {
      const on = x + side * d;
      assert.ok(campus.growsAt(on, at, 0.04), `lawn at ${on}, ${at}`);
      assert.ok(Math.abs(campus.heightAt(on, at) - 0.4) < 0.02);
    }
    const rib = x + side * 2.4;
    assert.equal(campus.surfaceAt(rib, 27.29 + side * 0.05), 'granite');
    assert.equal(campus.growsAt(rib, 27.29 + side * 0.05), false);
    assert.equal(campus.heightAt(x + side * 4, 27.8), 0.47);
    assert.equal(campus.surfaceAt(x + side * 4.5, 27.5), 'setts');
    assert.ok(Math.abs(campus.heightAt(x + side * 1.4, 29.9) - 0.42) < 1e-5);
  }
  for (const {
    at: [a, , b],
  } of FLOODS) {
    const foot = campus.heightAt(a, b);
    assert.ok(Math.abs(foot - y) < 0.08);
    // The turned base plate reaches 16 cm either side. Its inner end must clear the landing.
    for (const d of [-0.16, 0.16]) assert.ok(Math.abs(campus.heightAt(a + d, b) - foot) < 0.005);
  }
  assert.equal(campus.surfaceAt(x, 31), 'tile');
});

// The graduate at each of his places, and the students about him: where each of them stands.
const circles = Object.entries(COMPANY).map(([name, { with: students }]) => {
  const { x, z, yaw } = spots[name],
    [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return { name, stand: [[x, z], ...students.map(({ at: [aside, on] }) => [x + aside * cos + on * sin, z - aside * sin + on * cos])] };
});

test('the walk past the planters of Çatı stays on paving round the corner of 81', () => {
  const walk = wayThrough(readMapLine(CAFE_WALK.line));
  // Keep the whole path off the gutter where the taxi pulls in between the crossing and the terrace.
  const samples = Math.ceil(walk.length / 0.25);
  for (const [x, z] of [
    ...Array.from({ length: samples + 1 }, (_, i) => {
      const { x, z } = along(walk, (i / samples) * walk.length, {});
      return [x, z];
    }),
    [-194, 615.5],
    [-189, 616],
    [-182, 617],
    [-180, 611],
    [-180, 604],
    [-179, 599],
    [-181, 628.3],
    [-180, 628.25],
    [-179, 629.7],
  ]) {
    // The narrow footway along the east wall and the road below its kerb both have asphalt.
    const { surface, group } = campus.areaAt(x, z) ?? {};
    assert.ok(
      ['flags', 'setts', 'granite', 'concrete'].includes(surface) || (surface === 'asphalt' && group === 'paving'),
      `${surface} (${group}) at ${x},${z}`,
    );
  }
  for (const [x, z, across] of [
    [-205, 620, 1],
    [-175.6, 629.9, 0],
  ]) {
    const zebra = crossings().find(row => Math.hypot(row.x - x, row.z - z) < 0.45);
    assert.ok(zebra && Math.abs(zebra.over[across]) > 0.95, `a crossing at ${x},${z}`);
  }
});

test('the grass below the courts dries to the colour of the adjoining field', () => {
  const { x0, z1 } = groundPlan.rect;
  function atEdge(x, z, dx, dz) {
    const outside = campus.areaAt(x + dx, z + dz) ?? groundPlan.round.base;
    assert.ok(campus.areaAt(x - dx, z - dz)?.covered, `no cover at ${x},${z}`);
    const [r, g, b] = groundPlan.cover.colorAt(x - dx, z - dz, []);
    assert.equal(outside.surface, 'grass');
    assert.equal((r << 16) | (g << 8) | b, outside.colour, `a colour seam at ${x},${z}`);
  }
  for (const x of [-530, -480, -425, -355, -300]) atEdge(x, z1, 0, 1);
  for (const z of [520, 640, 712]) atEdge(x0, z, -1, 0);
});

test('the graduate and his students stand on paving, both feet, wherever he is met', () => {
  const off = [];
  for (const { name, stand } of circles)
    for (const [x, z] of stand)
      for (const [a, b] of [
        [0, 0],
        [0.3, 0],
        [-0.3, 0],
        [0, 0.3],
        [0, -0.3],
      ]) {
        const ground = campus.surfaceAt(x + a, z + b);
        if (name === 'statue-man') {
          assert.equal(ground, 'setts');
          assert.equal(campus.heightAt(x + a, z + b), 0);
        }
        if (!['setts', 'flags', 'granite'].includes(ground)) off.push(`${name}: ${ground} at ${(x + a).toFixed(1)}, ${(z + b).toFixed(1)}`);
        if (Math.abs(campus.heightAt(x + a, z + b) - campus.heightAt(x, z)) > 0.1)
          off.push(`${name}: a step at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
  assert.deepEqual(off, []);
});

test('nothing stands before the statue, the graduate or his students as the visit opens', () => {
  const [ex, , ez] = views[0].eye,
    seen = [...circles.find(({ name }) => name === 'statue-man').stand, [STATUE.x, STATUE.z]];
  for (const [x, z] of seen) {
    const far = Math.hypot(x - ex, z - ez),
      [dx, dz] = [(x - ex) / far, (z - ez) / far];
    for (const thing of ROUNDED) {
      const along = (thing.x - ex) * dx + (thing.z - ez) * dz,
        aside = Math.abs((thing.x - ex) * dz - (thing.z - ez) * dx);
      assert.ok(
        along < 0 || along > far - 0.5 || aside > 0.8,
        `something at ${thing.x}, ${thing.z} before ${x.toFixed(1)}, ${z.toFixed(1)}`,
      );
    }
  }
});

test('every road is level across, and its kerb stands in the ground on either side of it', () => {
  const { areas, rect, cell, kerbs, roads, flights } = groundPlan,
    ground = layGround({ heightAt: campus.worked, rect, areas, cell, kerbs, flights }),
    isLaid = ([x, z]) => x > rect.x0 + 2 && x < rect.x1 - 2 && z > rect.z0 + 2 && z < rect.z1 - 2,
    off = [];
  let seen = 0;
  for (const kerb of kerbs)
    for (const { from, to, low, top, width } of ground.edgesOf(kerb)) {
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]),
        [nx, nz] = [(to[1] - from[1]) / long, (from[0] - to[0]) / long];
      if (long < 0.3 || !isLaid(from)) continue;
      for (const share of [0.1, 0.5, 0.9]) {
        const at = out => [from[0] + (to[0] - from[0]) * share + nx * out, from[1] + (to[1] - from[1]) * share + nz * out],
          [foot, head] = [low, top].map(([a, b]) => a + (b - a) * share),
          sides = [-0.02, width + 0.02]
            .map(at)
            .filter(place => !ground.areaAt(...place)?.stepAt && !(ground.areaAt(...place)?.edge?.rise > 0)),
          beside = sides.map(place => ground.heightAt(...place));
        if (!sides.length) continue;
        seen++;
        const where = `${at(0).map(n => n.toFixed(1))}`;
        if (foot > Math.min(...beside) + 0.03)
          off.push(`${where}: the foot is ${(foot - Math.min(...beside)).toFixed(2)} m over the ground`);
        if (Math.max(...beside) > head + 0.06) off.push(`${where}: the ground is ${(Math.max(...beside) - head).toFixed(2)} m over it`);
        if (head > Math.max(...beside) + 0.2) off.push(`${where}: it stands ${(head - Math.max(...beside)).toFixed(2)} m over the ground`);
      }
    }
  for (const { line, width, isPath } of roads)
    for (let i = 1; i < line.length && !isPath; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
        long = Math.hypot(bx - ax, bz - az),
        half = width / 2 - 0.4,
        sides = [-half, half].map(out => [(ax + bx) / 2 - ((bz - az) / long) * out, (az + bz) / 2 + ((bx - ax) / long) * out]);
      if (!sides.every(place => isLaid(place) && ground.areaAt(...place)?.group === 'road')) continue;
      const across = Math.abs(ground.heightAt(...sides[0]) - ground.heightAt(...sides[1])) / width;
      if (across > 0.1) off.push(`${sides[0].map(n => n.toFixed(1))}: it falls ${across.toFixed(2)} across`);
    }
  assert.deepEqual(off, []);
  assert.ok(seen > 5000, `${seen} looked at`);
});

test('the ground comes up to the doors of the buildings one walks into', () => {
  const off = [];
  for (const plan of plans.filter(({ name }) => !name.startsWith(BUILDINGS[OF_ITSELF].default.name))) {
    const { doors, at, y, turn = 0, name } = readBuilding(plan),
      [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    for (const door of doors.filter(({ isOuter, barred, b }) => isOuter && !barred && b === null)) {
      const [u, w] = [door.x + door.nx, door.z + door.nz],
        ground = campus.heightAt(at[0] + u * cos + w * sin, at[1] - u * sin + w * cos);
      if (!leadsOn(plan, [u, w], plans, door.y) && Math.abs(ground - y - door.y) > 0.5)
        off.push(`${name}: ${u.toFixed(1)}, ${w.toFixed(1)}: ${(ground - y - door.y).toFixed(2)}`);
    }
  }
  assert.deepEqual(off, []);
});

test('tables and chairs before the houses stand on the land, or on the deck that bears them', () => {
  const off = [];
  let seen = 0;
  for (const { at, y, turn = 0, name, around } of plans)
    for (const { thing, y: over = 0, places = [] } of (around?.things ?? []).flat(3))
      for (const [u, w] of ['roundTable', 'shellChair'].includes(thing) ? places : []) {
        const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
          deck = around.decks?.find(({ outline }) => insidePolygon(outline, u, w)),
          floor = deck ? y + (deck.y ?? 0) : campus.heightAt(at[0] + u * cos + w * sin, at[1] - u * sin + w * cos),
          gap = y + over - floor;
        seen++;
        if (Math.abs(gap) > 0.07) off.push(`${name}: ${thing} ${u.toFixed(1)}, ${w.toFixed(1)}: ${gap.toFixed(2)}`);
      }
  assert.deepEqual(off, []);
  assert.ok(seen > 40, `${seen} looked at`);
});

test('the walls of every house reach down into the land beside them', () => {
  for (const plan of plans) {
    const { outline, at, y, turn = 0, base, name } = readBuilding(plan),
      [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    for (const [x, z] of outline) {
      const ground = campus.heightAt(at[0] + x * cos + z * sin, at[1] - x * sin + z * cos);
      assert.ok(ground - y - base > 0.5 - FOOTING, `${name}: one sees under it at ${x}, ${z}`);
    }
  }
});

test('no steps of the map run through those a house brings with it', () => {
  const { flights } = groundPlan,
    middleOf = ({ from, to }) => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  flights.forEach((flight, i) => {
    const [x, z] = middleOf(flight),
      // (the narrow pieces of one round flight lie side by side, all of one height)
      isPiece = other => other.y0 === flight.y0 && other.y1 === flight.y1 && other.widthTo !== undefined,
      twin = flights.slice(i + 1).find(other => !isPiece(other) && Math.hypot(middleOf(other)[0] - x, middleOf(other)[1] - z) < 1);
    assert.equal(twin, undefined, `two flights at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  });
});

test('every closed body is a building that can be read, on its own outline', () => {
  // the school's houses are built whole by `lojmans/school.js`
  for (const house of HOUSES.filter(({ ofSchool }) => !ofSchool)) {
    const { outline, at } = readBuilding(closedBody(house, campus.heightAt)),
      [first] = readMapLine(house.line);
    assert.ok(outline.length > 2 && Math.hypot(outline[0][0] + at[0] - first[0], outline[0][1] + at[1] - first[1]) < 400, house.name);
  }
});

test('every new residence has its own address as well as the view of the dormitories', () => {
  const addresses = createPlaceAddresses(addressedPlaces({ places, search: { entries: groups } }));
  for (const number of [69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 81, 82])
    assert.equal(addresses.find(`location/dormitory-${number}`)?.name, `${number}. Yurt`);
  assert.equal(addresses.find('location/dormitories')?.name, views.find(view => view.name === 'dormitories').place);
});
