// Roads on a slope: even along their length, level across as they are drawn, with banks no steeper than told, and kerbs that lie on their edge.
import assert from 'node:assert/strict';
import test from 'node:test';
import { gradeRoads, roadHeights, roadRounds } from '../geometry/ground/graded-roads.js';
import { risingLawn, workedHeights } from '../geometry/ground/ground-heights.js';
import { layCountry } from '../geometry/ground/laid-country.js';

const slope = (x, z) => x * 0.09 + z * 0.05 + 0.5 * Math.sin(x * 0.4) * Math.cos(z * 0.3),
  there = [[-60, -30], [0, 0], [70, 25]], // prettier-ignore
  back = [...there].reverse().map(([x, z]) => [x - 4, z + 10]);

// Every so many metres of a line: the place, the way there, and the way across.
function* along(line, every = 1) {
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]],
      [dx, dz] = [b[0] - a[0], b.at(-1) - a.at(-1)],
      long = Math.hypot(dx, dz);
    for (let s = every / 2; s < long; s += every)
      yield { x: a[0] + (dx * s) / long, z: a.at(-1) + (dz * s) / long, out: [-dz / long, dx / long] };
  }
}

test('a road is smooth over the short waves of the land, and its two carriageways lie at one height', () => {
  const roads = gradeRoads({ heightAt: slope, roads: [there, back].map(line => ({ line, isOneWay: true })) }),
    heights = roads.map(road => roadHeights([road]));
  for (const { line } of roads)
    for (let i = 2; i < line.length; i++) {
      const [a, b, c] = line.slice(i - 2, i + 1),
        rise = (from, to) => (to[1] - from[1]) / Math.hypot(to[0] - from[0], to[2] - from[2]);
      assert.ok(Math.abs(rise(b, c) - rise(a, b)) < 0.06, 'it bends gently up and down');
    }
  let most = 0;
  for (const { x, z } of along(roads[0].line)) {
    const beside = heights[1](x - 4, z + 10);
    if (beside !== null && Math.abs(x) < 50) most = Math.max(most, Math.abs(beside - heights[0](x, z)));
  }
  assert.ok(
    most < 0.5,
    `the carriageways are ${most.toFixed(2)} m apart, where the land has ${Math.abs(slope(-4, 10) - slope(0, 0)).toFixed(2)} m`,
  );
  assert.equal(heights[0](500, 500), null);
  const pinned = gradeRoads({ heightAt: slope, roads: [{ line: there }], pins: [{ x: 0, z: 0, y: 2 }] })[0].line;
  assert.equal(pinned.find(([x, , z]) => x === 0 && z === 0)[1], 2, 'a known height holds');
});

test('the land is level across a road wherever it is drawn, and its banks are no steeper than one in two', () => {
  const [{ line }] = gradeRoads({ heightAt: (x, z) => z * 0.02, roads: [{ line: there }] }),
    cut = line.map(([x, y, z]) => [x, y - 5, z]), // deep in the land
    bare = (x, z) => z * 0.02,
    heightAt = workedHeights({ heightAt: bare, cell: 2, grades: [{ line: cut, width: 7, blend: 5, bank: 2, first: true }, { points: [[-3, -9], [-3, 9], [3, 9], [3, -9]], y: 4, firm: true }] }); // prettier-ignore
  for (const { x, z, out } of along(line)) {
    if (Math.abs(x) > 40) continue;
    const at = off => heightAt(x + out[0] * off, z + out[1] * off);
    assert.ok(
      Math.abs(at(3.4) - at(-3.4)) < (Math.abs(x) > 9 ? 0.02 : 0.1),
      `level from edge to edge at ${x.toFixed(0)}, whatever else is told there`,
    );
    if (Math.abs(x) > 14) assert.ok(Math.abs(at(6) - at(0)) < 0.08, 'and over the squares it touches');
    if (Math.abs(x) > 14) for (let off = 7; off < 22; off += 0.5) assert.ok(Math.abs(at(off + 0.5) - at(off)) / 0.5 < 0.56, `the bank at ${off} m`); // prettier-ignore
  }
});

test('a road of the coarser country is laid as finely as the land, at the height it was graded to', () => {
  const line = [[40, 10], [180, 60], [240, 190]], // prettier-ignore
    [road] = gradeRoads({ heightAt: slope, roads: [{ line }] }),
    country = layCountry({
      ...{ size: 64, heightAt: slope, grades: [{ line: road.line, width: 7, bank: 2, first: true }] },
      round: { size: 512, cell: 16, ways: [{ line, width: 6, surface: 'asphalt', colour: 0x555555, edge: { width: 0.2, rise: 0.12 } }] },
    }),
    height = roadHeights([road]);
  for (const { x, z, out } of along(line, 2))
    for (const off of [-2.5, 0.1, 2.5]) {
      const [px, pz] = [x + out[0] * off, z + out[1] * off];
      if (height(x, z) === null || Math.hypot(x - 180, z - 60) < 6 || Math.max(x, z) > 236 || x < 48) continue;
      assert.equal(country.surfaceAt(px, pz), 'asphalt', `at ${px.toFixed(2)}, ${pz.toFixed(2)}`);
      assert.ok(Math.abs(country.heightAt(px, pz) - height(x, z)) < 0.05, `at ${px.toFixed(2)}, ${pz.toFixed(2)}`);
    }
  const laid = country.tiles.reduce((sum, _, i) => sum + country.buildTile(i).faces, 0);
  assert.ok(laid < 60000, `${laid} faces: it is fine by the road alone`);
});

test('no wedge stays open where a road goes on in a bend as another', () => {
  const roads = [{ line: [[0, 0], [0, 20]], width: 7 }, { line: [[0, 20], [14, 30]], width: 6 }, { line: [[40, 0], [60, 0]] }], // prettier-ignore
    look = { surface: 'asphalt', colour: 0x515255 },
    ground = rounds =>
      layCountry({
        ...{ heightAt: () => 0, rect: { x0: -20, z0: -20, x1: 70, z1: 50 }, base: { surface: 'grass', colour: 0x7c8250 } },
        areas: [...roads.map(({ line, width = 6 }) => ({ ...look, line, width })), ...rounds.map(({ points }) => ({ ...look, points }))],
      }),
    rounds = roadRounds(roads);
  assert.deepEqual(rounds.map(({ width, road }) => [width, road]), [[6, 1]]); // prettier-ignore
  assert.equal(ground([]).surfaceAt(-1.2, 21), 'grass');
  assert.equal(ground(rounds).surfaceAt(-1.2, 21), 'asphalt');
});

test('a lawn lies level along its foot and rises evenly past it, whichever way it is turned', () => {
  const outline = [[0, 0], [20, 0], [20, 40], [0, 40]], // prettier-ignore
    turn = ([x, z]) => [x * 0.8 - z * 0.6, x * 0.6 + z * 0.8],
    lawn = risingLawn({ outline: outline.map(turn), foot: [[0, 10], [20, 10]].map(turn), y: 2, climb: 0.05 }), // prettier-ignore
    high = (x, z) => lawn.grades[0].y(...turn([x, z]));
  assert.ok(Math.abs(high(4, 3) - 2) < 1e-9 && Math.abs(high(16, 10) - 2) < 1e-9);
  assert.ok(Math.abs(high(10, 30) - 3) < 1e-9);
  assert.equal(lawn.areas[0].surface, 'grass');
  assert.throws(() => risingLawn({ outline, foot: [[1, 1], [1, 1]] }), RangeError); // prettier-ignore
});
