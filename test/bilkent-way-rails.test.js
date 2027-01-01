import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plans } from '../examples/bilkent/buildings.js';
import { builtAt } from '../examples/bilkent/country.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { roadSheet } from '../examples/bilkent/outskirts.js';
import { standingOn } from '../examples/bilkent/standing.js';
import { WALKS } from '../examples/bilkent/walks.js';
import { LANDING_LINES, RAIL_LINES, RAIL_WIRES, YARD_OUTLINE, buildWayRails } from '../examples/bilkent/way-rails.js';
import { LANDING_RAILS, LOT_STEPS, YARD } from '../examples/bilkent/data/way-rails.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { lineDistance } from '../geometry/ground/path-field.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { placesAlong } from '../math/plane/along-line.js';
import { insidePolygon } from '../math/plane/polygon.js';

const ground = campusGround(plans),
  land = layCountry(ground),
  { isOnRoad } = roadSheet(),
  verge = RAIL_LINES.flatMap(line => placesAlong(line, 0.5)),
  edges = LANDING_LINES.flatMap(line => placesAlong(line, 0.25)),
  places = [...verge, ...edges],
  SOFT = ['grass', 'soil', 'unpaved', 'concrete'];

const crosses = ([a, b], [c, d]) => {
  const side = ([px, pz], [qx, qz], [rx, rz]) => Math.sign((qx - px) * (rz - pz) - (qz - pz) * (rx - px));
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
};
const pieces = line => line.slice(1).map((to, i) => [line[i], to]);

test('rails stand clear of roads and houses, on the verge or at the edge of a paved landing', () => {
  for (const { x, z } of places) {
    assert.ok(!isOnRoad(x, z), `on a road at ${x} ${z}`);
    assert.ok(!builtAt(x, z), `in a house at ${x} ${z}`);
  }
  for (const { x, z } of verge) assert.ok(SOFT.includes(land.surfaceAt(x, z)), `on ${land.surfaceAt(x, z)} at ${x} ${z}`);
  for (const { x, z } of edges) {
    const surface = land.surfaceAt(x, z);
    assert.ok(['flags', 'granite'].includes(surface), `on ${surface} at ${x} ${z}`);
    assert.ok(Math.abs(land.heightAt(x, z) - (surface === 'flags' ? 10.1 : 11.15)) < 0.01, `off the landing at ${x} ${z}`);
  }
});

test('no path of the campus runs into one', () => {
  const lines = [...RAIL_LINES, ...LANDING_LINES].flatMap(pieces);
  for (const { line } of WALKS)
    for (const way of pieces(readMapLine(line)))
      for (const rail of lines) assert.ok(!crosses(way, rail), `${JSON.stringify(way)} is barred by ${JSON.stringify(rail)}`);
});

test('nothing grows or stands in one', () => {
  const { furnished, trees, low } = standingOn({ surfaceAt: land.surfaceAt, groundAt: land.heightAt }, ground.roads),
    near = (x, z) => places.some(place => Math.hypot(place.x - x, place.z - z) < 0.3);
  for (const { x, z, kind } of furnished) assert.ok(!near(x, z), `${kind} at ${x} ${z}`);
  for (let i = 0; i < trees.length; i += 5) assert.ok(!near(trees[i], trees[i + 2]), `a tree at ${trees[i]} ${trees[i + 2]}`);
  for (const { rows } of low)
    for (let i = 0; i < rows.length; i += 8) assert.ok(!near(rows[i], rows[i + 2]), `a bush at ${rows[i]} ${rows[i + 2]}`);
});

test('the yard is level, its shed stands in it, and steps lead up to its gate and down to the car park', () => {
  const wire = RAIL_WIRES.find(({ closed }) => closed);
  for (const [x, z] of [...readMapLine(YARD.shed), ...wire.line]) assert.ok(insidePolygon(YARD_OUTLINE, x, z));
  const [from, to] = wire.line,
    share = (YARD.gate.at + YARD.gate.width / 2) / Math.hypot(to[0] - from[0], to[1] - from[1]);
  assert.ok(Math.abs(from[0] + (to[0] - from[0]) * share - YARD.steps.to[0]) < 0.15, 'the gate stands at the head of the steps');
  const [ux, uz] = [(LOT_STEPS.to[0] - LOT_STEPS.from[0]) / 4.1, 0],
    at = along => land.heightAt(LOT_STEPS.from[0] + ux * along, LOT_STEPS.from[1] + uz * along);
  assert.ok(Math.abs(at(-0.2) - land.heightAt(...LOT_STEPS.from)) < 0.25);
  assert.ok(Math.abs(at(4.3) - at(4)) < 0.05, 'the landing goes on into the walk');
  for (let along = -0.2; along < 4.3; along += 0.1) assert.ok(Math.abs(at(along + 0.1) - at(along)) < 0.21, `a step at ${along}`);
  const [x, z] = YARD.steps.to;
  assert.ok(Math.abs(land.heightAt(x, z + 0.5) - YARD.y) < 0.01);
});

test('what bars the way is as high as it looks', () => {
  const solids = buildWayRails(new CityFaces(), land.heightAt);
  assert.ok(solids.length > 30);
  for (const { points, y1 } of solids) {
    const [x, z] = [0, 1].map(k => points.reduce((sum, point) => sum + point[k], 0) / points.length);
    const landing = LANDING_LINES.findIndex(line => lineDistance(line, x, z) < 0.001),
      rise = y1 - land.heightAt(x, z);
    // At the forecourt the rail stands on top of the retaining wall.
    if (landing >= 0) assert.ok(Math.abs(rise - (LANDING_RAILS[landing].wall?.high ?? 0) - 1) < 0.005, `${rise} at ${x} ${z}`);
    else assert.ok(rise > 0.55 && rise < 1.45, `${rise} at ${x} ${z}`);
  }
});
