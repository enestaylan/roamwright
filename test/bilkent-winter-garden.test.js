import assert from 'node:assert/strict';
import test from 'node:test';
import { plans } from '../examples/bilkent/buildings.js';
import plan, { around } from '../examples/bilkent/buildings/b.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { entrances } from '../examples/bilkent/life/entrances.js';
import { HOUSES_WITH_PEOPLE } from '../examples/bilkent/life/indoors.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { doorsOut } from '../geometry/premises/doors-out.js';
import { glowsOutside } from '../geometry/premises/glows-outside.js';
import { hangDoor } from '../geometry/premises/hung-ways.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { placesOf } from '../motion/towns/chair-parties.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';
import { createPlacePeople } from '../motion/towns/place-people.js';
import { EYE, goTo, visit } from './visit-building.js';

test('the terrace paving meets the lit garden doorway at the foot of the half round', () => {
  const campus = layCountry(campusGround(plans)),
    doors = doorsOut(plan),
    door = doors.find(({ y }) => y < plan.y);
  assert.equal(doors.length, 2);
  assert.ok(door);
  // doorsOut gives the middle of the wall. The slab covers its full thickness and the paving starts at its outer edge.
  const { x, z, y, nx, nz } = door,
    face = readBuilding(plan).doors.find(entry => entry.name === 'terrace').wall.thick / 2;
  assert.ok(entrances.some(entry => Math.hypot(x + nx * face - entry.x, z + nz * face - entry.z) < 0.05));
  for (const along of [-0.48, 0, 0.48])
    for (const out of [face + 0.01, 0.5, 1, 3.5, 6.5]) {
      const height = campus.heightAt(x + nx * out - nz * along, z + nz * out + nx * along);
      assert.ok(Math.abs(height - y) < 0.05, `paving at ${along}, ${out} is ${height - y} m above the sill`);
    }
  const glow = glowsOutside(plan).find(({ to }) => to);
  assert.ok(glow && glow.out[0] * nx + glow.out[1] * nz > 0.99);
  // The walk continues between the tables to the centre of the glazed door. Check the apron in the campus terrain as well as in plan.
  const put = placesOf(plan),
    poles = around.parasols.flatMap(({ places, reach }) => places.map(([u, v]) => ({ u, v, reach }))),
    chairs = around.things.filter(row => row.thing === 'shellChair').flatMap(row => row.places);
  assert.deepEqual(
    around.parasols.map(row => row.places.length),
    [5, 1],
  );
  assert.equal(chairs.length, 15);
  for (const [i, { u, v, reach }] of poles.entries()) {
    for (const other of poles.slice(i + 1)) assert.ok(Math.hypot(u - other.u, v - other.v) > reach + other.reach);
    const [px, pz] = put(u, v);
    assert.ok((px - x) * nx + (pz - z) * nz > reach + face);
  }
  for (const [u, v] of [...poles.map(pole => [pole.u, pole.v]), ...chairs]) {
    const [px, pz] = put(u, v);
    assert.ok(insidePolygon(around.aprons[0].outline, u, v));
    assert.ok(Math.abs((px - x) * nz - (pz - z) * nx) > 1.25, `aisle at ${u}, ${v}`);
    assert.ok(Math.abs(campus.heightAt(px, pz) - y) < 0.05, `foot at ${u}, ${v}`);
  }
  // The glass room stands out beyond the house's old face: no lawn may rise through its floor.
  const garden = readBuilding(plan).rooms.find(room => room.name === 'winterGarden'),
    polygons = garden.parts.map(part => part.map(([px, pz]) => put(px, pz))),
    [xs, zs] = [0, 1].map(axis => polygons.flat().map(point => point[axis]));
  let seen = 0;
  for (let px = Math.min(...xs); px <= Math.max(...xs); px += 0.5)
    for (let pz = Math.min(...zs); pz <= Math.max(...zs); pz += 0.5) {
      if (!polygons.some(polygon => insidePolygon(polygon, px, pz))) continue;
      seen++;
      assert.ok(campus.heightAt(px, pz) < y - 0.02, `land at ${px}, ${pz} stands over the garden's floor`);
    }
  assert.ok(seen > 50);
});

test('from between the parasols through both moving leaves, up to the café and back out again', () => {
  const { building, land, actor } = visit(plan, around),
    { player } = actor,
    door = name => building.doors.find(each => each.name === name),
    terrace = door('terrace'),
    counter = door('pastryHall');
  for (const entry of [terrace, counter]) {
    assert.equal(entry.barred ?? false, false);
    assert.equal(hangDoor(entry, building).moving.length, 1);
  }
  land.y = terrace.y;
  const before = out => [terrace.x + terrace.nx * out, terrace.z + terrace.nz * out],
    route = [
      around.ways[0].line[0],
      before(1.1),
      before(-1.1),
      [counter.x, counter.z],
      [2.32, -25.95],
      [3, -23.98],
      [5, -23.9],
      [5, -15.68],
    ],
    travel = points => {
      for (const next of points)
        assert.ok(goTo(actor, next), `on the way to ${next} stopped at ${player.x}, ${player.y - EYE}, ${player.z}`);
    };
  actor.place(...route[0], 0);
  player.y = EYE + land.y;
  travel(route.slice(1));
  assert.ok(Math.abs(player.y - EYE) < 0.1, `arrived at ${player.y - EYE}`);
  travel(route.slice(0, -1).reverse());
  assert.ok(Math.abs(player.y - EYE - land.y) < 0.1);
});

test('the garden and café share a lunchtime route to the terrace, with a place on each free chair', () => {
  const { rows, most } = HOUSES_WITH_PEOPLE.find(house => house.name === 'b'),
    building = readBuilding(plan),
    parts = peopleIndoors(building, rows, { seed: 7 }),
    door = doorsOut(plan).find(({ y }) => y < plan.y),
    atGarden = parts.find(part => part.doors.some(({ x, z }) => Math.hypot(x - door.x, z - door.z) < 0.4));
  assert.ok(atGarden);
  // The law library shares this route too. Count the fitted seats on each side of the pastry hall door separately.
  const put = placesOf(plan),
    seats = atGarden.stays.flatMap(({ spots }) => spots);
  for (const [name, count] of [
    ['winterGarden', 7],
    ['lowerCafe', 18],
    ['lawBooks', 30],
  ]) {
    const room = building.rooms.find(room => room.name === name),
      polygons = room.parts.map(part => part.map(([x, z]) => put(x, z))),
      here = seats.filter(({ x, z }) => polygons.some(polygon => insidePolygon(polygon, x, z))),
      cell = building.cells.find(each => each.rooms.includes(room)),
      within = buildCell(building, cell).floors.get(room.id),
      { seats: free, fits } = fitRoom(building, room, within, { detail: 2, isMarked: true }),
      packs = fits.flatMap(fit => fit.marks).filter(mark => mark.name === 'dayPack');
    // A pack takes a chair. Which seats have one changes with the room's number in the plan.
    assert.equal(free.length + packs.length, count, name);
    assert.equal(here.length, free.length, name);
    for (const seat of free) {
      const [x, z] = put(seat.x, seat.z);
      assert.equal(here.filter(spot => Math.hypot(spot.x - x, spot.z - z) < 0.15).length, 1, name);
    }
  }
  assert.ok(parts.reduce((sum, part) => sum + part.count, 0) <= most);
  assert.ok(createPlacePeople({ ...atGarden, hour: 12.5 }).told().staying > 0);
});
