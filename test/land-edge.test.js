import assert from 'node:assert/strict';
import test from 'node:test';
import { createFarCoasts, landEdgeArrays, landEdgeGrid, landEdgeHeightAt, landEdgeRings, LAND_EDGE_SHAPE } from '../geometry/land-edge.js';

// A square land 1200 m across at the origin: land 10 m up west of X = 100, falling to a sea floor 6 m down east of it.
const sheet = { x0: -600, z0: -600, size: 1200, spacing: 12 },
  heightAt = x => (x < 100 ? 10 : x < 160 ? 10 - ((x - 100) / 60) * 16 : -6),
  grid = landEdgeGrid({ sheet, heightAt, sea: 0 });

test('the grid runs out three times the land each way, fine along it and coarse far out', () => {
  const { axis, n, first, last } = grid;
  assert.equal(axis.length, n + 1);
  assert.equal(axis[0], -3 * 1200);
  assert.equal(axis.at(-1), 4 * 1200);
  assert.equal(axis[first], 0);
  assert.equal(axis[last], 1200);
  assert.equal(axis[1] - axis[0], 100, 'a twelfth of the land apart far out');
  assert.equal(axis[first + 1] - axis[first], 100 / LAND_EDGE_SHAPE.fine, 'and closer along the land');
  for (let i = 1; i <= n; i++) assert.ok(axis[i] > axis[i - 1]);
  assert.ok(landEdgeGrid({ sheet, heightAt, sea: 0, rings: 4 }).n > n, 'more fine rings where a far shore must be followed');
});

test('the outer grid follows steep border profiles to the requested tolerance', () => {
  const land = { ...sheet, spacing: 2 },
    ridge = (x, z) => Math.max(0, 30 - Math.abs(z + 594) * 6) * (1 - (x - land.x0) / land.size),
    tolerance = 2,
    coarse = landEdgeGrid({ sheet: land, heightAt: ridge, sea: 0 }),
    refined = landEdgeGrid({ sheet: land, heightAt: ridge, sea: 0, shape: { edgeTolerance: tolerance } });
  assert.equal(coarse.axis.includes(6), false);
  assert.equal(refined.axis.includes(6), true);
  assert.equal(refined.axis[refined.first], 0);
  assert.equal(refined.axis[refined.last], land.size);
  assert.deepEqual(refined.axis.slice(0, refined.first), coarse.axis.slice(0, coarse.first));
  for (let offset = 0; offset < land.size; offset += land.spacing) {
    const z = land.z0 + offset,
      height = landEdgeHeightAt(refined, land.x0 - 1e-6, z);
    assert.ok(Math.abs(height + LAND_EDGE_SHAPE.under - ridge(land.x0, z)) <= tolerance + 1e-4);
  }
});

test("the border's ground is carried outward, and sinks to the sea's floor where the sea meets the border", () => {
  const { axis, n, first, last, height } = grid,
    at = (x, z) => {
      const i = axis.findIndex(a => a >= x - sheet.x0),
        j = axis.findIndex(a => a >= z - sheet.z0);
      return height[j * (n + 1) + i];
    };
  assert.ok(Number.isNaN(height[(first + 5) * (n + 1) + first + 5]), 'within the land its own mesh lies: the grid has no height there');
  assert.equal(at(-1500, 0), Math.fround(10 - LAND_EDGE_SHAPE.under), 'land past a land border, a little under it');
  assert.ok(at(1500, 0) < -6 - LAND_EDGE_SHAPE.shelf[1] + 1, "the sea's floor shelves down past a sea border");
  // north of the land the shore is carried on: land west of it, sea east of it. The land tapers as it runs out: a place is sea
  // once the sea along the border lies nearer than the place lies past it
  assert.equal(at(-500, -700), Math.fround(10 - LAND_EDGE_SHAPE.under));
  assert.ok(at(-500, -1500) < -6, 'the sea, 645 m along the border, has taken a place 900 m out');
  assert.ok(at(300, -1500) < -6);
  // a cape tapers: far past the edge the land near the shore has fallen to the bed, where close to the edge it still stands
  assert.ok(at(0, -700) > 5, `near the edge the border's land stands (${at(0, -700)})`);
  assert.ok(at(0, -2800) < 0, `far out the sea, 100 m along the border, has taken it (${at(0, -2800)})`);
});

test('another sheet drawn over the grid has it laid under, and far land rises out of the sea', () => {
  const laid = landEdgeGrid({ sheet, heightAt, sea: 0, covered: x => (x < -600 ? -50 : null) });
  assert.equal(laid.height[0], -50);
  const far = createFarCoasts({
      coasts: [
        [
          [1500, -400],
          [2400, -400],
          [2400, 400],
          [1500, 400],
        ],
      ],
      plain: d => (d < 0 ? Math.max(d * 0.05, -20) : 2 + d * 0.01),
    }),
    withFar = landEdgeGrid({ sheet, heightAt, sea: 0, farHeight: far });
  assert.equal(far(1900, 0), 2 + 400 * 0.01, 'on the far land, so far inland of its shore');
  assert.ok(far(1400, 0) < 0 && far(1400, 0) > -6, 'its sea floor shelves up to it');
  assert.equal(far(-2000, 0), -Infinity, 'none far from its coasts');
  const k = withFar.axis.findIndex(a => a >= 1900 + 600),
    j = withFar.axis.findIndex(a => a >= 600);
  assert.ok(withFar.height[j * (withFar.n + 1) + k] > 0, 'the strait has a far shore');
  assert.ok(grid.height[j * (grid.n + 1) + k] < 0, 'where without it there was open sea');
  const warped = createFarCoasts({
    coasts: [
      [
        [0, 0],
        [100, 0],
        [100, 100],
        [0, 100],
      ],
    ],
    plain: d => d,
    warp: () => 7,
    swell: (x, z, d) => d,
  });
  assert.equal(warped(50, 50), 2 * (50 + 7));
});

test('a mesh over the grid leaves out the cells a caller keeps for itself', () => {
  const inside = v => v >= grid.first && v < grid.last,
    land = landEdgeArrays(
      grid,
      k => grid.height[k] || 0,
      (i, j) => !(inside(i) && inside(j)),
    ),
    sea = landEdgeArrays(
      grid,
      () => 0,
      () => true,
    ),
    cells = grid.n * grid.n,
    hole = (grid.last - grid.first) ** 2;
  assert.equal(sea.index.length, cells * 6);
  assert.equal(land.index.length, (cells - hole) * 6);
  assert.equal(land.position.length, (grid.n + 1) ** 2 * 3);
  // the far corner is sea: the shelved floor, a little under
  assert.deepEqual(
    [...land.position.slice(0, 3)],
    [-600 - 3600, Math.fround(-6 - LAND_EDGE_SHAPE.shelf[1] - LAND_EDGE_SHAPE.under), -600 - 3600],
  );
  assert.ok(land.index.every(v => v < (grid.n + 1) ** 2));
});

test('rings carry a level border out to the haze, its colours going over to their mean', () => {
  const rings = landEdgeRings({
      half: 500,
      past: [0, 50, 200, 1000],
      along: 100,
      level: 14,
      swell: (x, z, past) => (past > 100 ? 2 : 0),
      colourAt: (x, z, out) => {
        out[0] = x > 0 ? 1 : 0;
        out[1] = 0.5;
        out[2] = 0;
        return out;
      },
      meanFrom: [100, 500],
      nearRings: 2,
    }),
    count = 40;
  assert.equal(rings.position.length, 4 * count * 3);
  assert.equal(rings.index.length, 3 * count * 6);
  assert.equal(rings.nearCount, 2 * count * 6);
  // the first point of each ring lies on its north-west corner
  assert.deepEqual([...rings.position.slice(0, 3)], [-500, 14, -500]);
  assert.deepEqual([...rings.position.slice(3 * count * 3, 3 * count * 3 + 3)], [-1500, 16, -1500]);
  assert.equal(rings.color[0], 0, "at the border, the border's own colour");
  const mean = rings.color[3 * count * 3];
  assert.ok(mean > 0.4 && mean < 0.6, `far out, the mean of the border's colours (${mean})`);
  assert.equal(rings.uv[0], Math.fround(-500 / 9));
  const moved = landEdgeRings({
    half: 500,
    past: [0, 50],
    along: 100,
    level: 0,
    colourAt: (x, z, out) => out,
    meanFrom: [1, 2],
    nearRings: 1,
    x: 3000,
    z: -200,
  });
  assert.deepEqual([...moved.position.slice(0, 3)], [2500, 0, -700]);
});

test("the grid's height at a place lies on its drawn triangles, and is NaN off the grid and within the land", () => {
  const { axis, n, height, x0, z0, first } = grid,
    point = (i, j) => height[j * (n + 1) + i];
  assert.equal(landEdgeHeightAt(grid, x0 + axis[3], z0 + axis[7]), point(3, 7), 'on a point, its own height');
  // half way along a cell's diagonal both triangles give the mean of its east and south corners
  const middle = landEdgeHeightAt(grid, x0 + (axis[3] + axis[4]) / 2, z0 + (axis[7] + axis[8]) / 2);
  assert.ok(Math.abs(middle - (point(4, 7) + point(3, 8)) / 2) < 1e-4);
  // a quarter in from the north-west corner lies on the first triangle, a quarter in from the south-east on the second
  const quarter = (u, v) => landEdgeHeightAt(grid, x0 + axis[3] + (axis[4] - axis[3]) * u, z0 + axis[7] + (axis[8] - axis[7]) * v);
  assert.ok(Math.abs(quarter(0.25, 0.25) - (point(3, 7) + (point(4, 7) - point(3, 7)) * 0.25 + (point(3, 8) - point(3, 7)) * 0.25)) < 1e-4);
  assert.ok(Math.abs(quarter(0.75, 0.75) - (point(4, 8) + (point(3, 8) - point(4, 8)) * 0.25 + (point(4, 7) - point(4, 8)) * 0.25)) < 1e-4);
  assert.ok(Number.isNaN(landEdgeHeightAt(grid, 0, 0)), 'within the land its own mesh lies');
  assert.ok(Number.isNaN(landEdgeHeightAt(grid, x0 + axis[0] - 1, z0)), 'off the grid');
  assert.equal(landEdgeHeightAt(grid, -1500, z0 + axis[first]), Math.fround(10 - LAND_EDGE_SHAPE.under), 'land past the border');
});

test('a land border with a fade broadens and lowers its ridges outward and eases to the given ground', () => {
  // land 10 m up everywhere, with a ridge 400 m high and 120 m wide across the west border at z = 0
  const ridged = (x, z) => 10 + 390 * Math.max(0, 1 - Math.abs(z) / 60),
    plain = landEdgeGrid({ sheet, heightAt: ridged, sea: 0 }),
    faded = landEdgeGrid({ sheet, heightAt: ridged, sea: 0, fade: { over: 2000, to: () => 10 } }),
    at = (g, x, z) => landEdgeHeightAt(g, x, z);
  assert.equal(at(plain, -2600, 0), Math.fround(400 - LAND_EDGE_SHAPE.under), 'without a fade the ridge runs on as it is');
  assert.ok(Math.abs(at(faded, -605, 0) - at(plain, -605, 0)) < 5, 'at the border the two agree');
  const near = at(faded, -900, 0),
    far = at(faded, -1800, 0);
  assert.ok(near < 400 && near > 100, `300 m out the ridge has lowered (${near})`);
  assert.ok(at(faded, -900, 150) > at(plain, -900, 150), 'and broadened beside it');
  assert.ok(far < near, `and lowers further out (${far})`);
  assert.ok(Math.abs(at(faded, -2600, 0) - (10 - LAND_EDGE_SHAPE.under)) < 0.5, 'past `over` it is the given ground');
  // a wander shifts the stretch averaged along the border, so the ridge bends as it runs out
  const bent = landEdgeGrid({ sheet, heightAt: ridged, sea: 0, fade: { over: 2000, to: () => 10, wander: () => 1 } });
  assert.ok(at(bent, -900, -150) > at(bent, -900, 150), 'the ridge has moved toward -z, 300 m out');
  assert.equal(at(bent, -605, 0) > 300, true, 'and starts where the border has it');
  // a shorter `spread` broadens a sharp scarp sooner past the border without lowering the far fade distance
  const broader = landEdgeGrid({ sheet, heightAt: ridged, sea: 0, fade: { over: 2000, spread: 250, to: () => 10 } });
  assert.ok(at(broader, -750, 0) < at(faded, -750, 0), 'shorter spread lowers the ridge crest sooner past the border');
  assert.ok(at(broader, -750, 90) > at(faded, -750, 90), 'and spreads its flank wider beside it');
});
