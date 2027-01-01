import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plans } from '../examples/bilkent/buildings.js';
import { FORECOURT_EARTH, FORECOURT_SHRUBS, FORECOURT_TREES, ISLAND_STONES, PLUG_BAYS } from '../examples/bilkent/data/ee-forecourt.js';
import { PARKING, STAIR_PARK } from '../examples/bilkent/data/map.js';
import { FORECOURT_RACK, FORECOURT_WIRE, forecourtCreeper, forecourtMarks } from '../examples/bilkent/ee-forecourt.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { roadSheet } from '../examples/bilkent/outskirts.js';
import { PAINT, YELLOW } from '../examples/bilkent/road-looks.js';
import { BAYS } from '../examples/bilkent/roads.js';
import { standingOn } from '../examples/bilkent/standing.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { layStone } from '../geometry/towns/rock-outcrop.js';
import { placesAlong } from '../math/plane/along-line.js';
import { insidePolygon } from '../math/plane/polygon.js';

const ground = campusGround(plans),
  land = layCountry(ground),
  { isOnRoad } = roadSheet(),
  { furnished, trees, low } = standingOn({ surfaceAt: land.surfaceAt, groundAt: land.heightAt }, ground.roads),
  bays = BAYS.filter(({ lot }) => PARKING[lot] === STAIR_PARK),
  [island, bank] = FORECOURT_EARTH.map(({ line }) => readMapLine(line)),
  isByForecourt = (x, z) => x > 176 && x < 204 && z > -353 && z < -334;

test('three bays lie side by side under the bank, on level asphalt, and the way in behind them is broad enough for a car', () => {
  assert.equal(bays.length, 3);
  for (const { x, z, way } of bays) {
    assert.ok(way[0] < -0.99, 'the nose to the bank');
    for (const [dx, dz] of [[-2.1, -0.9], [-2.1, 0.9], [2.1, -0.9], [2.1, 0.9]]) assert.ok(isOnRoad(x + dx, z + dz), `${x + dx} ${z + dz}`); // prettier-ignore
    assert.ok(Math.abs(land.heightAt(x - 2.1, z) - land.heightAt(x + 2.1, z)) < 0.25);
  }
  for (const { x, z } of placesAlong(readMapLine('203,-338.1 195.2,-338.1 191.5,-341 189,-346 183,-351'), 0.5))
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) assert.ok(isOnRoad(x + dx, z + dz), `too narrow at ${x} ${z}`); // prettier-ignore
});

test('what is planted and put up there stands on its island and its bank, never on the asphalt', () => {
  const soft = (x, z, what) => assert.ok(!isOnRoad(x, z) && !insidePolygon(readMapLine(STAIR_PARK), x, z), `${what} at ${x} ${z}`);
  for (const { x, z, kind } of furnished) if (isByForecourt(x, z)) soft(x, z, kind);
  for (const { names, rows } of [...low, ...forecourtCreeper(land.heightAt)])
    for (let i = 0; i < rows.length; i += 8) if (isByForecourt(rows[i], rows[i + 2])) soft(rows[i], rows[i + 2], names[0]);
  soft(FORECOURT_RACK.x, FORECOURT_RACK.z, 'the hoops');
  for (const { x, z } of placesAlong(FORECOURT_WIRE.line, 0.5)) soft(x, z, 'the fence');
  assert.ok(
    FORECOURT_WIRE.line.every(([x, z]) => insidePolygon(bank, x, z)),
    'the fence holds the bank',
  );
  for (const [name, [line]] of Object.entries(FORECOURT_TREES))
    for (const [x, z] of readMapLine(line)) {
      assert.ok(insidePolygon(island, x, z), name);
      let isGrown = false;
      for (let i = 0; i < trees.length; i += 5) isGrown ||= Math.hypot(trees[i] - x, trees[i + 2] - z) < 0.01;
      assert.ok(isGrown, `${name} stands`);
    }
  const signs = furnished.filter(({ kind, x, z }) => kind === 'roadSign' && insidePolygon(island, x, z));
  assert.deepEqual(signs.map(({ face }) => `${face}`).sort(), ['assembly', 'hump,right']);
});

test('the low stones sit in soil clear of the kerb, signposts and plant stems', () => {
  const stems = [
    ...Object.values(FORECOURT_TREES).flatMap(([line]) => readMapLine(line)),
    ...FORECOURT_SHRUBS.flatMap(({ at }) => readMapLine(at)),
    ...furnished.filter(({ x, z }) => insidePolygon(island, x, z)).map(({ x, z }) => [x, z]),
  ];
  assert.ok(ISLAND_STONES.length >= 2);
  for (const stone of ISLAND_STONES) {
    const faces = new CityFaces();
    assert.equal(layStone(faces, { ...stone, heightAt: land.heightAt }), null);
    const { position } = faces.parts();
    let lowest = Infinity,
      highest = -Infinity,
      radius = 0;
    for (let i = 0; i < position.length; i += 3) {
      const x = position[i],
        z = position[i + 2],
        above = position[i + 1] - land.heightAt(x, z);
      assert.ok(insidePolygon(island, x, z) && !isOnRoad(x, z));
      assert.equal(land.surfaceAt(x, z), 'soil');
      lowest = Math.min(lowest, above);
      highest = Math.max(highest, above);
      radius = Math.max(radius, Math.hypot(x - stone.x, z - stone.z));
    }
    assert.ok(lowest < 0 && highest > 0 && highest < 0.25);
    for (const [x, z] of stems) assert.ok(Math.hypot(x - stone.x, z - stone.z) > radius + 0.1, `clear of ${x}, ${z}`);
  }
});

test('the paint lies on the asphalt, and no other car stands in the bays for electric ones', () => {
  for (const { line, points = line } of forecourtMarks(PAINT, YELLOW)) for (const [x, z] of points) assert.ok(isOnRoad(x, z), `${x} ${z}`);
  const { from, to, long } = PLUG_BAYS;
  for (const { x, z } of BAYS)
    assert.ok(!(x > from[0] - long && x < from[0] + 1 && z > from[1] - 1 && z < to[1] + 0.9), `a bay at ${x} ${z}`);
});
