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
  // The glass room stands out beyond the house's old face: no lawn may rise through its floor.
  const put = placesOf(plan),
    garden = readBuilding(plan).rooms.find(room => room.name === 'winterGarden'),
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
    route = [before(6.7), before(-1), [counter.x, counter.z], [2.32, -25.95], [3, -23.98], [5, -23.9], [5, -15.68]],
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

test('the garden and café share a lunchtime route to the terrace, with a place on each fitted chair', () => {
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
      polygons = room.parts.map(part => part.map(([x, z]) => put(x, z)));
    assert.equal(seats.filter(({ x, z }) => polygons.some(polygon => insidePolygon(polygon, x, z))).length, count, name);
  }
  assert.ok(parts.reduce((sum, part) => sum + part.count, 0) <= most);
  assert.ok(createPlacePeople({ ...atGarden, hour: 12.5 }).told().staying > 0);
});
