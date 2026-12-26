import assert from 'node:assert/strict';
import test from 'node:test';
import { landEdgeArrays, landEdgeGrid, landEdgeRings, landEdgeSeam, landEdgeTones, LAND_EDGE_SHAPE } from '../geometry/land/land-edge.js';
import { landEdgeCellAt, landEdgeHeightAt } from '../geometry/land/land-edge-height.js';
import { sstep } from '../math/numbers/scalar.js';

// A square land 1200 m across at the origin, in a country whose shore runs askew across it: rolling land west of the shore, and a
// sea floor falling away east of it.
const sheet = { x0: -600, z0: -600, size: 1200, spacing: 12 },
  shoreAt = (x, z) => 100 - x + 0.4 * z,
  groundAt = (x, z) => {
    const d = shoreAt(x, z);
    return d > 0 ? 2 + 8 * Math.min(1, d / 300) + Math.sin(z * 0.004) : Math.max(-20, d * 0.05);
  },
  options = { sheet, groundAt, sea: 0, shoreAt },
  grid = landEdgeGrid(options),
  ringOf = (k, { rings, begins } = grid) => [...rings.slice(begins[k], begins[k + 1])],
  widthOf = (k, of = grid) => {
    const xs = ringOf(k, of).map(p => of.points[2 * p]);
    return Math.max(...xs) - Math.min(...xs);
  },
  squares = [...grid.within.keys()],
  widthAt = (x, z, of = grid) => widthOf(landEdgeCellAt(of, x, z), of);

test('the grid runs out three times the land each way, its squares filling it once', () => {
  assert.equal(grid.reach, 3600);
  const xs = grid.points.filter((_, k) => k % 2 === 0);
  assert.equal(Math.min(...xs), -4200);
  assert.equal(Math.max(...xs), 4200);
  const area = squares.reduce((sum, cell) => sum + widthOf(cell) ** 2, 0);
  assert.ok(Math.abs(area - 8400 ** 2) < 1);
  const within = squares.filter(k => grid.within[k]).reduce((sum, cell) => sum + widthOf(cell) ** 2, 0);
  assert.ok(Math.abs(within - 1200 ** 2) < 1, "the land's own square is of whole squares");
});

test('squares are small along the shore and by the land, large on open ground far out, and none lies by one less than half as wide', () => {
  assert.ok(widthAt(-700, 0) <= LAND_EDGE_SHAPE.open[0][1]);
  for (const z of [-900, 900]) assert.ok(widthAt(100 + 0.4 * z, z) <= LAND_EDGE_SHAPE.shore[0][1], 'the shore by the land');
  assert.equal(widthAt(-4100, -4100), 100, 'a twelfth of the land far out');
  for (let x = -4190; x < 4190; x += 37)
    for (let z = -4190; z < 4000; z += 211) {
      const a = widthAt(x, z),
        b = widthAt(x, z + 12);
      assert.ok(Math.max(a, b) / Math.min(a, b) < 2.01, `${x}, ${z}`);
    }
});

test("the country's shore runs on past the land where it lies, not along the land's border", () => {
  for (const z of [-3000, -1500, -800, 800, 1500, 3000]) {
    const x = 100 + 0.4 * z;
    assert.ok(landEdgeHeightAt(grid, x - 90, z) > 0, `land west of the shore at ${z}`);
    assert.ok(landEdgeHeightAt(grid, x + 90, z) < 0, `sea east of it at ${z}`);
  }
});

test("the sheet's own ground meets the country's over a seam, point to point along the border", () => {
  const raised = landEdgeSeam(landEdgeGrid(options), { heightAt: (x, z) => groundAt(x, z) + 5, groundAt }),
    over = x => landEdgeHeightAt(raised, x, 0) - landEdgeHeightAt(grid, x, 0);
  assert.ok(Math.abs(over(-600.001) - 5) < 1e-3, 'at the border the height of the sheet');
  assert.ok(over(-800) > 1 && over(-800) < 5);
  assert.ok(Math.abs(over(-600 - LAND_EDGE_SHAPE.seam - 150)) < 1e-3, "past the seam the country's own");
  const other = landEdgeSeam(landEdgeGrid(options), { heightAt: (x, z) => groundAt(x, z) + 5, groundAt, covered: x => x < -600 });
  assert.ok(Math.abs(landEdgeHeightAt(other, -800, 0) - landEdgeHeightAt(grid, -800, 0)) < 1e-3, 'but under another sheet');
  assert.ok(Math.abs(landEdgeHeightAt(grid, -600.001, 0) - groundAt(-600, 0)) < 1e-3);
  const { border, points } = raised;
  let length = 0;
  for (let k = 0; k < border.length; k += 2) {
    const [a, b] = [border[k], border[k + 1]];
    length += Math.hypot(points[2 * a] - points[2 * b], points[2 * a + 1] - points[2 * b + 1]);
  }
  assert.ok(Math.abs(length - 4800) < 1e-6, 'its points go once round the sheet');
  for (let z = -588; z < 600; z += 12)
    assert.ok(Math.abs(landEdgeHeightAt(raised, -600.0001, z) - groundAt(-600, z) - 5) < 1e-3, `the sheet's own point at ${z}`);
});

test('a narrow river that runs across the squares lies in its bed all the way out of sight', () => {
  // a stream aslant across level land, its bed a slope down from either bank to its middle
  const width = 20,
    off = (x, z) => Math.abs(0.8 * z - 0.6 * x) - width / 2,
    along = landEdgeGrid({ ...options, groundAt: (x, z) => 12 - 3 * sstep(0, -width / 2, off(x, z)), riverAt: off });
  for (let out = 640; out < 4100; out += 23) {
    const [x, z] = [-out, -0.75 * out];
    assert.ok(landEdgeHeightAt(along, x, z) < 11, `the bed ${out} m out: ${landEdgeHeightAt(along, x, z)}`);
  }
});

test("a river's bed and steep ground are followed with small squares", () => {
  const riverAt = (x, z) => Math.abs(z - 300) - 10,
    cut = (x, z) => groundAt(x, z) - (riverAt(x, z) < 0 ? 4 : 0),
    along = landEdgeGrid({ ...options, groundAt: cut, riverAt });
  const [[near, small], [, wider]] = LAND_EDGE_SHAPE.river;
  assert.ok(widthAt(-1500, 300, along) <= wider);
  assert.ok(widthAt(-600 - near / 2, 300, along) <= small, 'and beside the land nearly as small as its own');
  assert.ok(landEdgeHeightAt(along, -1500, 300) < landEdgeHeightAt(grid, -1500, 300) - 2);
  const ridge = (x, z) => groundAt(x, z) + 200 * Math.exp(-(((x + 1500) / 60) ** 2)),
    steep = landEdgeGrid({ ...options, groundAt: ridge });
  for (let x = -1700; x < -1300; x += 13)
    assert.ok(Math.abs(landEdgeHeightAt(steep, x, 71) - ridge(x, 71)) < 25, `the ridge keeps its shape at ${x}`);
});

test('without a shore to ask, the squares are small where the ground crosses the sea', () => {
  const asked = landEdgeGrid({ sheet, groundAt, sea: 0 });
  assert.ok(widthAt(-260, -900, asked) <= LAND_EDGE_SHAPE.shore[0][1]);
});

test('another sheet drawn over the grid has it laid under', () => {
  const laid = landEdgeGrid({ ...options, covered: x => (x < -700 ? -50 : null) });
  assert.equal(landEdgeHeightAt(laid, -2000, 100), -50);
});

test("a mesh over the grid leaves out the land's own square, faces up and has no crack", () => {
  const land = landEdgeArrays(grid, k => grid.height[k] || 0, false),
    sea = landEdgeArrays(grid, () => 0),
    area = ({ position, index }) => {
      let sum = 0;
      for (let i = 0; i < index.length; i += 3) {
        const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3],
          up =
            (position[b + 2] - position[a + 2]) * (position[c] - position[a]) -
            (position[b] - position[a]) * (position[c + 2] - position[a + 2]);
        assert.ok(up > 0, 'facing up');
        sum += up / 2;
      }
      return sum;
    };
  assert.ok(Math.abs(area(sea) - 8400 ** 2) < 5);
  assert.ok(Math.abs(area(land) - (8400 ** 2 - 1200 ** 2)) < 5);
  // every edge of a triangle is another's too, but those round the grid
  const edges = new Map();
  for (let i = 0; i < sea.index.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const pair = [sea.index[i + k], sea.index[i + ((k + 1) % 3)]].sort((a, b) => a - b).join();
      edges.set(pair, (edges.get(pair) ?? 0) + 1);
    }
  for (const [pair, times] of edges)
    if (times === 1)
      for (const k of pair.split(',')) assert.ok(Math.max(Math.abs(grid.points[2 * k]), Math.abs(grid.points[2 * k + 1])) === 4200);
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
  const { points, height, within } = grid;
  for (const cell of squares.filter(k => k % 7 === 0 && !within[k])) {
    const ring = ringOf(cell);
    // a hair inside the square from each of its points, its own height
    const mean = axis => ring.reduce((sum, k) => sum + points[2 * k + axis], 0) / ring.length;
    for (const k of ring) {
      const x = points[2 * k] + (mean(0) - points[2 * k]) * 1e-5,
        z = points[2 * k + 1] + (mean(1) - points[2 * k + 1]) * 1e-5;
      assert.ok(Math.abs(landEdgeHeightAt(grid, x, z) - height[k]) < 1e-2);
    }
  }
  assert.ok(Number.isNaN(landEdgeHeightAt(grid, 0, 0)), 'within the land its own mesh lies');
  assert.ok(Number.isNaN(landEdgeHeightAt(grid, 5000, 0)), 'and past the grid there is nothing');
});

test('a land whose side halves to other lengths than the shape names is followed with about as many squares', () => {
  const count = size =>
    landEdgeGrid({
      sheet: { x0: 0, z0: 0, size },
      groundAt: (x, z) => 12 * Math.sin(x / 900) + 9 * Math.cos(z / 700),
      shoreAt: (x, z) => (12 * Math.sin(x / 900) + 9 * Math.cos(z / 700)) * 60,
      sea: 0,
    }).height.length;
  const even = count(6144); // halves to 16 m
  assert.ok(count(7168) < even * 1.5, 'to 18.7 m');
  assert.ok(count(5120) < even * 1.5, 'to 13.3 m');
});

test('a grid carries its land’s own tone near a shore and none far from it or under another sheet', () => {
  const grid = { points: [0, 0, 200, 0, 400, 0, 0, 9], height: [1, 1, 1, 1] },
    toneAt = here => {
      here.colors = [10, 20, 30];
      here.cover = [40, 50, 60];
    },
    { tone, cover } = landEdgeTones(grid, { shoreAt: x => -x, toneAt, covered: (x, z) => z > 0 });
  assert.deepEqual([...tone.slice(0, 4)], [255, 10, 20, 30]);
  assert.deepEqual([...cover.slice(0, 4)], [40, 50, 60, 0]);
  assert.ok(tone[4] > 0 && tone[4] < 255, 'between the two it fades');
  assert.deepEqual([...tone.slice(8)], Array(8).fill(0));
});
