import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  WATER_BODY_DEFAULTS,
  sampleLake,
  sampleRectangle,
  sampleRiver,
  sampleSea,
  waterSheetsOf,
  wetGridCells,
} from '../rendering/mirrors/planar-water-bodies.js';

// pairs of a flat array as [x, z] points
const pairs = array => Array.from({ length: array.length / 2 }, (_, i) => [array[i * 2], array[i * 2 + 1]]);

test('a height grid is wet in the cells where any sample point lies under the water', () => {
  // a basin under the water west of x = -20, dry ground east of it
  const cells = pairs(wetGridCells({ half: 100, cellSize: 40, subsamples: 4, heightAt: x => (x < -20 ? 0 : 10), level: 5 }));
  // columns start at -100, -60, -20, 20, 60: the first two reach into the basin, the third begins on its dry edge
  assert.deepEqual([...new Set(cells.map(([x]) => x))], [-100, -60]);
  assert.equal(cells.length, 2 * 5, 'every row of those columns');
  assert.equal(wetGridCells({ half: 100, cellSize: 40, subsamples: 4, heightAt: () => 10, level: 5 }).length, 0, 'dry land has none');
});

test('a sea round a square land keeps its points and cells where the sea lies, bounded a cell beyond', () => {
  const isWater = (x, z) => x < 0 && z > 100;
  const sea = sampleSea({ x0: -500, z0: -500, size: 1000, margin: 200, sampleStep: 100, cellSize: 80, level: 2, isWater });
  for (const [x, z] of pairs(sea.samplePoints)) assert.ok(isWater(x, z));
  assert.equal(sea.patchArea, 100 * 100);
  assert.equal(sea.cellSize, 80);
  assert.equal(sea.bounds.min.x, -700 - 80, 'from the margin, a cell out');
  assert.equal(sea.bounds.max.y, 3);
  // a cell whose middle or corner touches the sea counts, so the cells reach a little past the sea's edge
  for (const [x, z] of pairs(sea.waterCells)) assert.ok(x < 0 && z + 80 > 100);
  assert.equal(sampleSea({ x0: 0, z0: 0, size: 100, margin: 0, sampleStep: 50, cellSize: 50, level: 0, isWater: () => false }), null);
});

test('a lake samples its ellipse where the ground is under its level, and knows when the camera is over it', () => {
  const lake = { x: 1000, z: -300, rx: 80, rz: 40, level: 5 };
  const water = sampleLake(lake, () => 0);
  assert.equal(water.cellSize, 10, 'a quarter of the smaller radius');
  for (const [x, z] of pairs(water.samplePoints))
    assert.ok(Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz) <= WATER_BODY_DEFAULTS.lakeKeep);
  assert.equal(water.bounds.max.x, lake.x + lake.rx * WATER_BODY_DEFAULTS.lakeReach);
  assert.ok(water.cameraInside(new THREE.Vector3(lake.x + lake.rx, 9, lake.z)));
  assert.ok(!water.cameraInside(new THREE.Vector3(lake.x + lake.rx * 1.1, 9, lake.z)));
  assert.equal(
    sampleLake(lake, () => 4.99),
    null,
    'ground within the wet margin of the level is shore, not lake',
  );
});

test("a river samples every stride's point, its sides when broad, and reads its level at the nearest point", () => {
  const points = Array.from({ length: 61 }, (_, i) => [i * 4, 0]);
  const levelAt = t => 10 - 6 * t;
  const narrow = sampleRiver({ points, width: 12, levelAt });
  assert.equal(narrow.samplePoints.length, 11 * 2, 'every sixth of 61 points');
  assert.equal(narrow.cellSize, 16, 'never under 16 m');
  assert.equal(narrow.level(new THREE.Vector3(0, 0, 5)), 10);
  assert.equal(narrow.level(new THREE.Vector3(240, 0, -5)), 4);
  assert.equal(narrow.bounds.min.y, 3);
  const broad = sampleRiver({ points, width: 50, levelAt });
  assert.equal(broad.samplePoints.length, 11 * 6, 'its two sides too');
  assert.equal(broad.samplePoints[3], Math.fround(50 * 0.28), 'a side lies across the line');
  assert.equal(sampleRiver({ points: [[0, 0]], width: 10, levelAt }), null);
});

test("a river's cells cover its water from bank to bank, each once", () => {
  for (const [width, bankReach] of [
    [12, 0],
    [24, 0],
    [40, 16],
    [90, 6],
  ]) {
    const points = Array.from({ length: 90 }, (_, i) => [i * 3.2, 60 * Math.sin(i * 0.06)]),
      { waterCells, cellSize } = sampleRiver({ points, width, bankReach, levelAt: () => 0 }),
      reach = width * 0.5 + bankReach,
      cells = pairs(waterCells),
      covered = (x, z) => cells.some(([cx, cz]) => x >= cx && x <= cx + cellSize && z >= cz && z <= cz + cellSize);
    assert.equal(new Set(cells.map(String)).size, cells.length, 'no cell twice');
    for (const [x, z] of points)
      for (let turn = 0; turn < 8; turn++) {
        const angle = (turn * Math.PI) / 4,
          [atX, atZ] = [x + Math.cos(angle) * reach, z + Math.sin(angle) * reach];
        assert.ok(covered(atX, atZ), `water ${width} m wide at ${atX}, ${atZ} has no cell`);
      }
  }
});

test("a square past a river's own width is left out where its bank is dry", () => {
  const points = Array.from({ length: 90 }, (_, i) => [i * 4, 0]),
    river = { points, width: 40, bankReach: 16, levelAt: () => 0 },
    groundAt = (x, z) => (z > 20 ? 3 : -2), // a quay on one side, water out to the reach on the other
    whole = pairs(sampleRiver(river).waterCells),
    { waterCells, cellSize } = sampleRiver({ ...river, groundAt }),
    wet = pairs(waterCells);
  assert.ok(wet.length < whole.length);
  assert.ok(
    wet.every(([, z]) => z <= 20),
    'none stands wholly on the quay',
  );
  const covered = (x, z) => wet.some(([cx, cz]) => x >= cx && x <= cx + cellSize && z >= cz && z <= cz + cellSize);
  for (const [x] of points) for (const z of [-36, -20, 0, 20]) assert.ok(covered(x, z), `water at ${x}, ${z} has no cell`);
});

test('a rectangle of water leaves out the ground standing through it', () => {
  const water = sampleRectangle({ minX: 0, maxX: 100, minZ: 0, maxZ: 100, level: 1, step: 50, groundAt: x => (x > 60 ? 2 : 0) });
  assert.deepEqual(pairs(water.samplePoints), [
    [0, 0],
    [0, 50],
    [0, 100],
    [50, 0],
    [50, 50],
    [50, 100],
  ]);
  assert.deepEqual(pairs(water.waterCells)[0], [-25, -25], 'each point the middle of its cell');
  assert.equal(sampleRectangle({ minX: 0, maxX: 10, minZ: 0, maxZ: 10, level: 0, groundAt: () => 5 }), null);
  // a shore through the middle of a cell: the water off the beach keeps its cell
  const shore = sampleRectangle({ minX: 0, maxX: 100, minZ: 0, maxZ: 0, level: 1, step: 50, groundAt: x => (x > 40 ? 2 : 0) });
  assert.deepEqual(pairs(shore.samplePoints), [
    [0, 0],
    [50, 0],
  ]);
});

test("a space's water sheets: by material and span, clipped to its reach", () => {
  const water = new THREE.MeshBasicMaterial(),
    group = new THREE.Group();
  const sheet = (w, d, material, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const big = sheet(600, 240, water, 100, 0.5, 0);
  sheet(6, 6, water, 0, 0.5, 0);
  sheet(400, 400, new THREE.MeshBasicMaterial(), 0, 0, 0);
  const far = sheet(100, 100, water, 5000, 0.2, 0);
  const sheets = waterSheetsOf(group, [water], { cx: 0, cz: 0, reach: 300 });
  assert.deepEqual(
    sheets.map(s => s.mesh),
    [big, far],
  );
  assert.equal(sheets[0].level, 0.5);
  assert.deepEqual(sheets[0].area, { minX: -200, maxX: 300, minZ: -120, maxZ: 120, step: 20 });
  assert.equal(sheets[1].area, null, 'beyond the reach');
});
