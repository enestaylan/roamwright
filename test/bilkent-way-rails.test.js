import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plans } from '../examples/bilkent/buildings.js';
import { builtAt } from '../examples/bilkent/country.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { roadSheet } from '../examples/bilkent/outskirts.js';
import { standingOn } from '../examples/bilkent/standing.js';
import { WALKS } from '../examples/bilkent/walks.js';
import { BOUNDARY, LANDING_LINES, RAIL_LINES, RAIL_WIRES, YARD_OUTLINE, buildWayRails } from '../examples/bilkent/way-rails.js';
import { LANDING_RAILS, LOT_STEPS, YARD } from '../examples/bilkent/data/way-rails.js';
import { SHRUBS } from '../geometry/plants/shrub-kinds.js';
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
  const lines = [...BOUNDARY.map(row => row.line), ...RAIL_LINES, ...LANDING_LINES].flatMap(pieces);
  for (const { line } of WALKS)
    for (const way of pieces(readMapLine(line)))
      for (const rail of lines) assert.ok(!crosses(way, rail), `${JSON.stringify(way)} is barred by ${JSON.stringify(rail)}`);
});

const { furnished, trees, low } = standingOn({ surfaceAt: land.surfaceAt, groundAt: land.heightAt }, ground.roads);

test('the parking plates face their approaches on the verge, clear of the green rail and the hedge', () => {
  const signs = furnished.filter(row => row.kind === 'roadSign'),
    limits = signs.filter(row => Array.isArray(row.drawing) && row.drawing.some(sign => sign.text === 'P')),
    access = signs.filter(row => row.face === 'wheelchair');
  assert.equal(limits.length, 2);
  assert.equal(access.length, 3);
  const approach = (group, [x, z], [fromX, fromZ]) => {
    const post = group.find(row => Math.hypot(row.x - x, row.z - z) < 1.6);
    assert.ok(post, JSON.stringify(group.map(({ x, z }) => [x, z])));
    const dx = fromX - post.x,
      dz = fromZ - post.z;
    assert.ok(post.ax * dz - post.az * dx > 0.95 * Math.hypot(dx, dz));
    assert.ok(!isOnRoad(post.x, post.z) && !builtAt(post.x, post.z));
    assert.ok(RAIL_LINES.every(line => lineDistance(line, post.x, post.z) > 0.3));
    assert.ok(furnished.every(other => other === post || Math.hypot(post.x - other.x, post.z - other.z) > 0.6));
    return post;
  };
  for (const { drawing } of limits) {
    assert.deepEqual(
      drawing.map(sign => sign.plateArrow),
      ['right', 'left'],
    );
    assert.deepEqual(drawing[1].plate, ['PARK', 'YAPILMAZ']);
  }
  const west = approach(limits, [-30.4, 409.6], [-30, 416]);
  const [rail] = RAIL_LINES;
  assert.ok(lineDistance(rail, west.x, west.z) < 0.9);
  assert.ok(
    pieces(rail).some(side =>
      crosses(side, [
        [west.x, west.z],
        [-30, 416],
      ]),
    ),
  );
  const hedge = low.find(({ names }) => names[0] === 'clipped').rows;
  let kept = 0;
  for (let i = 0; i < hedge.length; i += 8) {
    if (Math.hypot(hedge[i] - west.x, hedge[i + 2] - west.z) > 5) continue;
    assert.ok(hedge[i + 2] < west.z + 1.5);
    kept++;
  }
  assert.ok(kept >= 4);
  approach(limits, [102.7, 321.5], [118, 317]);
  approach(access, [109.55, 147.9], [113.1, 147.9]);
  approach(access, [110.6, -336.5], [112, -340]);
  approach(access, [98, -204.6], [104, -210]);
});

test('even the corners of turned hedges clear the railings and walls', () => {
  const edges = [...RAIL_LINES, ...LANDING_LINES].flatMap(line => placesAlong(line, 0.16));
  for (const {
    names: [name],
    rows,
  } of low) {
    if (SHRUBS[name]?.build !== 'box') continue;
    const [wide, , deep] = SHRUBS[name].crown;
    for (let i = 0; i < rows.length; i += 8) {
      const [x, , z, size, turn] = rows.subarray(i, i + 5),
        along = Math.cos(turn),
        across = Math.sin(turn),
        nearby = size * (wide + deep) + 0.1;
      for (const point of edges) {
        const dx = point.x - x,
          dz = point.z - z;
        if (Math.abs(dx) > nearby || Math.abs(dz) > nearby) continue;
        const gap = Math.hypot(
          Math.max(0, Math.abs(dx * along - dz * across) - wide * size),
          Math.max(0, Math.abs(dx * across + dz * along) - deep * size),
        );
        assert.ok(gap > 0.09, `${name} at ${x},${z} reaches the rail by ${point.x},${point.z}`);
      }
    }
  }
});

test('nothing grows or stands in one', () => {
  const near = (x, z) => places.some(place => Math.hypot(place.x - x, place.z - z) < 0.3);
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

test('western wire follows both grass shoulders and clears the trunks in the woods', () => {
  assert.equal(BOUNDARY.length, 2);
  for (const { line, strands } of BOUNDARY) {
    assert.equal(strands.count, 3);
    for (const { x, z } of placesAlong(line, 0.3)) {
      const surface = land.surfaceAt(x, z);
      assert.ok(!isOnRoad(x, z) && !builtAt(x, z) && SOFT.includes(surface), `${surface} at ${x} ${z}`);
    }
    for (let i = 0; i < trees.length; i += 5)
      assert.ok(lineDistance(line, trees[i], trees[i + 2]) > 0.39, `trunk at ${trees[i]} ${trees[i + 2]}`);
  }
});

test('north drives have their bins, lamps and signs off the carriageway and facing the approach', () => {
  function nextTo(kind, x, z, radius = 0.6) {
    const item = furnished.find(row => row.kind === kind && Math.hypot(row.x - x, row.z - z) < radius);
    assert.ok(item, `missing ${kind} near ${x} ${z}`);
    assert.ok(!isOnRoad(item.x, item.z) && !builtAt(item.x, item.z), JSON.stringify(item));
    assert.ok(
      furnished.every(other => other === item || Math.hypot(other.x - item.x, other.z - item.z) > 0.6),
      JSON.stringify(item),
    );
    return item;
  }
  assert.equal(nextTo('globe', 102.2, -319.8).globes, 3);
  assert.equal(nextTo('roadLamp', 108, -308.4).concrete, true);
  nextTo('boxBin', 108, -310.4);
  nextTo('boxBin', 148, -435.8);
  const speed = nextTo('roadSign', 154.65, -432.15, 1.6),
    parking = nextTo('roadSign', 104.4, -308.1, 1.6);
  assert.equal(speed.plate, 'HIZ KASİSİ');
  assert.equal(parking.face, 'parking');
  assert.ok(speed.az > 0.9 && parking.az < -0.75);
});
