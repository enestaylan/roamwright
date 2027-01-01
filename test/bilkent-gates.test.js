// The two islands and what stands beside them, on the finished campus rather than a flat test floor.
import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { createPlaneFinder } from '../geometry/meshes/one-plane.js';
import { standFitting } from '../geometry/towns/feet-on-ground.js';
import { guardHouseSolids, guardStairFoot } from '../geometry/towns/guard-house.js';
import { nearestOnLine } from '../math/plane/along-line.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { bodiesOfFaces } from '../tools/one-plane.mjs';
import { laidPlans } from '../examples/bilkent/buildings.js';
import { DRIVE_THINGS } from '../examples/bilkent/data/side-drives.js';
import { buildGates } from '../examples/bilkent/gates.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { driven } from '../examples/bilkent/life/roads.js';
import { GATE_POSTS } from '../examples/bilkent/life/staff.js';
import { roadSheet } from '../examples/bilkent/outskirts.js';
import { standingOn } from '../examples/bilkent/standing.js';

const ground = campusGround(laidPlans),
  { heightAt, surfaceAt } = layCountry(ground),
  faces = new CityFaces(),
  rows = [],
  solids = buildGates(faces, heightAt, row => {
    const placed = standFitting(faces, row, { heightAt });
    rows.push(placed);
    return placed;
  });

test('the cabin beyond the walk faces the outgoing drive and both camera cabinets look across it', () => {
  const cabin = rows.find(row => row.kind === 'guardCabin'),
    island = rows.find(row => row.board),
    cabinets = rows.filter(row => row.cameras);
  assert.ok(cabin && !cabin.text && cabin.ax < 0);
  assert.equal(cabin.door ?? 0, 0);
  assert.equal(surfaceAt(cabin.x, cabin.z), 'grass');
  assert.equal(cabinets.length, 2);
  for (const { x, z, ax, az } of cabinets) assert.ok((island.x - x) * -az + (island.z - z) * ax > 9);
});

test('the hotel cabin keeps its name and its open door clears the barrier and the drive', () => {
  const cabin = DRIVE_THINGS.find(row => row.kind === 'guardCabin'),
    barrier = DRIVE_THINGS.find(row => row.kind === 'boom' && Math.hypot(cabin.x - row.x, cabin.z - row.z) < 4),
    { isOnRoad } = roadSheet(),
    shell = new CityFaces();
  assert.equal(cabin.text, 'GÜVENLİK');
  assert.ok(cabin.door > Math.PI / 2 && barrier);
  standFitting(shell, cabin, { heightAt });
  const { position } = shell.parts();
  let reach = 0;
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i],
      y = position[i + 1],
      z = position[i + 2],
      out = (cabin.x - x) * cabin.ax + (cabin.z - z) * cabin.az - cabin.solid[0];
    if (out < 0.1) continue;
    reach = Math.max(reach, out);
    assert.ok(y > heightAt(x, z) && !isOnRoad(x, z));
    assert.ok(Math.hypot(x - barrier.x, z - barrier.z) > 1);
  }
  assert.ok(reach > 0.65);
});

test('the east gate steps land on paving with a usable first rise across the whole flight', () => {
  const house = rows.find(row => row.platform),
    { high, steps } = house.platform,
    [x, z] = guardStairFoot(house),
    [, landing, ...rest] = guardHouseSolids(house),
    treads = rest.slice(0, steps.count);
  assert.equal(steps.count, 3);
  for (const [a, b] of landing.points) assert.ok(landing.y1 > heightAt(a, b), 'paving above the landing');
  for (const [i, tread] of treads.entries()) {
    assert.ok(solids.some(solid => solid.y1 === tread.y1 && insidePolygon(solid.points, x, z + (steps.count - i - 0.5) * steps.tread)));
    assert.ok(Math.abs(landing.y1 - tread.y1 - ((i + 1) * high) / (steps.count + 1)) < 1e-6);
    for (const point of tread.points) assert.equal(surfaceAt(...point), 'flags');
  }
  for (const across of [-steps.wide / 2, 0, steps.wide / 2]) {
    const rise = treads.at(-1).y1 - heightAt(x + across, z);
    assert.ok(rise > 0.07 && rise < 0.25, String(rise));
  }
  const sign = rows.find(row => row.face === 'stop' && row.x > house.x);
  assert.ok(sign.z < landing.points.reduce((low, p) => Math.min(low, p[1]), Infinity));
  assert.ok(sign.x - x > steps.wide / 2 + 0.2);
  assert.equal(surfaceAt(sign.x, sign.z), 'flags');
});

test('the gates leave room for the guards, tree trunks and moving traffic', () => {
  const { isOnRoad } = roadSheet(),
    { trees } = standingOn({ surfaceAt, groundAt: heightAt }, ground.roads);
  for (const row of rows.filter(row => row.kind === 'boom')) assert.ok(row.open > 1.3);
  for (const { points } of solids) {
    const outline = [...points, points[0]],
      clear = (x, z, radius) => !insidePolygon(points, x, z) && nearestOnLine(outline, x, z).away > radius;
    for (const { spots } of GATE_POSTS) for (const [x, z] of spots) assert.ok(clear(x, z, 0.3), `guard at ${x},${z}`);
    for (let i = 0; i < trees.length; i += 5) {
      const x = trees[i],
        z = trees[i + 2];
      if (Math.abs(x - points[0][0]) < 12 && Math.abs(z - points[0][1]) < 12) assert.ok(clear(x, z, 0.25), `trunk at ${x},${z}`);
    }
    for (const [x, z] of points)
      assert.ok(
        driven.legs.every(({ line }) => nearestOnLine(line, x, z).away > 1.6),
        `traffic at ${x},${z}`,
      );
  }
  for (const row of rows.filter(
    row => row.kind === 'boom' || row.kind === 'guardHouse' || row.kind === 'guardCabin' || row.kind === 'barrierCabinet',
  ))
    assert.ok(!isOnRoad(row.x, row.z), `${row.kind} at ${row.x},${row.z}`);
});

test('the gate fittings have no overlapping faces of different finishes', () => {
  const finder = createPlaneFinder();
  for (const body of bodiesOfFaces(faces, 'gate')) finder.add(body);
  const pairs = finder.find();
  assert.equal(pairs.length, 0, JSON.stringify(pairs.slice(0, 2)));
});
