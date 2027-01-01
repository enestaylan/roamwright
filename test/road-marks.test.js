// Marks on a road lie where they are asked for and nowhere else: bars across a crossing, dashes along a bent lane, plates on the pavement.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SURFACE } from '../geometry/builder/city-surface.js';
import { crossingKerbs, pathAprons } from '../geometry/ground/path-aprons.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { roadBrightness, acrossRoad, crossingApron, roadGaps, roadMarks } from '../geometry/ground/road-marks.js';

const road = { surface: 'asphalt', colour: 0x4a4a4c },
  groundOf = (areas, before = []) =>
    layGround({ heightAt: () => 0, rect: { x0: -20, z0: -20, x1: 20, z1: 60 }, areas: [...before, ...areas], base: road });

test('closed stripes follow the full kerb of a rounded island and a pointed one, including their first corner', () => {
  const ring = Array.from({length:32},(_,i)=>[4*Math.cos(i*Math.PI/16),4*Math.sin(i*Math.PI/16)]),
    wedge = [[-8,-4],[5,-3],[7,0],[-8,6]]; // prettier-ignore
  for (const points of [ring, wedge]) {
    const marks = roadMarks([{ line: [...points, points[0]], at: [-0.25] }]),
      ground = groundOf(marks, [{ points, surface: 'flags' }]);
    assert.equal(marks.length, 1);
    const { line } = marks[0];
    assert.ok(Math.hypot(line[0][0] - line.at(-1)[0], line[0][1] - line.at(-1)[1]) < 1e-8);
    for (const [i, [x, z]] of points.entries()) {
      const [u, v] = points.at(i - 1),
        length = Math.hypot(x - u, z - v),
        across = d => ground.surfaceAt((x + u) / 2 + (d * (z - v)) / length, (z + v) / 2 - (d * (x - u)) / length);
      assert.deepEqual([across(-0.15), across(0.25), across(0.45)], ['flags', 'marking', 'asphalt']);
    }
  }
});

test('a crossing is bars with road between them, evenly spread from kerb to kerb', () => {
  const marks = roadMarks([{ line: [[-6, 0], [6, 0]], bars: { long: 3, wide: 0.5, gap: 0.5 } }]), // prettier-ignore
    ground = groundOf(marks);
  assert.equal(marks.length, 12);
  assert.equal(ground.surfaceAt(-5.5, 1.4), 'marking');
  assert.equal(ground.surfaceAt(-5, 0), 'asphalt');
  assert.equal(ground.surfaceAt(-5.5, 1.6), 'asphalt');
  assert.equal(ground.surfaceAt(5.5, -1.4), 'marking');
});

test('a crossing apron lowers the actual kerb, folding into a sloping walk without steps at the sides', () => {
  const land = (x, z) => x * 0.02 + z * 0.07,
    street = {
      ...road,
      rise: -0.15,
      group: 'street',
      edge: false,
      points: [
        [-6, -6],
        [-6, 6],
        [0, 6],
        [0, -6],
      ],
    },
    kerb = { group: street.group, line: street.points, width: 0.16 },
    ramp = crossingApron({ from: [-1, 0], to: [2, 0], width: 2, flare: 1, run: 1.8, rise: street.rise }),
    ground = layGround({
      heightAt: land,
      rect: { x0: -8, z0: -8, x1: 8, z1: 8 },
      cell: 4,
      areas: [...structuredClone(ramp), street],
      kerbs: [kerb],
    });
  // The standing stone clears the walk by 5 mm. Each flared wing falls from there to the flush crossing.
  const topOf = (x, z) => land(x, z) + 0.005 - 0.155 * Math.max(0, Math.min(1, 2 - Math.abs(z))),
    stones = ground.edgesOf(kerb).filter(beam => !beam.from[0] && !beam.to[0]);
  assert.ok(Math.abs(stones.reduce((sum, beam) => sum + beam.length, 0) - 12) < 1e-6);
  for (const beam of stones) {
    for (const [i, [x, z]] of [beam.from, beam.to].entries()) {
      const over = beam.top[i] - topOf(x, z); // a kerb stands a hair over what it holds
      assert.ok(over > -0.004 && over < 0.0055, `${over} at ${x},${z}`);
    }
  }
  for (let i = -10; i <= 21; i++)
    for (let j = -21; j <= 21; j++) {
      const x = i / 10,
        z = j / 10,
        climb = Math.min(1, Math.max(0, (x - 0.2) / 1.8, Math.abs(z) - 1)),
        isOnStone = x < 0 && x > -kerb.width, // level across, as it is drawn
        wanted = isOnStone ? topOf(0, z) : land(x, z) - 0.15 * (x < 0 ? 1 : 1 - climb);
      if (x !== 0) assert.ok(Math.abs(ground.heightAt(x, z) - wanted) < (isOnStone ? 0.0055 : 1e-6), `at ${x},${z}`);
    }
  assert.throws(() => crossingApron({ from: [0, 0], to: [0, 1], run: 1 }), RangeError);
});

test('its plates lie on the pavement, at its height', () => {
  const pavement = { points: [[6, -9], [6, 9], [12, 9], [12, -9]], rise: 0.15, group: 'pavement', surface: 'flags', colour: 0x777777 }, // prettier-ignore
    row = { line: [[-6, 0], [6, 0]], bars: { long: 3, wide: 0.5, gap: 0.5 }, plates: { rise: 0.15, group: 'pavement', colour: 0xddaa22 } }, // prettier-ignore
    ground = groundOf(roadMarks([row]), [pavement]);
  assert.equal(ground.areaAt(6.7, 0).colour, 0xddaa22);
  assert.ok(Math.abs(ground.heightAt(6.7, 0) - 0.15) < 1e-9);
  assert.equal(ground.surfaceAt(6.7, 2), 'flags');
});

test('lines lie to the right as one goes along, follow a bend, and are left out at the ends and in the gaps', () => {
  const ground = groundOf(
    roadMarks([
      { line: [[0, 0], [0, 40]], at: [3], ends: [2, 2], dash: [3, 5] }, // prettier-ignore
      { line: [[-14, 0], [-14, 20], [-4, 30]], width: 1.6, colour: 0x3f7f58 }, // prettier-ignore
    ]),
  );
  // southward, so the right is the west
  assert.equal(ground.surfaceAt(-3, 3), 'marking');
  assert.equal(ground.surfaceAt(3, 3), 'asphalt');
  assert.equal(ground.surfaceAt(-3, 1), 'asphalt');
  assert.equal(ground.surfaceAt(-3, 6), 'asphalt');
  assert.equal(ground.surfaceAt(-3, 11), 'marking');
  for (const [x, z] of [[-14, 10], [-14, 20], [-9, 25]]) assert.equal(ground.areaAt(x, z).colour, 0x3f7f58); // prettier-ignore
});

test('a stripe round an island returns to the same mitre on each side', () => {
  const line = [[0,0],[0,9],[10,9],[10,0],[0,0]]; // prettier-ignore
  const marks = roadMarks([{ line, at: [0.3, -0.3] }]);
  for (const [i, { line: stripe }] of marks.entries()) {
    const inset = i ? 0.3 : -0.3;
    assert.deepEqual(stripe[0], [inset, inset]);
    assert.ok(Math.hypot(stripe.at(-1)[0] - inset, stripe.at(-1)[1] - inset) < 1e-8);
  }
});

test('marks lie at the height of a road that has one of its own', () => {
  const line = [[0, 0], [0, 9]]; // prettier-ignore
  assert.ok(roadMarks([{ line, y: 6.5, dash: [3, 1] }]).every(({ y }) => y === 6.5));
  assert.ok(roadMarks([{ line }]).every(area => !('y' in area)));
});

test('tactile ribs turn with a pavement and the warning plates have studs instead', () => {
  const marks = roadMarks([
      {
        line: [
          [0, 0],
          [0, 8],
          [8, 8],
        ],
        width: 0.3,
        surface: 'tactile',
        seed: 6,
      },
      {
        line: [
          [10, 0],
          [18, 0],
        ],
        bars: { long: 3, wide: 0.5, gap: 0.5 },
        plates: {},
      },
    ]),
    ground = groundOf(marks);
  assert.equal(ground.surfaceAt(9.2, 0), 'tactile');
  assert.equal(ground.areaAt(9.2, 0).seed, 0);
  assert.equal(ground.surfaceAt(0.16, 3), 'asphalt');
  const legs = new Set();
  for (const { faces } of ground.tiles()) {
    const { position, along, kind } = faces.parts();
    for (let i = 0; i < position.length / 3; i++) {
      if (kind[4 * i] !== SURFACE.tactile || kind[4 * i + 1] !== 6) continue;
      const x = position[3 * i],
        z = position[3 * i + 2];
      if (x < 1 && z > 7) continue;
      const straight = x < 1;
      assert.ok(Math.abs(along[2 * i + 1] - (straight ? z : 8 + x)) < 1e-5);
      assert.ok(Math.abs(along[2 * i]) < 0.151);
      legs.add(straight);
    }
  }
  assert.equal(legs.size, 2);
});

test('a speed hump lies on a sloping road, including its rounded tips and the vertices seen from a car', () => {
  const slope = (x, z) => x * 0.07 - z * 0.05,
    kerb = 0.13,
    line = [
      [-3, 1],
      [3, 1],
    ],
    look = { line, colour: 0x303033, rise: -kerb, hump: { high: 0.06, deep: 0.5, panel: 0.55, alternate: 0xa8a074 } },
    areas = roadMarks([look]),
    ground = layGround({
      heightAt: slope,
      rect: { x0: -8, z0: -8, x1: 8, z1: 8 },
      cell: 8,
      areas: [
        {
          ...road,
          line: [
            [0, -8],
            [0, 8],
          ],
          width: 7,
          rise: -kerb,
          group: 'marks',
        },
        ...areas,
      ],
    }),
    lift = (x, z) => ground.heightAt(x, z) - slope(x, z) + kerb;
  for (const [x, z, expected] of [
    [0, 1, 0.06],
    [0, 1.125, 0.045],
    [0, 1.25, 0],
    [2.75, 1, 0.06],
    [2.875, 1, 0.045],
    [-3, 1, 0],
    [3.05, 1, 0],
  ]) {
    assert.ok(Math.abs(lift(x, z) - expected) < 1e-6, [x, z, lift(x, z)].join());
  }
  assert.equal(ground.areaAt(-2.5, 1).colour, look.colour);
  assert.equal(ground.areaAt(-1.95, 1).colour, look.hump.alternate);
  let peak = 0,
    slopes = 0;
  for (const { faces } of ground.tiles()) {
    for (let i = 0; i < faces.faces * 4; i++) {
      if (faces.kind[4 * i] !== SURFACE.marking) continue;
      const [x, y, z] = faces.position.subarray(i * 3, i * 3 + 3);
      assert.ok(Math.abs(y - ground.heightAt(x, z)) < 0.002, [x, y, z].join());
      peak = Math.max(peak, y - slope(x, z) + kerb);
      if (Math.abs(faces.normal[i * 4 + 2]) > 24) slopes++;
    }
  }
  assert.ok(Math.abs(peak - 0.06) < 1e-5 && slopes > 0);
  assert.throws(
    () =>
      roadMarks([
        {
          ...look,
          line: [
            [0, 0],
            [0, 0.2],
          ],
        },
      ]),
    RangeError,
  );
});

test('paint gaps line up on both sides after a bend and leave no doubled corner', () => {
  const line = [[0, 0], [0, 10], [30, 10]], // prettier-ignore
    gaps = [[22, 25], [5, 10], [18, 23]], // prettier-ignore
    marks = roadMarks([{ line, gaps, at: [-2, 0, 2], ends: [1, 2] }]);
  assert.equal(marks.length, 9);
  for (const [i, offset] of [-2, 0, 2].entries()) {
    const [first, second, third] = marks.slice(i * 3, i * 3 + 3).map(row => row.line);
    assert.deepEqual(first[0], [-offset || 0, 1]);
    assert.equal(first.at(-1)[1], (10 + offset) / 2);
    assert.equal(second.length, 2);
    assert.deepEqual(second[0], [-offset || 0, 10 + offset]);
    assert.ok(Math.abs(second[1][0] - (8 - offset * (1 - 8 / 30))) < 1e-7);
    assert.ok(Math.abs(third[0][0] - (15 - offset / 2)) < 1e-7);
    assert.equal(third[1][0], 28);
  }
});

test('paint gaps trim at the ends and restart a dash after the crossing', () => {
  const line = [[0, 0], [0, 40]], gaps = [[-2, 2], [11, 15], [33, 44]]; // prettier-ignore
  const marks = roadMarks([{ line, gaps, dash: [3, 5] }]);
  assert.deepEqual(marks.map(({ line }) => line.map(p => p[1])), [[2, 5], [10, 11], [15, 18], [23, 26], [31, 33]]); // prettier-ignore
  assert.throws(() => roadMarks([{ line, gaps: [[4, 1]] }]), RangeError);
});

test('a stop line lies before its crossing, across both lanes in either direction', () => {
  for (const way of [-1, 1]) {
    const place = { x: 7, z: 12, aside: [-0.8 * way, 0.6 * way] },
      [left, right] = acrossRoad(place, 7, -3);
    assert.ok(Math.abs(Math.hypot(right[0] - left[0], right[1] - left[1]) - 7) < 1e-8);
    assert.ok(Math.abs((right[0] + left[0]) / 2 - 7 + 1.8 * way) < 1e-8);
    assert.ok(Math.abs((right[1] + left[1]) / 2 - 12 + 2.4 * way) < 1e-8);
    assert.ok(way * (right[1] - left[1]) > 0);
  }
});

test('worn paint exposes the brightness of the road under lines and crossing bars', () => {
  const line = [[0, 0], [0, 9]], bars = { long: 3, wide: 0.5, gap: 0.5 }; // prettier-ignore
  for (const [roadColour, expected] of [
    [0, 1],
    [0x808080, 54],
    [0xffffff, 250],
    [0xff0000, 53],
  ]) {
    const marks = roadMarks([
      { line, under: roadBrightness(roadColour), bars },
      { line, under: roadBrightness(roadColour) },
    ]);
    assert.ok(marks.length > 1 && marks.every(mark => mark.seed === expected));
  }
  const ground = groundOf(
    roadMarks([
      { line, under: roadBrightness(0x808080) },
      { line, at: [4] },
    ]),
  );
  const seeds = new Set();
  for (const { faces } of ground.tiles()) {
    for (let i = 0; i < faces.faces * 4; i++) {
      if (faces.kind[4 * i] === SURFACE.marking) seeds.add(faces.kind[4 * i + 1]);
    }
  }
  assert.deepEqual(seeds, new Set([0, 54]));
});

test('marks lie as much lower than the land as their road does, the bars of a crossing too', () => {
  const sunk = { points: [[-9, -9], [-9, 50], [9, 50], [9, -9]], rise: -0.13, surface: 'asphalt', colour: 0x4a4a4c, group: 'road' }, // prettier-ignore
    marks = roadMarks([
      { line: [[0, 10], [0, 30]], rise: -0.13 }, // prettier-ignore
      { line: [[-6, 0], [6, 0]], bars: { long: 3, wide: 0.5, gap: 0.5 }, rise: -0.13 }, // prettier-ignore
    ]),
    ground = groundOf(marks, [sunk]);
  for (const [x, z] of [
    [0, 20],
    [-5.5, 0],
    [5.5, 1],
  ]) {
    // prettier-ignore
    assert.equal(ground.surfaceAt(x, z), 'marking');
    assert.ok(Math.abs(ground.heightAt(x, z) + 0.13) < 1e-9, `${ground.heightAt(x, z)} at ${x}, ${z}`);
  }
});

test('a single gap wraps the mitre of an offset mark and carries back to the centre line', () => {
  const line = [
      [0, 0],
      [10, 0],
      [10, 10],
    ],
    gaps = roadGaps(line, 2, (x, z) => x > 6 && z < 4);
  assert.equal(gaps.length, 1);
  assert.ok(Math.abs(gaps[0][0] - 7.5) < 0.03 && Math.abs(gaps[0][1] - 12.5) < 0.03);
  const marks = roadMarks([{ line, at: [2], gaps }]);
  assert.equal(marks.length, 2);
  assert.ok(Math.abs(marks[0].line.at(-1)[0] - 6) < 0.03);
  assert.ok(Math.abs(marks[1].line[0][1] - 4) < 0.03);
  assert.deepEqual(
    roadGaps(line, -2, () => false),
    [],
  );
});

test('a short leg inside a bend leaves no loop in the offset walk or gap at its mitre', () => {
  const line = [
      [-6, 0.6],
      [0, 0],
      [0.05, 0],
      [6.05, 0.6],
    ],
    walk = roadMarks([{ line, at: [2] }])[0].line;
  assert.equal(walk.length, 3);
  assert.ok(Math.abs(walk[1][0] - 0.025) < 1e-6);
  const gaps = roadGaps(line, 2, x => Math.abs(x) < 1);
  assert.equal(gaps.length, 1);
  const [before, after] = roadMarks([{ line, at: [2], gaps }]);
  // Half-metre samples narrowed by five bisections.
  const tolerance = 0.5 / 32;
  assert.ok(Math.abs(before.line.at(-1)[0] + 1) < tolerance);
  assert.ok(Math.abs(after.line[0][0] - 1) < tolerance);
});

test('a skew walk lowers both curved kerbs on a hill, leaving the foot of a parallel walk and a thin refuge alone', () => {
  const path = {
      line: [
        [-8, -1.6],
        [8, 1.6],
      ],
      width: 2.4,
    },
    edge = z => 3 - (z * z) / 24,
    roadAt = (x, z) => Math.abs(x) < edge(z),
    ramps = pathAprons(path, roadAt),
    grade = (x, z) => 0.04 * x + 0.03 * z,
    ground = layGround({ heightAt: grade, rect: { x0: -10, z0: -10, x1: 10, z1: 10 }, areas: ramps, base: road });
  assert.equal(ramps.length, 8);
  for (const sign of [-1, 1])
    for (const off of [-0.9, 0, 0.9]) {
      const z = sign * 0.6 + off,
        foot = edge(z);
      let last = -0.13;
      for (let i = 0; i <= 150; i++) {
        const x = sign * (foot + i / 50),
          rise = ground.heightAt(x, z) - grade(x, z);
        assert.ok(Math.abs(rise - last) < 0.006, `step at ${x},${z}`);
        last = rise;
      }
      assert.ok(Math.abs(last) < 0.001);
    }
  assert.deepEqual(
    pathAprons(path, (x, z) => z < x * 0.18),
    [],
  );
  assert.deepEqual(
    pathAprons(path, x => Math.abs(x) > 0.7),
    [],
  );
});

test('a marked crossing has its kerb lowered on both sides without a walk that leads there, and a narrow island is cut through', () => {
  const lay = isOnRoad => crossingKerbs({ x: 0, z: 0, over: [1, 0], half: 2.7 }, isOnRoad, { rise: -0.13 }),
    road = (x, _z) => Math.abs(x) < 3,
    spans = areas => areas.flatMap(({ points }) => points.map(([x]) => x));
  const both = spans(lay(road));
  assert.ok(Math.min(...both) < -4.2 && Math.max(...both) > 4.2, 'an apron on either side');
  const divided = spans(lay((x, z) => road(x, z) || (x > 5 && x < 11)));
  assert.ok(Math.max(...divided) > 5.5 && Math.max(...divided) < 6.5, 'level from one road to the other');
  const beside = crossingKerbs({ x: 0, z: 0, over: [1, 0], half: 2.7 }, (x, z) => road(x, z) || (x > 5 && x < 11), {
    isIsland: () => false,
  });
  assert.ok(Math.max(...spans(beside)) < 5.2, 'a pavement with a car park behind it is no island');
  assert.deepEqual(
    lay(() => true),
    [],
    'nothing where there is no kerb',
  );
});
