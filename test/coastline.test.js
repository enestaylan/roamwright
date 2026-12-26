import assert from 'node:assert/strict';
import test from 'node:test';
import { createCoast } from '../geometry/land/coastline.js';
import { measureOutline, traceZero } from '../geometry/ground/outline-measure.js';
import { createNoise } from '../math/numbers/noise.js';

const noise = createNoise(7),
  // a land drawn as nobody should: kilometres of ruler and square corners
  square = [
    [-2000, -2000],
    [2000, -2000],
    [2000, 2000],
    [-2000, 2000],
  ],
  area = { x0: -3000, z0: -3000, size: 6000 },
  coast = (more = {}) => createCoast({ noise, outlines: [square], area, ...more }),
  shores = (c, step = 12) =>
    traceZero(c.distanceAt, area, step)
      .map(line => ({ ...line, ...measureOutline(line.points, line) }))
      .filter(line => line.length > 1500);

test('a square drawn by hand becomes a coast with no ruler run and no square corner', () => {
  const [before] = traceZero(coast().drawnAt, area, 12).map(line => measureOutline(line.points, line));
  assert.ok(before.run > 3500 && before.corner > 60, 'the drawn square measures as one');
  for (const hard of [0.1, 0.45, 0.9]) {
    const lines = shores(coast({ hard }));
    assert.equal(lines.length, 1, `one shore, at hardness ${hard}`);
    assert.ok(lines[0].closed);
    assert.equal(lines[0].crossings, 0);
    assert.ok(lines[0].run < 420, `the longest straight run at hardness ${hard} is ${Math.round(lines[0].run)} m`);
    assert.ok(lines[0].length > 16500, 'the shore is longer than the square it was drawn as');
  }
});

test('a rocky coast is more broken than a sandy one, and only it has skerries', () => {
  const shape = { spit: [700, 0, 420, 34] }, // a sandy shore's spits would add to its length
    sand = coast({ hard: 0, shape }),
    rock = coast({ hard: 1, shape });
  assert.ok(shores(rock)[0].length > 1.1 * shores(sand)[0].length);
  assert.equal(sand.skerries.length, 0);
  assert.ok(rock.skerries.length > 3);
  for (const [x, z] of rock.skerries.slice(0, 5)) assert.ok(rock.drawnAt(x, z) < 400);
});

test('the same outline and seed give the same coast, another seed another', () => {
  const a = coast(),
    b = coast(),
    c = coast({ seed: 5 });
  let other = 0;
  for (let i = 0; i < 400; i++) {
    const x = -2900 + (i % 20) * 290,
      z = -2900 + Math.floor(i / 20) * 290;
    assert.equal(a.distanceAt(x, z), b.distanceAt(x, z));
    if (Math.abs(a.distanceAt(x, z) - c.distanceAt(x, z)) > 5) other++;
  }
  assert.ok(other > 40);
});

test('a hold leaves the shore as drawn about it, and a keep stays on its side', () => {
  const keeps = [];
  for (let i = -1900; i <= 1900; i += 95) keeps.push([i, -1940], [i, 1960], [2045, i], [-2060, i]);
  const free = coast({ hard: 0.8 }),
    c = coast({ hard: 0.8, holds: [[2000, 300, 100, 300]], keeps });
  for (let z = 210; z <= 390; z += 30) assert.ok(Math.abs(c.distanceAt(1990, z) - 10) < 6, 'the held shore');
  const lost = field => keeps.filter(([x, z]) => field.distanceAt(x, z) > 0 !== c.drawnAt(x, z) > 0).length;
  assert.ok(lost(free) > 10, 'left alone, the coast takes some of them');
  assert.equal(lost(c), 0);
});

test("the caller's own wander is counted when a spot is kept on its side", () => {
  const wander = (x, z) => 60 * Math.sin(x / 130) * Math.cos(z / 90),
    keeps = [];
  for (let i = -1800; i <= 1800; i += 120) keeps.push([i, 1950], [i, 2050]);
  const c = coast({ wander, keeps });
  for (const [x, z] of keeps) assert.equal(c.distanceAt(x, z) + wander(x, z) > 0, c.drawnAt(x, z) + wander(x, z) > 0, `${x}, ${z}`);
});

test('a neck of land and a strait both outlive the weather', () => {
  const isles = createCoast({
    noise,
    area,
    hard: 0.8,
    outlines: [
      // two lands and the causeway between them, 160 m wide, and an islet 180 m across
      [[-2600, -900], [-800, -900], [-800, -80], [800, -80], [800, -900], [2600, -900], [2600, 900], [800, 900], [800, 80], [-800, 80], [-800, 900], [-2600, 900]], // prettier-ignore
      [[-90, 1400], [90, 1400], [90, 1580], [-90, 1580]], // prettier-ignore
    ],
  });
  for (let x = -380; x <= 380; x += 20) assert.ok(isles.distanceAt(x, 0) > 0, `the neck holds at ${x}`);
  let islet = -Infinity;
  for (let z = 1400; z <= 1580; z += 20) islet = Math.max(islet, isles.distanceAt(0, z));
  assert.ok(islet > 10, 'the islet still stands');
});

test('the shore runs on past its area with no step in it', () => {
  const long = createCoast({ noise, area, outlines: [[[-9000, -400], [9000, 400], [9000, 9000], [-9000, 9000]]] }); // prettier-ignore
  let last = long.distanceAt(2500, 0);
  for (let x = 2505; x < 6500; x += 5) {
    const d = long.distanceAt(x, 0);
    assert.ok(Math.abs(d - last) < 45, `a step of ${Math.round(Math.abs(d - last))} m at ${x}`);
    last = d;
  }
});

test("past its area the shore goes over to the wider country's, along no line of the area's border", () => {
  // the land is cut off square at the area's eastern border; its country runs on to a coast far beyond
  const cut = [
      [-2000, -2000],
      [3000, -2000],
      [3000, 2000],
      [-2000, 2000],
    ],
    country = [
      [
        [-2000, -2000],
        [9000, -2600],
        [9000, 2600],
        [-2000, 2000],
      ],
    ],
    alone = createCoast({ noise, outlines: [cut], area }),
    joined = createCoast({ noise, outlines: [cut], country, area });
  assert.ok(alone.distanceAt(5000, 0) < 0 && joined.distanceAt(5000, 0) > 0, 'the land goes on where its country does');
  for (let z = -2900; z < 2900; z += 290) assert.equal(alone.distanceAt(-1900, z), joined.distanceAt(-1900, z), 'and is its own within');
  const wide = { x0: -3000, z0: -6000, size: 13000 },
    [shore] = traceZero(joined.distanceAt, wide, 24)
      .map(line => ({ ...line, ...measureOutline(line.points, line) }))
      .sort((p, q) => q.length - p.length);
  assert.ok(shore.run < 700, `the longest straight run is ${Math.round(shore.run)} m`);
});

test('a river widens its mouth, and its silt builds a delta where one is asked for', () => {
  const mouth = { x: 2000, z: -500, width: 80, out: [1, 0] },
    quiet = { shape: { headland: [1450, 0], bay: [340, 0, 0], cove: [130, 0] } },
    plain = coast(quiet),
    open = coast({ ...quiet, mouths: [mouth] }),
    delta = coast({ ...quiet, mouths: [{ ...mouth, fan: 260 }] });
  assert.ok(open.distanceAt(1990, -500) < plain.distanceAt(1990, -500) - 40);
  assert.ok(delta.distanceAt(2100, -400) > 20, 'the delta is land');
  assert.ok(plain.distanceAt(2100, -400) < 0);
});

test('a straight run and a corner are measured as they are', () => {
  const line = [];
  for (let i = 0; i <= 40; i++) line.push([i * 10, 0]);
  for (let i = 1; i <= 20; i++) line.push([400, i * 10]);
  const m = measureOutline(line, { closed: false });
  assert.ok(Math.abs(m.run - 400) < 15);
  assert.ok(Math.abs(m.corner - 90) < 1);
  assert.deepEqual(m.cornerAt, [400, 0]);
  assert.equal(m.crossings, 0);
  assert.equal(measureOutline([[0, 0], [100, 0], [50, 50], [50, -50]], { closed: false }).crossings, 1); // prettier-ignore
});
