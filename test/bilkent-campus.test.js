// The campus of examples/bilkent as a whole: every building's file has its place on it, its floors meet the ground at their doors, the levels are those
// of the square, and the closed bodies stand where the map has them.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';

import { closedBody } from '../examples/bilkent/bodies.js';
import { BUILDINGS, plans } from '../examples/bilkent/buildings.js';
import { HOUSES } from '../examples/bilkent/data/houses.js';
import { COMPANY } from '../examples/bilkent/graduate-company.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { leadsOn } from '../geometry/premises/doors-out.js';
import { LEVELS } from '../examples/bilkent/levels.js';
import { spots, views } from '../examples/bilkent/place.js';
import { STATUE } from '../examples/bilkent/square.js';
import { ROUNDED } from '../examples/bilkent/things.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { FOOTING } from '../geometry/premises/plan-rooms.js';
import { insidePolygon } from '../math/plane/polygon.js';

const campus = layCountry(campusGround(plans));

test('every file of a building is on the campus, in place of a closed body', () => {
  const files = readdirSync(new URL('../examples/bilkent/buildings/', import.meta.url)).map(name => name.replace(/\.js$/, ''));
  assert.deepEqual(files.filter(name => !BUILDINGS[name]), [], 'to be named in examples/bilkent/buildings.js'); // prettier-ignore
  assert.deepEqual(files.filter(name => !HOUSES.some(({ file }) => file === name)), [], 'with no body in data/houses.js'); // prettier-ignore
});

test('the square lies at nought, the terraces over it, and one stands on the ground at every view', () => {
  for (const { points, y, name } of LEVELS) {
    const [x, z] = points.reduce(([a, b], point) => [a + point[0] / points.length, b + point[1] / points.length], [0, 0]);
    if (insidePolygon(points, x, z)) assert.ok(Math.abs(campus.heightAt(x, z) - y) < 1, `${name}: ${campus.heightAt(x, z)}`);
  }
  assert.equal(campus.heightAt(-28, 14), 0);
  const { x, z } = spots['statue-man'];
  for (const [a, b] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.5], [0, -0.7]]) assert.equal(campus.heightAt(x + a, z + b), 0); // prettier-ignore
  for (const { name, eye, fly } of views) {
    const inside = HOUSES.find(({ line }) => insidePolygon(readMapLine(line), eye[0], eye[2]));
    assert.ok(fly || !inside, `${name} is seen from inside ${inside?.name}`);
  }
});

// The graduate at each of his places, and the students about him: where each of them stands.
const circles = Object.entries(COMPANY).map(([name, { with: students }]) => {
  const { x, z, yaw } = spots[name],
    [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return { name, stand: [[x, z], ...students.map(({ at: [aside, on] }) => [x + aside * cos + on * sin, z - aside * sin + on * cos])] };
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

test('the ground comes up to the doors of the buildings one walks into', () => {
  const off = [];
  for (const plan of plans) {
    const { doors, at, y, turn = 0, name } = readBuilding(plan),
      [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    for (const door of doors.filter(({ isOuter, barred, b }) => isOuter && !barred && b === null)) {
      const [u, w] = [door.x + door.nx, door.z + door.nz],
        ground = campus.heightAt(at[0] + u * cos + w * sin, at[1] - u * sin + w * cos);
      if (!leadsOn(plan, [u, w], plans) && Math.abs(ground - y - door.y) > 0.5)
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
  const { flights } = campusGround(plans),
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
  for (const house of HOUSES) {
    const { outline, at } = readBuilding(closedBody(house, campus.heightAt)),
      [first] = readMapLine(house.line);
    assert.ok(outline.length > 2 && Math.hypot(outline[0][0] + at[0] - first[0], outline[0][1] + at[1] - first[1]) < 400, house.name);
  }
});
