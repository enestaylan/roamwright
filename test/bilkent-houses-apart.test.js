/** The rooms of the campus are their own: no roof, eave or gutter of the next house stands in one, no tree, shrub or creeper grows in one. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { creepersOnWalls } from '../examples/bilkent/creepers.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { plans } from '../examples/bilkent/buildings.js';
import { standingOn } from '../examples/bilkent/standing.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { roomsOfHouses, strangersInRooms } from '../geometry/premises/houses-apart.js';
import { withNeighbours } from '../geometry/premises/houses-beside.js';

const buildings = withNeighbours(plans).map(readBuilding),
  rooms = roomsOfHouses(buildings),
  said = ({ house, storey, room }) => `${house}, storey ${storey}, ${room}`,
  ground = campusGround(plans),
  land = layCountry(ground);

test('nothing a house is built of stands in a room of another', () => {
  assert.deepEqual(
    strangersInRooms(buildings).map(found => `${found.of} in ${said(found)}`),
    [],
  );
});

test('no tree and no shrub grows in a room', () => {
  const { trees, low } = standingOn({ surfaceAt: land.surfaceAt, groundAt: land.heightAt }, ground.roads),
    stems = Array.from({ length: trees.length / 5 }, (_, i) => ['a tree', trees[i * 5], land.heightAt(trees[i * 5], trees[i * 5 + 2]), trees[i * 5 + 2], 3]), // prettier-ignore
    shrubs = low.flatMap(({ names, rows }) =>
      Array.from({ length: rows.length / 8 }, (_, i) => [names[0], ...rows.slice(i * 8, i * 8 + 3), 0.3]),
    ),
    within = [...stems, ...shrubs].flatMap(([name, x, y, z, high]) => {
      const room = rooms.at(x, z, y + 0.1, y + high, 0.05);
      return room ? [`${name} at ${x.toFixed(1)}, ${z.toFixed(1)} in ${said(room)}`] : [];
    });
  assert.ok(stems.length > 4000 && shrubs.length > 1000, `${stems.length}, ${shrubs.length}`);
  assert.deepEqual(within, []);
});

test('the leaves of a creeper stay on the outside of its wall, in corners and beside another house too', () => {
  const within = new Set();
  for (const { names, rows } of creepersOnWalls(land.heightAt, 11))
    for (let i = 0; i < rows.length; i += 8) {
      const [x, y, z, size, turn] = rows.slice(i, i + 5),
        [nx, nz] = [Math.sin(turn), Math.cos(turn)];
      for (const side of [-0.8, 0, 0.8]) {
        const room = rooms.at(x + nx * 0.1 + nz * side * size, z + nz * 0.1 - nx * side * size, y, y, 0.35);
        if (room) within.add(`${names[0]} in ${said(room)}`);
      }
    }
  assert.deepEqual([...within], []);
});
