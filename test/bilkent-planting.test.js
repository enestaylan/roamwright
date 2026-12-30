// What grows on the campus stands on open ground, or in its own square of earth, and the main walk is a green tunnel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layCountry } from '../geometry/ground/laid-country.js';
import { lineDistance } from '../geometry/ground/path-field.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { plans } from '../examples/bilkent/buildings.js';
import { coffeeGrounds } from '../examples/bilkent/coffee-house/grounds.js';
import { MAIN_WALK, SINGLES_IN_PITS } from '../examples/bilkent/data/planting.js';
import { campusGround, thingsByHouses } from '../examples/bilkent/ground.js';
import { SLOPE_BEDS } from '../examples/bilkent/lojmans/slope.js';
import { HARD, isOutside, standingOn } from '../examples/bilkent/standing.js';

const ground = campusGround(plans),
  land = layCountry(ground),
  standing = standingOn({ surfaceAt: land.surfaceAt, groundAt: land.heightAt }, ground.roads),
  { trees, pits, low, blocks } = standing,
  stems = Array.from({ length: trees.length / 5 }, (_, i) => ({ x: trees[i * 5], z: trees[i * 5 + 2], size: trees[i * 5 + 3] })),
  lines = MAIN_WALK.map(({ line }) => readMapLine(line)),
  byWalk = stems.filter(({ x, z }) => Math.abs(x + 27) < 25 && z > 145 && z < 330);

test('along the main walk a tree stands on either side of whoever goes there, and none in the way', () => {
  for (const { x, z } of byWalk)
    assert.ok(
      lines.every(line => lineDistance(line, x, z) > 3),
      `${x.toFixed(1)},${z.toFixed(1)}`,
    );
  // the bed in the south has one on its own side alone: the paving before the sports hall is a square
  const places = lines.slice(0, 2).flatMap(line =>
      line.slice(1).flatMap(([bx, bz], i) => {
        const [ax, az] = line[i],
          count = Math.ceil(Math.hypot(bx - ax, bz - az));
        return Array.from({ length: count }, (_, n) => [ax + ((bx - ax) * n) / count, az + ((bz - az) * n) / count]);
      }),
    ),
    shareOf = side => places.filter(([x, z]) => byWalk.some(tree => (tree.x - x) * side > 0 && Math.hypot(tree.x - x, tree.z - z) < 8)).length / places.length; // prettier-ignore
  assert.ok(shareOf(1) > 0.9, `east: ${shareOf(1)}`);
  assert.ok(shareOf(-1) > 0.75, `west: ${shareOf(-1)}`);
});

test('a tree stands on open ground or in a square of earth, a shrub on open ground or in such a square', () => {
  const isOpen = (x, z) => isOutside(x, z) && !HARD.has(land.surfaceAt(x, z)),
    isInPit = ({ x, z }) => pits.some(pit => Math.hypot(pit.x - x, pit.z - z) < 0.01);
  assert.ok(pits.length > 8);
  for (const [line] of Object.values(SINGLES_IN_PITS))
    for (const [x, z] of readMapLine(line)) assert.ok(isInPit({ x, z }), `none at ${x},${z}`);
  for (const { down } of pits) assert.ok(down < 0.45);
  for (const tree of byWalk) assert.ok(isOpen(tree.x, tree.z) || isInPit(tree), `${tree.x.toFixed(1)},${tree.z.toFixed(1)}`);
  // but for what the gardeners grow under glass
  const isUnderGlass = (x, z) => SLOPE_BEDS.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 0.01);
  for (const { names, rows } of low)
    for (let i = 0; i < rows.length; i += 8)
      assert.ok(
        isOpen(rows[i], rows[i + 2]) || isUnderGlass(rows[i], rows[i + 2]) || isInPit({ x: rows[i], z: rows[i + 2] }),
        `${names[0]} at ${rows[i]},${rows[i + 2]}`,
      );
});

test('all that stands there can come from a worker, and whoever walks goes round every trunk', () => {
  assert.deepEqual(structuredClone(standing), standing);
  const barred = new Set(blocks.map(({ x, z }) => `${x},${z}`));
  for (const { x, z } of coffeeGrounds.trees)
    assert.ok(
      stems.some(tree => Math.hypot(tree.x - x, tree.z - z) < 0.01),
      `none by the coffee house at ${x},${z}`,
    );
  assert.ok(stems.every(({ x, z }) => barred.has(`${x},${z}`)));
});

test('beside-houses: no hedge or trunk stands in what a house has on the ground before it', () => {
  const things = thingsByHouses(),
    cage = things.find(({ x, z }) => Math.hypot(x - 132.1, z - 198.5) < 0.5), // the prayer house's, for bags of rubbish
    plants = [
      ...stems,
      ...low.flatMap(({ rows }) => Array.from({ length: rows.length / 8 }, (_, i) => ({ x: rows[i * 8], z: rows[i * 8 + 2] }))),
    ];
  assert.ok(cage);
  const inIt = plants.filter(({ x, z }) => Math.hypot(x - cage.x, z - cage.z) < 1.6);
  assert.deepEqual(inIt, []);
});
