import assert from 'node:assert/strict';
import test from 'node:test';
import { standHousesAlong } from '../geometry/towns/house-plots.js';
import { openMapPlace } from '../geometry/maps/map-place.js';
import { mapPlaceJobs } from '../geometry/maps/map-place-jobs.js';
import { TREE_NUMBERS } from '../geometry/maps/map-woods.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createPool } from '../runtime/workers/pool.js';

// Two hundred acres above a sea in the south: a stream, a street over it, and one house that was measured, with faults among them.
const square = (x, z, side) => [
    [x, z],
    [x + side, z],
    [x + side, z + side],
    [x, z + side],
  ],
  given = {
    seed: 4,
    spacing: 10,
    tile: 200,
    quarters: [{ x: 150, z: 0, r: 160, houses: 14 }],
    data: {
      heights: {
        values: Array.from({ length: 441 }, (_, k) => (k === 200 ? null : 40 - 2 * Math.floor(k / 21))),
        columns: 21,
        rows: 21,
        x0: -400,
        z0: -400,
        spacing: 40,
      },
      shores: [
        [
          [-400, 330],
          [0, 340],
          [400, 330],
        ],
      ],
      rivers: [
        {
          line: [
            [-50, -400],
            [-60, 0],
            [-40, 338],
          ],
          width: 10,
        },
      ],
      streets: [
        {
          line: [
            [-300, 10],
            [350, 0],
          ],
          kind: 'main',
        },
        { line: [[5, 5]] },
      ],
      footprints: [{ outline: square(-150, 25, 11) }, { outline: square(900, 900, 10) }],
      trees: [{ x: -200, z: -200 }],
    },
  };

// A worker of the page's own thread: messages are copied, as they are on their way to a real one.
function threadlessWorker(jobs, log) {
  const worker = {
    onmessage: null,
    terminate() {},
    postMessage(message) {
      const { job, input } = structuredClone(message);
      log.push(job);
      queueMicrotask(() => {
        let answer;
        try {
          answer = { result: structuredClone(jobs[job](input)) };
        } catch (error) {
          answer = { error: error.message };
        }
        worker.onmessage({ data: answer });
      });
    },
  };
  return worker;
}
const log = [],
  pool = createPool({ createWorker: () => threadlessWorker(mapPlaceJobs(), log), maxWorkers: 2, idleMs: 1, warn: () => {} }),
  [byWorkers, byPage] = [await openMapPlace({ ...given, pool }), await openMapPlace(given)];

test('a place is the same whether workers or the page made it', async () => {
  assert.equal(log.filter(job => job === 'map place').length, 2, 'each worker is given the data once');
  assert.ok(log.filter(job => job === 'map rows').length > 1);
  assert.deepEqual(byWorkers.sheet.heights, byPage.sheet.heights);
  assert.deepEqual(byWorkers.sheet.normals, byPage.sheet.normals);
  assert.deepEqual(byWorkers.surroundings, byPage.surroundings);
  for (const { index } of byPage.tiles) {
    assert.deepEqual(await byWorkers.housesOf(index), await byPage.housesOf(index));
    assert.deepEqual(await byWorkers.treesOf(index), await byPage.treesOf(index));
  }
});

test('every building stands in one tile, clear of the water, and what was wrong is told', async () => {
  const { tiles, counts, faults, heightAt } = byWorkers;
  assert.equal(counts.footprints, 1, 'the house off the map was left out');
  assert.ok(counts.madeUp > 6, `${counts.madeUp} houses made up`);
  const kinds = new Set(faults.map(({ kind }) => kind));
  assert.ok(kinds.has('house-outside') && kinds.has('line-empty'), [...kinds].join());
  let stood = 0;
  for (const tile of tiles) {
    const houses = await byWorkers.housesOf(tile.index);
    assert.equal(houses.length, tile.houses);
    stood += houses.length;
    for (const { blocks } of houses) {
      assert.ok(Math.hypot(blocks[0].x - tile.x, blocks[0].z - tile.z) <= tile.r + 1e-6);
      assert.ok(heightAt(blocks[0].x, blocks[0].z) > 1);
    }
  }
  assert.equal(stood, counts.footprints + counts.madeUp);
});

test('trees keep off streets, water and houses, and a tile asked for alone has the same', async () => {
  const [bridge] = byWorkers.bridges,
    outlines = [];
  for (const { index } of byWorkers.tiles) for (const { blocks } of await byWorkers.housesOf(index)) outlines.push(blocks[0]);
  let count = 0;
  for (const { index } of byWorkers.tiles) {
    const trees = await byWorkers.treesOf(index);
    count += trees.length / TREE_NUMBERS;
    for (let i = 0; i < trees.length; i += TREE_NUMBERS) {
      const [x, y, z, size, kind] = trees.subarray(i, i + TREE_NUMBERS);
      assert.ok(y > 1 && size > 0.7 && kind >= 0 && kind < 1);
      assert.ok(byWorkers.streetDistance(x, z) >= 4.4);
      assert.ok(outlines.every(block => Math.hypot(block.x - x, block.z - z) > 3));
    }
  }
  assert.ok(count > 50, `${count} trees`);
  assert.ok(Math.abs(bridge.x + 60) < 5 && byWorkers.trees.length === 1);
  const alone = mapPlaceJobs(),
    { index } = byWorkers.tiles.find(tile => tile.houses > 0);
  alone['map place'](given);
  assert.deepEqual(alone['map trees']({ tile: index }), await byWorkers.treesOf(index));
});

test('past the mapped ground woods thin out, and beyond the last trees they are a tone on the land', async () => {
  const { area, tiles, surroundings } = byWorkers,
    rings = [0, 0, 0];
  for (const { index } of tiles) {
    const trees = await byWorkers.treesOf(index);
    for (let i = 0; i < trees.length; i += TREE_NUMBERS) {
      const [x, , z] = trees.subarray(i, i + 3),
        past = Math.max(area.x0 - x, x - area.x0 - area.size, area.z0 - z, z - area.z0 - area.size, 0);
      rings[past === 0 ? 0 : past < given.tile ? 1 : 2]++;
    }
  }
  assert.ok(rings[1] > rings[2], `${rings.join(', ')} trees on the map, one tile past it and two`);
  const bare = mapPlaceJobs();
  bare['map place']({ ...given, woods: null });
  const { color } = bare['map surroundings']({}).mesh;
  assert.ok(
    color.some((value, i) => value > surroundings.color[i] + 0.01),
    'no darker for its woods',
  );
});

test('the ground near the eye is finer than the sheet, but a street lies where its stones were laid', async () => {
  const { sheet, heightAt, streetDistance } = byWorkers,
    cj = Math.floor((0 - sheet.z0) / sheet.spacing / sheet.cells),
    ci = Math.floor((-60 - sheet.x0) / sheet.spacing / sheet.cells),
    { positions } = await byWorkers.runFine('any', { ci, cj, parts: 4, textureMetres: 9 }, assert.fail);
  let most = 0,
    onStreet = 0;
  for (let i = 0; i < positions.length; i += 3) {
    const [x, y, z] = positions.subarray(i, i + 3);
    if (y < heightAt(x, z) - 3) continue; // the skirt that hangs from its edge
    const parts = Math.abs(y - heightAt(x, z));
    if (streetDistance(x, z) < 0.4) onStreet = Math.max(onStreet, parts);
    else most = Math.max(most, parts);
  }
  assert.ok(most > 0.4, `the bank of the stream is ${most.toFixed(2)} m off the sheet's`);
  assert.ok(onStreet < 0.02, `a street's ground is ${onStreet.toFixed(3)} m off`);
});

test('a page whose workers fail makes the place itself, and heights that are none are refused', async () => {
  const broken = createPool({
      createWorker: () => {
        throw new Error('none to be had');
      },
      warn: () => {},
    }),
    place = await openMapPlace({ ...given, pool: broken });
  assert.deepEqual(place.sheet.heights, byPage.sheet.heights);
  await assert.rejects(
    openMapPlace({ data: { heights: { values: [1, 2, 3], columns: 2, rows: 2, x0: 0, z0: 0, spacing: 10 } } }),
    RangeError,
  );
});

test('houses along a road stand on both sides of it, no more than asked for and none in another', () => {
  const stood = [],
    line = Array.from({ length: 60 }, (_, i) => [i * 3 - 90, 0]),
    options = {
      centre: { x: 0, z: 0, r: 80, houses: 9 },
      roads: [{ fine: line, w: 4 }],
      ground: x => x * 0.01 + 5,
      roadDistance: (x, z) => Math.abs(z),
      riverDistance: x => Math.abs(x - 60),
      waterLevel: 0,
      free: (x, z, r) => stood.every(one => Math.hypot(one.x - x, one.z - z) > one.r + r),
    },
    count = standHousesAlong({ ...options, random: mulberry32(3), build: house => stood.push(house) });
  assert.ok(count === 9 && stood.length === 9);
  assert.ok(stood.some(({ z }) => z > 0) && stood.some(({ z }) => z < 0));
  assert.ok(stood.every(({ x, z, d }) => Math.abs(z) > 2 + d / 2 && Math.abs(x - 60) >= 10));
  const again = [];
  assert.equal(
    standHousesAlong({ ...options, ground: () => 1, random: mulberry32(3), build: house => again.push(house) }),
    0,
    'none so low over the water',
  );
});
