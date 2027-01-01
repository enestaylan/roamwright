import assert from 'node:assert/strict';
import test from 'node:test';
import { laidPlans } from '../examples/bilkent/buildings.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { startRoads } from '../examples/bilkent/life/roads.js';
import { HOUSES_READ } from '../examples/bilkent/life/staff.js';
import { TEACHERS } from '../geometry/people/looks-staff.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { rectangleCorners, rectanglesOverlap } from '../math/plane/rectangles.js';
import { houseJobs } from '../motion/towns/house-people.js';
import { restOfHouse } from '../motion/towns/rest-of-house.js';

const campus = layCountry(campusGround(laidPlans)),
  STEP = 1 / 20;

test('some cars and a bus of the ring are always under way, on the west road too, and none stands for good', () => {
  const { traffic, buses, update } = startRoads(campus.heightAt),
    stood = [...traffic.vehicles, ...buses].map(() => 0),
    bodies = [...traffic.bodies, ...buses],
    outline = ({ x, z, width, length, yaw }) => rectangleCorners(x, z, width, length, yaw);
  let [fewest, most, bus, west, homes, carsByDorms, shuttleByDorms] = [Infinity, 0, 0, 0, 0, 0, 0];
  const minutes = 12;
  for (let i = 0; i < (minutes * 60) / STEP; i++) {
    update(STEP);
    // The lengths of the vehicles matter at a bend, even when their centre lines are apart.
    if (!(i % 2)) {
      for (let j = 1; j < bodies.length; j++)
        for (let k = 0; k < j; k++) {
          const a = bodies[j],
            b = bodies[k];
          if (Math.abs(a.x - b.x) > 14 || Math.abs(a.z - b.z) > 14 || Math.abs(a.y - b.y) > 1.5) continue;
          assert.ok(!rectanglesOverlap(outline(a), outline(b)), `bodies ${j} and ${k} overlap at ${a.x},${a.z} after ${i * STEP}s`);
        }
    }
    fewest = Math.min(fewest, traffic.vehicles.filter(({ v }) => v > 0.5).length);
    // (the car that comes home stands before its house as long as it likes)
    [...traffic.vehicles, ...buses].forEach(({ v, state }, n) => {
      stood[n] = v > 0.3 || state === 'stands' ? 0 : stood[n] + STEP;
      most = Math.max(most, stood[n]);
    });
    if (buses.some(({ v }) => v > 0.3)) bus += STEP;
    if (traffic.bodies.some(({ x, z, v }) => v > 1 && x > -200 && x < -10 && z > 480 && z < 630)) carsByDorms += STEP;
    if (buses.some(({ x, z, open }) => open && Math.hypot(x + 177, z - 545) < 10)) shuttleByDorms += STEP;
    if (traffic.bodies.some(({ x, z, v }) => v > 1 && Math.abs(x + 8) < 14 && z < -90 && z > -390)) west += STEP;
    // and on the road between the dormitories from the 69th to the 78th, the shuttle among them
    if ([...traffic.bodies, ...buses].some(({ x, z }) => x > -185 && x < 0 && z > 480 && z < 640)) homes += STEP;
  }
  assert.ok(carsByDorms > 0 && shuttleByDorms > 0, `cars by the dormitories ${carsByDorms} s, bus at 77 ${shuttleByDorms} s`);
  assert.ok(fewest > 10, `${fewest} cars moved at least`);
  assert.ok(most < 90, `one stood ${most.toFixed(0)} s`);
  // a calm road, with half the cars it once had, is empty for a moment now and then
  assert.ok(
    bus / (minutes * 60) > 0.95 && west / (minutes * 60) > 0.8,
    `a bus moves ${bus.toFixed(0)} s, cars on the west road ${west.toFixed(0)}`,
  );
  assert.ok(homes / (minutes * 60) > 0.75, `something drives between the dormitories ${homes.toFixed(0)} s`);
});

test('every department house holds a lesson in about half of its classrooms, each with a teacher there is a figure for', () => {
  const work = houseJobs(HOUSES_READ)['people indoors'];
  for (const { plan, rows, usual, name, teachers } of HOUSES_READ) {
    const classrooms = readBuilding(plan).rooms.filter(({ told: { use } }) => use === 'classroom').length;
    if (classrooms < 4) continue;
    const taught = restOfHouse(readBuilding(plan), rows, usual, 7).filter(({ does, teacher }) => does === 'lecture' && TEACHERS.includes(teacher)).length, // prettier-ignore
      held = Object.values(teachers).reduce((sum, many) => sum + many, 0);
    assert.ok(taught >= Math.floor(classrooms / 2), `${name}: ${taught} of ${classrooms}`);
    assert.ok(held >= taught, `${name}: ${held} teachers for ${taught}`);
  }
  // one of them read whole: everybody has a figure, and whoever teaches stands in the house
  const { plan, most, reach } = HOUSES_READ.find(({ name }) => name === 'eb'),
    storeys = work('eb'),
    lessons = storeys.flatMap(({ posts = [] }) => posts);
  assert.ok(storeys.reduce((sum, { count }) => sum + count, 0) <= most);
  assert.ok(lessons.length >= 5);
  for (const { spots } of lessons) for (const [x, z] of spots) assert.ok(Math.hypot(x - plan.at[0], z - plan.at[1]) < 2 * reach);
});
